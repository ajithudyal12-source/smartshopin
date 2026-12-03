import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, Search, Sparkles, X } from "lucide-react";
import { fetchAutocomplete } from "../api/client.ts";
import type { AutocompleteResponse, AutocompleteSuggestion } from "../types/shop.ts";

interface SearchAutocompleteInputProps {
  value: string;
  onSubmit: (query: string) => void;
  placeholder?: string;
  size?: "compact" | "hero";
  buttonLabel?: string;
}

const TYPE_STYLES: Record<string, string> = {
  product: "bg-indigo-500/15 text-indigo-300",
  brand: "bg-emerald-500/15 text-emerald-300",
  category: "bg-amber-500/15 text-amber-300",
  tag: "bg-slate-700/60 text-slate-300",
};

export function SearchAutocompleteInput({
  value,
  onSubmit,
  placeholder = 'Search for 4K TVs, Nike running shoes, Levi\'s jeans, JBL speakers, phones...',
  size = "compact",
  buttonLabel = "Search",
}: SearchAutocompleteInputProps) {
  const [input, setInput] = useState(value);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [response, setResponse] = useState<AutocompleteResponse | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInput(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = input.trim();
    if (!trimmed) {
      setResponse(null);
      setActiveIndex(-1);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      fetchAutocomplete(trimmed, 7)
        .then((res) => {
          if (cancelled) return;
          setResponse(res);
          setActiveIndex(-1);
        })
        .catch(() => {
          if (!cancelled) setResponse(null);
        });
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [input]);

  const suggestions = response?.suggestions ?? [];

  const chooseSuggestion = (suggestion: AutocompleteSuggestion) => {
    setInput(suggestion.term);
    setOpen(false);
    setActiveIndex(-1);
    onSubmit(suggestion.term);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      chooseSuggestion(suggestions[activeIndex]);
      return;
    }
    onSubmit(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const isHero = size === "hero";

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSubmit}
        className={isHero ? "flex flex-col gap-3 sm:flex-row" : "flex w-full items-center gap-2"}
      >
        <div className="relative flex-1">
          <Search
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${
              isHero ? "left-4 h-4 w-4" : "left-3.5 h-4 w-4"
            }`}
          />
          <input
            type="text"
            role="combobox"
            aria-expanded={open && suggestions.length > 0}
            aria-autocomplete="list"
            value={input}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setInput(e.target.value);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className={
              isHero
                ? "w-full rounded-xl border border-slate-700 bg-slate-950/95 py-3 pl-11 pr-10 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                : "w-full rounded-xl border border-slate-700 bg-slate-900/95 py-2.5 pl-10 pr-9 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
            }
          />
          {input.length > 0 && (
            <button
              type="button"
              aria-label="Clear search text"
              onClick={() => {
                setInput("");
                setResponse(null);
                setOpen(false);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {isHero ? (
          <button
            type="submit"
            className="btn-3d btn-3d-amber inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold"
          >
            {buttonLabel}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="submit"
            className="btn-3d btn-3d-amber inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{buttonLabel}</span>
          </button>
        )}
      </form>

      {open && input.trim().length > 0 && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-900 shadow-2xl shadow-black/70">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/70 px-3.5 py-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-indigo-300">
              <Sparkles className="h-3 w-3" />
              Trie Autocomplete O(L + K)
            </span>
            {response && (
              <span>
                {response.meta.executionTimeMs} ms · {response.meta.trieStats.nodeCount} nodes
              </span>
            )}
          </div>

          <ul role="listbox" className="max-h-72 divide-y divide-slate-800/60 overflow-y-auto">
            {suggestions.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <li key={`${item.type}-${item.term}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      chooseSuggestion(item);
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs transition ${
                      isSelected ? "bg-indigo-600/25 text-white" : "text-slate-200 hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Search className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span className="truncate font-medium">{item.term}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.productCount > 0 && (
                        <span className="text-[11px] text-slate-500">
                          {item.productCount} item{item.productCount === 1 ? "" : "s"}
                        </span>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          TYPE_STYLES[item.type] ?? TYPE_STYLES.tag
                        }`}
                      >
                        {item.type}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
