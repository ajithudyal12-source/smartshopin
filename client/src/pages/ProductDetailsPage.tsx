import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  GitCompareArrows,
  Heart,
  PackageCheck,
  ShoppingCart,
  Star,
  Tag,
} from "lucide-react";
import { fetchProductByIdOrSlug } from "../api/client.ts";
import type { Product } from "../types/shop.ts";
import { formatINR } from "../utils/currency.ts";
import { ProductImage } from "../components/ProductImage.tsx";

interface ProductDetailsPageProps {
  idOrSlug: string;
  onBack: () => void;
  onSelectCategory: (category: string) => void;
  compareIds: string[];
  onToggleCompare: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  compareDisabled: boolean;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
}

export function ProductDetailsPage({
  idOrSlug,
  onBack,
  onSelectCategory,
  compareIds,
  onToggleCompare,
  onAddToCart,
  compareDisabled,
  wishlistIds = [],
  onToggleWishlist,
}: ProductDetailsPageProps) {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProductByIdOrSlug(idOrSlug)
      .then((item) => {
        if (cancelled) return;
        setProduct(item);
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
  }, [idOrSlug]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-900/70" />;
  }

  if (error || !product) {
    return (
      <div className="space-y-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6">
        <p className="text-sm font-medium text-rose-200">{error ?? "Product not found."}</p>
        <button
          type="button"
          onClick={onBack}
          className="btn-3d btn-3d-slate inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalog
        </button>
      </div>
    );
  }

  const isCompared = compareIds.includes(product.id);
  const isWishlisted = wishlistIds.includes(product.id);
  const specEntries = Object.entries(product.specifications);
  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <button
          type="button"
          onClick={onBack}
          className="btn-3d btn-3d-slate inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectCategory(product.category)}
            className="hover:text-amber-300"
          >
            {product.category}
          </button>
          <span>/</span>
          <span className="text-slate-200">{product.brand}</span>
          <span>/</span>
          <span className="font-mono text-slate-500">{product.sku}</span>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="panel-3d relative flex h-80 flex-col items-center justify-center overflow-hidden rounded-3xl bg-white p-6">
            <ProductImage product={product} className="h-64 w-full object-contain" />
            <span className="mt-2 rounded-full bg-slate-900 px-3.5 py-1 text-xs font-semibold text-white">
              {product.brand} · {product.category}
            </span>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  product.inStock
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {product.inStock ? `In Stock (${product.stock} units)` : "Out of Stock"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)} ({product.reviewCount.toLocaleString("en-IN")} reviews)
              </span>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                Popularity {product.popularityScore}/100
              </span>
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
              {product.name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{product.description}</p>
          </div>

          <div className="panel-3d flex flex-wrap items-center gap-4 rounded-2xl p-5">
            <div>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-amber-300">
                  {formatINR(product.price)}
                </span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <>
                    <span className="text-base text-slate-500 line-through">
                      {formatINR(product.originalPrice)}
                    </span>
                    <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                      Save {discountPct}%
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Inclusive of all taxes · Free delivery</p>
            </div>

            <div className="ml-auto flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => onAddToCart(product)}
                className={`btn-3d inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold ${
                  product.inStock
                    ? "btn-3d-amber"
                    : "cursor-not-allowed bg-slate-800 text-slate-500"
                }`}
              >
                <ShoppingCart className="h-4 w-4" />
                {product.inStock ? "Add to Cart" : "Out of Stock"}
              </button>

              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className={`btn-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                    isWishlisted ? "btn-3d-primary" : "btn-3d-slate"
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? "fill-rose-400 text-rose-400" : ""}`} />
                  {isWishlisted ? "Saved" : "Wishlist"}
                </button>
              )}

              <button
                type="button"
                disabled={!isCompared && compareDisabled}
                onClick={() => onToggleCompare(product.id)}
                className={`btn-3d inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
                  isCompared
                    ? "btn-3d-emerald"
                    : compareDisabled
                      ? "cursor-not-allowed bg-slate-800 text-slate-500"
                      : "btn-3d-slate"
                }`}
              >
                {isCompared ? (
                  <>
                    <Check className="h-4 w-4" /> Comparing
                  </>
                ) : (
                  <>
                    <GitCompareArrows className="h-4 w-4" /> Compare
                  </>
                )}
              </button>
            </div>
          </div>

          {product.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="h-3.5 w-3.5 text-slate-500" />
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="panel-3d rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <PackageCheck className="h-5 w-5 text-indigo-400" />
            Technical Specifications
          </h2>
          {specEntries.length > 0 ? (
            <dl className="mt-4 divide-y divide-slate-800/80 text-sm">
              {specEntries.map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-400">{key}</dt>
                  <dd className="text-right font-medium text-slate-100">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-xs text-slate-400">No specifications recorded.</p>
          )}
        </section>

        <section className="panel-3d rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Star className="h-5 w-5 text-amber-400" />
            Customer Reviews
          </h2>
          {product.reviews.length > 0 ? (
            <div className="mt-4 space-y-3">
              {product.reviews.map((rev, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-4"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">{rev.userName}</span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{rev.comment}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-400">No reviews yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
