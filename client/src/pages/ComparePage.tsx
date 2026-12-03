import { useEffect, useState } from "react";
import { GitCompareArrows, Star, Trash2, X } from "lucide-react";
import { fetchCompareProducts } from "../api/client.ts";
import type { CompareResponse } from "../types/shop.ts";
import { formatINR } from "../utils/currency.ts";

interface ComparePageProps {
  compareIds: string[];
  onRemoveId: (productId: string) => void;
  onClearAll: () => void;
  onSelectProduct: (idOrSlug: string) => void;
  onBrowseCatalog: () => void;
}

export function ComparePage({
  compareIds,
  onRemoveId,
  onClearAll,
  onSelectProduct,
  onBrowseCatalog,
}: ComparePageProps) {
  const [data, setData] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (compareIds.length === 0) {
      setData(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchCompareProducts(compareIds)
      .then((res) => {
        if (cancelled) return;
        setData(res);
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
  }, [compareIds]);

  if (compareIds.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-slate-900/50 p-12 text-center">
        <GitCompareArrows className="mx-auto h-10 w-10 text-indigo-400" />
        <h1 className="mt-4 text-2xl font-bold text-white">Compare Products Side-by-Side</h1>
        <p className="mt-2 text-sm text-slate-400">
          Select up to 4 products from the catalog using the Compare button to inspect specs,
          pricing, and ratings together.
        </p>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="btn-3d btn-3d-primary mt-6 rounded-xl px-5 py-2.5 text-xs font-bold"
        >
          Browse Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Product Comparison</h1>
          <p className="text-xs text-slate-400">
            Comparing {compareIds.length} of 4 maximum products
          </p>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear All
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading && <div className="h-64 animate-pulse rounded-2xl bg-slate-900/70" />}

      {!loading && data && data.products.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60">
                <th className="w-44 p-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Attribute
                </th>
                {data.products.map((p) => (
                  <th key={p.id} className="p-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(p.slug)}
                        className="text-left font-semibold text-white hover:text-indigo-300"
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveId(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="mt-1 block text-xs font-normal text-slate-400">
                      {p.brand} · {p.category}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              <tr>
                <td className="p-4 font-medium text-slate-400">Price</td>
                {data.products.map((p) => (
                  <td key={p.id} className="p-4 text-base font-extrabold text-amber-300">
                    {formatINR(p.price)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-400">Rating</td>
                {data.products.map((p) => (
                  <td key={p.id} className="p-4 text-amber-300">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {p.rating.toFixed(1)} ({p.reviewCount})
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-400">Availability</td>
                {data.products.map((p) => (
                  <td key={p.id} className="p-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        p.inStock
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {p.inStock ? `In Stock (${p.stock})` : "Out of Stock"}
                    </span>
                  </td>
                ))}
              </tr>
              {data.specKeys.map((key) => (
                <tr key={key}>
                  <td className="p-4 font-medium text-slate-400">{key}</td>
                  {data.products.map((p) => (
                    <td key={p.id} className="p-4 text-slate-200">
                      {p.specifications[key] ?? <span className="text-slate-600">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
