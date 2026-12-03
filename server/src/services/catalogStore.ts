import mongoose from "mongoose";
import crypto from "node:crypto";
import {
  SAMPLE_BRANDS,
  SAMPLE_CATEGORIES,
  SAMPLE_PRODUCTS,
} from "../data/sampleCatalog.js";
import { BrandModel, CategoryModel, ProductModel } from "../models/index.js";
import type { IProduct } from "../models/index.js";
import { SearchEngine } from "../dsa/searchEngine.js";
import type {
  AutocompleteResult,
  SearchEngineStats,
  SearchTrace,
} from "../dsa/searchEngine.js";
import type { IndexedField } from "../dsa/invertedIndex.js";
import { getTopKProducts, type TopKResult } from "../dsa/heap.js";
import { binarySearchPriceRange, type BinarySearchRangeResult } from "../dsa/binarySearch.js";
import { mergeSort, type SortAlgorithm } from "../dsa/sorting.js";
import {
  rankAndSortMatches,
  runDsaBenchmark,
  type DsaBenchmarkReport,
  type RankBreakdown,
} from "../dsa/rankingEngine.js";
import { queryCache } from "./cacheService.js";
import { HttpError } from "../middleware/errorHandler.js";
import type {
  BrandDTO,
  CategoryDTO,
  CompareProductsResponse,
  CreateProductInput,
  PaginatedProductsResponse,
  ProductDTO,
  ProductQueryOptions,
  SortOption,
  UpdateProductInput,
} from "../types/catalog.js";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeTags(tags?: string[]): string[] {
  if (!tags) return [];
  return Array.from(new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean)));
}

function cloneProduct(product: ProductDTO): ProductDTO {
  return {
    ...product,
    tags: [...product.tags],
    specifications: { ...product.specifications },
    images: [...product.images],
    reviews: product.reviews.map((r) => ({ ...r })),
  };
}

function mapMongoProduct(doc: IProduct): ProductDTO {
  const specsObj: Record<string, string> = {};
  if (doc.specifications instanceof Map) {
    for (const [k, v] of doc.specifications.entries()) {
      specsObj[k] = v;
    }
  } else if (doc.specifications && typeof doc.specifications === "object") {
    Object.assign(specsObj, doc.specifications);
  }

  return {
    id: String(doc._id),
    sku: doc.sku,
    name: doc.name,
    slug: doc.slug,
    brand: doc.brand,
    category: doc.category,
    description: doc.description,
    price: doc.price,
    originalPrice: doc.originalPrice,
    currency: doc.currency,
    rating: doc.rating,
    reviewCount: doc.reviewCount,
    popularityScore: doc.popularityScore,
    stock: doc.stock,
    inStock: doc.inStock,
    tags: [...(doc.tags ?? [])],
    specifications: specsObj,
    images: [...(doc.images ?? [])],
    reviews: (doc.reviews ?? []).map((r) => ({
      userName: r.userName,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    })),
    featured: doc.featured,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt),
  };
}

function getCompareSpecKeys(products: ProductDTO[]): string[] {
  const keySet = new Set<string>();
  for (const product of products) {
    for (const key of Object.keys(product.specifications)) {
      keySet.add(key);
    }
  }
  return Array.from(keySet);
}

class MemoryCatalog {
  private byId = new Map<string, ProductDTO>();
  private idBySlug = new Map<string, string>();
  private idBySku = new Map<string, string>();

  constructor() {
    this.reset();
  }

  reset(): void {
    this.byId.clear();
    this.idBySlug.clear();
    this.idBySku.clear();
    for (const item of SAMPLE_PRODUCTS) {
      this.store(cloneProduct(item));
    }
  }

  private store(product: ProductDTO): void {
    this.byId.set(product.id, product);
    this.idBySlug.set(product.slug.toLowerCase(), product.id);
    this.idBySku.set(product.sku.toUpperCase(), product.id);
  }

  all(): ProductDTO[] {
    return Array.from(this.byId.values()).map(cloneProduct);
  }

  count(): number {
    return this.byId.size;
  }

