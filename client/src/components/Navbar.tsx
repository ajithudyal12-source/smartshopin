import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Flame,
  GitCompareArrows,
  Heart,
  LogIn,
  LogOut,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import type { AuthUser, HealthResponse } from "../types/shop.ts";
import { SearchAutocompleteInput } from "./SearchAutocompleteInput.tsx";

export type AppPage = "home" | "catalog" | "sales" | "product" | "compare" | "dsa";

interface NavbarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onSearchSubmit: (query: string) => void;
  onSelectCategory: (category: string) => void;
  searchQuery: string;
  compareCount: number;
  cartCount: number;
  onOpenCart: () => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  health: HealthResponse | null;
  healthError: string | null;
}

const QUICK_DEPT_LINKS = [
  "Televisions",
  "Cameras",
  "Speakers",
  "Smartphones",
  "Shoes",
  "Clothing",
  "Home & Kitchen",
];

export function Navbar({
  currentPage,
  onNavigate,
  onSearchSubmit,
  onSelectCategory,
  searchQuery,
  compareCount,
  cartCount,
  onOpenCart,
  user,
  onOpenAuth,
  onLogout,
  health,
  healthError,
}: NavbarProps) {
  const navItems: Array<{ id: AppPage; label: string }> = [
    { id: "home", label: "Home" },
    { id: "catalog", label: "All Catalog" },
    { id: "sales", label: "Upcoming Sales & Offers" },
    { id: "compare", label: `Compare (${compareCount})` },
    { id: "dsa", label: "DSA Lab" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md">
      {/* Row 1: Logo + Wide Full-Width Search Bar + Cart & Auth */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="flex shrink-0 items-center gap-3 text-left"
        >
          <div className="btn-3d btn-3d-primary flex h-10 w-10 items-center justify-center rounded-xl font-bold text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-white">
              ShopSmart <span className="text-amber-400">IN</span>
            </span>
            <span className="block text-[11px] text-slate-400">
              Electronics · Shoes · Fashion · Home
            </span>
          </div>
        </button>

        {/* Full-width Search Bar */}
        <div className="order-3 w-full min-w-0 md:order-2 md:w-auto md:flex-1">
          <SearchAutocompleteInput
            value={searchQuery}
            onSubmit={onSearchSubmit}
            size="compact"
            buttonLabel="Search"
          />
        </div>

        <div className="order-2 ml-auto flex shrink-0 items-center gap-2 md:order-3 md:ml-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="btn-3d btn-3d-amber inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Cart ({cartCount})</span>
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs">
              <Heart className="h-3.5 w-3.5 text-rose-400" />
              <span className="text-slate-300">{user.wishlist.length}</span>
              <span className="hidden text-slate-400 lg:inline">· {user.name}</span>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-3d btn-3d-slate inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          )}

          <div
            title={
              health
                ? `API Online (${health.catalogSource} catalog, Phase ${health.phase})`
                : healthError ?? "Checking API"
            }
            className="hidden items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] xl:flex"
          >
            {health ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">
                  {health.catalogSource === "mongodb" ? "MongoDB" : "In-Memory"}
                </span>
              </>
            ) : healthError ? (
              <>
                <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-amber-300">Offline</span>
              </>
            ) : (
              <span className="text-slate-400">...</span>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Main Navigation Tabs & Quick Department Strip */}
      <div className="border-t border-slate-800/80 bg-slate-900/75">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <nav className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => {
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`btn-3d flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    active
                      ? "btn-3d-primary"
                      : item.id === "sales"
                        ? "border border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {item.id === "sales" && <Flame className="h-3.5 w-3.5 text-amber-400" />}
                  {item.id === "compare" && <GitCompareArrows className="h-3.5 w-3.5" />}
                  {item.id === "dsa" && <Activity className="h-3.5 w-3.5" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden items-center gap-1.5 lg:flex">
            {QUICK_DEPT_LINKS.map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => onSelectCategory(dept)}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-slate-800 hover:text-amber-300"
              >
                {dept}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
