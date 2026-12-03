import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ProductModel,
  ProductSchema,
  CategoryModel,
  CategorySchema,
  BrandModel,
  BrandSchema,
  UserModel,
  UserSchema,
} from "../src/models/index.js";
import { connectDatabase, getDatabaseStatus, isConfiguredMongoUri } from "../src/config/db.js";

describe("Database configuration helpers", () => {
  it("rejects empty and placeholder MongoDB URIs", () => {
    assert.equal(isConfiguredMongoUri(undefined), false);
    assert.equal(isConfiguredMongoUri(""), false);
    assert.equal(
      isConfiguredMongoUri("mongodb+srv://<username>:<password>@<cluster>.mongodb.net/shopsmart"),
      false
    );
    assert.equal(
      isConfiguredMongoUri("mongodb+srv://dev:secret@cluster0.example.mongodb.net/shopsmart"),
      true
    );
  });

  it("returns unconfigured status when connectDatabase is called without URI", async () => {
    const prevUri = process.env.MONGODB_URI;
    delete process.env.MONGODB_URI;

    try {
      const status = await connectDatabase(undefined);
      assert.equal(status.connected, false);
      assert.equal(status.mode, "unconfigured");

      const current = getDatabaseStatus();
      assert.equal(current.connected, false);
      assert.equal(current.mode, "unconfigured");
    } finally {
      if (prevUri !== undefined) {
        process.env.MONGODB_URI = prevUri;
      }
    }
  });
});

describe("ProductModel schema validation and indexes", () => {
  it("validates a well-formed product and syncs inStock & tags", async () => {
    const product = new ProductModel({
      sku: "sam-s25-256",
      name: "Samsung Galaxy S25",
      slug: "samsung-galaxy-s25",
      brand: "Samsung",
      category: "Smartphones",
      description: "Flagship Android smartphone with AMOLED display.",
      price: 899,
      stock: 15,
      tags: ["  Phone ", "Samsung", "phone", "5G"],
      specifications: { Display: "6.2-inch AMOLED", Storage: "256GB" },
    });

    await product.validate();
    assert.equal(product.sku, "SAM-S25-256");
    assert.equal(product.inStock, true);
    assert.deepEqual(product.tags, ["phone", "samsung", "5g"]);
    assert.equal(product.specifications.get("Storage"), "256GB");
  });

  it("sets inStock to false when stock is 0", async () => {
    const product = new ProductModel({
      sku: "APP-IP16",
      name: "iPhone 16",
      slug: "iphone-16",
      brand: "Apple",
      category: "Smartphones",
      description: "Latest Apple smartphone.",
      price: 999,
      stock: 0,
    });

    await product.validate();
    assert.equal(product.inStock, false);
  });

  it("rejects negative price and out-of-range ratings", () => {
    const invalid = new ProductModel({
      sku: "BAD-1",
      name: "Invalid Product",
      slug: "invalid-product",
      brand: "Test",
      category: "Electronics",
      description: "Invalid test item",
      price: -10,
      rating: 6,
      stock: 1,
    });

    const err = invalid.validateSync();
    assert.ok(err);
    assert.ok(err.errors.price);
    assert.ok(err.errors.rating);
  });

  it("defines expected search, filter, sort, and text indexes", () => {
    const indexes = ProductSchema.indexes();
    const hasIndex = (keys: Record<string, unknown>) =>
      indexes.some(([fields]) => JSON.stringify(fields) === JSON.stringify(keys));

    assert.ok(hasIndex({ sku: 1 }));
    assert.ok(hasIndex({ slug: 1 }));
    assert.ok(hasIndex({ category: 1, brand: 1, price: 1 }));
    assert.ok(hasIndex({ price: 1 }));
    assert.ok(hasIndex({ rating: -1, reviewCount: -1 }));
    assert.ok(hasIndex({ popularityScore: -1 }));
    assert.ok(hasIndex({ createdAt: -1 }));
    assert.ok(
      hasIndex({ name: "text", brand: "text", description: "text", tags: "text" })
    );
  });
});

describe("Category, Brand, and User schemas", () => {
  it("validates CategoryModel and defines unique slug/name indexes", () => {
    const cat = new CategoryModel({ name: "Smartphones", slug: "Smartphones" });
    assert.equal(cat.validateSync(), undefined);
    assert.equal(cat.slug, "smartphones");

    const indexes = CategorySchema.indexes();
    assert.ok(indexes.some(([fields, opts]) => fields.slug === 1 && opts.unique === true));
    assert.ok(indexes.some(([fields, opts]) => fields.name === 1 && opts.unique === true));
  });

  it("validates BrandModel and defines unique slug/name indexes", () => {
    const brand = new BrandModel({ name: "Samsung", slug: "SAMSUNG", country: "South Korea" });
    assert.equal(brand.validateSync(), undefined);
    assert.equal(brand.slug, "samsung");

    const indexes = BrandSchema.indexes();
    assert.ok(indexes.some(([fields, opts]) => fields.slug === 1 && opts.unique === true));
    assert.ok(indexes.some(([fields, opts]) => fields.name === 1 && opts.unique === true));
  });

  it("validates UserModel email format and unique email index", () => {
    const validUser = new UserModel({
      name: "Alice",
      email: "Alice@Example.com",
      passwordHash: "hashed-password",
    });
    assert.equal(validUser.validateSync(), undefined);
    assert.equal(validUser.email, "alice@example.com");
    assert.equal(validUser.role, "customer");

    const invalidUser = new UserModel({
      name: "Bob",
      email: "not-an-email",
      passwordHash: "hashed-password",
    });
    const err = invalidUser.validateSync();
    assert.ok(err?.errors.email);

    const indexes = UserSchema.indexes();
    assert.ok(indexes.some(([fields, opts]) => fields.email === 1 && opts.unique === true));
  });
});
