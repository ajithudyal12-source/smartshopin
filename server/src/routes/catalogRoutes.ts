import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler.js";
import { listBrands, listCategories, seedCatalog } from "../services/catalogStore.js";

export const catalogRouter = Router();

catalogRouter.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const categories = await listCategories();
    res.json({ items: categories, total: categories.length });
  })
);

catalogRouter.get(
  "/brands",
  asyncHandler(async (_req, res) => {
    const brands = await listBrands();
    res.json({ items: brands, total: brands.length });
  })
);

catalogRouter.post(
  "/catalog/seed",
  asyncHandler(async (_req, res) => {
    const summary = await seedCatalog();
    res.json(summary);
  })
);
