import crypto from "node:crypto";
import mongoose from "mongoose";
import { UserModel, type IUser, type UserRole } from "../models/index.js";
import { HttpError } from "../middleware/errorHandler.js";

export interface PublicUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  wishlist: string[];
  createdAt: string;
}

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  exp: number;
}

interface MemoryUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  wishlist: Set<string>;
  createdAt: string;
}

const memoryUsersById = new Map<string, MemoryUserRecord>();
const memoryUserIdByEmail = new Map<string, string>();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() || "shopsmart-dev-secret-key";
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hexKey] = storedHash.split(":");
  if (!salt || !hexKey) return false;
  const expected = Buffer.from(hexKey, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

export function createAuthToken(
  user: Pick<PublicUserDTO, "id" | "email" | "role">,
  ttlSeconds = 7 * 24 * 3600
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`${header}.${encodedPayload}`)
    .digest();
  return `${header}.${encodedPayload}.${base64UrlEncode(signature)}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new HttpError(401, "Malformed authentication token.");
  }

  const [header, payloadB64, sigB64] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", getJwtSecret()).update(`${header}.${payloadB64}`).digest()
  );

  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const actualBuf = Buffer.from(sigB64, "utf8");
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    throw new HttpError(401, "Invalid authentication token signature.");
  }

  const payload = JSON.parse(base64UrlDecode(payloadB64)) as AuthTokenPayload;
  if (!payload.sub || typeof payload.exp !== "number" || Date.now() / 1000 > payload.exp) {
    throw new HttpError(401, "Authentication token expired.");
  }
  return payload;
}

function toPublicUserFromMemory(record: MemoryUserRecord): PublicUserDTO {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    wishlist: Array.from(record.wishlist),
    createdAt: record.createdAt,
  };
}

function toPublicUserFromMongo(doc: IUser): PublicUserDTO {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    wishlist: (doc.wishlist ?? []).map((id) => String(id)),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function useMongoAuth(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: PublicUserDTO; token: string }> {
  const name = input.name?.trim() ?? "";
  const email = input.email?.trim().toLowerCase() ?? "";
  const password = input.password ?? "";

  if (!name || name.length < 2) {
    throw new HttpError(400, "Name must be at least 2 characters.");
  }
  if (!EMAIL_REGEX.test(email)) {
    throw new HttpError(400, "A valid email address is required.");
  }
  if (password.length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters.");
  }

  const hashed = hashPassword(password);

  if (useMongoAuth()) {
    const existing = await UserModel.findOne({ email });
    if (existing) {
      throw new HttpError(409, `Account with email "${email}" already exists.`);
    }
    const created = await UserModel.create({
      name,
      email,
      passwordHash: hashed,
      role: "customer",
      wishlist: [],
    });
    const user = toPublicUserFromMongo(created);
    return { user, token: createAuthToken(user) };
  }

  if (memoryUserIdByEmail.has(email)) {
    throw new HttpError(409, `Account with email "${email}" already exists.`);
  }

  const record: MemoryUserRecord = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    passwordHash: hashed,
    role: "customer",
    wishlist: new Set<string>(),
    createdAt: new Date().toISOString(),
  };

  memoryUsersById.set(record.id, record);
  memoryUserIdByEmail.set(email, record.id);

  const user = toPublicUserFromMemory(record);
  return { user, token: createAuthToken(user) };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUserDTO; token: string }> {
  const email = input.email?.trim().toLowerCase() ?? "";
  const password = input.password ?? "";

  if (!email || !password) {
    throw new HttpError(400, "Email and password are required.");
  }

  if (useMongoAuth()) {
    const doc = await UserModel.findOne({ email }).select("+passwordHash");
    if (!doc || !verifyPassword(password, doc.passwordHash)) {
      throw new HttpError(401, "Invalid email or password.");
    }
    const user = toPublicUserFromMongo(doc);
    return { user, token: createAuthToken(user) };
  }

  const id = memoryUserIdByEmail.get(email);
  const record = id ? memoryUsersById.get(id) : undefined;
  if (!record || !verifyPassword(password, record.passwordHash)) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const user = toPublicUserFromMemory(record);
  return { user, token: createAuthToken(user) };
}

export async function getUserById(userId: string): Promise<PublicUserDTO | null> {
  if (useMongoAuth()) {
    const doc = await UserModel.findById(userId);
    return doc ? toPublicUserFromMongo(doc) : null;
  }

  const record = memoryUsersById.get(userId);
  return record ? toPublicUserFromMemory(record) : null;
}

export async function toggleWishlistProduct(
  userId: string,
  productId: string
): Promise<PublicUserDTO> {
  if (useMongoAuth()) {
    const doc = await UserModel.findById(userId);
    if (!doc) throw new HttpError(404, "User not found.");

    const idx = doc.wishlist.findIndex((id) => String(id) === productId);
    if (idx >= 0) {
      doc.wishlist.splice(idx, 1);
    } else {
      doc.wishlist.push(new mongoose.Types.ObjectId(productId));
    }
    await doc.save();
    return toPublicUserFromMongo(doc);
  }

  const record = memoryUsersById.get(userId);
  if (!record) throw new HttpError(404, "User not found.");

  if (record.wishlist.has(productId)) {
    record.wishlist.delete(productId);
  } else {
    record.wishlist.add(productId);
  }
  return toPublicUserFromMemory(record);
}

export function resetMemoryUsers(): void {
  memoryUsersById.clear();
  memoryUserIdByEmail.clear();
}
