import type { ProductDTO } from "../types/catalog.js";
import type { Comparator } from "./sorting.js";

/**
 * Generic Binary Heap parameterized by a min-order comparator (compare(a, b) < 0 means a is at top).
 */
export class BinaryHeap<T> {
  private data: T[] = [];
  private operations = 0;

  constructor(private readonly compare: Comparator<T>) {}

  get size(): number {
    return this.data.length;
  }

  get operationCount(): number {
    return this.operations;
  }

  peek(): T | undefined {
    return this.data[0];
  }

  push(item: T): void {
    this.data.push(item);
    this.siftUp(this.data.length - 1);
  }

  pop(): T | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  replaceTop(item: T): void {
    if (this.data.length === 0) {
      this.push(item);
      return;
    }
    this.data[0] = item;
    this.siftDown(0);
  }

  toArray(): T[] {
    return [...this.data];
  }

  private siftUp(idx: number): void {
    let current = idx;
    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      this.operations += 1;
      if (this.compare(this.data[current], this.data[parent]) < 0) {
        this.swap(current, parent);
        current = parent;
      } else {
        break;
      }
    }
  }

  private siftDown(idx: number): void {
    let current = idx;
    const length = this.data.length;

    while (true) {
      const left = 2 * current + 1;
      const right = 2 * current + 2;
      let smallest = current;

      if (left < length) {
        this.operations += 1;
        if (this.compare(this.data[left], this.data[smallest]) < 0) {
          smallest = left;
        }
      }

      if (right < length) {
        this.operations += 1;
        if (this.compare(this.data[right], this.data[smallest]) < 0) {
          smallest = right;
        }
      }

      if (smallest === current) break;
      this.swap(current, smallest);
      current = smallest;
    }
  }

  private swap(i: number, j: number): void {
    const tmp = this.data[i];
    this.data[i] = this.data[j];
    this.data[j] = tmp;
    this.operations += 1;
  }
}

export interface TopKResult {
  items: ProductDTO[];
  meta: {
    algorithm: "MinHeap";
    k: number;
    totalScanned: number;
    heapOperations: number;
    executionTimeMs: number;
    timeComplexity: string;
  };
}

function compareRatingQuality(a: ProductDTO, b: ProductDTO): number {
  return (
    a.rating - b.rating ||
    a.reviewCount - b.reviewCount ||
    a.popularityScore - b.popularityScore
  );
}

/**
 * Selects top K highest-rated products in O(N log K) time using a bounded Min-Heap of size K.
 */
export function getTopKProducts(products: readonly ProductDTO[], k: number): TopKResult {
  const start = performance.now();
  const limit = Math.max(0, Math.floor(k));

  if (limit === 0 || products.length === 0) {
    return {
      items: [],
      meta: {
        algorithm: "MinHeap",
        k: limit,
        totalScanned: products.length,
        heapOperations: 0,
        executionTimeMs: Number((performance.now() - start).toFixed(4)),
        timeComplexity: "O(N log K)",
      },
    };
  }

  const minHeap = new BinaryHeap<ProductDTO>(compareRatingQuality);
  for (const product of products) {
    if (minHeap.size < limit) {
      minHeap.push(product);
    } else {
      const weakestTop = minHeap.peek()!;
      if (compareRatingQuality(product, weakestTop) > 0) {
        minHeap.replaceTop(product);
      }
    }
  }

  // Extract in ascending order and reverse so top-rated product is first.
  const ordered: ProductDTO[] = [];
  while (minHeap.size > 0) {
    ordered.push(minHeap.pop()!);
  }
  ordered.reverse();

  return {
    items: ordered,
    meta: {
      algorithm: "MinHeap",
      k: limit,
      totalScanned: products.length,
      heapOperations: minHeap.operationCount,
      executionTimeMs: Number((performance.now() - start).toFixed(4)),
      timeComplexity: "O(N log K)",
    },
  };
}
