import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { createApp } from "../src/app.js";
import { SAMPLE_PRODUCTS } from "../src/data/sampleCatalog.js";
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

describe("Sample catalog dataset integrity", () => {
  it("contains rich products with unique IDs, SKUs, slugs, and mixed stock", () => {
    assert.ok(SAMPLE_PRODUCTS.length >= 20);
    const ids = new Set(SAMPLE_PRODUCTS.map((p) => p.id));
    const skus = new Set(SAMPLE_PRODUCTS.map((p) => p.sku));
    const slugs = new Set(SAMPLE_PRODUCTS.map((p) => p.slug));

    assert.equal(ids.size, SAMPLE_PRODUCTS.length);
    assert.equal(skus.size, SAMPLE_PRODUCTS.length);
    assert.equal(slugs.size, SAMPLE_PRODUCTS.length);
    assert.ok(SAMPLE_PRODUCTS.some((p) => !p.inStock));
    assert.ok(SAMPLE_PRODUCTS.some((p) => p.inStock));
  });
});

describe("Phase 3 Backend REST APIs", () => {
  const app = createApp();

  beforeEach(() => {
    resetMemoryCatalog();
  });

  it("lists paginated products and supports filtering + sorting", async () => {
    const res = await requestApp(
      app,
      "GET",
      "/api/products?q=samsung+phone&inStock=true&sort=price_asc&page=1&limit=2"
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.source, "memory");
    assert.equal(res.body.pagination.total, 3);
    assert.equal(res.body.pagination.totalPages, 2);
    assert.equal(res.body.pagination.hasNext, true);
    assert.equal(res.body.items.length, 2);
    assert.ok(res.body.items[0].price <= res.body.items[1].price);
    assert.ok(
      res.body.items.every(
        (p: any) => p.brand === "Samsung" && p.inStock === true
      )
    );
  });

  it("filters by price range, category, and minimum rating", async () => {
    const res = await requestApp(
      app,
      "GET",
      "/api/products?category=Audio&minPrice=15000&maxPrice=35000&minRating=4.5&sort=rating"
    );

    assert.equal(res.statusCode, 200);
    assert.ok(res.body.items.length >= 2);
    for (const item of res.body.items) {
      assert.equal(item.category, "Audio");
      assert.ok(item.price >= 15000 && item.price <= 35000);
      assert.ok(item.rating >= 4.5);
    }
  });

  it("returns 400 for invalid query parameters", async () => {
    const badSort = await requestApp(app, "GET", "/api/products?sort=invalid");
    assert.equal(badSort.statusCode, 400);

    const badPrice = await requestApp(app, "GET", "/api/products?minPrice=abc");
    assert.equal(badPrice.statusCode, 400);
  });

  it("fetches single product details by id or slug and returns 404 when missing", async () => {
    const byId = await requestApp(app, "GET", "/api/products/prod-sam-s25-ultra");
    assert.equal(byId.statusCode, 200);
    assert.equal(byId.body.sku, "SAM-S25U-512");

    const bySlug = await requestApp(app, "GET", "/api/products/sony-wh-1000xm5-wireless-anc-headphones");
    assert.equal(bySlug.statusCode, 200);
    assert.equal(bySlug.body.brand, "Sony");

    const missing = await requestApp(app, "GET", "/api/products/does-not-exist");
    assert.equal(missing.statusCode, 404);
  });

  it("compares products side-by-side and aligns specification keys", async () => {
    const res = await requestApp(
      app,
      "GET",
      "/api/products/compare?ids=prod-sam-s25-ultra,prod-app-ip16-pro,unknown-id"
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.products.length, 2);
    assert.deepEqual(res.body.missingIds, ["unknown-id"]);
    assert.ok(res.body.specKeys.includes("Display"));
    assert.ok(res.body.specKeys.includes("Camera"));

    const empty = await requestApp(app, "GET", "/api/products/compare");
    assert.equal(empty.statusCode, 400);
  });

  it("supports POST, PATCH, and DELETE product CRUD lifecycle", async () => {
    const createRes = await requestApp(app, "POST", "/api/products", {
      sku: "TES-100",
      name: "Test Mechanical Keypad",
      brand: "Logitech",
      category: "Accessories",
      description: "Programmable macro keypad for developers.",
      price: 79,
      stock: 10,
      tags: ["keypad", "macro"],
      specifications: { Switches: "Brown" },
    });

    assert.equal(createRes.statusCode, 201);
    assert.equal(createRes.body.inStock, true);
    const createdId = createRes.body.id as string;

    const patchRes = await requestApp(app, "PATCH", `/api/products/${createdId}`, {
      stock: 0,
      price: 69,
    });
    assert.equal(patchRes.statusCode, 200);
    assert.equal(patchRes.body.inStock, false);
    assert.equal(patchRes.body.price, 69);

    const deleteRes = await requestApp(app, "DELETE", `/api/products/${createdId}`);
    assert.equal(deleteRes.statusCode, 200);
    assert.equal(deleteRes.body.deleted, true);

    const verifyGone = await requestApp(app, "GET", `/api/products/${createdId}`);
    assert.equal(verifyGone.statusCode, 404);
  });

  it("rejects invalid create payloads and duplicate SKUs", async () => {
    const invalidRes = await requestApp(app, "POST", "/api/products", {
      name: "Missing Fields",
    });
    assert.equal(invalidRes.statusCode, 400);

    const dupRes = await requestApp(app, "POST", "/api/products", {
      sku: "SAM-S25U-512",
      name: "Duplicate SKU Product",
      brand: "Samsung",
      category: "Smartphones",
      description: "Should conflict with existing SKU.",
      price: 500,
      stock: 5,
    });
    assert.equal(dupRes.statusCode, 409);
  });

  it("lists categories and brands with accurate product counts and supports seed reset", async () => {
    const categoriesRes = await requestApp(app, "GET", "/api/categories");
    assert.equal(categoriesRes.statusCode, 200);
    assert.equal(categoriesRes.body.total, 14);
    const smartphones = categoriesRes.body.items.find((c: any) => c.slug === "smartphones");
    assert.equal(smartphones.productCount, 6);
    const televisions = categoriesRes.body.items.find((c: any) => c.slug === "televisions");
    assert.equal(televisions.productCount, 4);
    const shoes = categoriesRes.body.items.find((c: any) => c.slug === "shoes");
    assert.equal(shoes.productCount, 5);
    const clothing = categoriesRes.body.items.find((c: any) => c.slug === "clothing");
    assert.equal(clothing.productCount, 4);

    const brandsRes = await requestApp(app, "GET", "/api/brands");
    assert.equal(brandsRes.statusCode, 200);
    assert.equal(brandsRes.body.total, 26);
    const samsung = brandsRes.body.items.find((b: any) => b.slug === "samsung");
    assert.equal(samsung.productCount, 7);

    const seedRes = await requestApp(app, "POST", "/api/catalog/seed");
    assert.equal(seedRes.statusCode, 200);
    assert.equal(seedRes.body.source, "memory");
    assert.equal(seedRes.body.productsCount, SAMPLE_PRODUCTS.length);
  });

  it("returns 404 JSON for unknown API routes", async () => {
    const res = await requestApp(app, "GET", "/api/nonexistent");
    assert.equal(res.statusCode, 404);
    assert.ok(typeof res.body.error === "string");
  });
});
