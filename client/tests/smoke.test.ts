import { describe, it, expect } from "vitest";

describe("ShopSmart client smoke test", () => {
  it("confirms test environment is operational", () => {
    expect("ShopSmart".toLowerCase()).toBe("shopsmart");
  });
});
