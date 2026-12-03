import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { createApp } from "../src/app.js";
import { LRUCache } from "../src/dsa/lruCache.js";
import { resetMemoryUsers } from "../src/services/authService.js";
import { queryCache } from "../src/services/cacheService.js";
import { resetMemoryCatalog } from "../src/services/catalogStore.js";

async function requestApp(
  app: ReturnType<typeof createApp>,
  method: string,
  url: string,
  options: { body?: unknown; headers?: Record<string, string> } = {}
) {
  return new Promise<{ statusCode: number; body: Record<string, any> }>((resolve) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: "localhost", ...(options.headers ?? {}) };

    if (options.body !== undefined) {
      const payload = Buffer.from(JSON.stringify(options.body), "utf8");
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

describe("O(1) LRUCache", () => {
  it("evicts least recently used entry when capacity is exceeded", () => {
    const cache = new LRUCache<string, number>(2, 60_000);
    cache.set("a", 1);
    cache.set("b", 2);

    // Access "a" so "b" becomes least recently used.
    assert.equal(cache.get("a"), 1);

    cache.set("c", 3);
    assert.equal(cache.get("b"), undefined);
    assert.equal(cache.get("a"), 1);
    assert.equal(cache.get("c"), 3);

    const stats = cache.getStats();
    assert.equal(stats.evictions, 1);
    assert.equal(stats.hits, 3);
    assert.equal(stats.misses, 1);
  });

  it("expires entries after TTL elapses", async () => {
    const cache = new LRUCache<string, string>(5, 25);
    cache.set("temp", "value", 15);
    assert.equal(cache.get("temp"), "value");

    await new Promise((r) => setTimeout(r, 30));
    assert.equal(cache.get("temp"), undefined);
  });
});

describe("Query cache & invalidation", () => {
  const app = createApp();

  beforeEach(async () => {
    resetMemoryCatalog();
    await queryCache.invalidateAll();
  });

  it("caches repeated search queries and invalidates on product mutation", async () => {
    const first = await requestApp(app, "GET", "/api/search?q=samsung+phone");
    assert.equal(first.statusCode, 200);
    assert.equal(first.body.meta.cacheHit, false);

    const second = await requestApp(app, "GET", "/api/search?q=samsung+phone");
    assert.equal(second.statusCode, 200);
    assert.equal(second.body.meta.cacheHit, true);
    assert.equal(second.body.meta.cacheBackend, "lru-memory");

    // Creating a product should invalidate cached query results.
    const created = await requestApp(app, "POST", "/api/products", {
      body: {
        sku: "SAM-CACHE-1",
        name: "Samsung Cache Test Phone",
        brand: "Samsung",
        category: "Smartphones",
        description: "Test phone for cache invalidation.",
        price: 599,
        stock: 4,
        tags: ["samsung", "phone"],
      },
    });
    assert.equal(created.statusCode, 201);

    const afterMutation = await requestApp(app, "GET", "/api/search?q=samsung+phone");
    assert.equal(afterMutation.statusCode, 200);
    assert.equal(afterMutation.body.meta.cacheHit, false);
    assert.equal(afterMutation.body.pagination.total, 4);
  });

  it("exposes GET /api/cache/stats and POST /api/cache/clear", async () => {
    await requestApp(app, "GET", "/api/search?q=laptop");
    const statsRes = await requestApp(app, "GET", "/api/cache/stats");
    assert.equal(statsRes.statusCode, 200);
    assert.equal(statsRes.body.backend, "lru-memory");
    assert.ok(statsRes.body.lru.size >= 1);

    const clearRes = await requestApp(app, "POST", "/api/cache/clear");
    assert.equal(clearRes.statusCode, 200);
    assert.equal(clearRes.body.cleared, true);
    assert.equal(clearRes.body.stats.lru.size, 0);
  });
});

describe("Authentication & Wishlist APIs", () => {
  const app = createApp();

  beforeEach(() => {
    resetMemoryCatalog();
    resetMemoryUsers();
  });

  it("registers, logs in, verifies JWT on /me, and manages wishlist", async () => {
    const reg = await requestApp(app, "POST", "/api/auth/register", {
      body: {
        name: "Alex Rivera",
        email: "Alex@Example.com",
        password: "secret-password",
      },
    });
    assert.equal(reg.statusCode, 201);
    assert.equal(reg.body.user.email, "alex@example.com");
    assert.ok(typeof reg.body.token === "string");

    // Duplicate email rejected
    const dup = await requestApp(app, "POST", "/api/auth/register", {
      body: {
        name: "Alex 2",
        email: "alex@example.com",
        password: "secret-password",
      },
    });
    assert.equal(dup.statusCode, 409);

    // Wrong password rejected
    const badLogin = await requestApp(app, "POST", "/api/auth/login", {
      body: { email: "alex@example.com", password: "wrong-password" },
    });
    assert.equal(badLogin.statusCode, 401);

    // Valid login succeeds
    const login = await requestApp(app, "POST", "/api/auth/login", {
      body: { email: "alex@example.com", password: "secret-password" },
    });
    assert.equal(login.statusCode, 200);
    const token = login.body.token as string;

    // Missing or tampered token rejected
    const unauth = await requestApp(app, "GET", "/api/auth/me");
    assert.equal(unauth.statusCode, 401);

    const tampered = await requestApp(app, "GET", "/api/auth/me", {
      headers: { authorization: `Bearer ${token}tampered` },
    });
    assert.equal(tampered.statusCode, 401);

    // Valid token returns user profile
    const me = await requestApp(app, "GET", "/api/auth/me", {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(me.statusCode, 200);
    assert.equal(me.body.user.name, "Alex Rivera");

    // Toggle wishlist add & remove
    const saveRes = await requestApp(
      app,
      "POST",
      "/api/auth/wishlist/prod-sam-s25-ultra",
      { headers: { authorization: `Bearer ${token}` } }
    );
    assert.equal(saveRes.statusCode, 200);
    assert.equal(saveRes.body.saved, true);

    const listRes = await requestApp(app, "GET", "/api/auth/wishlist", {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.body.items.length, 1);

    const removeRes = await requestApp(
      app,
      "POST",
      "/api/auth/wishlist/prod-sam-s25-ultra",
      { headers: { authorization: `Bearer ${token}` } }
    );
    assert.equal(removeRes.statusCode, 200);
    assert.equal(removeRes.body.saved, false);
  });
});
