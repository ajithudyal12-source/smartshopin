import { Filter, RotateCcw, Star } from "lucide-react";
import type { Brand, Category, SearchMatchMode } from "../types/shop.ts";
import type { CatalogFilterState } from "../utils/pagination.ts";

interface FilterSidebarProps {
  filters: CatalogFilterState;
  matchMode: SearchMatchMode;
  categories: Category[];
  brands: Brand[];
  onChange: (patch: Partial<CatalogFilterState>) => void;
  onMatchModeChange: (mode: SearchMatchMode) => void;
  onReset: () => void;
}

const PRICE_PRESETS = [
  { label: "Under ₹15,000", min: "", max: "15000" },
  { label: "₹15,000 – ₹60,000", min: "15000", max: "60000" },
  { label: "₹60,000+", min: "60000", max: "" },
];

const RATING_OPTIONS = [
  { label: "Any rating", value: "" },
  { label: "4.5+ ★", value: "4.5" },
  { label: "4.7+ ★", value: "4.7" },
  { label: "4.8+ ★", value: "4.8" },
];

export function FilterSidebar({
  filters,
  matchMode,
  categories,
  brands,
  onChange,
  onMatchModeChange,
  onReset,
}: FilterSidebarProps) {
  return (
    <aside className="panel-3d space-y-6 rounded-2xl p-5">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Filter className="h-4 w-4 text-indigo-400" />
          <span>Filters</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="btn-3d btn-3d-slate inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      {filters.q.trim() && (
        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Keyword Match Mode
          </span>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
            {(["AND", "OR"] as SearchMatchMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onMatchModeChange(mode)}
                className={`btn-3d rounded-lg py-1.5 font-semibold ${
                  matchMode === mode
                    ? "btn-3d-primary"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {mode === "AND" ? "All words" : "Any word"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
          Availability
        </span>
        <div className="grid grid-cols-3 gap-1.5 text-xs">
          {(
            [
              { id: "all", label: "All" },
              { id: "in_stock", label: "In Stock" },
              { id: "out_of_stock", label: "Sold Out" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ availability: opt.id })}
              className={`btn-3d rounded-lg px-2 py-1.5 font-semibold ${
                filters.availability === opt.id
                  ? "btn-3d-primary"
                  : "btn-3d-slate"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
          Price Range (₹ INR)
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={filters.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value })}
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value })}
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active =
              filters.minPrice === preset.min && filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange({ minPrice: preset.min, maxPrice: preset.max })}
                className={`btn-3d rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  active ? "btn-3d-amber" : "btn-3d-slate"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <Star className="h-3.5 w-3.5 text-amber-400" />
          Customer Rating
        </span>
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          {RATING_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => onChange({ minRating: opt.value })}
              className={`btn-3d rounded-lg px-2.5 py-1.5 text-left font-semibold ${
                filters.minRating === opt.value
                  ? "btn-3d-amber"
                  : "btn-3d-slate"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
          Category
        </span>
        <div className="max-h-52 space-y-1 overflow-y-auto pr-1 text-xs">
          <button
            type="button"
            onClick={() => onChange({ category: "" })}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-semibold transition ${
              !filters.category
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:bg-slate-800/70"
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((cat) => {
            const active = filters.category.toLowerCase() === cat.name.toLowerCase();
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => onChange({ category: active ? "" : cat.name })}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 transition ${
                  active
                    ? "bg-indigo-600 font-semibold text-white"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <span>{cat.name}</span>
                <span className={active ? "text-indigo-200" : "text-slate-500"}>
                  {cat.productCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
          Brand
        </span>
        <div className="max-h-52 space-y-1 overflow-y-auto pr-1 text-xs">
          <button
            type="button"
            onClick={() => onChange({ brand: "" })}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-semibold transition ${
              !filters.brand
                ? "bg-indigo-600 text-white"
                : "text-slate-300 hover:bg-slate-800/70"
            }`}
          >
            <span>All Brands</span>
          </button>
          {brands.map((brand) => {
            const active = filters.brand.toLowerCase() === brand.name.toLowerCase();
            return (
              <button
                key={brand.slug}
                type="button"
                onClick={() => onChange({ brand: active ? "" : brand.name })}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 transition ${
                  active
                    ? "bg-indigo-600 font-semibold text-white"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <span>{brand.name}</span>
                <span className={active ? "text-indigo-200" : "text-slate-500"}>
                  {brand.productCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
