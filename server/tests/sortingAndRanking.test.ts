import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { createApp } from "../src/app.js";
import { SAMPLE_PRODUCTS } from "../src/data/sampleCatalog.js";
import { mergeSort, quickSort } from "../src/dsa/sorting.js";
import { BinaryHeap, getTopKProducts } from "../src/dsa/heap.js";
import {
  binarySearchExactPrice,
  binarySearchPriceRange,
} from "../src/dsa/binarySearch.js";
import { runDsaBenchmark } from "../src/dsa/rankingEngine.js";
import { resetMemoryCatalog } from "../src/services/catalogStore.js";

async function requestApp(app: ReturnType<typeof createApp>, method: string, url: string) {
  return new Promise<{ statusCode: number; body: Record<string, any> }>((resolve) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: "localhost" };
    req.push(null);

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...args: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const result = (origEnd as (...a: unknown[]) => ServerResponse)(chunk, ...args);
      socket.destroy();
      const raw = Buffer.concat(chunks).toString("utf8");
      resolve({
        statusCode: res.statusCode,
        body: raw ? (JSON.parse(raw) as Record<string, any>) : {},
      });
      return result;
    }) as typeof res.end;

    app(req, res);
  });
}

describe("Merge Sort & Quick Sort", () => {
  it("mergeSort performs stable O(N log N) sorting preserving tie order", () => {
    const items = [
      { id: "a", price: 300 },
      { id: "b", price: 100 },
      { id: "c", price: 300 },
      { id: "d", price: 200 },
      { id: "e", price: 300 },
    ];

    const res = mergeSort(items, (x, y) => x.price - y.price);
    assert.deepEqual(
      res.items.map((i) => i.id),
      ["b", "d", "a", "c", "e"]
    );
    assert.equal(res.metrics.algorithm, "merge");
    assert.equal(res.metrics.stable, true);
    assert.ok(res.metrics.comparisons > 0);
  });

  it("quickSort sorts ascending and handles pre-sorted / reverse-sorted inputs", () => {
    const reversed = [...SAMPLE_PRODUCTS].sort((a, b) => b.price - a.price);
    const res = quickSort(reversed, (a, b) => a.price - b.price);

    for (let i = 1; i < res.items.length; i++) {
      assert.ok(res.items[i - 1].price <= res.items[i].price);
    }
    assert.equal(res.metrics.algorithm, "quick");
    assert.equal(res.metrics.stable, false);
  });
});

describe("BinaryHeap & Top-K selection", () => {
  it("maintains min-heap invariant", () => {
    const heap = new BinaryHeap<number>((a, b) => a - b);
    for (const val of [9, 3, 7, 1, 5]) heap.push(val);
    assert.equal(heap.peek(), 1);
    assert.equal(heap.pop(), 1);
    assert.equal(heap.pop(), 3);
    assert.equal(heap.pop(), 5);
  });

  it("selects exact top K highest-rated products in O(N log K)", () => {
    const top5 = getTopKProducts(SAMPLE_PRODUCTS, 5);
    const expectedTop5 = [...SAMPLE_PRODUCTS]
      .sort(
        (a, b) =>
          b.rating - a.rating ||
          b.reviewCount - a.reviewCount ||
          b.popularityScore - a.popularityScore
      )
      .slice(0, 5);

    assert.equal(top5.meta.algorithm, "MinHeap");
    assert.deepEqual(
      top5.items.map((p) => p.id),
      expectedTop5.map((p) => p.id)
    );
  });
});

describe("Binary Search range & exact lookup", () => {
  it("finds price range bounds in O(log N) on sorted products", () => {
    const sorted = mergeSort(SAMPLE_PRODUCTS, (a, b) => a.price - b.price).items;
    const range = binarySearchPriceRange(sorted, 10000, 45000);

    const expected = sorted.filter((p) => p.price >= 10000 && p.price <= 45000);
    assert.deepEqual(
      range.items.map((p) => p.id),
      expected.map((p) => p.id)
    );
    assert.equal(range.meta.algorithm, "BinarySearch");
    assert.ok(range.meta.comparisons <= Math.ceil(Math.log2(sorted.length + 1)) * 2 + 2);
  });

  it("finds exact price match or returns -1 when absent", () => {
    const sorted = mergeSort(SAMPLE_PRODUCTS, (a, b) => a.price - b.price).items;
    const found = binarySearchExactPrice(sorted, 29990);
    assert.ok(found.product);
    assert.equal(found.product.price, 29990);

    const missing = binarySearchExactPrice(sorted, 123456);
    assert.equal(missing.product, null);
    assert.equal(missing.index, -1);
  });
});

describe("Ranking Engine & Phase 5 HTTP APIs", () => {
  const app = createApp();

  beforeEach(() => {
    resetMemoryCatalog();
  });

  it("generates DSA benchmark report comparing Merge Sort, Quick Sort, Heap, and Binary Search", () => {
    const report = runDsaBenchmark(SAMPLE_PRODUCTS, 400, "price_asc");
    assert.equal(report.datasetSize, 400);
    assert.equal(report.sorting.mergeSort.stable, true);
    assert.equal(report.sorting.quickSort.stable, false);
    assert.equal(report.topKHeap.k, 10);
    assert.ok(report.priceRangeLookup.binarySearchComparisons > 0);
  });

  it("supports algorithm=quick and returns sortMetrics on GET /api/products", async () => {
    const res = await requestApp(app, "GET", "/api/products?sort=price_asc&algorithm=quick");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.sortMetrics.algorithm, "quick");
    assert.equal(res.body.meta.sortMetrics.itemCount, SAMPLE_PRODUCTS.length);
  });

  it("returns composite ranking breakdown on GET /api/search", async () => {
    const res = await requestApp(app, "GET", "/api/search?q=phone&algorithm=merge");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.sortMetrics.algorithm, "merge");
    assert.equal(res.body.meta.sortMetrics.stable, true);

    const firstId = res.body.items[0].id as string;
    const rankInfo = res.body.relevanceById[firstId];
    assert.ok(rankInfo.compositeScore > 0);
    assert.ok(rankInfo.breakdown.qualityScore > 0);
  });

  it("serves GET /api/products/top-rated via MinHeap", async () => {
    const res = await requestApp(app, "GET", "/api/products/top-rated?k=3&category=Smartphones");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.algorithm, "MinHeap");
    assert.equal(res.body.items.length, 3);
    assert.ok(res.body.items.every((p: any) => p.category === "Smartphones"));
    assert.ok(res.body.items[0].rating >= res.body.items[1].rating);
  });

  it("serves GET /api/dsa/binary-search and GET /api/dsa/benchmark", async () => {
    const binRes = await requestApp(app, "GET", "/api/dsa/binary-search?min=10000&max=45000");
    assert.equal(binRes.statusCode, 200);
    assert.equal(binRes.body.meta.algorithm, "BinarySearch");
    assert.ok(binRes.body.items.length >= 5);
    assert.ok(binRes.body.items.every((p: any) => p.price >= 10000 && p.price <= 45000));

    const benchRes = await requestApp(app, "GET", "/api/dsa/benchmark?size=300&sort=rating");
    assert.equal(benchRes.statusCode, 200);
    assert.equal(benchRes.body.datasetSize, 300);
    assert.equal(benchRes.body.sortCriterion, "rating");
  });
});
