import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, GitBranch, Search, Sparkles } from "lucide-react";
import { fetchAutocomplete, fetchSearchResults } from "../../api/client.ts";
import type {
  AutocompleteResponse,
  SearchMatchMode,
  SearchResponse,
} from "../../types/shop.ts";

interface SearchPipelinePanelProps {
  onSelectProduct: (idOrSlug: string) => void;
}

export function SearchPipelinePanel({ onSelectProduct }: SearchPipelinePanelProps) {
  const [query, setQuery] = useState("Samsung phone");
  const [mode, setMode] = useState<SearchMatchMode>("AND");
  const [searchRes, setSearchRes] = useState<SearchResponse | null>(null);
  const [prefix, setPrefix] = useState("gal");
  const [autoRes, setAutoRes] = useState<AutocompleteResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearchTrace = (targetQuery: string, targetMode: SearchMatchMode) => {
    setLoading(true);
    fetchSearchResults({ q: targetQuery, mode: targetMode, sort: "relevance", limit: 6 })
      .then(setSearchRes)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runSearchTrace("Samsung phone", "AND");
  }, []);

  useEffect(() => {
    const trimmed = prefix.trim();
    if (!trimmed) {
      setAutoRes(null);
      return;
    }
    fetchAutocomplete(trimmed, 6)
      .then(setAutoRes)
      .catch(() => {});
  }, [prefix]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearchTrace(query, mode);
  };

  const postingEntries = Object.entries(searchRes?.trace.postingListSizes ?? {});
  const totalDocs = Math.max(1, searchRes?.trace.totalIndexedProducts ?? 1);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Search className="h-5 w-5 text-indigo-400" />
              Inverted Index &amp; Ranking Pipeline
            </h2>
            <p className="text-xs text-slate-400">
              Inspect tokenization, posting list sizes, set intersection, and TF-IDF ranking scores
            </p>
          </div>
          {searchRes && (
            <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
              {searchRes.trace.executionTimeMs} ms
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Try "Samsung phone" or "wireless headphones"'
            className="min-w-[200px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs">
            {(["AND", "OR"] as SearchMatchMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  runSearchTrace(query, m);
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  mode === m ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            Trace Query
          </button>
        </form>

        {searchRes && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  1. Tokenizer
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {searchRes.trace.tokens.length > 0 ? (
                    searchRes.trace.tokens.map((tok) => (
                      <span
                        key={tok}
                        className="rounded-md bg-indigo-500/20 px-2 py-0.5 font-mono text-xs text-indigo-200"
                      >
                        "{tok}"
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">(empty query)</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  2. Index Strategy
                </span>
                <p className="mt-2 text-xs font-semibold text-emerald-300">
                  {searchRes.trace.scannedVia} ({searchRes.trace.matchMode})
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Matched {searchRes.trace.matchedIdsCount} /{" "}
                  {searchRes.trace.totalIndexedProducts} products
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  3. Stable Sort
                </span>
                <p className="mt-2 text-xs font-semibold text-amber-300">
                  {searchRes.meta.sortMetrics?.algorithm ?? "merge"} sort
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {searchRes.meta.sortMetrics?.comparisons ?? 0} comparisons
                </p>
              </div>
            </div>

            {postingEntries.length > 0 && (
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <span className="text-xs font-semibold text-slate-300">
                  Posting List Cardinality per Token
                </span>
                <div className="space-y-2">
                  {postingEntries.map(([token, count]) => {
                    const pct = Math.min(100, Math.round((count / totalDocs) * 100));
                    return (
                      <div key={token} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-mono text-indigo-300">{token}</span>
                          <span className="text-slate-400">
                            {count} posting{count === 1 ? "" : "s"} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {searchRes.items.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-300">
                  Top Ranked Matches &amp; Score Breakdown
                </span>
                <div className="divide-y divide-slate-800/80 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60">
                  {searchRes.items.slice(0, 4).map((item) => {
                    const rel = searchRes.relevanceById[item.id];
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(item.slug)}
                            className="font-semibold text-slate-100 hover:text-indigo-300"
                          >
                            {item.name}
                          </button>
                          <p className="text-[11px] text-slate-500">
                            Fields: {rel?.matchedFields.join(", ") || "catalog"}
                          </p>
                        </div>
                        {rel && (
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-indigo-300">
                              TF-IDF {rel.breakdown.textScore.toFixed(2)}
                            </span>
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                              Score {rel.compositeScore.toFixed(1)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <GitBranch className="h-5 w-5 text-emerald-400" />
              Prefix Trie Explorer
            </h2>
            <p className="text-xs text-slate-400">
              Walk character nodes in O(L + K) for instant autocomplete
            </p>
          </div>
          {autoRes && (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
              {autoRes.meta.executionTimeMs} ms
            </span>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs text-slate-400">Prefix Input</label>
          <input
            type="text"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            placeholder='Try "sam", "gal", "air", "mac"'
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {prefix.trim().length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Trie Traversal Path (L = {prefix.trim().length})
            </span>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                root
              </span>
              {prefix
                .trim()
                .toLowerCase()
                .split("")
                .map((ch, idx) => (
                  <span key={`${ch}-${idx}`} className="inline-flex items-center gap-1.5">
                    <ArrowRight className="h-3 w-3 text-slate-600" />
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                      {ch === " " ? "␣" : ch}
                    </span>
                  </span>
                ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Collected Subtree Suggestions
            </span>
            {autoRes && <span>{autoRes.meta.trieStats.nodeCount} total nodes</span>}
          </div>

          {autoRes && autoRes.suggestions.length > 0 ? (
            <ul className="divide-y divide-slate-800/70 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60">
              {autoRes.suggestions.map((s) => (
                <li
                  key={`${s.type}-${s.term}`}
                  className="flex items-center justify-between px-3.5 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(s.term);
                      runSearchTrace(s.term, mode);
                    }}
                    className="truncate text-left font-medium text-slate-200 hover:text-indigo-300"
                  >
                    {s.term}
                  </button>
                  <span className="ml-2 shrink-0 rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                    {s.type}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center text-xs text-slate-500">
              Type a prefix to traverse the Trie.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
