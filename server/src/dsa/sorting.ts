export type SortAlgorithm = "merge" | "quick";

export interface SortMetrics {
  algorithm: SortAlgorithm | "native";
  itemCount: number;
  comparisons: number;
  writes: number;
  executionTimeMs: number;
  timeComplexity: string;
  stable: boolean;
}

export interface InstrumentedSortResult<T> {
  items: T[];
  metrics: SortMetrics;
}

export type Comparator<T> = (a: T, b: T) => number;

/**
 * Stable Merge Sort: O(N log N) worst-case time, O(N) auxiliary space.
 * Preserves relative order of elements with equal keys.
 */
export function mergeSort<T>(
  input: readonly T[],
  compare: Comparator<T>
): InstrumentedSortResult<T> {
  const start = performance.now();
  let comparisons = 0;
  let writes = 0;

  if (input.length <= 1) {
    return {
      items: [...input],
      metrics: {
        algorithm: "merge",
        itemCount: input.length,
        comparisons: 0,
        writes: 0,
        executionTimeMs: Number((performance.now() - start).toFixed(4)),
        timeComplexity: "O(N log N)",
        stable: true,
      },
    };
  }

  function merge(left: T[], right: T[]): T[] {
    const merged: T[] = new Array(left.length + right.length);
    let i = 0;
    let j = 0;
    let k = 0;

    while (i < left.length && j < right.length) {
      comparisons += 1;
      // <= preserves stability by preferring left item on ties.
      if (compare(left[i], right[j]) <= 0) {
        merged[k++] = left[i++];
      } else {
        merged[k++] = right[j++];
      }
      writes += 1;
    }

    while (i < left.length) {
      merged[k++] = left[i++];
      writes += 1;
    }
    while (j < right.length) {
      merged[k++] = right[j++];
      writes += 1;
    }
    return merged;
  }

  function sortRecursive(arr: T[]): T[] {
    if (arr.length <= 1) return arr;
    const mid = Math.floor(arr.length / 2);
    const left = sortRecursive(arr.slice(0, mid));
    const right = sortRecursive(arr.slice(mid));
    return merge(left, right);
  }

  const items = sortRecursive([...input]);
  return {
    items,
    metrics: {
      algorithm: "merge",
      itemCount: input.length,
      comparisons,
      writes,
      executionTimeMs: Number((performance.now() - start).toFixed(4)),
      timeComplexity: "O(N log N)",
      stable: true,
    },
  };
}

/**
 * In-place Quick Sort with median-of-three pivot selection:
 * O(N log N) average time, O(log N) stack space, non-stable.
 */
export function quickSort<T>(
  input: readonly T[],
  compare: Comparator<T>
): InstrumentedSortResult<T> {
  const start = performance.now();
  const arr = [...input];
  let comparisons = 0;
  let writes = 0;

  function swap(i: number, j: number): void {
    if (i === j) return;
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
    writes += 2;
  }

  function medianOfThree(low: number, high: number): number {
    const mid = low + Math.floor((high - low) / 2);
    comparisons += 1;
    if (compare(arr[mid], arr[low]) < 0) swap(low, mid);
    comparisons += 1;
    if (compare(arr[high], arr[low]) < 0) swap(low, high);
    comparisons += 1;
    if (compare(arr[high], arr[mid]) < 0) swap(mid, high);
    return mid;
  }

  function partition(low: number, high: number): number {
    const pivotIndex = medianOfThree(low, high);
    swap(pivotIndex, high);
    const pivot = arr[high];
    let storeIndex = low;

    for (let j = low; j < high; j++) {
      comparisons += 1;
      if (compare(arr[j], pivot) <= 0) {
        swap(storeIndex, j);
        storeIndex += 1;
      }
    }
    swap(storeIndex, high);
    return storeIndex;
  }

  function sortRange(low: number, high: number): void {
    while (low < high) {
      const p = partition(low, high);
      // Recurse on smaller partition first to keep stack depth O(log N).
      if (p - low < high - p) {
        sortRange(low, p - 1);
        low = p + 1;
      } else {
        sortRange(p + 1, high);
        high = p - 1;
      }
    }
  }

  if (arr.length > 1) {
    sortRange(0, arr.length - 1);
  }

  return {
    items: arr,
    metrics: {
      algorithm: "quick",
      itemCount: input.length,
      comparisons,
      writes,
      executionTimeMs: Number((performance.now() - start).toFixed(4)),
      timeComplexity: "O(N log N) avg",
      stable: false,
    },
  };
}

export function sortWithAlgorithm<T>(
  input: readonly T[],
  compare: Comparator<T>,
  algorithm: SortAlgorithm = "merge"
): InstrumentedSortResult<T> {
  return algorithm === "quick" ? quickSort(input, compare) : mergeSort(input, compare);
}