  findByIdOrSlug(idOrSlug: string): ProductDTO | null {
    const byId = this.byId.get(idOrSlug);
    if (byId) return cloneProduct(byId);

    const resolvedId = this.idBySlug.get(idOrSlug.trim().toLowerCase());
    if (!resolvedId) return null;
    const found = this.byId.get(resolvedId);
    return found ? cloneProduct(found) : null;
  }

  create(input: CreateProductInput): ProductDTO {
    const sku = input.sku.trim().toUpperCase();
    const slug = slugify(input.slug || input.name);

    if (this.idBySku.has(sku)) {
      throw new HttpError(409, `Product with SKU "${sku}" already exists.`);
    }
    if (this.idBySlug.has(slug)) {
      throw new HttpError(409, `Product with slug "${slug}" already exists.`);
    }

    const now = new Date().toISOString();
    const product: ProductDTO = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      sku,
      name: input.name.trim(),
      slug,
      brand: input.brand.trim(),
      category: input.category.trim(),
      description: input.description.trim(),
      price: input.price,
      originalPrice: input.originalPrice,
      currency: (input.currency ?? "INR").trim().toUpperCase(),
      rating: input.rating ?? 0,
      reviewCount: input.reviewCount ?? 0,
      popularityScore: input.popularityScore ?? 0,
      stock: input.stock,
      inStock: input.stock > 0,
      tags: normalizeTags(input.tags),
      specifications: { ...(input.specifications ?? {}) },
      images: [...(input.images ?? [])],
      reviews: [],
      featured: Boolean(input.featured),
      createdAt: now,
      updatedAt: now,
    };

    this.store(product);
    return cloneProduct(product);
  }

  update(idOrSlug: string, input: UpdateProductInput): ProductDTO | null {
    const existing = this.findByIdOrSlug(idOrSlug);
    if (!existing) return null;

    const nextSku = input.sku !== undefined ? input.sku.trim().toUpperCase() : existing.sku;
    const nextSlug = input.slug !== undefined ? slugify(input.slug) : existing.slug;

    if (nextSku !== existing.sku && this.idBySku.has(nextSku)) {
      throw new HttpError(409, `Product with SKU "${nextSku}" already exists.`);
    }
    if (nextSlug !== existing.slug && this.idBySlug.has(nextSlug)) {
      throw new HttpError(409, `Product with slug "${nextSlug}" already exists.`);
    }

    this.idBySku.delete(existing.sku);
    this.idBySlug.delete(existing.slug);

    const nextStock = input.stock !== undefined ? input.stock : existing.stock;
    const updated: ProductDTO = {
      ...existing,
      sku: nextSku,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      slug: nextSlug,
      brand: input.brand !== undefined ? input.brand.trim() : existing.brand,
      category: input.category !== undefined ? input.category.trim() : existing.category,
      description: input.description !== undefined ? input.description.trim() : existing.description,
      price: input.price !== undefined ? input.price : existing.price,
      originalPrice:
        input.originalPrice !== undefined ? input.originalPrice : existing.originalPrice,
      currency:
        input.currency !== undefined ? input.currency.trim().toUpperCase() : existing.currency,
      rating: input.rating !== undefined ? input.rating : existing.rating,
      reviewCount: input.reviewCount !== undefined ? input.reviewCount : existing.reviewCount,
      popularityScore:
        input.popularityScore !== undefined ? input.popularityScore : existing.popularityScore,
      stock: nextStock,
      inStock: nextStock > 0,
      tags: input.tags !== undefined ? normalizeTags(input.tags) : existing.tags,
      specifications:
        input.specifications !== undefined
          ? { ...input.specifications }
          : existing.specifications,
      images: input.images !== undefined ? [...input.images] : existing.images,
      featured: input.featured !== undefined ? Boolean(input.featured) : existing.featured,
      updatedAt: new Date().toISOString(),
    };

    this.store(updated);
    return cloneProduct(updated);
  }

  delete(idOrSlug: string): boolean {
    const existing = this.findByIdOrSlug(idOrSlug);
    if (!existing) return false;
    this.byId.delete(existing.id);
    this.idBySlug.delete(existing.slug.toLowerCase());
    this.idBySku.delete(existing.sku.toUpperCase());
    return true;
  }
}

