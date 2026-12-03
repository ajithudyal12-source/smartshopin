import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler.js";
import { queryCache } from "../services/cacheService.js";

export const cacheRouter = Router();

cacheRouter.get("/stats", (_req, res) => {
  res.json(queryCache.getStats());
});

cacheRouter.post(
  "/clear",
  asyncHandler(async (_req, res) => {
    await queryCache.invalidateAll();
    res.json({ cleared: true, stats: queryCache.getStats() });
  })
);
