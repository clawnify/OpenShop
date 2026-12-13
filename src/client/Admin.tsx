import { useEffect, useState } from "react";
import { AppNav, reportLocation, type AppNavItem } from "@clawnify/app/client";
import {
  ArrowSquareOut,
  CheckCircle,
  Copy,
  Package,
  Plug,
  Plus,
  ShoppingBag,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  adminApi,
  formatMoney,
  type DemoOrder,
  type OverviewData,
  type SettingsView,
  type ShopCollection,
  type ShopProduct,
} from "./api.js";

interface AdminProps {
  path: string;
  onNavigate: (to: string) => void;
}

export function Admin({ path, onNavigate }: AdminProps) {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [catalog, setCatalog] = useState<{
    mode: "shopify" | "demo";
    collections: ShopCollection[];
    products: ShopProduct[];
  } | null>(null);
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Settings form state
  const [storeName, setStoreName] = useState("");
  const [tagline, setTagline] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [shopifyDomain, setShopifyDomain] = useState("");
  const [shopifyToken, setShopifyToken] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingShopify, setTestingShopify] = useState(false);

  // Add demo product modal
  const [addingProduct, setAddingProduct] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPrice, setNewPrice] = useState("48.00");
  const [newCollection, setNewCollection] = useState("apparel");
  const [newDescription, setNewDescription] = useState("");

  const activeId = path.startsWith("/catalog")
    ? "catalog"
    : path.startsWith("/orders")
      ? "orders"
      : path.startsWith("/settings")
        ? "settings"
        : "overview";

  useEffect(() => {
    reportLocation(path);
  }, [path]);

  async function loadAll() {
    setError(null);
    try {
      const [ov, st, cat, ord] = await Promise.all([
        adminApi.overview(),
        adminApi.settings(),
        adminApi.catalog(),
        adminApi.orders(),
      ]);
      setOverview(ov);
      setSettings(st);
      setStoreName(st.storeName);
      setTagline(st.tagline);
      setAnnouncement(st.announcement);
      setShopifyDomain(st.shopifyDomain);
      setCatalog(cat);
      setOrders(ord.orders);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const navItems: AppNavItem[] = [
    { id: "overview", label: "Overview", href: "/", home: true },
    {
      id: "catalog",
      label: "Catalog",
      href: "/catalog",
      icon: "package",
      count: overview?.productCount,
    },
    {
      id: "orders",
      label: "Orders",
      href: "/orders",
      icon: "shopping-bag",
      count: overview?.orderCount,
    },
    { id: "settings", label: "Settings", href: "/settings", icon: "settings" },
  ];

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await adminApi.updateSettings({
        storeName,
        tagline,
        announcement,
        shopifyDomain,
        ...(shopifyToken.trim() ? { shopifyStorefrontToken: shopifyToken.trim() } : {}),
      });
      setSettings(updated);
      setShopifyToken("");
      setNotice("Store settings saved.");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleTestShopify() {
    setTestingShopify(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminApi.testShopify({
        shopifyDomain,
        shopifyStorefrontToken: shopifyToken.trim() || undefined,
      });
      setNotice(`Connected to "${res.name}" (${res.primaryDomainUrl}, ${res.currencyCode}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setTestingShopify(false);
    }
  }

  async function handleClearShopify() {
    setSavingSettings(true);
    setError(null);
    setNotice(null);
    try {
      await adminApi.updateSettings({ shopifyDomain: "", clearToken: true });
      setShopifyDomain("");
      setShopifyToken("");
      setNotice("Disconnected Shopify. Storefront reverted to Demo Catalog mode.");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const priceCents = Math.round(Number.parseFloat(newPrice) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      setError("Enter a valid price.");
      return;
    }
    try {
      await adminApi.createProduct({
        title: newTitle.trim(),
        description: newDescription.trim(),
        collectionHandle: newCollection,
        priceCents,
        sizes: ["S", "M", "L", "XL"],
      });
      setAddingProduct(false);
      setNewTitle("");
      setNewDescription("");
      setNotice("Product added to demo catalog.");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleDeleteProduct(id: string) {
    try {
      await adminApi.deleteProduct(id);
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const storefrontUrl = `${window.location.origin}/store`;

  function copyStorefrontUrl() {
    navigator.clipboard.writeText(storefrontUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-background text-foreground">
      <AppNav
        title={overview?.storeName ?? "OpenShop"}
        icon="shopping-bag"
        groups={[{ items: navItems }]}
        active={activeId}
        onNavigate={(item) => item.href && onNavigate(item.href)}
      />

      <main className="min-w-0 flex-1">
        {/* Toolbar */}
        <div className="h-10 border-b border-border px-6 flex items-center justify-between bg-background">
          <h1 className="text-sm font-semibold text-foreground">
            {activeId === "overview"
              ? "Overview"
              : activeId === "catalog"
                ? "Catalog"
                : activeId === "orders"
                  ? "Orders"
                  : "Settings"}
          </h1>
          <div className="flex items-center gap-2">
            <a
              href="/store"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-xs font-medium transition-colors"
            >
              <span>Open storefront</span>
              <ArrowSquareOut size={13} />
            </a>
          </div>
        </div>

        <div className="max-w-5xl mx-auto p-6 space-y-6">
          {error && (
            <div className="rounded-sm bg-danger-tint text-danger px-4 py-3 text-sm flex items-center gap-2">
              <WarningCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="rounded-sm bg-success-tint text-success px-4 py-3 text-sm flex items-center gap-2">
              <CheckCircle size={16} className="shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* Overview */}
          {activeId === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="card p-5 space-y-1">
                  <div className="text-xs font-medium text-muted">
                    Mode
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        overview?.mode === "shopify" ? "bg-success" : "bg-warning"
                      }`}
                    />
                    <span className="text-lg font-semibold text-foreground">
                      {overview?.mode === "shopify" ? "Live Shopify" : "Demo Catalog"}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {overview?.mode === "shopify"
                      ? overview.shopifyDomain
                      : "Connect Shopify in Settings to go live"}
                  </p>
                </div>

                <div className="card p-5 space-y-1">
                  <div className="text-xs font-medium text-muted">
                    Products
                  </div>
                  <div className="text-[1.375rem] font-semibold tnum text-foreground pt-1">
                    {overview?.productCount ?? "—"}
                  </div>
                  <p className="text-xs text-muted">
                    Across {overview?.collectionCount ?? 0} collections
                  </p>
                </div>

                <div className="card p-5 space-y-1">
                  <div className="text-xs font-medium text-muted">
                    Demo Orders
                  </div>
                  <div className="text-[1.375rem] font-semibold tnum text-foreground pt-1">
                    {overview?.orderCount ?? 0}
                  </div>
                  <p className="text-xs text-muted">Simulated local orders</p>
                </div>
              </div>

              <div className="card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">Public storefront</h2>
                    <p className="text-sm text-muted">
                      Share your storefront URL or point AI shopping agents at the machine-readable catalog.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={copyStorefrontUrl}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-sm border border-border text-xs font-medium text-foreground hover:bg-sunken cursor-pointer"
                    >
                      <Copy size={13} />
                      <span>{copied ? "Copied" : "Copy URL"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate("/store")}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-xs font-medium cursor-pointer"
                    >
                      <span>Preview in tab</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-sm bg-sunken px-3.5 py-2.5 text-xs">
                    <div className="text-muted mb-0.5">Storefront</div>
                    <a href="/store" target="_blank" rel="noreferrer" className="font-mono text-foreground underline">
                      {storefrontUrl}
                    </a>
                  </div>
                  <div className="rounded-sm bg-sunken px-3.5 py-2.5 text-xs">
                    <div className="text-muted mb-0.5">Agent catalog (AEO / GEO)</div>
                    <a href="/store/llms.txt" target="_blank" rel="noreferrer" className="font-mono text-foreground underline">
                      {window.location.origin}/store/llms.txt
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Catalog */}
          {activeId === "catalog" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    {catalog?.mode === "shopify" ? "Shopify Catalog (Read-only)" : "Demo Catalog"}
                  </h2>
                  <p className="text-xs text-muted">
                    {catalog?.mode === "shopify"
                      ? "Synced live from your Shopify Storefront API."
                      : "Seeded products used until you connect a Shopify store."}
                  </p>
                </div>
                {catalog?.mode === "demo" && (
                  <button
                    type="button"
                    onClick={() => setAddingProduct((v) => !v)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-xs font-medium cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add product</span>
                  </button>
                )}
              </div>

              {addingProduct && (
                <form onSubmit={handleCreateProduct} className="card p-5 space-y-4">
                  <h3 className="text-sm font-semibold">New demo product</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">Title</label>
                      <input
                        type="text"
                        required
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Studio Crewneck"
                        className="w-full h-8 px-2.5 rounded-sm border border-border bg-background text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">Price (USD)</label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-sm border border-border bg-background text-sm tnum"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1">Collection</label>
                      <select
                        value={newCollection}
                        onChange={(e) => setNewCollection(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-sm border border-border bg-background text-sm"
                      >
                        {(catalog?.collections ?? []).map((c) => (
                          <option key={c.id} value={c.handle}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">Description</label>
                    <input
                      type="text"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Heavyweight brushed fleece..."
                      className="w-full h-8 px-2.5 rounded-sm border border-border bg-background text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingProduct(false)}
                      className="h-8 px-3 rounded-sm border border-border text-xs text-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-8 px-3 rounded-sm bg-primary text-on-primary text-xs font-medium cursor-pointer"
                    >
                      Save product
                    </button>
                  </div>
                </form>
              )}

              <div className="card overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-sunken text-xs text-muted">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Product</th>
                      <th className="py-2.5 px-4 font-medium">Collection</th>
                      <th className="py-2.5 px-4 font-medium">Variants</th>
                      <th className="py-2.5 px-4 font-medium text-right">Price</th>
                      {catalog?.mode === "demo" && <th className="py-2.5 px-4 w-12" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {(catalog?.products ?? []).map((p) => (
                      <tr key={p.id} className="hover:bg-sunken/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-10 rounded-xs bg-sunken border border-border overflow-hidden shrink-0 flex items-center justify-center">
                              {p.images[0] ? (
                                <img src={p.images[0].url} alt={p.title} className="w-full h-full object-cover" />
                              ) : (
                                <Package size={15} className="text-faint" />
                              )}
                            </div>
                            <div>
                              <div className="font-medium text-foreground">{p.title}</div>
                              <div className="text-xs text-faint font-mono">{p.handle}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted capitalize">{p.collectionHandle}</td>
                        <td className="py-3 px-4 text-xs text-muted tnum">{p.variants.length}</td>
                        <td className="py-3 px-4 text-right font-medium tnum">
                          {formatMoney(p.priceCents, p.currency)}
                        </td>
                        {catalog?.mode === "demo" && (
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              aria-label={`Delete ${p.title}`}
                              className="text-faint hover:text-danger cursor-pointer"
                            >
                              <Trash size={14} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Orders */}
          {activeId === "orders" && (
            <div className="card overflow-hidden">
              {orders.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <ShoppingBag size={28} className="mx-auto text-faint" />
                  <p className="text-sm font-medium text-foreground">No demo orders yet</p>
                  <p className="text-xs text-muted">
                    When Shopify is connected, orders go directly to your Shopify Admin.
                  </p>
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-sunken text-xs text-muted">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Order</th>
                      <th className="py-2.5 px-4 font-medium">Customer</th>
                      <th className="py-2.5 px-4 font-medium">Items</th>
                      <th className="py-2.5 px-4 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 px-4 font-mono text-xs font-medium">{o.orderNumber}</td>
                        <td className="py-3 px-4">
                          <div className="text-sm font-medium">{o.customerName}</div>
                          <div className="text-xs text-muted">{o.customerEmail}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted">
                          {o.items.map((i) => `${i.quantity}× ${i.productTitle}`).join(", ")}
                        </td>
                        <td className="py-3 px-4 text-right font-medium tnum">
                          {formatMoney(o.subtotalCents, o.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Settings */}
          {activeId === "settings" && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              <div className="card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-foreground">Shopify Storefront API</h2>
                    <p className="text-xs text-muted">
                      Connect your Shopify store to serve live products, inventory, and Shop Pay checkout.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-xs text-xs font-medium ${
                      settings?.mode === "shopify"
                        ? "bg-success-tint text-success"
                        : "bg-warning-tint text-warning"
                    }`}
                  >
                    {settings?.mode === "shopify" ? "Connected" : "Demo Mode"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">
                      Shopify store domain
                    </label>
                    <input
                      type="text"
                      value={shopifyDomain}
                      onChange={(e) => setShopifyDomain(e.target.value)}
                      placeholder="acme-supply.myshopify.com"
                      className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">
                      Storefront API public access token
                    </label>
                    <input
                      type="password"
                      value={shopifyToken}
                      onChange={(e) => setShopifyToken(e.target.value)}
                      placeholder={
                        settings?.hasToken
                          ? `${settings.tokenPreview} (${settings.tokenSource === "env" ? "from env" : "saved"})`
                          : "Public Storefront token (or set SHOPIFY_STOREFRONT_TOKEN in env)"
                      }
                      className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm font-mono"
                    />
                    <p className="text-xs text-faint mt-1">
                      Use Shopify&apos;s public Storefront token here. Keep private delegate tokens (shpat_…) in Environment Variables.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={testingShopify}
                    onClick={handleTestShopify}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-sm border border-border text-xs font-medium text-foreground hover:bg-sunken cursor-pointer"
                  >
                    <Plug size={14} />
                    <span>{testingShopify ? "Testing..." : "Test connection"}</span>
                  </button>
                  {settings?.hasToken && (
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={handleClearShopify}
                      className="h-8 px-3 rounded-sm text-xs text-danger hover:bg-danger-tint cursor-pointer"
                    >
                      Disconnect Shopify
                    </button>
                  )}
                </div>
              </div>

              <div className="card p-6 space-y-4">
                <h2 className="text-base font-semibold text-foreground">Storefront branding</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">Store name</label>
                    <input
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">Tagline</label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1">
                    Announcement bar
                  </label>
                  <input
                    type="text"
                    value={announcement}
                    onChange={(e) => setAnnouncement(e.target.value)}
                    className="w-full h-9 px-3 rounded-sm border border-border bg-background text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="h-9 px-5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-sm font-medium cursor-pointer"
                >
                  {savingSettings ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
