export type SortOption =
  | "relevance"
  | "price_asc"
  | "price_desc"
  | "rating"
  | "popularity"
  | "newest";

export type SortAlgorithm = "merge" | "quick";

export interface ProductReview {
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Product {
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
  reviews: ProductReview[];
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  name: string;
  slug: string;
  description: string;
  icon: string;
  productCount: number;
}

export interface Brand {
  name: string;
  slug: string;
  description: string;
  country: string;
  productCount: number;
}

export interface SortMetrics {
  algorithm: string;
  itemCount: number;
  comparisons: number;
  writes: number;
  executionTimeMs: number;
  timeComplexity: string;
  stable: boolean;
}

export interface SearchTrace {
  query: string;
  tokens: string[];
  matchMode: "AND" | "OR";
  postingListSizes: Record<string, number>;
  matchedIdsCount: number;
  totalIndexedProducts: number;
  scannedVia: "inverted-index" | "hash-map-catalog";
  executionTimeMs: number;
}

export interface PaginatedProductsResponse {
  items: Product[];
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
    sortMetrics?: SortMetrics;
    searchTrace?: SearchTrace;
  };
}

export interface TopRatedResponse {
  items: Product[];
  meta: {
    algorithm: "MinHeap";
    k: number;
    totalScanned: number;
    heapOperations: number;
    executionTimeMs: number;
    timeComplexity: string;
  };
}

export interface CompareResponse {
  products: Product[];
  specKeys: string[];
  missingIds: string[];
}

export type SearchMatchMode = "AND" | "OR";

export type SuggestionType = "product" | "brand" | "category" | "tag";

export interface AutocompleteSuggestion {
  term: string;
  score: number;
  type: SuggestionType;
  productCount: number;
}

export interface AutocompleteResponse {
  query: string;
  suggestions: AutocompleteSuggestion[];
  meta: {
    algorithm: "Trie";
    prefixLength: number;
    executionTimeMs: number;
    trieStats: {
      nodeCount: number;
      terminalEntries: number;
    };
  };
}

export interface RankBreakdown {
  textScore: number;
  qualityScore: number;
  popularityBoost: number;
  stockMultiplier: number;
}

export interface SearchResponse extends PaginatedProductsResponse {
  relevanceById: Record<
    string,
    {
      score: number;
      compositeScore: number;
      breakdown: RankBreakdown;
      matchedTokens: string[];
      matchedFields: string[];
    }
  >;
  trace: SearchTrace;
}

export interface SearchStatsResponse {
  hashMapSize: number;
  trie: {
    nodeCount: number;
    terminalEntries: number;
  };
  invertedIndex: {
    indexedDocuments: number;
    uniqueTokens: number;
    totalPostings: number;
    avgPostingListLength: number;
  };
}

export interface BinarySearchResponse {
  items: Product[];
  meta: {
    algorithm: "BinarySearch";
    totalSortedItems: number;
    lowIndex: number;
    highIndex: number;
    comparisons: number;
    executionTimeMs: number;
    timeComplexity: string;
  };
}

export interface DsaBenchmarkReport {
  datasetSize: number;
  sortCriterion: SortOption;
  sorting: {
    mergeSort: SortMetrics;
    quickSort: SortMetrics;
    nativeSortMs: number;
  };
  topKHeap: {
    k: number;
    heapTimeMs: number;
    heapOperations: number;
    fullSortTimeMs: number;
    timeComplexity: string;
  };
  priceRangeLookup: {
    minPrice: number;
    maxPrice: number;
    matchedCount: number;
    binarySearchTimeMs: number;
    binarySearchComparisons: number;
    linearScanTimeMs: number;
    timeComplexity: string;
  };
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  wishlist: string[];
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export interface CacheStatsResponse {
  backend: "redis" | "lru-memory";
  redisConnected: boolean;
  lru: {
    capacity: number;
    size: number;
    hits: number;
    misses: number;
    evictions: number;
    hitRate: number;
  };
  redisHits: number;
  redisMisses: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  phase: number;
  catalogSource: "mongodb" | "memory";
  cacheBackend?: "redis" | "lru-memory";
  database: {
    connected: boolean;
    mode: string;
  };
  timestamp: string;
}
