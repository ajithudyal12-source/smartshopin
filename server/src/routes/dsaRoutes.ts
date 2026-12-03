import { Router } from "express";
import { asyncHandler, HttpError } from "../middleware/errorHandler.js";
import {
  benchmarkDsaAlgorithms,
  findProductsByPriceBinarySearch,
} from "../services/catalogStore.js";
import type { SortOption } from "../types/catalog.js";

const VALID_BENCH_SORTS = new Set<SortOption>([
  "price_asc",
  "price_desc",
  "rating",
  "popularity",
  "newest",
]);

function parseOptionalNumber(raw: unknown, label: string): number | undefined {
  if (raw === undefined || raw === "") return undefined;
  const num = Number(raw);
  if (Number.isNaN(num)) {
    throw new HttpError(400, `Query parameter "${label}" must be a valid number.`);
  }
  return num;
}

export const dsaRouter = Router();

dsaRouter.get(
  "/binary-search",
  asyncHandler(async (req, res) => {
    const minPrice = parseOptionalNumber(req.query.min, "min") ?? 0;
    const maxPrice = parseOptionalNumber(req.query.max, "max") ?? Number.POSITIVE_INFINITY;
    if (minPrice > maxPrice) {
      throw new HttpError(400, '"min" price cannot exceed "max" price.');
    }
    const result = await findProductsByPriceBinarySearch(minPrice, maxPrice);
    res.json(result);
  })
);

dsaRouter.get(
  "/benchmark",
  asyncHandler(async (req, res) => {
    const size = parseOptionalNumber(req.query.size, "size") ?? 1000;
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "price_asc";
    if (!VALID_BENCH_SORTS.has(sortRaw as SortOption)) {
      throw new HttpError(400, `Unsupported benchmark sort "${sortRaw}".`);
    }
    const report = await benchmarkDsaAlgorithms(size, sortRaw as SortOption);
    res.json(report);
  })
);
