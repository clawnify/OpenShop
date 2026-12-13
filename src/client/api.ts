export interface ShopVariant {
  id: string;
  title: string;
  availableForSale: boolean;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  selectedOptions: { name: string; value: string }[];
}

export interface ShopProduct {
  id: string;
  handle: string;
  title: string;
  description: string;
  collectionHandle: string;
  badge: string;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  images: { url: string; altText: string }[];
  variants: ShopVariant[];
  availableForSale: boolean;
  featured: boolean;
}

export interface ShopCollection {
  id: string;
  handle: string;
  title: string;
  description: string;
}

export interface ShopCartLine {
  id: string;
  variantId: string;
  productHandle: string;
  productTitle: string;
  variantTitle: string;
  imageUrl: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  currency: string;
}

export interface ShopCart {
  id: string;
  mode: "shopify" | "demo";
  checkoutUrl: string | null;
  totalQuantity: number;
  subtotalCents: number;
  currency: string;
  lines: ShopCartLine[];
}

export interface StoreBootstrap {
  storeName: string;
  tagline: string;
  announcement: string;
  mode: "shopify" | "demo";
  freeShippingThresholdCents: number;
  currency: string;
  featuredCollection: string;
  collections: ShopCollection[];
}

export interface OverviewData {
  storeName: string;
  mode: "shopify" | "demo";
  shopifyDomain: string;
  productCount: number;
  collectionCount: number;
  orderCount: number;
  storefrontPath: string;
  llmsTxtPath: string;
}

export interface SettingsView {
  storeName: string;
  tagline: string;
  announcement: string;
  shopifyDomain: string;
  hasToken: boolean;
  tokenPreview: string;
  tokenSource: "db" | "env" | "none";
  mode: "shopify" | "demo";
  freeShippingThresholdCents: number;
  currency: string;
  featuredCollection: string;
}

export interface DemoOrder {
  id: string;
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  items: ShopCartLine[];
  subtotalCents: number;
  currency: string;
  status: string;
  createdAt: string;
}

export function formatMoney(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
  }).format(cents / 100);
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const storeApi = {
  bootstrap: () => request<StoreBootstrap>("/api/public/store/bootstrap"),
  products: (opts: { collection?: string; q?: string } = {}) => {
    const params = new URLSearchParams();
    if (opts.collection && opts.collection !== "all") params.set("collection", opts.collection);
    if (opts.q?.trim()) params.set("q", opts.q.trim());
    const qs = params.toString();
    return request<{ mode: "shopify" | "demo"; products: ShopProduct[] }>(
      `/api/public/store/products${qs ? `?${qs}` : ""}`,
    );
  },
  product: (handle: string) =>
    request<{ mode: "shopify" | "demo"; product: ShopProduct }>(
      `/api/public/store/products/${encodeURIComponent(handle)}`,
    ),
  getCart: (cartId?: string) =>
    request<ShopCart>(
      `/api/public/store/cart${cartId ? `?cartId=${encodeURIComponent(cartId)}` : ""}`,
    ),
  addToCart: (cartId: string | undefined, variantId: string, quantity = 1) =>
    request<ShopCart>("/api/public/store/cart/lines", {
      method: "POST",
      body: JSON.stringify({ cartId, variantId, quantity }),
    }),
  updateCartLine: (cartId: string, lineId: string, quantity: number) =>
    request<ShopCart>("/api/public/store/cart/lines", {
      method: "PATCH",
      body: JSON.stringify({ cartId, lineId, quantity }),
    }),
  removeCartLine: (cartId: string, lineId: string) =>
    request<ShopCart>("/api/public/store/cart/lines", {
      method: "DELETE",
      body: JSON.stringify({ cartId, lineId }),
    }),
  checkout: (payload: { cartId: string; customerName?: string; customerEmail?: string }) =>
    request<{ mode: "shopify" | "demo"; checkoutUrl?: string; order?: DemoOrder }>(
      "/api/public/store/checkout",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
};

export const adminApi = {
  overview: () => request<OverviewData>("/api/overview"),
  settings: () => request<SettingsView>("/api/settings"),
  updateSettings: (payload: Record<string, unknown>) =>
    request<SettingsView>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  testShopify: (payload: { shopifyDomain?: string; shopifyStorefrontToken?: string }) =>
    request<{ ok: boolean; name: string; primaryDomainUrl: string; currencyCode: string }>(
      "/api/settings/test-shopify",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
  catalog: () =>
    request<{ mode: "shopify" | "demo"; collections: ShopCollection[]; products: ShopProduct[] }>(
      "/api/catalog",
    ),
  createProduct: (payload: {
    title: string;
    description?: string;
    collectionHandle?: string;
    priceCents: number;
    compareAtCents?: number | null;
    badge?: string;
    imageUrl?: string;
    sizes?: string[];
    featured?: boolean;
  }) =>
    request<{ id: string; handle: string }>("/api/catalog", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    request<{ ok: boolean }>(`/api/catalog/${encodeURIComponent(id)}`, { method: "DELETE" }),
  orders: () => request<{ orders: DemoOrder[] }>("/api/orders"),
};
