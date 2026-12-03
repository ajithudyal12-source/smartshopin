export type PageToken = number | "ellipsis";

/**
 * Generates compact page number tokens with ellipses for multi-page navigation.
 */
export function getPaginationRange(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 1) return [1];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const tokens: PageToken[] = [1];
  const leftSibling = Math.max(2, currentPage - 1);
  const rightSibling = Math.min(totalPages - 1, currentPage + 1);

  if (leftSibling > 2) {
    tokens.push("ellipsis");
  }

  for (let page = leftSibling; page <= rightSibling; page++) {
    tokens.push(page);
  }

  if (rightSibling < totalPages - 1) {
    tokens.push("ellipsis");
  }

  tokens.push(totalPages);
  return tokens;
}

export interface CatalogFilterState {
  q: string;
  category: string;
  brand: string;
  availability: "all" | "in_stock" | "out_of_stock";
  minPrice: string;
  maxPrice: string;
  minRating: string;
}

export interface FilterChip {
  key: keyof CatalogFilterState | "price";
  label: string;
}

export function buildActiveFilterChips(filters: CatalogFilterState): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.q.trim()) chips.push({ key: "q", label: `Search: "${filters.q.trim()}"` });
  if (filters.category) chips.push({ key: "category", label: `Category: ${filters.category}` });
  if (filters.brand) chips.push({ key: "brand", label: `Brand: ${filters.brand}` });
  if (filters.availability === "in_stock") {
    chips.push({ key: "availability", label: "In Stock Only" });
  } else if (filters.availability === "out_of_stock") {
    chips.push({ key: "availability", label: "Out of Stock" });
  }
  if (filters.minPrice || filters.maxPrice) {
    const minLabel = filters.minPrice ? `₹${Number(filters.minPrice).toLocaleString("en-IN")}` : "₹0";
    const maxLabel = filters.maxPrice ? `₹${Number(filters.maxPrice).toLocaleString("en-IN")}` : "Any";
    chips.push({ key: "price", label: `Price: ${minLabel} – ${maxLabel}` });
  }
  if (filters.minRating) {
    chips.push({ key: "minRating", label: `Rating: ${filters.minRating}+ ★` });
  }
  return chips;
}
