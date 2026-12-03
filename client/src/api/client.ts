import type {
  AuthResponse,
  AuthUser,
  AutocompleteResponse,
  BinarySearchResponse,
  Brand,
  CacheStatsResponse,
  Category,
  CompareResponse,
  DsaBenchmarkReport,
  HealthResponse,
  PaginatedProductsResponse,
  Product,
  SearchMatchMode,
  SearchResponse,
  SearchStatsResponse,
  SortAlgorithm,
  SortOption,
  TopRatedResponse,
} from "../types/shop.ts";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // Ignore JSON parse failure on non-JSON error responses.
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health");
}

export async function fetchCategories(): Promise<Category[]> {
  const data = await requestJson<{ items: Category[] }>("/api/categories");
  return data.items;
}

export async function fetchBrands(): Promise<Brand[]> {
  const data = await requestJson<{ items: Brand[] }>("/api/brands");
  return data.items;
}

export interface ProductFilterParams {
  q?: string;
  mode?: SearchMatchMode;
  category?: string;
  brand?: string;
  inStock?: boolean;
  featured?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: SortOption;
  algorithm?: SortAlgorithm;
  page?: number;
  limit?: number;
}

function buildFilterQuery(params: ProductFilterParams): URLSearchParams {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.mode) qs.set("mode", params.mode);
  if (params.category?.trim()) qs.set("category", params.category.trim());
  if (params.brand?.trim()) qs.set("brand", params.brand.trim());
  if (params.inStock !== undefined) qs.set("inStock", String(params.inStock));
  if (params.featured !== undefined) qs.set("featured", String(params.featured));
  if (params.minPrice !== undefined) qs.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) qs.set("maxPrice", String(params.maxPrice));
  if (params.minRating !== undefined) qs.set("minRating", String(params.minRating));
  if (params.sort) qs.set("sort", params.sort);
  if (params.algorithm) qs.set("algorithm", params.algorithm);
  if (params.page !== undefined) qs.set("page", String(params.page));
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  return qs;
}

export function fetchProducts(params: ProductFilterParams = {}): Promise<PaginatedProductsResponse> {
  const queryStr = buildFilterQuery(params).toString();
  return requestJson<PaginatedProductsResponse>(
    queryStr ? `/api/products?${queryStr}` : "/api/products"
  );
}

export function fetchSearchResults(params: ProductFilterParams = {}): Promise<SearchResponse> {
  const queryStr = buildFilterQuery(params).toString();
  return requestJson<SearchResponse>(
    queryStr ? `/api/search?${queryStr}` : "/api/search"
  );
}

export function fetchAutocomplete(prefix: string, limit = 7): Promise<AutocompleteResponse> {
  const qs = new URLSearchParams({ q: prefix, limit: String(limit) });
  return requestJson<AutocompleteResponse>(`/api/search/autocomplete?${qs.toString()}`);
}

export function fetchTopRated(k = 4, category?: string): Promise<TopRatedResponse> {
  const qs = new URLSearchParams({ k: String(k) });
  if (category?.trim()) qs.set("category", category.trim());
  return requestJson<TopRatedResponse>(`/api/products/top-rated?${qs.toString()}`);
}

export function fetchProductByIdOrSlug(idOrSlug: string): Promise<Product> {
  return requestJson<Product>(`/api/products/${encodeURIComponent(idOrSlug)}`);
}

export function fetchCompareProducts(ids: string[]): Promise<CompareResponse> {
  const qs = new URLSearchParams({ ids: ids.join(",") });
  return requestJson<CompareResponse>(`/api/products/compare?${qs.toString()}`);
}

export function fetchSearchStats(): Promise<SearchStatsResponse> {
  return requestJson<SearchStatsResponse>("/api/search/stats");
}

export function fetchBinarySearchRange(min: number, max: number): Promise<BinarySearchResponse> {
  const qs = new URLSearchParams({ min: String(min), max: String(max) });
  return requestJson<BinarySearchResponse>(`/api/dsa/binary-search?${qs.toString()}`);
}

export function fetchDsaBenchmark(
  size: number,
  sort: SortOption = "price_asc"
): Promise<DsaBenchmarkReport> {
  const qs = new URLSearchParams({ size: String(size), sort });
  return requestJson<DsaBenchmarkReport>(`/api/dsa/benchmark?${qs.toString()}`);
}

export function fetchCacheStats(): Promise<CacheStatsResponse> {
  return requestJson<CacheStatsResponse>("/api/cache/stats");
}

export function registerAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function loginAccount(input: { email: string; password: string }): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function fetchCurrentUser(token: string): Promise<AuthUser> {
  const data = await requestJson<{ user: AuthUser }>("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data.user;
}

export function toggleWishlistApi(
  token: string,
  productId: string
): Promise<{ user: AuthUser; saved: boolean }> {
  return requestJson<{ user: AuthUser; saved: boolean }>(
    `/api/auth/wishlist/${encodeURIComponent(productId)}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}
