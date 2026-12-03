import { ChevronLeft, ChevronRight } from "lucide-react";
import { getPaginationRange } from "../utils/pagination.ts";

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function Pagination({
  page,
  limit,
  total,
  totalPages,
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(total, page * limit);
  const tokens = getPaginationRange(page, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5 text-xs">
      <div className="flex items-center gap-3 text-slate-400">
        <span>
          Showing <strong className="text-slate-200">{startItem}</strong>–
          <strong className="text-slate-200">{endItem}</strong> of{" "}
          <strong className="text-slate-200">{total}</strong> results
        </span>

        <label className="flex items-center gap-1.5">
          <span>Per page:</span>
          <select
            aria-label="Items per page"
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            {[8, 12, 24].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-200 hover:border-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>

          {tokens.map((token, idx) =>
            token === "ellipsis" ? (
              <span key={`e-${idx}`} className="px-2 text-slate-500">
                …
              </span>
            ) : (
              <button
                key={token}
                type="button"
                aria-current={token === page ? "page" : undefined}
                onClick={() => onPageChange(token)}
                className={`min-w-[32px] rounded-lg px-2.5 py-1.5 font-medium transition ${
                  token === page
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
                }`}
              >
                {token}
              </button>
            )
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-slate-200 hover:border-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </nav>
      )}
    </div>
  );
}
