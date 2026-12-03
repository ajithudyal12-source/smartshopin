import { describe, it, expect } from "vitest";
import { MAX_COMPARE_ITEMS, toggleCompareId } from "../src/utils/compare.ts";
import { formatINR } from "../src/utils/currency.ts";
import {
  buildActiveFilterChips,
  getPaginationRange,
} from "../src/utils/pagination.ts";

describe("Compare list state helper", () => {
  it("adds and removes product IDs up to MAX_COMPARE_ITEMS", () => {
    let ids: string[] = [];
    ids = toggleCompareId(ids, "p1");
    ids = toggleCompareId(ids, "p2");
    ids = toggleCompareId(ids, "p3");
    ids = toggleCompareId(ids, "p4");
    expect(ids).toEqual(["p1", "p2", "p3", "p4"]);

    const capped = toggleCompareId(ids, "p5");
    expect(capped.length).toBe(MAX_COMPARE_ITEMS);

    const removed = toggleCompareId(capped, "p2");
    expect(removed).toEqual(["p1", "p3", "p4"]);
  });
});

describe("Pagination range helper", () => {
  it("returns all pages when totalPages <= 7", () => {
    expect(getPaginationRange(1, 1)).toEqual([1]);
    expect(getPaginationRange(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("inserts ellipses around current page for larger ranges", () => {
    expect(getPaginationRange(1, 10)).toEqual([1, 2, "ellipsis", 10]);
    expect(getPaginationRange(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
    expect(getPaginationRange(10, 10)).toEqual([1, "ellipsis", 9, 10]);
  });
});

describe("INR currency & active filter chips helpers", () => {
  it("formats prices in Indian Rupees with Indian numbering system", () => {
    expect(formatINR(129999)).toBe("₹1,29,999");
    expect(formatINR(13999)).toBe("₹13,999");
  });

  it("builds human-readable INR chips for active filters", () => {
    const chips = buildActiveFilterChips({
      q: "Samsung phone",
      category: "Smartphones",
      brand: "Samsung",
      availability: "in_stock",
      minPrice: "15000",
      maxPrice: "60000",
      minRating: "4.5",
    });

    expect(chips.map((c) => c.key)).toEqual([
      "q",
      "category",
      "brand",
      "availability",
      "price",
      "minRating",
    ]);
    expect(chips[4].label).toBe("Price: ₹15,000 – ₹60,000");
  });
});
