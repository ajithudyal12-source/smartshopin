import type { ProductDTO } from "../types/catalog.js";

export interface BinarySearchRangeResult {
  items: ProductDTO[];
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

/**
 * Returns the first index in a price-ascending array where item.price >= targetPrice.
 */
export function lowerBoundPrice(
  sortedAsc: readonly ProductDTO[],
  targetPrice: number
): { index: number; comparisons: number } {
  let low = 0;
  let high = sortedAsc.length;
  let comparisons = 0;

  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    comparisons += 1;
    if (sortedAsc[mid].price < targetPrice) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return { index: low, comparisons };
}

/**
 * Returns the first index in a price-ascending array where item.price > targetPrice.
 */
export function upperBoundPrice(
  sortedAsc: readonly ProductDTO[],
  targetPrice: number
): { index: number; comparisons: number } {
  let low = 0;
  let high = sortedAsc.length;
  let comparisons = 0;

  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    comparisons += 1;
    if (sortedAsc[mid].price <= targetPrice) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return { index: low, comparisons };
}

/**
 * Finds all products within [minPrice, maxPrice] in O(log N) boundary search time
 * on an already price-sorted array.
 */
export function binarySearchPriceRange(
  sortedAsc: readonly ProductDTO[],
  minPrice = 0,
  maxPrice = Number.POSITIVE_INFINITY
): BinarySearchRangeResult {
  const start = performance.now();
  const lowRes = lowerBoundPrice(sortedAsc, minPrice);
  const highRes = Number.isFinite(maxPrice)
    ? upperBoundPrice(sortedAsc, maxPrice)
    : { index: sortedAsc.length, comparisons: 0 };

  const lowIndex = lowRes.index;
  const highIndex = Math.max(lowIndex, highRes.index);

  return {
    items: sortedAsc.slice(lowIndex, highIndex),
    meta: {
      algorithm: "BinarySearch",
      totalSortedItems: sortedAsc.length,
      lowIndex,
      highIndex,
      comparisons: lowRes.comparisons + highRes.comparisons,
      executionTimeMs: Number((performance.now() - start).toFixed(4)),
      timeComplexity: "O(log N)",
    },
  };
}

/**
 * Searches for an exact price match in O(log N) time on a price-ascending array.
 */
export function binarySearchExactPrice(
  sortedAsc: readonly ProductDTO[],
  targetPrice: number
): { product: ProductDTO | null; index: number; comparisons: number } {
  let low = 0;
  let high = sortedAsc.length - 1;
  let comparisons = 0;

  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    comparisons += 1;
    const price = sortedAsc[mid].price;
    if (price === targetPrice) {
      return { product: sortedAsc[mid], index: mid, comparisons };
    }
    if (price < targetPrice) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return { product: null, index: -1, comparisons };
}
