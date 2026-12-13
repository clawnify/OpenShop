import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MagnifyingGlass,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash,
  X,
} from "@phosphor-icons/react";
import {
  formatMoney,
  storeApi,
  type DemoOrder,
  type ShopCart,
  type ShopProduct,
  type StoreBootstrap,
} from "./api.js";

const CART_STORAGE_KEY = "openshop_cart_id";

interface StorefrontProps {
  path: string;
  onNavigate: (to: string) => void;
}

export function Storefront({ path, onNavigate }: StorefrontProps) {
  const [bootstrap, setBootstrap] = useState<StoreBootstrap | null>(null);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [activeProduct, setActiveProduct] = useState<ShopProduct | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [cart, setCart] = useState<ShopCart | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCollection, setActiveCollection] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyCart, setBusyCart] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Demo checkout modal/state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<DemoOrder | null>(null);

  const productHandle = useMemo(() => {
    const match = path.match(/^\/store\/products\/([^/?#]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }, [path]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const savedCartId = localStorage.getItem(CART_STORAGE_KEY) ?? undefined;
        const [boot, cartRes] = await Promise.all([
          storeApi.bootstrap(),
          storeApi.getCart(savedCartId),
        ]);
        if (cancelled) return;
        setBootstrap(boot);
        setCart(cartRes);
        localStorage.setItem(CART_STORAGE_KEY, cartRes.id);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        if (productHandle) {
          const res = await storeApi.product(productHandle);
          if (cancelled) return;
          setActiveProduct(res.product);
          setActiveImageIdx(0);
          const firstAvail =
            res.product.variants.find((v) => v.availableForSale) ?? res.product.variants[0];
          setSelectedVariantId(firstAvail?.id ?? "");
        } else {
          setActiveProduct(null);
          const res = await storeApi.products({
            collection: activeCollection,
            q: searchQuery,
          });
          if (!cancelled) setProducts(res.products);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [productHandle, activeCollection, searchQuery]);

  async function handleAddToCart(variantId: string, quantity = 1) {
    setBusyCart(true);
    setError(null);
    try {
      const updated = await storeApi.addToCart(cart?.id, variantId, quantity);
      setCart(updated);
      localStorage.setItem(CART_STORAGE_KEY, updated.id);
      setCartOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCart(false);
    }
  }

  async function handleUpdateQty(lineId: string, quantity: number) {
    if (!cart) return;
    setBusyCart(true);
    try {
      const updated = await storeApi.updateCartLine(cart.id, lineId, quantity);
      setCart(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCart(false);
    }
  }

  async function handleCheckout() {
    if (!cart || cart.lines.length === 0) return;
    if (cart.mode === "shopify") {
      setBusyCart(true);
      try {
        const res = await storeApi.checkout({ cartId: cart.id });
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusyCart(false);
      }
      return;
    }
    setCheckoutOpen(true);
  }

  async function submitDemoCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!cart) return;
    setBusyCart(true);
    setError(null);
    try {
      const res = await storeApi.checkout({
        cartId: cart.id,
        customerName: customerName.trim() || "Demo Customer",
        customerEmail: customerEmail.trim() || "customer@example.com",
      });
      if (res.order) {
        setConfirmedOrder(res.order);
        setCheckoutOpen(false);
        setCartOpen(false);
        const freshCart = await storeApi.getCart(cart.id);
        setCart(freshCart);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyCart(false);
    }
  }

  const featuredProduct = useMemo(
    () => products.find((p) => p.featured) ?? products[0] ?? null,
    [products],
  );

  const selectedVariant = useMemo(
    () => activeProduct?.variants.find((v) => v.id === selectedVariantId) ?? activeProduct?.variants[0],
    [activeProduct, selectedVariantId],
  );

  const thresholdCents = bootstrap?.freeShippingThresholdCents ?? 10000;
  const subtotalCents = cart?.subtotalCents ?? 0;
  const shippingProgress = thresholdCents > 0 ? Math.min(100, Math.round((subtotalCents / thresholdCents) * 100)) : 100;
  const remainingForFreeShipping = Math.max(0, thresholdCents - subtotalCents);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Announcement Bar */}
      {bootstrap?.announcement && (
        <div className="bg-primary text-on-primary text-xs py-2 px-4 text-center tracking-tight">
          {bootstrap.announcement}
        </div>
      )}

      {/* Editorial Sticky Header */}
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setActiveCollection("all");
                setSearchQuery("");
                onNavigate("/store");
              }}
              className="flex items-center gap-2 font-semibold text-base tracking-tight text-foreground cursor-pointer"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-primary text-on-primary text-xs font-semibold">
                ▲
              </span>
              <span>{bootstrap?.storeName ?? "OpenShop Supply"}</span>
            </button>

            <nav className="hidden md:flex items-center gap-1" aria-label="Collections">
              <button
                type="button"
                onClick={() => {
                  setActiveCollection("all");
                  if (productHandle) onNavigate("/store");
                }}
                className={`px-3 py-1.5 rounded-sm text-sm transition-colors cursor-pointer ${
                  activeCollection === "all" && !productHandle
                    ? "bg-sunken text-foreground font-medium"
                    : "text-muted hover:text-foreground"
                }`}
              >
                All
              </button>
              {(bootstrap?.collections ?? []).map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setActiveCollection(col.handle);
                    if (productHandle) onNavigate("/store");
                  }}
                  className={`px-3 py-1.5 rounded-sm text-sm transition-colors cursor-pointer ${
                    activeCollection === col.handle && !productHandle
                      ? "bg-sunken text-foreground font-medium"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {col.title}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              aria-label="Search products"
              className="inline-flex items-center gap-2 h-8 px-2.5 rounded-sm border border-border text-sm text-muted hover:text-foreground hover:bg-sunken transition-colors cursor-pointer"
            >
              <MagnifyingGlass size={15} />
              <span className="hidden sm:inline text-xs">Search</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open bag"
              className="inline-flex items-center gap-2 h-8 px-3 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-sm font-medium transition-colors cursor-pointer"
            >
              <ShoppingBag size={15} />
              <span>Bag</span>
              <span className="tnum text-xs opacity-90">({cart?.totalQuantity ?? 0})</span>
            </button>
          </div>
        </div>

        {/* Search Drawer Bar */}
        {searchOpen && (
          <div className="border-t border-border bg-sunken px-4 sm:px-6 py-3">
            <div className="max-w-7xl mx-auto flex items-center gap-3">
              <MagnifyingGlass size={16} className="text-muted shrink-0" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (productHandle) onNavigate("/store");
                }}
                placeholder="Search hoodies, tees, keycaps, drinkware..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-faint focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-muted hover:text-foreground cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {error && (
          <div className="mb-6 rounded-sm bg-danger-tint text-danger px-4 py-3 text-sm flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <X size={15} />
            </button>
          </div>
        )}

        {confirmedOrder && (
          <div className="mb-8 card p-6 bg-success-tint/40">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-success mb-1">
                  <Check size={14} weight="bold" />
                  <span>Order confirmed (Demo Mode)</span>
                </div>
                <h2 className="text-lg font-semibold text-foreground">
                  Thank you, {confirmedOrder.customerName} — Order {confirmedOrder.orderNumber}
                </h2>
                <p className="text-sm text-muted mt-1">
                  Confirmation sent to {confirmedOrder.customerEmail}. Total:{" "}
                  <span className="tnum font-medium text-foreground">
                    {formatMoney(confirmedOrder.subtotalCents, confirmedOrder.currency)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="text-muted hover:text-foreground cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Product Detail View */}
        {productHandle ? (
          <div>
            <button
              type="button"
              onClick={() => onNavigate("/store")}
              className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground mb-6 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back to catalog</span>
            </button>

            {loading || !activeProduct ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="aspect-[4/5] bg-sunken rounded-md animate-pulse" />
                <div className="space-y-4">
                  <div className="h-7 w-2/3 bg-sunken rounded-sm animate-pulse" />
                  <div className="h-5 w-24 bg-sunken rounded-sm animate-pulse" />
                  <div className="h-24 w-full bg-sunken rounded-sm animate-pulse" />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                {/* Gallery */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="card overflow-hidden bg-sunken aspect-[4/5] flex items-center justify-center">
                    {activeProduct.images[activeImageIdx] ? (
                      <img
                        src={activeProduct.images[activeImageIdx].url}
                        alt={activeProduct.images[activeImageIdx].altText}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package size={48} className="text-faint" />
                    )}
                  </div>
                  {activeProduct.images.length > 1 && (
                    <div className="grid grid-cols-4 gap-3">
                      {activeProduct.images.map((img, idx) => (
                        <button
                          key={img.url}
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          className={`card overflow-hidden aspect-square cursor-pointer ${
                            idx === activeImageIdx ? "ring-2 ring-primary" : "opacity-75 hover:opacity-100"
                          }`}
                        >
                          <img src={img.url} alt={img.altText} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Details & Variant Picker */}
                <div className="lg:col-span-5 space-y-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-muted mb-2">
                      <span className="capitalize">{activeProduct.collectionHandle}</span>
                      {activeProduct.badge && (
                        <span className="px-2 py-0.5 rounded-xs bg-accent-tint text-accent-text font-medium">
                          {activeProduct.badge}
                        </span>
                      )}
                    </div>
                    <h1 className="text-[1.375rem] font-semibold tracking-tight text-foreground">
                      {activeProduct.title}
                    </h1>
                    <div className="mt-2 flex items-baseline gap-2.5">
                      <span className="text-lg font-semibold tnum text-foreground">
                        {formatMoney(
                          selectedVariant?.priceCents ?? activeProduct.priceCents,
                          selectedVariant?.currency ?? activeProduct.currency,
                        )}
                      </span>
                      {(selectedVariant?.compareAtCents ?? activeProduct.compareAtCents) && (
                        <span className="text-sm text-faint line-through tnum">
                          {formatMoney(
                            (selectedVariant?.compareAtCents ?? activeProduct.compareAtCents)!,
                            activeProduct.currency,
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-muted leading-relaxed">{activeProduct.description}</p>

                  {/* Variant Selection */}
                  {activeProduct.variants.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-medium text-foreground">
                        {activeProduct.variants[0]?.selectedOptions[0]?.name ?? "Option"}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {activeProduct.variants.map((v) => {
                          const selected = v.id === selectedVariant?.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              disabled={!v.availableForSale}
                              onClick={() => setSelectedVariantId(v.id)}
                              className={`h-9 px-4 rounded-sm text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                selected
                                  ? "bg-primary text-on-primary"
                                  : "card text-foreground hover:bg-sunken"
                              }`}
                            >
                              {v.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busyCart || !selectedVariant?.availableForSale}
                    onClick={() => selectedVariant && handleAddToCart(selectedVariant.id, 1)}
                    className="w-full h-11 rounded-sm bg-primary text-on-primary hover:bg-primary-hover font-medium text-sm transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {busyCart
                      ? "Adding to bag..."
                      : selectedVariant?.availableForSale
                        ? "Add to bag"
                        : "Sold out"}
                  </button>

                  <div className="border-t border-border pt-5 space-y-3 text-xs text-muted">
                    <div className="flex justify-between">
                      <span>Shipping</span>
                      <span className="text-foreground">
                        Free over {formatMoney(thresholdCents, bootstrap?.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Checkout</span>
                      <span className="text-foreground">
                        {bootstrap?.mode === "shopify" ? "Shopify Secure Checkout" : "Demo Instant Order"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Returns</span>
                      <span className="text-foreground">30-day unworn returns</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Catalog View */
          <div className="space-y-10">
            {/* Editorial Featured Hero */}
            {!searchQuery && activeCollection === "all" && featuredProduct && (
              <section className="card overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-sunken">
                <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 text-xs font-medium text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                      <span>{bootstrap?.mode === "shopify" ? "Live Shopify Store" : "Featured Drop"}</span>
                    </div>
                    <h1 className="text-[1.375rem] font-semibold tracking-tight text-foreground">
                      {featuredProduct.title}
                    </h1>
                    <p className="text-sm text-muted max-w-md leading-relaxed">
                      {featuredProduct.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/store/products/${featuredProduct.handle}`)}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-sm font-medium transition-colors cursor-pointer"
                    >
                      <span>Shop now</span>
                      <ArrowRight size={15} />
                    </button>
                    <span className="text-sm font-medium tnum text-foreground">
                      {formatMoney(featuredProduct.priceCents, featuredProduct.currency)}
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => onNavigate(`/store/products/${featuredProduct.handle}`)}
                  className="lg:col-span-6 aspect-[4/3] lg:aspect-auto lg:h-96 bg-background border-t lg:border-t-0 lg:border-l border-border overflow-hidden cursor-pointer"
                >
                  {featuredProduct.images[0] && (
                    <img
                      src={featuredProduct.images[0].url}
                      alt={featuredProduct.images[0].altText}
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                    />
                  )}
                </div>
              </section>
            )}

            {/* Mobile Collection Filter */}
            <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setActiveCollection("all")}
                className={`px-3 py-1.5 rounded-sm text-xs font-medium shrink-0 cursor-pointer ${
                  activeCollection === "all" ? "bg-primary text-on-primary" : "card text-muted"
                }`}
              >
                All
              </button>
              {(bootstrap?.collections ?? []).map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setActiveCollection(col.handle)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-medium shrink-0 cursor-pointer ${
                    activeCollection === col.handle ? "bg-primary text-on-primary" : "card text-muted"
                  }`}
                >
                  {col.title}
                </button>
              ))}
            </div>

            {/* Product Grid */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-foreground">
                  {searchQuery
                    ? `Results for "${searchQuery}"`
                    : activeCollection === "all"
                      ? "All products"
                      : (bootstrap?.collections.find((c) => c.handle === activeCollection)?.title ??
                        activeCollection)}
                </h2>
                <span className="text-xs text-muted tnum">{products.length} items</span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="card overflow-hidden">
                      <div className="aspect-[4/5] bg-sunken animate-pulse" />
                      <div className="p-4 space-y-2">
                        <div className="h-4 w-3/4 bg-sunken rounded-sm animate-pulse" />
                        <div className="h-4 w-16 bg-sunken rounded-sm animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="card p-12 text-center space-y-2">
                  <p className="text-sm font-medium text-foreground">No products match your filter</p>
                  <p className="text-xs text-muted">Try clearing your search or switching collections.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {products.map((product) => {
                    const defaultVariant =
                      product.variants.find((v) => v.availableForSale) ?? product.variants[0];
                    return (
                      <article key={product.id} className="card overflow-hidden flex flex-col group">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/store/products/${product.handle}`)}
                          className="relative aspect-[4/5] bg-sunken overflow-hidden text-left cursor-pointer"
                        >
                          {product.images[0] ? (
                            <img
                              src={product.images[0].url}
                              alt={product.images[0].altText}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package size={32} className="text-faint" />
                            </div>
                          )}
                          {product.badge && (
                            <span className="absolute top-3 left-3 px-2 py-0.5 rounded-xs bg-background/90 text-foreground text-xs font-medium border border-border">
                              {product.badge}
                            </span>
                          )}
                        </button>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <button
                              type="button"
                              onClick={() => onNavigate(`/store/products/${product.handle}`)}
                              className="text-sm font-medium text-foreground hover:underline text-left cursor-pointer"
                            >
                              {product.title}
                            </button>
                            <div className="mt-1 flex items-baseline gap-2">
                              <span className="text-sm tnum text-muted">
                                {formatMoney(product.priceCents, product.currency)}
                              </span>
                              {product.compareAtCents && (
                                <span className="text-xs text-faint line-through tnum">
                                  {formatMoney(product.compareAtCents, product.currency)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-rule">
                            <span className="text-xs text-faint">
                              {product.variants.length > 1
                                ? `${product.variants.length} options`
                                : product.variants[0]?.title ?? "Standard"}
                            </span>
                            <button
                              type="button"
                              disabled={busyCart || !defaultVariant?.availableForSale}
                              onClick={() => defaultVariant && handleAddToCart(defaultVariant.id, 1)}
                              className="h-7 px-2.5 rounded-sm bg-sunken hover:bg-primary hover:text-on-primary text-foreground text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Footer with Agentic Commerce /llms.txt link */}
      <footer className="border-t border-border bg-sunken/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-3">
            <span className="font-medium text-foreground">{bootstrap?.storeName ?? "OpenShop Supply"}</span>
            <span>·</span>
            <span>{bootstrap?.mode === "shopify" ? "Powered by Shopify Storefront API" : "Demo Catalog Mode"}</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="/store/llms.txt" className="hover:text-foreground underline">
              /store/llms.txt
            </a>
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="hover:text-foreground underline cursor-pointer"
            >
              Store Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Slide-over Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-foreground/30 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-background h-full flex flex-col border-l border-border">
            <div className="px-5 h-14 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <ShoppingBag size={16} />
                <span>Your bag ({cart?.totalQuantity ?? 0})</span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
                className="p-1 text-muted hover:text-foreground cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Free shipping bar */}
            {thresholdCents > 0 && (
              <div className="px-5 py-3 bg-sunken border-b border-border space-y-1.5">
                <div className="text-xs text-muted">
                  {remainingForFreeShipping === 0
                    ? "You unlocked complimentary shipping."
                    : `Add ${formatMoney(remainingForFreeShipping, cart?.currency)} more for complimentary shipping.`}
                </div>
                <div className="h-1.5 w-full bg-border rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${shippingProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {!cart || cart.lines.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
                  <ShoppingBag size={28} className="text-faint" />
                  <p className="text-sm font-medium text-foreground">Your bag is empty</p>
                  <p className="text-xs text-muted">Add an item from the catalog to get started.</p>
                </div>
              ) : (
                cart.lines.map((line) => (
                  <div key={line.id} className="flex gap-3.5 pb-4 border-b border-rule">
                    <div className="w-16 h-20 rounded-sm bg-sunken overflow-hidden shrink-0 border border-border">
                      {line.imageUrl && (
                        <img
                          src={line.imageUrl}
                          alt={line.productTitle}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-foreground truncate">
                            {line.productTitle}
                          </div>
                          <div className="text-xs text-muted">{line.variantTitle}</div>
                        </div>
                        <button
                          type="button"
                          disabled={busyCart}
                          onClick={() => handleUpdateQty(line.id, 0)}
                          aria-label="Remove item"
                          className="text-faint hover:text-danger cursor-pointer"
                        >
                          <Trash size={14} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center border border-border rounded-sm">
                          <button
                            type="button"
                            disabled={busyCart}
                            onClick={() => handleUpdateQty(line.id, line.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="h-7 w-7 flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="px-2 text-xs tnum">{line.quantity}</span>
                          <button
                            type="button"
                            disabled={busyCart}
                            onClick={() => handleUpdateQty(line.id, line.quantity + 1)}
                            aria-label="Increase quantity"
                            className="h-7 w-7 flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <span className="text-sm font-medium tnum">
                          {formatMoney(line.lineTotalCents, line.currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart && cart.lines.length > 0 && (
              <div className="p-5 border-t border-border space-y-3 bg-surface">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">Subtotal</span>
                  <span className="font-semibold tnum text-foreground">
                    {formatMoney(cart.subtotalCents, cart.currency)}
                  </span>
                </div>
                <p className="text-xs text-faint">
                  Taxes and shipping calculated at checkout.
                </p>
                <button
                  type="button"
                  disabled={busyCart}
                  onClick={handleCheckout}
                  className="w-full h-11 rounded-sm bg-primary text-on-primary hover:bg-primary-hover font-medium text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {cart.mode === "shopify" ? "Checkout with Shopify" : "Complete demo order"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Demo Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4">
          <form
            onSubmit={submitDemoCheckout}
            className="card w-full max-w-md p-6 space-y-4 bg-background"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Demo Checkout</h3>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="text-muted hover:text-foreground cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-muted">
              Shopify is not connected yet, so this places a simulated order in your local D1 database.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="h-9 px-4 rounded-sm border border-border text-sm text-muted hover:text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyCart}
                className="h-9 px-4 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-sm font-medium cursor-pointer"
              >
                {busyCart ? "Placing order..." : "Place order"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
