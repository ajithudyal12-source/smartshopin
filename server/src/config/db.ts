import mongoose from "mongoose";

export type DatabaseMode = "mongodb" | "unconfigured" | "disconnected" | "error";

export interface DatabaseStatus {
  connected: boolean;
  mode: DatabaseMode;
  readyState: number;
  host?: string;
  dbName?: string;
  error?: string;
}

const PLACEHOLDER_TOKENS = ["<username>", "<password>", "<cluster>"];

export function isConfiguredMongoUri(uri?: string): uri is string {
  if (!uri) return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_TOKENS.some((token) => trimmed.includes(token));
}

export function getDatabaseStatus(): DatabaseStatus {
  const conn = mongoose.connection;
  const readyState = conn.readyState;

  if (readyState === 1) {
    return {
      connected: true,
      mode: "mongodb",
      readyState,
      host: conn.host,
      dbName: conn.name,
    };
  }

  const configured = isConfiguredMongoUri(process.env.MONGODB_URI);
  return {
    connected: false,
    mode: configured ? "disconnected" : "unconfigured",
    readyState,
  };
}

export async function connectDatabase(uri = process.env.MONGODB_URI): Promise<DatabaseStatus> {
  if (!isConfiguredMongoUri(uri)) {
    return {
      connected: false,
      mode: "unconfigured",
      readyState: mongoose.connection.readyState,
    };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    return getDatabaseStatus();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown MongoDB connection error";
    return {
      connected: false,
      mode: "error",
      readyState: mongoose.connection.readyState,
      error: message,
    };
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
