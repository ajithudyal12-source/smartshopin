import { Router } from "express";
import { asyncHandler, HttpError } from "../middleware/errorHandler.js";
import {
  compareProducts,
  createProduct,
  deleteProduct,
  getProductByIdOrSlug,
  getTopRatedProducts,
  listProducts,
  updateProduct,
} from "../services/catalogStore.js";
import type { SortAlgorithmOption, SortOption } from "../types/catalog.js";

const VALID_SORTS = new Set<SortOption>([
  "relevance",
  "price_asc",
  "price_desc",
  "rating",
  "popularity",
  "newest",
]);
const VALID_ALGORITHMS = new Set<SortAlgorithmOption>(["merge", "quick"]);

function parseOptionalNumber(raw: unknown, label: string): number | undefined {
  if (raw === undefined || raw === "") return undefined;
  const num = Number(raw);
  if (Number.isNaN(num)) {
    throw new HttpError(400, `Query parameter "${label}" must be a valid number.`);
  }
  return num;
}

function parseOptionalBoolean(raw: unknown, label: string): boolean | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  throw new HttpError(400, `Query parameter "${label}" must be true or false.`);
}

export const productRouter = Router();

productRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const defaultSort: SortOption = q?.trim() ? "relevance" : "popularity";
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : defaultSort;
    if (!VALID_SORTS.has(sortRaw as SortOption)) {
      throw new HttpError(400, `Unsupported sort option "${sortRaw}".`);
    }

    const algoRaw = typeof req.query.algorithm === "string" ? req.query.algorithm : "merge";
    if (!VALID_ALGORITHMS.has(algoRaw as SortAlgorithmOption)) {
      throw new HttpError(400, `Unsupported sort algorithm "${algoRaw}". Use merge or quick.`);
    }

    const result = await listProducts({
      q,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
      brand: typeof req.query.brand === "string" ? req.query.brand : undefined,
      inStock: parseOptionalBoolean(req.query.inStock, "inStock"),
      featured: parseOptionalBoolean(req.query.featured, "featured"),
      minPrice: parseOptionalNumber(req.query.minPrice, "minPrice"),
      maxPrice: parseOptionalNumber(req.query.maxPrice, "maxPrice"),
      minRating: parseOptionalNumber(req.query.minRating, "minRating"),
      sort: sortRaw as SortOption,
      algorithm: algoRaw as SortAlgorithmOption,
      page: parseOptionalNumber(req.query.page, "page"),
      limit: parseOptionalNumber(req.query.limit, "limit"),
    });

    res.json(result);
  })
);

productRouter.get(
  "/top-rated",
  asyncHandler(async (req, res) => {
    const k = parseOptionalNumber(req.query.k, "k") ?? 5;
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const result = await getTopRatedProducts(k, category);
    res.json(result);
  })
);

productRouter.get(
  "/compare",
  asyncHandler(async (req, res) => {
    const rawIds = typeof req.query.ids === "string" ? req.query.ids : "";
    const ids = rawIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const comparison = await compareProducts(ids);
    res.json(comparison);
  })
);

productRouter.get(
  "/:idOrSlug",
  asyncHandler(async (req, res) => {
    const product = await getProductByIdOrSlug(String(req.params.idOrSlug));
    if (!product) {
      throw new HttpError(404, `Product "${req.params.idOrSlug}" not found.`);
    }
    res.json(product);
  })
);

productRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const created = await createProduct(req.body);
    res.status(201).json(created);
  })
);

productRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const updated = await updateProduct(String(req.params.id), req.body);
    if (!updated) {
      throw new HttpError(404, `Product "${req.params.id}" not found.`);
    }
    res.json(updated);
  })
);

productRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const deleted = await deleteProduct(String(req.params.id));
    if (!deleted) {
      throw new HttpError(404, `Product "${req.params.id}" not found.`);
    }
    res.json({ deleted: true, id: req.params.id });
  })
);
