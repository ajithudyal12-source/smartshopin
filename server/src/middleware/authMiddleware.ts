import type { NextFunction, Request, Response } from "express";
import { HttpError } from "./errorHandler.js";
import { verifyAuthToken, type AuthTokenPayload } from "../services/authService.js";

export interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(new HttpError(401, "Missing Bearer authorization token."));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  try {
    req.authUser = verifyAuthToken(token);
    next();
  } catch (err) {
    next(err);
  }
}
