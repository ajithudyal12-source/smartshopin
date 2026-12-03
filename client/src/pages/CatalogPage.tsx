import { useEffect, useState } from "react";
import { ArrowUpDown, Cpu, SlidersHorizontal, X } from "lucide-react";
import { fetchBrands, fetchCategories, fetchSearchResults } from "../api/client.ts";
import type {
  Brand,
  Category,
  SearchMatchMode,
  SearchResponse,
  SortAlgorithm,
  SortOption,
} from "../types/shop.ts";
import { FilterSidebar } from "../components/FilterSidebar.tsx";
import { Pagination } from "../components/Pagination.tsx";
import { ProductCard } from "../components/ProductCard.tsx";
import {
  buildActiveFilterChips,
  type CatalogFilterState,
  type FilterChip,
} from "../utils/pagination.ts";

interface CatalogPageProps {
  query: string;
  selectedCategory: string;
  onQueryChange: (q: string) => void;
  onCategoryChange: (category: string) => void;
  onSelectProduct: (idOrSlug: string) => void;
  compareIds: string[];
  onToggleCompare: (productId: string) => void;
  onAddToCart: (product: SearchResponse["items"][number]) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  cartQuantities: Record<string, number>;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: "relevance", label: "Relevance (Composite Rank)" },
  { value: "popularity", label: "Popularity" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "rating", label: "Highest Rated" },
  { value: "newest", label: "Newest Arrivals" },
];