const memoryCatalog = new MemoryCatalog();
const searchEngine = new SearchEngine();
searchEngine.rebuild(memoryCatalog.all());

async function ensureSearchIndexReady(): Promise<void> {
  if (getCatalogSource() === "mongodb" && searchEngine.getStats().hashMapSize === 0) {
    const docs = await ProductModel.find();
    searchEngine.rebuild(docs.map(mapMongoProduct));
  }
}

export function getCatalogSource(): "mongodb" | "memory" {
  return mongoose.connection.readyState === 1 ? "mongodb" : "memory";
}

function validateCreateInput(input: CreateProductInput): void {
  const errors: string[] = [];
  if (!input.sku || !input.sku.trim()) errors.push("sku is required");
  if (!input.name || !input.name.trim()) errors.push("name is required");
  if (!input.brand || !input.brand.trim()) errors.push("brand is required");
  if (!input.category || !input.category.trim()) errors.push("category is required");
  if (!input.description || !input.description.trim()) errors.push("description is required");
  if (typeof input.price !== "number" || Number.isNaN(input.price) || input.price < 0) {
    errors.push("price must be a non-negative number");
  }
  if (typeof input.stock !== "number" || Number.isNaN(input.stock) || input.stock < 0) {
    errors.push("stock must be a non-negative number");
  }
  if (
    input.rating !== undefined &&
    (typeof input.rating !== "number" || input.rating < 0 || input.rating > 5)
  ) {
    errors.push("rating must be between 0 and 5");
  }
  if (errors.length > 0) {
    throw new HttpError(400, "Invalid product payload", errors);
  }
}

function validateUpdateInput(input: UpdateProductInput): void {
  const errors: string[] = [];
  if (input.price !== undefined && (typeof input.price !== "number" || input.price < 0)) {
    errors.push("price must be a non-negative number");
  }
  if (input.stock !== undefined && (typeof input.stock !== "number" || input.stock < 0)) {
    errors.push("stock must be a non-negative number");
  }
  if (
    input.rating !== undefined &&
    (typeof input.rating !== "number" || input.rating < 0 || input.rating > 5)
  ) {
    errors.push("rating must be between 0 and 5");
  }
  if (errors.length > 0) {
    throw new HttpError(400, "Invalid product update payload", errors);
  }
}

function matchesFilters(product: ProductDTO, options: ProductQueryOptions): boolean {
  if (
    options.category &&
    product.category.toLowerCase() !== options.category.trim().toLowerCase()
  ) {
    return false;
  }
  if (options.brand && product.brand.toLowerCase() !== options.brand.trim().toLowerCase()) {
    return false;
  }
  if (options.inStock !== undefined && product.inStock !== options.inStock) {
    return false;
  }
  if (options.featured !== undefined && product.featured !== options.featured) {
    return false;
  }
  if (options.minPrice !== undefined && product.price < options.minPrice) {
    return false;
  }
  if (options.maxPrice !== undefined && product.price > options.maxPrice) {
    return false;
  }
  if (options.minRating !== undefined && product.rating < options.minRating) {
    return false;
  }
  return true;
}

export interface SearchCatalogResponse extends PaginatedProductsResponse {
  relevanceById: Record<
    string,
    {
      score: number;
      compositeScore: number;
      breakdown: RankBreakdown;
      matchedTokens: string[];
      matchedFields: IndexedField[];
    }
  >;
  trace: SearchTrace;
}

