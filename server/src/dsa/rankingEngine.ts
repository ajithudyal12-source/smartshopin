import type { ProductDTO, SortOption } from "../types/catalog.js";
import type { IndexedField } from "./invertedIndex.js";
import type { SearchMatch } from "./searchEngine.js";
import { getTopKProducts } from "./heap.js";
import { binarySearchPriceRange } from "./binarySearch.js";
import {
  mergeSort,
  quickSort,
  sortWithAlgorithm,
  type Comparator,
  type SortAlgorithm,
  type SortMetrics,
} from "./sorting.js";

export interface RankBreakdown {
  textScore: number;
  qualityScore: number;
  popularityBoost: number;
  stockMultiplier: number;
}

export interface RankedProductMatch {
  product: ProductDTO;
  textRelevanceScore: number;
  compositeScore: number;
  breakdown: RankBreakdown;
  matchedTokens: string[];
  matchedFields: IndexedField[];
}

export interface RankingResult {
  items: RankedProductMatch[];
  sortMetrics: SortMetrics;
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

export function computeCompositeRank(match: SearchMatch, hasQuery: boolean): RankedProductMatch {
  const { product, relevanceScore, matchedTokens, matchedFields } = match;
  const textScore = hasQuery ? relevanceScore : 0;
  const qualityScore = Number((product.rating * Math.log10(product.reviewCount + 10) * 2.5).toFixed(4));
  const popularityBoost = Number((product.popularityScore * 0.25).toFixed(4));
  const stockMultiplier = product.inStock ? 1.0 : 0.45;
  const compositeScore = Number(
    ((textScore * 12 + qualityScore + popularityBoost) * stockMultiplier).toFixed(4)
  );

  return {
    product,
    textRelevanceScore: textScore,
    compositeScore,
    breakdown: {
      textScore,
      qualityScore,
      popularityBoost,
      stockMultiplier,
    },
    matchedTokens,
    matchedFields,
  };
}

export function getProductComparator(
  sort: SortOption,
  hasQuery: boolean
): Comparator<RankedProductMatch> {
  switch (sort) {
    case "price_asc":
      return (a, b) => a.product.price - b.product.price || b.product.rating - a.product.rating;
    case "price_desc":
      return (a, b) => b.product.price - a.product.price || b.product.rating - a.product.rating;
    case "rating":
      return (a, b) =>
        b.product.rating - a.product.rating || b.product.reviewCount - a.product.reviewCount;
    case "newest":
      return (a, b) => Date.parse(b.product.createdAt) - Date.parse(a.product.createdAt);
    case "popularity":
      return (a, b) =>
        b.product.popularityScore - a.product.popularityScore ||
        b.product.rating - a.product.rating;
    case "relevance":
    default:
      if (!hasQuery) {
        return (a, b) =>
          b.product.popularityScore - a.product.popularityScore ||
          b.product.rating - a.product.rating;
      }
      return (a, b) =>
        b.compositeScore - a.compositeScore ||
        b.product.rating - a.product.rating;
  }
}

export function rankAndSortMatches(
  matches: readonly SearchMatch[],
  options: { sort?: SortOption; algorithm?: SortAlgorithm; hasQuery?: boolean } = {}
): RankingResult {
  const sort = options.sort ?? (options.hasQuery ? "relevance" : "popularity");
  const algorithm = options.algorithm ?? "merge";
  const hasQuery = Boolean(options.hasQuery);

  const ranked = matches.map((m) => computeCompositeRank(m, hasQuery));
  const comparator = getProductComparator(sort, hasQuery);
  const sorted = sortWithAlgorithm(ranked, comparator, algorithm);

  return {
    items: sorted.items,
    sortMetrics: sorted.metrics,
  };
}

function generateBenchmarkDataset(base: readonly ProductDTO[], size: number): ProductDTO[] {
  if (base.length === 0) return [];
  const dataset: ProductDTO[] = new Array(size);
  for (let i = 0; i < size; i++) {
    const src = base[i % base.length];
    // Deterministic pseudo-random INR price & rating spread for realistic sorting benchmarks.
    const priceJitter = ((i * 1951) % 35000) - 12000;
    const price = Math.max(1499, src.price + priceJitter);
    const rating = Number((3.2 + ((i * 19) % 18) * 0.1).toFixed(1));
    dataset[i] = {
      ...src,
      id: `${src.id}-bench-${i}`,
      sku: `${src.sku}-${i}`,
      price,
      rating: Math.min(5, rating),
      popularityScore: (src.popularityScore + i * 7) % 100,
    };
  }
  return dataset;
}

export function runDsaBenchmark(
  baseProducts: readonly ProductDTO[],
  requestedSize = 1000,
  sortCriterion: SortOption = "price_asc"
): DsaBenchmarkReport {
  const datasetSize = Math.min(20000, Math.max(50, Math.floor(requestedSize)));
  const dataset = generateBenchmarkDataset(baseProducts, datasetSize);

  const comparator: Comparator<ProductDTO> =
    sortCriterion === "price_desc"
      ? (a, b) => b.price - a.price
      : sortCriterion === "rating"
        ? (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount
        : sortCriterion === "popularity"
          ? (a, b) => b.popularityScore - a.popularityScore
          : sortCriterion === "newest"
            ? (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
            : (a, b) => a.price - b.price;

  const mergeRes = mergeSort(dataset, comparator);
  const quickRes = quickSort(dataset, comparator);

  const nativeCopy = [...dataset];
  const nativeStart = performance.now();
  nativeCopy.sort(comparator);
  const nativeSortMs = Number((performance.now() - nativeStart).toFixed(4));

  const k = 10;
  const heapTopK = getTopKProducts(dataset, k);
  const fullSortStart = performance.now();
  [...dataset].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, k);
  const fullSortTimeMs = Number((performance.now() - fullSortStart).toFixed(4));

  const priceSorted = mergeSort(dataset, (a, b) => a.price - b.price).items;
  const minPrice = 10000;
  const maxPrice = 75000;
  const binRes = binarySearchPriceRange(priceSorted, minPrice, maxPrice);

  const linearStart = performance.now();
  priceSorted.filter((p) => p.price >= minPrice && p.price <= maxPrice);
  const linearScanTimeMs = Number((performance.now() - linearStart).toFixed(4));

  return {
    datasetSize,
    sortCriterion,
    sorting: {
      mergeSort: mergeRes.metrics,
      quickSort: quickRes.metrics,
      nativeSortMs,
    },
    topKHeap: {
      k,
      heapTimeMs: heapTopK.meta.executionTimeMs,
      heapOperations: heapTopK.meta.heapOperations,
      fullSortTimeMs,
      timeComplexity: "O(N log K)",
    },
    priceRangeLookup: {
      minPrice,
      maxPrice,
      matchedCount: binRes.items.length,
      binarySearchTimeMs: binRes.meta.executionTimeMs,
      binarySearchComparisons: binRes.meta.comparisons,
      linearScanTimeMs,
      timeComplexity: "O(log N)",
    },
  };
}
