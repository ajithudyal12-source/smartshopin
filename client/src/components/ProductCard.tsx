import { Check, GitCompareArrows, Minus, Plus, ShoppingCart, Star, Truck } from "lucide-react";
import type { Product } from "../types/shop.ts";
import { formatINR } from "../utils/currency.ts";
import { ProductImage } from "./ProductImage.tsx";

interface ProductCardProps {
  product: Product;
  onSelect: (idOrSlug: string) => void;
  isCompared: boolean;
  onToggleCompare: (productId: string) => void;
  onAddToCart?: (product: Product) => void;
  onUpdateCartQty?: (productId: string, delta: number) => void;
  cartQty?: number;
  compareDisabled?: boolean;
  matchedTokens?: string[];
  compositeScore?: number;
}

export function ProductCard({
  product,
  onSelect,
  isCompared,
  onToggleCompare,
  onAddToCart,
  onUpdateCartQty,
  cartQty = 0,
  compareDisabled = false,
  matchedTokens,
  compositeScore,
}: ProductCardProps) {
  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  return (
    <article className="card-3d group flex flex-col justify-between rounded-2xl p-4">
      <div>
        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-3 shadow-inner"
        >
          <ProductImage
            product={product}
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
          />

          <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
            <span className="rounded-md bg-slate-900/90 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
              {product.brand}
            </span>
            {discountPct > 0 && (
              <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">
                {discountPct}% OFF
              </span>
            )}
          </div>

          <span
            className={`absolute right-2.5 top-2.5 rounded-md px-2 py-0.5 text-[11px] font-semibold shadow ${
              product.inStock
                ? "bg-emerald-600 text-white"
                : "bg-slate-700 text-slate-200"
            }`}
          >
            {product.inStock ? "In Stock" : "Sold Out"}
          </span>
        </button>

        <div className="mt-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-sky-300">{product.category}</span>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {product.rating.toFixed(1)}
              <Star className="h-3 w-3 fill-white text-white" />
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product.slug)}
            className="mt-1.5 block text-left text-sm font-bold text-white transition hover:text-amber-300"
          >
            {product.name}
          </button>

          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {product.description}
          </p>

          {matchedTokens && matchedTokens.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {matchedTokens.map((tok) => (
                <span
                  key={tok}
                  className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200"
                >
                  {tok}
                </span>
              ))}
              {compositeScore !== undefined && (
                <span className="ml-auto text-[10px] text-slate-500">
                  rank {compositeScore.toFixed(1)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-slate-800/80 pt-3">
        <div className="flex items-baseline justify-between">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-xl font-extrabold text-white">
              {formatINR(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-slate-500 line-through">
                M.R.P.: {formatINR(product.originalPrice)}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-400">
            ({product.reviewCount.toLocaleString("en-IN")})
          </span>
        </div>

        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-400">
          <Truck className="h-3 w-3" />
          {product.inStock ? "FREE delivery by Tomorrow" : "Currently unavailable"}
        </p>

        <div className="mt-3 flex gap-2">
          {onAddToCart && (
            cartQty > 0 && onUpdateCartQty ? (
              <div className="flex flex-1 items-center justify-between rounded-xl border border-amber-400/50 bg-amber-400/15 px-2 py-1">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${product.name}`}
                  onClick={() => onUpdateCartQty(product.id, -1)}
                  className="btn-3d btn-3d-amber rounded-lg p-1.5"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-xs font-extrabold text-amber-300">
                  {cartQty} in Cart
                </span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${product.name}`}
                  onClick={() => onUpdateCartQty(product.id, 1)}
                  className="btn-3d btn-3d-amber rounded-lg p-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => onAddToCart(product)}
                className={`btn-3d inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                  product.inStock
                    ? "btn-3d-amber"
                    : "cursor-not-allowed bg-slate-800 text-slate-500"
                }`}
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                {product.inStock ? "Add to Cart" : "Unavailable"}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onSelect(product.slug)}
            className="btn-3d btn-3d-primary rounded-xl px-3 py-2 text-xs font-semibold"
          >
            Details
          </button>

          <button
            type="button"
            disabled={!isCompared && compareDisabled}
            onClick={() => onToggleCompare(product.id)}
            title={
              !isCompared && compareDisabled
                ? "Maximum 4 products can be compared at once"
                : isCompared
                  ? "Remove from compare"
                  : "Add to compare"
            }
            className={`btn-3d inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold ${
              isCompared
                ? "btn-3d-emerald"
                : compareDisabled
                  ? "cursor-not-allowed border border-slate-800 bg-slate-900 text-slate-600"
                  : "btn-3d-slate"
            }`}
          >
            {isCompared ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <GitCompareArrows className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
