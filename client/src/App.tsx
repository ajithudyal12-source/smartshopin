import { useEffect, useMemo, useState } from "react";
import { fetchCurrentUser, fetchHealth, toggleWishlistApi } from "./api/client.ts";
import { AuthModal } from "./components/AuthModal.tsx";
import { Background3D } from "./components/Background3D.tsx";
import { CartDrawer, type CartItem } from "./components/CartDrawer.tsx";
import { Navbar, type AppPage } from "./components/Navbar.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { CatalogPage } from "./pages/CatalogPage.tsx";
import { SalesPage } from "./pages/SalesPage.tsx";
import { ProductDetailsPage } from "./pages/ProductDetailsPage.tsx";
import { ComparePage } from "./pages/ComparePage.tsx";
import { DsaDashboardPage } from "./pages/DsaDashboardPage.tsx";
import type { AuthResponse, AuthUser, HealthResponse, Product } from "./types/shop.ts";
import { MAX_COMPARE_ITEMS, toggleCompareId } from "./utils/compare.ts";

const TOKEN_STORAGE_KEY = "shopsmart_auth_token";

export default function App() {
  const [page, setPage] = useState<AppPage>("home");
  const [previousPage, setPreviousPage] = useState<AppPage>("home");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedProductSlug, setSelectedProductSlug] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    fetchHealth()
      .then((res) => {
        setHealth(res);
        setHealthError(null);
      })
      .catch((err: Error) => setHealthError(err.message));
  }, []);

  useEffect(() => {
    if (!authToken) {
      setUser(null);
      return;
    }
    fetchCurrentUser(authToken)
      .then(setUser)
      .catch(() => {
        setAuthToken(null);
        setUser(null);
        try {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch {
          // Ignore storage unavailability.
        }
      });
  }, [authToken]);

  const handleAuthenticated = (auth: AuthResponse) => {
    setAuthToken(auth.token);
    setUser(auth.user);
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
    } catch {
      // Ignore storage unavailability.
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage unavailability.
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!authToken) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await toggleWishlistApi(authToken, productId);
      setUser(res.user);
    } catch {
      // Ignore transient errors.
    }
  };

  const handleAddToCart = (product: Product) => {
    if (!product.inStock) return;
    setCartItems((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cartItems) {
      map[item.product.id] = item.quantity;
    }
    return map;
  }, [cartItems]);

  const openCatalog = (opts: { q?: string; category?: string } = {}) => {
    if (opts.q !== undefined) setSearchQuery(opts.q);
    if (opts.category !== undefined) setSelectedCategory(opts.category);
    setPage("catalog");
  };

  const openProduct = (idOrSlug: string) => {
    setPreviousPage(page === "product" ? "catalog" : page);
    setSelectedProductSlug(idOrSlug);
    setPage("product");
  };

  const handleToggleCompare = (productId: string) => {
    setCompareIds((prev) => toggleCompareId(prev, productId));
  };

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="relative min-h-screen text-slate-100">
      <Background3D />

      <div className="relative z-10">
        <Navbar
          currentPage={page}
          onNavigate={(next) => setPage(next)}
          onSearchSubmit={(q) => openCatalog({ q })}
          onSelectCategory={(category) => openCatalog({ category, q: "" })}
          searchQuery={searchQuery}
          compareCount={compareIds.length}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          user={user}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={handleLogout}
          health={health}
          healthError={healthError}
        />

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          {page === "home" && (
            <HomePage
              onSearch={(q) => openCatalog({ q, category: "" })}
              onSelectCategory={(category) => openCatalog({ category, q: "" })}
              onSelectProduct={openProduct}
              onOpenSales={() => setPage("sales")}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onAddToCart={handleAddToCart}
              onUpdateCartQty={handleUpdateCartQty}
              cartQuantities={cartQuantities}
              onBrowseAll={() => openCatalog({ q: "", category: "" })}
            />
          )}

          {page === "sales" && (
            <SalesPage
              onSelectCategory={(category) => openCatalog({ category, q: "" })}
              onBrowseAll={() => openCatalog({ q: "", category: "" })}
            />
          )}

          {page === "catalog" && (
            <CatalogPage
              query={searchQuery}
              selectedCategory={selectedCategory}
              onQueryChange={setSearchQuery}
              onCategoryChange={setSelectedCategory}
              onSelectProduct={openProduct}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onAddToCart={handleAddToCart}
              onUpdateCartQty={handleUpdateCartQty}
              cartQuantities={cartQuantities}
            />
          )}

          {page === "product" && selectedProductSlug && (
            <ProductDetailsPage
              idOrSlug={selectedProductSlug}
              onBack={() => setPage(previousPage)}
              onSelectCategory={(category) => openCatalog({ category, q: "" })}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onAddToCart={(prod) => {
                handleAddToCart(prod);
                setCartOpen(true);
              }}
              compareDisabled={compareIds.length >= MAX_COMPARE_ITEMS}
              wishlistIds={user?.wishlist ?? []}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {page === "compare" && (
            <ComparePage
              compareIds={compareIds}
              onRemoveId={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
              onClearAll={() => setCompareIds([])}
              onSelectProduct={openProduct}
              onBrowseCatalog={() => openCatalog({})}
            />
          )}

          {page === "dsa" && <DsaDashboardPage onSelectProduct={openProduct} />}
        </main>
      </div>

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemove={(id) => setCartItems((prev) => prev.filter((item) => item.product.id !== id))}
        onClear={() => setCartItems([])}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
