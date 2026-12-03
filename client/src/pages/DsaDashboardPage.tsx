import { useEffect, useState } from "react";
import { Activity, Database, Layers } from "lucide-react";
import { fetchCacheStats, fetchSearchStats } from "../api/client.ts";
import type { CacheStatsResponse, SearchStatsResponse } from "../types/shop.ts";
import { SearchPipelinePanel } from "../components/dsa/SearchPipelinePanel.tsx";
import { BenchmarkPanel } from "../components/dsa/BenchmarkPanel.tsx";

interface DsaDashboardPageProps {
  onSelectProduct: (idOrSlug: string) => void;
}

const ARCHITECTURE_ROWS = [
  { dsa: "Hash Map", usage: "Product lookup by ID, Slug, and SKU", complexity: "O(1) average" },
  { dsa: "Trie", usage: "Prefix autocomplete suggestions", complexity: "O(L + K)" },
  { dsa: "Inverted Index", usage: "Multi-keyword posting-list intersection", complexity: "O(min posting list)" },
  { dsa: "Min-Heap", usage: "Top-K highest-rated products", complexity: "O(N log K)" },
  { dsa: "Merge Sort", usage: "Stable sorting preserving relevance ties", complexity: "O(N log N)" },
  { dsa: "Quick Sort", usage: "In-place median-of-3 comparison sort", complexity: "O(N log N) avg" },
  { dsa: "Binary Search", usage: "Price-range lower/upper bound slicing", complexity: "O(log N)" },
  { dsa: "Set", usage: "Token & search result deduplication", complexity: "O(1) average" },
  { dsa: "LRU Cache + Redis", usage: "Query caching via Doubly Linked List + Map", complexity: "O(1) get / set" },
];

export function DsaDashboardPage({ onSelectProduct }: DsaDashboardPageProps) {
  const [stats, setStats] = useState<SearchStatsResponse | null>(null);
  const [cacheStats, setCacheStats] = useState<CacheStatsResponse | null>(null);

  useEffect(() => {
    fetchSearchStats().then(setStats).catch(() => {});
    fetchCacheStats().then(setCacheStats).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 to-indigo-950/50 p-7">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
          <Activity className="h-3.5 w-3.5" />
          Live DSA Instrumentation &amp; Algorithm Lab
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
          ShopSmart DSA Dashboard
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-300">
          Explore live index structures, inspect how queries flow through our Tokenizer and
          Inverted Index, walk the Prefix Trie, and benchmark Merge Sort vs. Quick Sort vs. Heap
          and Binary Search.
        </p>

        {stats && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <span className="text-xs text-slate-400">Hash Map Index</span>
              <p className="mt-1 text-2xl font-bold text-white">{stats.hashMapSize} products</p>
              <span className="text-[11px] text-emerald-300">O(1) ID / slug / SKU lookup</span>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <span className="text-xs text-slate-400">Prefix Trie</span>
              <p className="mt-1 text-2xl font-bold text-white">
                {stats.trie.nodeCount.toLocaleString()} nodes
              </p>
              <span className="text-[11px] text-indigo-300">
                {stats.trie.terminalEntries} indexed autocomplete terms
              </span>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <span className="text-xs text-slate-400">Inverted Index</span>
              <p className="mt-1 text-2xl font-bold text-white">
                {stats.invertedIndex.uniqueTokens} tokens
              </p>
              <span className="text-[11px] text-amber-300">
                {stats.invertedIndex.totalPostings} postings (avg{" "}
                {stats.invertedIndex.avgPostingListLength}/token)
              </span>
            </div>

            {cacheStats && (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <span className="text-xs text-slate-400">
                  Query Cache ({cacheStats.backend === "redis" ? "Redis" : "LRU"})
                </span>
                <p className="mt-1 text-2xl font-bold text-white">
                  {cacheStats.lru.hitRate}% hit rate
                </p>
                <span className="text-[11px] text-sky-300">
                  {cacheStats.lru.size}/{cacheStats.lru.capacity} cached · {cacheStats.lru.hits} hits
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      <SearchPipelinePanel onSelectProduct={onSelectProduct} />

      <BenchmarkPanel onSelectProduct={onSelectProduct} />

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Layers className="h-5 w-5 text-indigo-400" />
          Data Structures &amp; Complexity Architecture
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Data Structure / Algorithm</th>
                <th className="py-2.5 pr-4 font-semibold">Where Used in ShopSmart</th>
                <th className="py-2.5 font-semibold">Time Complexity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {ARCHITECTURE_ROWS.map((row) => (
                <tr key={row.dsa}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-100">{row.dsa}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{row.usage}</td>
                  <td className="py-2.5 font-mono text-emerald-300">
                    <span className="inline-flex items-center gap-1">
                      <Database className="h-3 w-3 opacity-60" />
                      {row.complexity}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
