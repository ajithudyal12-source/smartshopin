import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { createApp } from "../src/app.js";
import { SAMPLE_PRODUCTS } from "../src/data/sampleCatalog.js";
import {
  normalizePrefix,
  tokenize,
  tokenizeUnique,
  tokenizeWithFrequencies,
} from "../src/dsa/tokenizer.js";
import { AutocompleteTrie } from "../src/dsa/trie.js";
import { InvertedIndex } from "../src/dsa/invertedIndex.js";
import { SearchEngine } from "../src/dsa/searchEngine.js";
import { resetMemoryCatalog } from "../src/services/catalogStore.js";

async function requestApp(
  app: ReturnType<typeof createApp>,
  method: string,
  url: string,
  jsonBody?: unknown
) {
  return new Promise<{ statusCode: number; body: Record<string, any> }>((resolve) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: "localhost" };

    if (jsonBody !== undefined) {
      const payload = Buffer.from(JSON.stringify(jsonBody), "utf8");
      req.headers["content-type"] = "application/json";
      req.headers["content-length"] = String(payload.length);
      req.push(payload);
    }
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

describe("Tokenizer & Set utilities", () => {
  it("normalizes punctuation, strips stop words, and preserves short model tokens", () => {
    const tokens = tokenize("The Samsung Galaxy S25 with 5G & Apple M4!");
    assert.deepEqual(tokens, ["samsung", "galaxy", "s25", "5g", "apple", "m4"]);
  });

  it("deduplicates tokens with Set and tracks frequencies", () => {
    assert.deepEqual(tokenizeUnique("Phone samsung phone 5g"), ["phone", "samsung", "5g"]);
    const freqs = tokenizeWithFrequencies("Phone samsung phone");
    assert.equal(freqs.get("phone"), 2);
    assert.equal(freqs.get("samsung"), 1);
    assert.equal(normalizePrefix("  SamSung   GaL "), "samsung gal ");
  });
});

describe("AutocompleteTrie", () => {
  it("returns ranked deduplicated prefix suggestions in O(L + K)", () => {
    const trie = new AutocompleteTrie();
    trie.insert("Samsung", 140, "brand", "p1");
    trie.insert("Samsung", 150, "brand", "p2");
    trie.insert("Samsung Galaxy S25 Ultra Phone", 190, "product", "p1");
    trie.insert("Samsung Galaxy Buds3 Pro", 130, "product", "p2");
    trie.insert("Sony WH-1000XM5", 180, "product", "p3");

    const results = trie.searchPrefix("sam", 5);
    assert.equal(results.length, 3);
    assert.equal(results[0].term, "Samsung Galaxy S25 Ultra Phone");
    assert.equal(results[1].term, "Samsung");
    assert.equal(results[1].productCount, 2);
    assert.deepEqual(trie.searchPrefix("zzz", 5), []);
  });
});

describe("InvertedIndex", () => {
  it("intersects posting lists for multi-keyword AND queries and ranks title matches higher", () => {
    const index = new InvertedIndex();
    for (const product of SAMPLE_PRODUCTS) {
      index.indexProduct(product);
    }

    const res = index.search("Samsung phone", "AND");
    assert.deepEqual(res.tokens.sort(), ["phone", "samsung"]);
    assert.ok(res.matches.length >= 3);
    for (const match of res.matches) {
      assert.ok(match.matchedTokens.includes("samsung"));
      assert.ok(match.matchedTokens.includes("phone"));
    }
    // Name/brand Samsung phones should rank before accessories/earbuds mentioning phone in description.
    assert.ok(res.matches[0].productId.startsWith("prod-sam-"));
  });

  it("supports OR mode and clean document removal", () => {
    const index = new InvertedIndex();
    for (const product of SAMPLE_PRODUCTS) {
      index.indexProduct(product);
    }

    const beforeSize = index.getPostingListSize("nintendo");
    assert.equal(beforeSize, 1);

    index.removeProduct("prod-nin-switch-oled");
    assert.equal(index.getPostingListSize("nintendo"), 0);

    const orResult = index.search("Samsung Apple", "OR");
    assert.ok(orResult.matches.length > 6);
  });
});

describe("SearchEngine & Phase 4 HTTP Search APIs", () => {
  const app = createApp();

  beforeEach(() => {
    resetMemoryCatalog();
  });

  it("performs O(1) Hash Map lookups and exposes stats", () => {
    const engine = new SearchEngine();
    engine.rebuild(SAMPLE_PRODUCTS);

    const product = engine.getById("prod-sam-s25-ultra");
    assert.ok(product);
    assert.equal(product.sku, "SAM-S25U-512");
    assert.equal(engine.getBySlug(product.slug)?.id, product.id);
    assert.equal(engine.getBySku("sam-s25u-512")?.id, product.id);

    const stats = engine.getStats();
    assert.equal(stats.hashMapSize, SAMPLE_PRODUCTS.length);
    assert.ok(stats.trie.nodeCount > 50);
    assert.ok(stats.invertedIndex.uniqueTokens > 50);
  });

  it("serves GET /api/search/autocomplete via Trie", async () => {
    const res = await requestApp(app, "GET", "/api/search/autocomplete?q=gal&limit=5");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.algorithm, "Trie");
    assert.ok(res.body.suggestions.length >= 2);
    assert.ok(
      res.body.suggestions.some((s: any) => s.term.toLowerCase().includes("galaxy"))
    );
  });

  it("serves GET /api/search with Inverted Index trace, relevance scores, and filters", async () => {
    const res = await requestApp(
      app,
      "GET",
      "/api/search?q=wireless+headphones&minPrice=25000&maxPrice=40000"
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.trace.scannedVia, "inverted-index");
    assert.ok(res.body.trace.tokens.includes("wireless"));
    assert.ok(res.body.trace.tokens.includes("headphones"));
    assert.ok(res.body.items.length >= 2);
    for (const item of res.body.items) {
      assert.ok(item.price >= 25000 && item.price <= 40000);
      assert.ok(res.body.relevanceById[item.id].score > 0);
    }
  });

  it("attaches searchTrace to GET /api/products?q=...", async () => {
    const res = await requestApp(app, "GET", "/api/products?q=samsung+phone");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.searchTrace.scannedVia, "inverted-index");
    assert.equal(res.body.items.length, 3);
  });

  it("keeps Trie and Inverted Index synced when products are created, updated, or deleted", async () => {
    const created = await requestApp(app, "POST", "/api/products", {
      sku: "ZEP-900",
      name: "Zephyr Quantum Keyboard",
      brand: "Zephyr",
      category: "Accessories",
      description: "Custom mechanical keyboard for search sync testing.",
      price: 199,
      stock: 5,
      tags: ["zephyr", "quantum"],
    });
    assert.equal(created.statusCode, 201);

    const autoBefore = await requestApp(app, "GET", "/api/search/autocomplete?q=zeph");
    assert.ok(autoBefore.body.suggestions.some((s: any) => s.term === "Zephyr"));

    const searchBefore = await requestApp(app, "GET", "/api/search?q=zephyr+quantum");
    assert.equal(searchBefore.body.items.length, 1);

    const delRes = await requestApp(app, "DELETE", `/api/products/${created.body.id}`);
    assert.equal(delRes.statusCode, 200);

    const searchAfter = await requestApp(app, "GET", "/api/search?q=zephyr+quantum");
    assert.equal(searchAfter.body.items.length, 0);
  });

  it("exposes GET /api/search/stats", async () => {
    const res = await requestApp(app, "GET", "/api/search/stats");
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.hashMapSize, SAMPLE_PRODUCTS.length);
    assert.ok(res.body.invertedIndex.uniqueTokens > 0);
    assert.ok(res.body.trie.terminalEntries > 0);
  });
});
