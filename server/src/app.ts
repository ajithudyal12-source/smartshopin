import express, { Request, Response } from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseStatus, getDatabaseStatus } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/authRoutes.js";
import { cacheRouter } from "./routes/cacheRoutes.js";
import { catalogRouter } from "./routes/catalogRoutes.js";
import { dsaRouter } from "./routes/dsaRoutes.js";
import { productRouter } from "./routes/productRoutes.js";
import { searchRouter } from "./routes/searchRoutes.js";
import { queryCache, type CacheBackend } from "./services/cacheService.js";
import { getCatalogSource } from "./services/catalogStore.js";

export interface HealthStatus {
  status: "ok";
  service: string;
  phase: number;
  catalogSource: "mongodb" | "memory";
  cacheBackend: CacheBackend;
  database: DatabaseStatus;
  timestamp: string;
}

export function getHealthStatus(): HealthStatus {
  return {
    status: "ok",
    service: "shopsmart-api",
    phase: 10,
    catalogSource: getCatalogSource(),
    cacheBackend: queryCache.getStats().backend,
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  };
}

export function createApp() {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173";

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  app.get("/api/health", (_req: Request, res: Response<HealthStatus>) => {
    res.json(getHealthStatus());
  });

  app.get("/api/db/status", (_req: Request, res: Response<DatabaseStatus>) => {
    res.json(getDatabaseStatus());
  });

  app.use("/api/auth", authRouter);
  app.use("/api/cache", cacheRouter);
  app.use("/api/products", productRouter);
  app.use("/api/search", searchRouter);
  app.use("/api/dsa", dsaRouter);
  app.use("/api", catalogRouter);

  const shouldServeClient =
    process.env.SERVE_CLIENT === "true" || process.env.NODE_ENV === "production";
  if (shouldServeClient) {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const clientDistDir = path.resolve(currentDir, "../../client/dist");
    const indexHtml = path.join(clientDistDir, "index.html");
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(clientDistDir));
      app.get(/^(?!\/api(?:\/|$)).*/, (_req: Request, res: Response) => {
        res.sendFile(indexHtml);
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
