import { useEffect, useState } from "react";
import { Award, BarChart3, Binary, Play } from "lucide-react";
import { fetchBinarySearchRange, fetchDsaBenchmark } from "../../api/client.ts";
import type {
  BinarySearchResponse,
  DsaBenchmarkReport,
  SortOption,
} from "../../types/shop.ts";
import { formatINR } from "../../utils/currency.ts";

interface BenchmarkPanelProps {
  onSelectProduct: (idOrSlug: string) => void;
}

const DATASET_SIZES = [100, 500, 1000, 5000, 10000];
const SORT_CRITERIA: Array<{ value: SortOption; label: string }> = [
  { value: "price_asc", label: "Price Ascending" },
  { value: "price_desc", label: "Price Descending" },
  { value: "rating", label: "Rating" },
  { value: "popularity", label: "Popularity" },
  { value: "newest", label: "Newest" },
];

export function BenchmarkPanel({ onSelectProduct }: BenchmarkPanelProps) {
  const [size, setSize] = useState(1000);
  const [criterion, setCriterion] = useState<SortOption>("price_asc");
  const [report, setReport] = useState<DsaBenchmarkReport | null>(null);
  const [running, setRunning] = useState(false);

  const [minPrice, setMinPrice] = useState(10000);
  const [maxPrice, setMaxPrice] = useState(75000);
  const [binResult, setBinResult] = useState<BinarySearchResponse | null>(null);

  const runBenchmark = (targetSize: number, targetSort: SortOption) => {
    setRunning(true);
    fetchDsaBenchmark(targetSize, targetSort)
      .then(setReport)
      .catch(() => {})
      .finally(() => setRunning(false));
  };

  const runBinarySearch = (min: number, max: number) => {
    if (min > max) return;
    fetchBinarySearchRange(min, max)
      .then(setBinResult)
      .catch(() => {});
  };

  useEffect(() => {
    runBenchmark(1000, "price_asc");
    runBinarySearch(10000, 75000);
  }, []);

  const maxSortMs = report
    ? Math.max(
        0.01,
        report.sorting.mergeSort.executionTimeMs,
        report.sorting.quickSort.executionTimeMs,
        report.sorting.nativeSortMs
      )
    : 1;

  return (
    <div className="space-y-6">
      <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <BarChart3 className="h-5 w-5 text-indigo-400" />
              Sorting &amp; Heap Performance Benchmark
            </h2>
            <p className="text-xs text-slate-400">
              Compare Merge Sort vs. Quick Sort vs. V8 Native Sort on synthetic catalog arrays
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Benchmark dataset size"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-100"
            >
              {DATASET_SIZES.map((s) => (
                <option key={s} value={s}>
                  N = {s.toLocaleString()} items
                </option>
              ))}
            </select>

            <select
              aria-label="Benchmark sort criterion"
              value={criterion}
              onChange={(e) => setCriterion(e.target.value as SortOption)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-100"
            >
              {SORT_CRITERIA.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={running}
              onClick={() => runBenchmark(size, criterion)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? "Running..." : "Run Benchmark"}
            </button>
          </div>
        </div>

        {report && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 lg:col-span-7">
              <span className="text-xs font-semibold text-slate-300">
                Execution Time &amp; Operations (N = {report.datasetSize.toLocaleString()})
              </span>

              {[
                {
                  label: "Merge Sort (Stable)",
                  ms: report.sorting.mergeSort.executionTimeMs,
                  detail: `${report.sorting.mergeSort.comparisons.toLocaleString()} cmp · ${report.sorting.mergeSort.writes.toLocaleString()} writes`,
                  color: "from-indigo-500 to-sky-400",
                },
                {
                  label: "Quick Sort (Median-of-3)",
                  ms: report.sorting.quickSort.executionTimeMs,
                  detail: `${report.sorting.quickSort.comparisons.toLocaleString()} cmp · ${report.sorting.quickSort.writes.toLocaleString()} writes`,
                  color: "from-emerald-500 to-teal-400",
                },
                {
                  label: "JS Native Array.sort",
                  ms: report.sorting.nativeSortMs,
                  detail: "V8 Timsort baseline",
                  color: "from-amber-500 to-orange-400",
                },
              ].map((bar) => {
                const widthPct = Math.max(4, Math.round((bar.ms / maxSortMs) * 100));
                return (
                  <div key={bar.label} className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-200">{bar.label}</span>
                      <span className="font-mono text-slate-400">
                        <strong className="text-white">{bar.ms} ms</strong> ({bar.detail})
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${bar.color}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Award className="h-4 w-4" />
                    Min-Heap Top-{report.topKHeap.k}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {report.topKHeap.timeComplexity}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  Heap: <strong>{report.topKHeap.heapTimeMs} ms</strong> (
                  {report.topKHeap.heapOperations.toLocaleString()} ops) vs Full Sort:{" "}
                  <strong>{report.topKHeap.fullSortTimeMs} ms</strong>
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                    <Binary className="h-4 w-4" />
                    Binary Search Price Slice
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {report.priceRangeLookup.timeComplexity}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  Binary Search: <strong>{report.priceRangeLookup.binarySearchTimeMs} ms</strong> (
                  {report.priceRangeLookup.binarySearchComparisons} comparisons) vs Linear Scan:{" "}
                  <strong>{report.priceRangeLookup.linearScanTimeMs} ms</strong>
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Binary className="h-5 w-5 text-sky-400" />
              Interactive Binary Search Price Range Explorer
            </h2>
            <p className="text-xs text-slate-400">
              Calls lowerBoundPrice &amp; upperBoundPrice on the price-sorted catalog in O(log N)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-300">
              Min ₹
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-300">
              Max ₹
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => runBinarySearch(minPrice, maxPrice)}
              className="btn-3d btn-3d-primary rounded-lg px-3.5 py-1.5 font-semibold"
            >
              Locate Bounds
            </button>
          </div>
        </div>

        {binResult && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3 text-xs text-slate-300">
              <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5">
                Bounds: index <strong className="text-sky-300">[{binResult.meta.lowIndex}</strong>{" "}
                .. <strong className="text-sky-300">{binResult.meta.highIndex})</strong> out of{" "}
                {binResult.meta.totalSortedItems}
              </span>
              <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5">
                Comparisons: <strong className="text-emerald-300">{binResult.meta.comparisons}</strong>
              </span>
              <span className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5">
                Latency: <strong>{binResult.meta.executionTimeMs} ms</strong>
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {binResult.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct(item.slug)}
                  className="btn-3d btn-3d-slate rounded-xl px-3 py-2 text-left text-xs"
                >
                  <span className="font-semibold text-slate-100">{item.name}</span>
                  <span className="ml-2 font-mono text-amber-300">{formatINR(item.price)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
