import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  Camera,
  Flame,
  Footprints,
  Shirt,
  Sparkles,
  Speaker,
  Tv,
  Zap,
} from "lucide-react";
import { fetchCategories, fetchProducts, fetchTopRated } from "../api/client.ts";
import type { Category, Product, TopRatedResponse } from "../types/shop.ts";
import { CategoryIcon, getCategoryGradient } from "../components/CategoryIcon.tsx";
import { ProductCard } from "../components/ProductCard.tsx";
import { ProductImage } from "../components/ProductImage.tsx";
import { SearchAutocompleteInput } from "../components/SearchAutocompleteInput.tsx";

interface HomePageProps {
  onSearch: (query: string) => void;
  onSelectCategory: (category: string) => void;
  onSelectProduct: (idOrSlug: string) => void;
  onOpenSales: () => void;
  compareIds: string[];
  onToggleCompare: (productId: string) => void;
  onAddToCart: (product: Product) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  cartQuantities: Record<string, number>;
  onBrowseAll: () => void;
}

const QUICK_SEARCHES = [
  "running shoes",
  "Levi's jeans",
  "4K Smart TV",
  "mirrorless camera",
  "Bluetooth speaker",
  "air fryer",
  "Samsung phone",
];

export function HomePage({
  onSearch,
  onSelectCategory,
  onSelectProduct,
  onOpenSales,
  compareIds,
  onToggleCompare,
  onAddToCart,
  onUpdateCartQty,
  cartQuantities,
  onBrowseAll,
}: HomePageProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [topRated, setTopRated] = useState<TopRatedResponse | null>(null);
  const [shoesList, setShoesList] = useState<Product[]>([]);
  const [clothingList, setClothingList] = useState<Product[]>([]);
  const [tvsAndSpeakers, setTvsAndSpeakers] = useState<Product[]>([]);
  const [camerasAndHome, setCamerasAndHome] = useState<Product[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchCategories(),
      fetchTopRated(4),
      fetchProducts({ category: "Shoes", limit: 4, sort: "popularity" }),
      fetchProducts({ category: "Clothing", limit: 4, sort: "popularity" }),
      fetchProducts({ category: "Televisions", limit: 4, sort: "popularity" }),
      fetchProducts({ category: "Speakers", limit: 4, sort: "popularity" }),
      fetchProducts({ category: "Cameras", limit: 2, sort: "popularity" }),
      fetchProducts({ category: "Home & Kitchen", limit: 2, sort: "popularity" }),
      fetchProducts({ featured: true, limit: 8, sort: "popularity" }),
    ])
      .then(([cats, top, shoes, clothes, tvs, speakers, cameras, home, feat]) => {
        if (cancelled) return;
        setCategories(cats);
        setTopRated(top);
        setShoesList(shoes.items);
        setClothingList(clothes.items);
        setTvsAndSpeakers([...tvs.items.slice(0, 2), ...speakers.items.slice(0, 2)]);
        setCamerasAndHome([...cameras.items, ...home.items]);
        setFeatured(feat.items);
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
  }, []);

  const compareSet = new Set(compareIds);

  return (
    <div className="space-y-12">
      {/* Realistic Fixed Storefront Hero */}
      <section className="panel-3d relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900/90 via-indigo-950/75 to-slate-950/90 p-7 sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
              ShopSmart India · Best Prices in ₹ INR · Free Next-Day Delivery
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Electronics, Fashion, Shoes &amp; Home Essentials
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              Shop across 4K Smart TVs, Mirrorless Cameras, Speakers, Running &amp; Formal Shoes,
              Denim &amp; Apparel, Kitchen Appliances, and 5G Smartphones.
            </p>

            <div className="mt-6">
              <SearchAutocompleteInput
                value=""
                onSubmit={onSearch}
                size="hero"
                buttonLabel="Search Store"
                placeholder='Search "Nike running shoes", "Levi jeans", "4K TV", "JBL speaker", "Canon camera"...'
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-slate-400">Popular:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => onSearch(term)}
                  className="btn-3d btn-3d-slate rounded-full px-3 py-1 text-xs font-medium"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <div className="hidden gap-3 sm:grid sm:grid-cols-3 lg:col-span-5">
            {[
              {
                label: "4K Smart TVs",
                offer: "Up to 25% off",
                cat: "Televisions",
                sample: { name: "4K Smart TV", category: "Televisions", images: ["/products/tv-4k.jpg"] },
              },
              {
                label: "Shoes & Sneakers",
                offer: "From ₹4,495",
                cat: "Shoes",
                sample: { name: "Running Shoes", category: "Shoes", images: ["/products/shoes-running.jpg"] },
              },
              {
                label: "Fashion & Jeans",
                offer: "Starting ₹1,899",
                cat: "Clothing",
                sample: { name: "Denim Jeans", category: "Clothing", images: ["/products/clothes-jeans.jpg"] },
              },
            ].map((tile) => (
              <button
                key={tile.cat}
                type="button"
                onClick={() => onSelectCategory(tile.cat)}
                className="card-3d flex flex-col items-center rounded-2xl p-3 text-center"
              >
                <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                  <ProductImage product={tile.sample} className="h-full w-full object-contain" />
                </div>
                <span className="mt-2.5 text-xs font-bold text-white">{tile.label}</span>
                <span className="text-[11px] font-medium text-amber-300">{tile.offer}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Upcoming Sales & Bank Offers Banner */}
      <section className="panel-3d overflow-hidden rounded-2xl bg-gradient-to-r from-rose-950/75 via-slate-900/90 to-amber-950/65 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="btn-3d btn-3d-amber flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">
                  Upcoming Sale
                </span>
                <span className="text-xs font-semibold text-amber-300">
                  Great Indian Savings Fest · Up to 50% Off + 10% HDFC/ICICI Instant Discount
                </span>
              </div>
              <h2 className="mt-1 text-lg font-extrabold text-white">
                Footwear &amp; Fashion Fest, 4K TV Upgrade Days &amp; Flash Kitchen Deals
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSales}
            className="btn-3d btn-3d-amber inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
          >
            <Flame className="h-3.5 w-3.5" />
            View Upcoming Sales &amp; Offers
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          Failed to load catalog data: {error}. Make sure the backend server is running on port
          5000.
        </div>
      )}

      {/* All 14 Departments */}
      <section>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-white">Shop by Department</h2>
            <p className="text-xs text-slate-400">
              Electronics, Shoes, Clothing, Home Appliances &amp; Travel
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseAll}
            className="btn-3d btn-3d-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            All Products <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.name)}
              className="card-3d flex flex-col items-center rounded-2xl p-3.5 text-center"
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br ${getCategoryGradient(
                  cat.name
                )} shadow-md`}
              >
                <CategoryIcon category={cat.name} className="h-5 w-5" />
              </div>
              <span className="mt-2.5 text-xs font-bold text-slate-100">{cat.name}</span>
              <span className="mt-0.5 text-[11px] text-amber-300/90">{cat.productCount} items</span>
            </button>
          ))}
        </div>
      </section>

      {/* Shoes & Footwear (Multiple Types) */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Footprints className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-xl font-extrabold text-white">
                Shoes &amp; Footwear (Running, Sneakers, Formal &amp; Boots)
              </h2>
              <p className="text-xs text-slate-400">
                Nike, Adidas Originals, Clarks Oxfords, Woodland Boots &amp; Puma Nitro
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectCategory("Shoes")}
            className="btn-3d btn-3d-slate rounded-xl px-3.5 py-1.5 text-xs font-semibold"
          >
            View All Shoes →
          </button>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shoesList.map((product) => (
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
            />
          ))}
        </div>
      </section>

      {/* Fashion & Clothing */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Shirt className="h-5 w-5 text-pink-400" />
            <div>
              <h2 className="text-xl font-extrabold text-white">
                Fashion &amp; Clothing (Shirts, Jeans, Hoodies &amp; Kurtas)
              </h2>
              <p className="text-xs text-slate-400">
                Levi&apos;s denim, Adidas fleece hoodies &amp; Fabindia handloom cotton
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectCategory("Clothing")}
            className="btn-3d btn-3d-slate rounded-xl px-3.5 py-1.5 text-xs font-semibold"
          >
            View All Clothing →
          </button>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {clothingList.map((product) => (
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
            />
          ))}
        </div>
      </section>

      {/* Top-Rated Bestsellers */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-xl font-extrabold text-white">Top-Rated Bestsellers</h2>
              <p className="text-xs text-slate-400">
                Ranked via Min-Heap ({topRated?.meta.timeComplexity ?? "O(N log K)"})
              </p>
            </div>
          </div>

          {topRated && (
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-200">
              <Zap className="h-3.5 w-3.5" />
              <span>
                MinHeap scanned {topRated.meta.totalScanned} products ·{" "}
                {topRated.meta.heapOperations} heap ops · {topRated.meta.executionTimeMs} ms
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-900/70" />
            ))}
          </div>
        ) : (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {topRated?.items.map((product) => (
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
              />
            ))}
          </div>
        )}
      </section>

      {/* Home Theater: TVs & Speakers */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 text-sky-400">
              <Tv className="h-5 w-5" />
              <Speaker className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">Home Theater: 4K TVs &amp; Speakers</h2>
              <p className="text-xs text-slate-400">QLED, OLED evo smart TVs, soundbars &amp; Bluetooth speakers</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSelectCategory("Televisions")}
              className="btn-3d btn-3d-slate rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              All TVs
            </button>
            <button
              type="button"
              onClick={() => onSelectCategory("Speakers")}
              className="btn-3d btn-3d-slate rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              All Speakers
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {tvsAndSpeakers.map((product) => (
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
            />
          ))}
        </div>
      </section>

      {/* Cameras & Home Appliances */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Camera className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="text-xl font-extrabold text-white">Cameras &amp; Home Appliances</h2>
              <p className="text-xs text-slate-400">
                Mirrorless cameras, Philips Air Fryer &amp; Dyson cordless vacuums
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSelectCategory("Cameras")}
              className="btn-3d btn-3d-slate rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              Cameras
            </button>
            <button
              type="button"
              onClick={() => onSelectCategory("Home & Kitchen")}
              className="btn-3d btn-3d-slate rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              Home &amp; Kitchen
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {camerasAndHome.map((product) => (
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
            />
          ))}
        </div>
      </section>

      {/* Featured Deals */}
      <section>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Flame className="h-5 w-5 text-orange-400" />
            <div>
              <h2 className="text-xl font-extrabold text-white">Today&apos;s Featured Deals</h2>
              <p className="text-xs text-slate-400">Popular picks across all 14 departments</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBrowseAll}
            className="btn-3d btn-3d-amber rounded-xl px-4 py-2 text-xs font-bold"
          >
            Explore All Products
          </button>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((product) => (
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
            />
          ))}
        </div>
      </section>
    </div>
  );
}