export function CatalogPage({
  query,
  selectedCategory,
  onQueryChange,
  onCategoryChange,
  onSelectProduct,
  compareIds,
  onToggleCompare,
  onAddToCart,
  onUpdateCartQty,
  cartQuantities,
}: CatalogPageProps) {
  const [brand, setBrand] = useState("");
  const [availability, setAvailability] = useState<"all" | "in_stock" | "out_of_stock">("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [matchMode, setMatchMode] = useState<SearchMatchMode>("AND");
  const [sort, setSort] = useState<SortOption>(query ? "relevance" : "popularity");
  const [algorithm, setAlgorithm] = useState<SortAlgorithm>("merge");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
    if (query.trim()) {
      setSort("relevance");
    }
  }, [query, selectedCategory]);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchBrands()])
      .then(([cats, brs]) => {
        setCategories(cats);
        setBrands(brs);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const parsedMinPrice = minPrice.trim() ? Number(minPrice) : undefined;
    const parsedMaxPrice = maxPrice.trim() ? Number(maxPrice) : undefined;
    const parsedMinRating = minRating.trim() ? Number(minRating) : undefined;

    fetchSearchResults({
      q: query || undefined,
      mode: matchMode,
      category: selectedCategory || undefined,
      brand: brand || undefined,
      inStock:
        availability === "in_stock"
          ? true
          : availability === "out_of_stock"
            ? false
            : undefined,
      minPrice: parsedMinPrice !== undefined && !Number.isNaN(parsedMinPrice) ? parsedMinPrice : undefined,
      maxPrice: parsedMaxPrice !== undefined && !Number.isNaN(parsedMaxPrice) ? parsedMaxPrice : undefined,
      minRating: parsedMinRating !== undefined && !Number.isNaN(parsedMinRating) ? parsedMinRating : undefined,
      sort,
      algorithm,
      page,
      limit,
    })
      .then((res) => {
        if (cancelled) return;
        setResponse(res);
        setError(null);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    query,
    matchMode,
    selectedCategory,
    brand,
    availability,
    minPrice,
    maxPrice,
    minRating,
    sort,
    algorithm,
    page,
    limit,
  ]);

  const filterState: CatalogFilterState = {
    q: query,
    category: selectedCategory,
    brand,
    availability,
    minPrice,
    maxPrice,
    minRating,
  };

  const handleFilterPatch = (patch: Partial<CatalogFilterState>) => {
    setPage(1);
    if (patch.q !== undefined) onQueryChange(patch.q);
    if (patch.category !== undefined) onCategoryChange(patch.category);
    if (patch.brand !== undefined) setBrand(patch.brand);
    if (patch.availability !== undefined) setAvailability(patch.availability);
    if (patch.minPrice !== undefined) setMinPrice(patch.minPrice);
    if (patch.maxPrice !== undefined) setMaxPrice(patch.maxPrice);
    if (patch.minRating !== undefined) setMinRating(patch.minRating);
  };

  const handleResetFilters = () => {
    setPage(1);
    onQueryChange("");
    onCategoryChange("");
    setBrand("");
    setAvailability("all");
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setMatchMode("AND");
  };

  const removeChip = (chip: FilterChip) => {
    if (chip.key === "price") {
      handleFilterPatch({ minPrice: "", maxPrice: "" });
    } else if (chip.key === "availability") {
      handleFilterPatch({ availability: "all" });
    } else {
      handleFilterPatch({ [chip.key]: "" });
    }
  };

  const activeChips = buildActiveFilterChips(filterState);
  const compareSet = new Set(compareIds);
  const sortMetrics = response?.meta.sortMetrics;
  const searchTrace = response?.trace;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {query ? `Search results for "${query}"` : selectedCategory || "All Products"}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {response
              ? `${response.pagination.total} matching product${
                  response.pagination.total === 1 ? "" : "s"
                }`
              : "Searching catalog..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters {activeChips.length > 0 ? `(${activeChips.length})` : ""}
          </button>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-slate-400" />
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortOption);
                setPage(1);
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
            {(["merge", "quick"] as SortAlgorithm[]).map((algo) => (
              <button
                key={algo}
                type="button"
                onClick={() => setAlgorithm(algo)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  algorithm === algo
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {algo === "merge" ? "Merge Sort" : "Quick Sort"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`${showMobileFilters ? "block" : "hidden"} lg:col-span-3 lg:block`}>
          <FilterSidebar
            filters={filterState}
            matchMode={matchMode}
            categories={categories}
            brands={brands}
            onChange={handleFilterPatch}
            onMatchModeChange={(mode) => {
              setMatchMode(mode);
              setPage(1);
            }}
            onReset={handleResetFilters}
          />
        </div>

        <div className="space-y-4 lg:col-span-9">
          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={`${chip.key}-${chip.label}`}
                  type="button"
                  onClick={() => removeChip(chip)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 py-1 text-xs text-indigo-200 hover:bg-indigo-500/20"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3" />
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-slate-400 hover:text-white"
              >
                Clear all
              </button>
            </div>
          )}

          {(searchTrace || sortMetrics) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-4 py-2.5 text-xs text-slate-300">
              <Cpu className="h-4 w-4 shrink-0 text-indigo-400" />
              {searchTrace && (
                <span>
                  Search:{" "}
                  <strong className="text-indigo-300">{searchTrace.scannedVia}</strong>
                  {searchTrace.tokens.length > 0 && (
                    <>
                      {" "}
                      ({searchTrace.matchMode}) · tokens [{searchTrace.tokens.join(", ")}]
                    </>
                  )}{" "}
                  · {searchTrace.executionTimeMs} ms
                </span>
              )}
              {sortMetrics && (
                <span className="text-slate-400">
                  | Sort:{" "}
                  <strong className="text-emerald-300">
                    {sortMetrics.algorithm === "merge" ? "Merge Sort" : "Quick Sort"}
                  </strong>{" "}
                  ({sortMetrics.timeComplexity}, {sortMetrics.comparisons} cmp,{" "}
                  {sortMetrics.executionTimeMs} ms)
                </span>
              )}
              {response?.meta.cacheHit && (
                <span className="ml-auto rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Cache Hit ({response.meta.cacheBackend})
                </span>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-900/70" />
              ))}
            </div>
          ) : response && response.items.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {response.items.map((product) => {
                const rel = response.relevanceById[product.id];
                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={onSelectProduct}
                    isCompared={compareSet.has(product.id)}
                    onToggleCompare={onToggleCompare}
                    onAddToCart={onAddToCart}
                    onUpdateCartQty={onUpdateCartQty}
                    cartQty={cartQuantities[product.id] ?? 0}
                    compareDisabled={compareIds.length >= 4}
                    matchedTokens={rel?.matchedTokens}
                    compositeScore={query.trim() ? rel?.compositeScore : undefined}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center">
              <p className="text-base font-semibold text-slate-200">
                No matching products found
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Try switching keyword match mode to OR, or reset active filters.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Reset Filters
              </button>
            </div>
          )}

          {response && (
            <Pagination
              page={response.pagination.page}
              limit={response.pagination.limit}
              total={response.pagination.total}
              totalPages={response.pagination.totalPages}
              onPageChange={setPage}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