export async function searchCatalog(
  options: ProductQueryOptions & { matchMode?: "AND" | "OR" } = {}
): Promise<SearchCatalogResponse> {
  await ensureSearchIndexReady();

  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(50, Math.max(1, Math.floor(options.limit ?? 12)));
  const hasQuery = Boolean(options.q?.trim());
  const sort: SortOption = options.sort ?? (hasQuery ? "relevance" : "popularity");
  const algorithm: SortAlgorithm = options.algorithm ?? "merge";
  const matchMode = options.matchMode ?? "AND";

  const cacheKey = `shopsmart:search:${JSON.stringify({
    q: options.q?.trim().toLowerCase() ?? "",
    mode: matchMode,
    category: options.category?.trim().toLowerCase() ?? "",
    brand: options.brand?.trim().toLowerCase() ?? "",
    inStock: options.inStock ?? null,
    featured: options.featured ?? null,
    minPrice: options.minPrice ?? null,
    maxPrice: options.maxPrice ?? null,
    minRating: options.minRating ?? null,
    sort,
    algorithm,
    page,
    limit,
  })}`;

  const cached = await queryCache.getJson<SearchCatalogResponse>(cacheKey);
  if (cached) {
    return {
      ...cached.value,
      meta: {
        ...cached.value.meta,
        cacheHit: true,
        cacheBackend: cached.source,
      },
    };
  }

  const filtersApplied: Record<string, unknown> = {};
  if (options.q?.trim()) filtersApplied.q = options.q.trim();
  if (options.category?.trim()) filtersApplied.category = options.category.trim();
  if (options.brand?.trim()) filtersApplied.brand = options.brand.trim();
  if (options.inStock !== undefined) filtersApplied.inStock = options.inStock;
  if (options.minPrice !== undefined) filtersApplied.minPrice = options.minPrice;
  if (options.maxPrice !== undefined) filtersApplied.maxPrice = options.maxPrice;
  if (options.minRating !== undefined) filtersApplied.minRating = options.minRating;
  if (options.featured !== undefined) filtersApplied.featured = options.featured;

  const { matches, trace } = searchEngine.search(options.q ?? "", matchMode);
  const filteredMatches = matches.filter((entry) => matchesFilters(entry.product, options));

  const ranked = rankAndSortMatches(filteredMatches, {
    sort,
    algorithm,
    hasQuery,
  });

  const relevanceById: SearchCatalogResponse["relevanceById"] = {};
  for (const entry of ranked.items) {
    relevanceById[entry.product.id] = {
      score: entry.textRelevanceScore,
      compositeScore: entry.compositeScore,
      breakdown: entry.breakdown,
      matchedTokens: entry.matchedTokens,
      matchedFields: entry.matchedFields,
    };
  }

  const total = ranked.items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  const items = ranked.items.slice(offset, offset + limit).map((m) => m.product);

  const response: SearchCatalogResponse = {
    items,
    relevanceById,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    trace,
    meta: {
      source: getCatalogSource(),
      sort,
      filtersApplied,
      cacheHit: false,
      sortMetrics: ranked.sortMetrics,
      searchTrace: trace,
    },
  };

  await queryCache.setJson(cacheKey, response, 60);
  return response;
}

export async function getTopRatedProducts(k = 5, category?: string): Promise<TopKResult> {
  await ensureSearchIndexReady();
  const pool = searchEngine
    .getAllProducts()
    .filter((p) =>
      category?.trim() ? p.category.toLowerCase() === category.trim().toLowerCase() : true
    );
  return getTopKProducts(pool, Math.min(20, Math.max(1, Math.floor(k))));
}

export async function findProductsByPriceBinarySearch(
  minPrice = 0,
  maxPrice = Number.POSITIVE_INFINITY
): Promise<BinarySearchRangeResult> {
  await ensureSearchIndexReady();
  const sorted = mergeSort(searchEngine.getAllProducts(), (a, b) => a.price - b.price).items;
  return binarySearchPriceRange(sorted, minPrice, maxPrice);
}

export async function benchmarkDsaAlgorithms(
  size = 1000,
  sortCriterion: SortOption = "price_asc"
): Promise<DsaBenchmarkReport> {
  await ensureSearchIndexReady();
  return runDsaBenchmark(searchEngine.getAllProducts(), size, sortCriterion);
}

