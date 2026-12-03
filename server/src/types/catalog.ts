export type SortOption =
  | "relevance"
  | "price_asc"
  | "price_desc"
  | "rating"
  | "popularity"
  | "newest";

export interface ProductReviewDTO {
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  originalPrice?: number;
  currency: string;
  rating: number;
  reviewCount: number;
  popularityScore: number;
  stock: number;
  inStock: boolean;
  tags: string[];
  specifications: Record<string, string>;
  images: string[];
  reviews: ProductReviewDTO[];
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDTO {
  name: string;
  slug: string;
  description: string;
  icon: string;
  productCount: number;
}

export interface BrandDTO {
  name: string;
  slug: string;
  description: string;
  country: string;
  productCount: number;
}

export type SortAlgorithmOption = "merge" | "quick";

export interface ProductQueryOptions {
  q?: string;
  category?: string;
  brand?: string;
  inStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  featured?: boolean;
  sort?: SortOption;
  algorithm?: SortAlgorithmOption;
  page?: number;
  limit?: number;
}

export interface PaginatedProductsResponse {
  items: ProductDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  meta: {
    source: "mongodb" | "memory";
    sort: SortOption;
    filtersApplied: Record<string, unknown>;
    cacheHit?: boolean;
    cacheBackend?: "redis" | "lru-memory";
    sortMetrics?: {
      algorithm: string;
      itemCount: number;
      comparisons: number;
      writes: number;
      executionTimeMs: number;
      timeComplexity: string;
      stable: boolean;
    };
    searchTrace?: {
      query: string;
      tokens: string[];
      matchMode: "AND" | "OR";
      postingListSizes: Record<string, number>;
      matchedIdsCount: number;
      totalIndexedProducts: number;
      scannedVia: "inverted-index" | "hash-map-catalog";
      executionTimeMs: number;
    };
  };
}

export interface CompareProductsResponse {
  products: ProductDTO[];
  specKeys: string[];
  missingIds: string[];
}

export interface CreateProductInput {
  sku: string;
  name: string;
  slug?: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  originalPrice?: number;
  currency?: string;
  rating?: number;
  reviewCount?: number;
  popularityScore?: number;
  stock: number;
  tags?: string[];
  specifications?: Record<string, string>;
  images?: string[];
  featured?: boolean;
}

export type UpdateProductInput = Partial<CreateProductInput>;