export async function autocompleteSearch(prefix: string, limit = 8): Promise<AutocompleteResult> {
  await ensureSearchIndexReady();
  return searchEngine.autocomplete(prefix, Math.min(20, Math.max(1, limit)));
}

export async function getSearchEngineStats(): Promise<SearchEngineStats> {
  await ensureSearchIndexReady();
  return searchEngine.getStats();
}

export async function listProducts(
  options: ProductQueryOptions = {}
): Promise<PaginatedProductsResponse> {
  if (options.q?.trim() || getCatalogSource() === "memory") {
    const searchResult = await searchCatalog(options);
    return {
      items: searchResult.items,
      pagination: searchResult.pagination,
      meta: searchResult.meta,
    };
  }

  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(50, Math.max(1, Math.floor(options.limit ?? 12)));
  const sort: SortOption = options.sort ?? "popularity";

  const filtersApplied: Record<string, unknown> = {};
  if (options.category?.trim()) filtersApplied.category = options.category.trim();
  if (options.brand?.trim()) filtersApplied.brand = options.brand.trim();
  if (options.inStock !== undefined) filtersApplied.inStock = options.inStock;
  if (options.minPrice !== undefined) filtersApplied.minPrice = options.minPrice;
  if (options.maxPrice !== undefined) filtersApplied.maxPrice = options.maxPrice;
  if (options.minRating !== undefined) filtersApplied.minRating = options.minRating;
  if (options.featured !== undefined) filtersApplied.featured = options.featured;

  const query: Record<string, unknown> = {};
  if (options.category?.trim()) {
    query.category = new RegExp(`^${options.category.trim()}$`, "i");
  }
  if (options.brand?.trim()) {
    query.brand = new RegExp(`^${options.brand.trim()}$`, "i");
  }
  if (options.inStock !== undefined) query.inStock = options.inStock;
  if (options.featured !== undefined) query.featured = options.featured;
  if (options.minRating !== undefined) query.rating = { $gte: options.minRating };
  if (options.minPrice !== undefined || options.maxPrice !== undefined) {
    const priceFilter: Record<string, number> = {};
    if (options.minPrice !== undefined) priceFilter.$gte = options.minPrice;
    if (options.maxPrice !== undefined) priceFilter.$lte = options.maxPrice;
    query.price = priceFilter;
  }

  const mongoSort: Record<string, 1 | -1> =
    sort === "price_asc"
      ? { price: 1, rating: -1 }
      : sort === "price_desc"
        ? { price: -1, rating: -1 }
        : sort === "rating"
          ? { rating: -1, reviewCount: -1 }
          : sort === "newest"
            ? { createdAt: -1 }
            : { popularityScore: -1, rating: -1 };

  const [docs, total] = await Promise.all([
    ProductModel.find(query)
      .sort(mongoSort)
      .skip((page - 1) * limit)
      .limit(limit),
    ProductModel.countDocuments(query),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items: docs.map(mapMongoProduct),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    meta: {
      source: "mongodb",
      sort,
      filtersApplied,
    },
  };
}

export async function getProductByIdOrSlug(idOrSlug: string): Promise<ProductDTO | null> {
  if (getCatalogSource() === "mongodb") {
    const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
    const doc = await ProductModel.findOne(
      isObjectId ? { _id: idOrSlug } : { slug: idOrSlug.trim().toLowerCase() }
    );
    return doc ? mapMongoProduct(doc) : null;
  }

  return memoryCatalog.findByIdOrSlug(idOrSlug);
}

export async function compareProducts(ids: string[]): Promise<CompareProductsResponse> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean))).slice(0, 4);
  if (uniqueIds.length === 0) {
    throw new HttpError(400, "Provide at least one product id in ?ids=id1,id2");
  }

  const products: ProductDTO[] = [];
  const missingIds: string[] = [];

  for (const id of uniqueIds) {
    const found = await getProductByIdOrSlug(id);
    if (found) {
      products.push(found);
    } else {
      missingIds.push(id);
    }
  }

  return {
    products,
    specKeys: getCompareSpecKeys(products),
    missingIds,
  };
}

export async function createProduct(input: CreateProductInput): Promise<ProductDTO> {
  validateCreateInput(input);

  if (getCatalogSource() === "mongodb") {
    const doc = await ProductModel.create({
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      slug: slugify(input.slug || input.name),
      brand: input.brand.trim(),
      category: input.category.trim(),
      description: input.description.trim(),
      price: input.price,
      originalPrice: input.originalPrice,
      currency: input.currency ?? "INR",
      rating: input.rating ?? 0,
      reviewCount: input.reviewCount ?? 0,
      popularityScore: input.popularityScore ?? 0,
      stock: input.stock,
      tags: input.tags ?? [],
      specifications: input.specifications ?? {},
      images: input.images ?? [],
      featured: Boolean(input.featured),
    });
    const created = mapMongoProduct(doc);
    searchEngine.upsertProduct(created);
    await queryCache.invalidateAll();
    return created;
  }

  const created = memoryCatalog.create(input);
  searchEngine.upsertProduct(created);
  await queryCache.invalidateAll();
  return created;
}

export async function updateProduct(
  idOrSlug: string,
  input: UpdateProductInput
): Promise<ProductDTO | null> {
  validateUpdateInput(input);

  if (getCatalogSource() === "mongodb") {
    const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
    const doc = await ProductModel.findOne(
      isObjectId ? { _id: idOrSlug } : { slug: idOrSlug.trim().toLowerCase() }
    );
    if (!doc) return null;

    if (input.sku !== undefined) doc.sku = input.sku.trim().toUpperCase();
    if (input.name !== undefined) doc.name = input.name.trim();
    if (input.slug !== undefined) doc.slug = slugify(input.slug);
    if (input.brand !== undefined) doc.brand = input.brand.trim();
    if (input.category !== undefined) doc.category = input.category.trim();
    if (input.description !== undefined) doc.description = input.description.trim();
    if (input.price !== undefined) doc.price = input.price;
    if (input.originalPrice !== undefined) doc.originalPrice = input.originalPrice;
    if (input.currency !== undefined) doc.currency = input.currency;
    if (input.rating !== undefined) doc.rating = input.rating;
    if (input.reviewCount !== undefined) doc.reviewCount = input.reviewCount;
    if (input.popularityScore !== undefined) doc.popularityScore = input.popularityScore;
    if (input.stock !== undefined) doc.stock = input.stock;
    if (input.tags !== undefined) doc.tags = input.tags;
    if (input.specifications !== undefined) {
      doc.specifications = new Map(Object.entries(input.specifications));
    }
    if (input.images !== undefined) doc.images = input.images;
    if (input.featured !== undefined) doc.featured = input.featured;

    await doc.save();
    const updated = mapMongoProduct(doc);
    searchEngine.upsertProduct(updated);
    await queryCache.invalidateAll();
    return updated;
  }

  const updated = memoryCatalog.update(idOrSlug, input);
  if (updated) {
    searchEngine.upsertProduct(updated);
    await queryCache.invalidateAll();
  }
  return updated;
}

export async function deleteProduct(idOrSlug: string): Promise<boolean> {
  if (getCatalogSource() === "mongodb") {
    const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
    const deleted = await ProductModel.findOneAndDelete(
      isObjectId ? { _id: idOrSlug } : { slug: idOrSlug.trim().toLowerCase() }
    );
    if (!deleted) return false;
    searchEngine.removeProduct(String(deleted._id));
    await queryCache.invalidateAll();
    return true;
  }

  const existing = memoryCatalog.findByIdOrSlug(idOrSlug);
  if (!existing) return false;
  const deleted = memoryCatalog.delete(existing.id);
  if (deleted) {
    searchEngine.removeProduct(existing.id);
    await queryCache.invalidateAll();
  }
  return deleted;
}

export async function listCategories(): Promise<CategoryDTO[]> {
  if (getCatalogSource() === "mongodb") {
    const [categories, counts] = await Promise.all([
      CategoryModel.find().sort({ name: 1 }),
      ProductModel.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toLowerCase(), c.count]));
    return categories.map((cat) => ({
      name: cat.name,
      slug: cat.slug,
      description: cat.description ?? "",
      icon: cat.icon ?? "tag",
      productCount: countMap.get(cat.name.toLowerCase()) ?? 0,
    }));
  }

  const counts = new Map<string, number>();
  for (const product of memoryCatalog.all()) {
    const key = product.category.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return SAMPLE_CATEGORIES.map((cat) => ({
    ...cat,
    productCount: counts.get(cat.name.toLowerCase()) ?? 0,
  }));
}

export async function listBrands(): Promise<BrandDTO[]> {
  if (getCatalogSource() === "mongodb") {
    const [brands, counts] = await Promise.all([
      BrandModel.find().sort({ name: 1 }),
      ProductModel.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$brand", count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map(counts.map((b) => [b._id.toLowerCase(), b.count]));
    return brands.map((brand) => ({
      name: brand.name,
      slug: brand.slug,
      description: brand.description ?? "",
      country: brand.country ?? "",
      productCount: countMap.get(brand.name.toLowerCase()) ?? 0,
    }));
  }

  const counts = new Map<string, number>();
  for (const product of memoryCatalog.all()) {
    const key = product.brand.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return SAMPLE_BRANDS.map((brand) => ({
    ...brand,
    productCount: counts.get(brand.name.toLowerCase()) ?? 0,
  }));
}

export async function getCatalogCount(): Promise<number> {
  if (getCatalogSource() === "mongodb") {
    return ProductModel.countDocuments();
  }
  return memoryCatalog.count();
}

export async function seedCatalog(): Promise<{
  source: "mongodb" | "memory";
  productsCount: number;
  categoriesCount: number;
  brandsCount: number;
}> {
  if (getCatalogSource() === "mongodb") {
    await Promise.all(
      SAMPLE_CATEGORIES.map((cat) =>
        CategoryModel.findOneAndUpdate(
          { slug: cat.slug },
          { $set: cat },
          { upsert: true, new: true }
        )
      )
    );
    await Promise.all(
      SAMPLE_BRANDS.map((brand) =>
        BrandModel.findOneAndUpdate(
          { slug: brand.slug },
          { $set: brand },
          { upsert: true, new: true }
        )
      )
    );
    await Promise.all(
      SAMPLE_PRODUCTS.map((product) =>
        ProductModel.findOneAndUpdate(
          { sku: product.sku },
          {
            $set: {
              sku: product.sku,
              name: product.name,
              slug: product.slug,
              brand: product.brand,
              category: product.category,
              description: product.description,
              price: product.price,
              originalPrice: product.originalPrice,
              currency: product.currency,
              rating: product.rating,
              reviewCount: product.reviewCount,
              popularityScore: product.popularityScore,
              stock: product.stock,
              inStock: product.inStock,
              tags: product.tags,
              specifications: product.specifications,
              images: product.images,
              reviews: product.reviews.map((r) => ({
                userName: r.userName,
                rating: r.rating,
                comment: r.comment,
                createdAt: new Date(r.createdAt),
              })),
              featured: product.featured,
            },
          },
          { upsert: true, new: true }
        )
      )
    );

    const docs = await ProductModel.find();
    searchEngine.rebuild(docs.map(mapMongoProduct));
    await queryCache.invalidateAll();

    return {
      source: "mongodb",
      productsCount: docs.length,
      categoriesCount: await CategoryModel.countDocuments(),
      brandsCount: await BrandModel.countDocuments(),
    };
  }

  memoryCatalog.reset();
  searchEngine.rebuild(memoryCatalog.all());
  await queryCache.invalidateAll();
  return {
    source: "memory",
    productsCount: memoryCatalog.count(),
    categoriesCount: SAMPLE_CATEGORIES.length,
    brandsCount: SAMPLE_BRANDS.length,
  };
}

export function resetMemoryCatalog(): void {
  memoryCatalog.reset();
  searchEngine.rebuild(memoryCatalog.all());
  void queryCache.invalidateAll();
}
