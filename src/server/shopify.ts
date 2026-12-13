// Typed Shopify Storefront GraphQL client (2025-01).
// Works identically on Cloudflare Workers and Node/Vitest.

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

export function normalizeShopifyDomain(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  if (!cleaned) return "";
  return cleaned.includes(".") ? cleaned : `${cleaned}.myshopify.com`;
}

const API_VERSION = "2025-01";

async function shopifyGraphql<T>(
  domain: string,
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const host = normalizeShopifyDomain(domain);
  if (!host || !token.trim()) {
    throw new Error("Shopify domain and Storefront access token are required.");
  }

  const res = await fetch(`https://${host}/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token.trim(),
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify Storefront API ${res.status}: ${text.slice(0, 200) || res.statusText}`);
  }

  const payload = (await res.json()) as {
    data?: T;
    errors?: { message: string }[];
  };

  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors.map((e) => e.message).join("; "));
  }
  if (!payload.data) {
    throw new Error("Shopify Storefront API returned empty data.");
  }
  return payload.data;
}

function toCents(amount: string | number | null | undefined): number {
  if (amount == null) return 0;
  const n = typeof amount === "number" ? amount : Number.parseFloat(amount);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

interface RawProductNode {
  id: string;
  handle: string;
  title: string;
  description: string;
  availableForSale: boolean;
  tags?: string[];
  collections?: { nodes: { handle: string }[] };
  images?: { nodes: { url: string; altText: string | null }[] };
  variants?: {
    nodes: {
      id: string;
      title: string;
      availableForSale: boolean;
      price: { amount: string; currencyCode: string };
      compareAtPrice?: { amount: string; currencyCode: string } | null;
      selectedOptions: { name: string; value: string }[];
    }[];
  };
}

function mapProduct(node: RawProductNode, fallbackCollection = "all"): ShopProduct {
  const variants: ShopVariant[] = (node.variants?.nodes ?? []).map((v) => ({
    id: v.id,
    title: v.title,
    availableForSale: v.availableForSale,
    priceCents: toCents(v.price.amount),
    compareAtCents: v.compareAtPrice ? toCents(v.compareAtPrice.amount) : null,
    currency: v.price.currencyCode || "USD",
    selectedOptions: v.selectedOptions ?? [],
  }));

  const first = variants[0];
  const collectionHandle = node.collections?.nodes?.[0]?.handle ?? fallbackCollection;
  const badge = (node.tags ?? []).find((t) => /^(new|featured|limited|drop)$/i.test(t)) ?? "";

  return {
    id: node.id,
    handle: node.handle,
    title: node.title,
    description: node.description,
    collectionHandle,
    badge,
    priceCents: first?.priceCents ?? 0,
    compareAtCents: first?.compareAtCents ?? null,
    currency: first?.currency ?? "USD",
    images: (node.images?.nodes ?? []).map((img) => ({
      url: img.url,
      altText: img.altText ?? node.title,
    })),
    variants,
    availableForSale: node.availableForSale,
    featured: (node.tags ?? []).some((t) => t.toLowerCase() === "featured"),
  };
}

const PRODUCT_FIELDS = `
  id
  handle
  title
  description
  availableForSale
  tags
  collections(first: 1) { nodes { handle } }
  images(first: 6) { nodes { url altText } }
  variants(first: 24) {
    nodes {
      id
      title
      availableForSale
      price { amount currencyCode }
      compareAtPrice { amount currencyCode }
      selectedOptions { name value }
    }
  }
`;

export async function testShopifyConnection(domain: string, token: string): Promise<{
  name: string;
  primaryDomainUrl: string;
  currencyCode: string;
}> {
  const data = await shopifyGraphql<{
    shop: {
      name: string;
      primaryDomain: { url: string };
      paymentSettings: { currencyCode: string };
    };
  }>(
    domain,
    token,
    `query TestShop {
      shop {
        name
        primaryDomain { url }
        paymentSettings { currencyCode }
      }
    }`,
  );
  return {
    name: data.shop.name,
    primaryDomainUrl: data.shop.primaryDomain.url,
    currencyCode: data.shop.paymentSettings.currencyCode,
  };
}

export async function fetchShopifyCollections(domain: string, token: string): Promise<ShopCollection[]> {
  const data = await shopifyGraphql<{
    collections: { nodes: { id: string; handle: string; title: string; description: string }[] };
  }>(
    domain,
    token,
    `query Collections {
      collections(first: 20) {
        nodes { id handle title description }
      }
    }`,
  );
  return data.collections.nodes;
}

export async function fetchShopifyProducts(
  domain: string,
  token: string,
  opts: { collection?: string; query?: string; limit?: number } = {},
): Promise<ShopProduct[]> {
  const first = Math.min(50, Math.max(1, opts.limit ?? 24));
  if (opts.collection && opts.collection !== "all") {
    const data = await shopifyGraphql<{
      collection: { products: { nodes: RawProductNode[] } } | null;
    }>(
      domain,
      token,
      `query CollectionProducts($handle: String!, $first: Int!) {
        collection(handle: $handle) {
          products(first: $first) {
            nodes { ${PRODUCT_FIELDS} }
          }
        }
      }`,
      { handle: opts.collection, first },
    );
    const nodes = data.collection?.products.nodes ?? [];
    const mapped = nodes.map((n) => mapProduct(n, opts.collection));
    if (opts.query?.trim()) {
      const q = opts.query.trim().toLowerCase();
      return mapped.filter(
        (p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
      );
    }
    return mapped;
  }

  const data = await shopifyGraphql<{
    products: { nodes: RawProductNode[] };
  }>(
    domain,
    token,
    `query Products($first: Int!, $query: String) {
      products(first: $first, query: $query) {
        nodes { ${PRODUCT_FIELDS} }
      }
    }`,
    { first, query: opts.query?.trim() || null },
  );
  return data.products.nodes.map((n) => mapProduct(n));
}

export async function fetchShopifyProductByHandle(
  domain: string,
  token: string,
  handle: string,
): Promise<ShopProduct | null> {
  const data = await shopifyGraphql<{ product: RawProductNode | null }>(
    domain,
    token,
    `query ProductByHandle($handle: String!) {
      product(handle: $handle) { ${PRODUCT_FIELDS} }
    }`,
    { handle },
  );
  return data.product ? mapProduct(data.product) : null;
}

interface RawCart {
  id: string;
  checkoutUrl: string;
  totalQuantity: number;
  cost: {
    subtotalAmount: { amount: string; currencyCode: string };
  };
  lines: {
    nodes: {
      id: string;
      quantity: number;
      cost: { totalAmount: { amount: string; currencyCode: string } };
      merchandise: {
        id: string;
        title: string;
        price: { amount: string; currencyCode: string };
        product: { handle: string; title: string; featuredImage?: { url: string } | null };
      };
    }[];
  };
}

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  cost {
    subtotalAmount { amount currencyCode }
  }
  lines(first: 50) {
    nodes {
      id
      quantity
      cost { totalAmount { amount currencyCode } }
      merchandise {
        ... on ProductVariant {
          id
          title
          price { amount currencyCode }
          product {
            handle
            title
            featuredImage { url }
          }
        }
      }
    }
  }
`;

function mapCart(cart: RawCart): ShopCart {
  return {
    id: cart.id,
    mode: "shopify",
    checkoutUrl: cart.checkoutUrl,
    totalQuantity: cart.totalQuantity,
    subtotalCents: toCents(cart.cost.subtotalAmount.amount),
    currency: cart.cost.subtotalAmount.currencyCode || "USD",
    lines: cart.lines.nodes.map((line) => ({
      id: line.id,
      variantId: line.merchandise.id,
      productHandle: line.merchandise.product.handle,
      productTitle: line.merchandise.product.title,
      variantTitle: line.merchandise.title,
      imageUrl: line.merchandise.product.featuredImage?.url ?? "",
      quantity: line.quantity,
      unitPriceCents: toCents(line.merchandise.price.amount),
      lineTotalCents: toCents(line.cost.totalAmount.amount),
      currency: line.cost.totalAmount.currencyCode || "USD",
    })),
  };
}

export async function createShopifyCart(
  domain: string,
  token: string,
  lines: { merchandiseId: string; quantity: number }[] = [],
): Promise<ShopCart> {
  const data = await shopifyGraphql<{
    cartCreate: { cart: RawCart | null; userErrors: { message: string }[] };
  }>(
    domain,
    token,
    `mutation CartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart { ${CART_FIELDS} }
        userErrors { message }
      }
    }`,
    { input: { lines } },
  );
  if (data.cartCreate.userErrors.length > 0) {
    throw new Error(data.cartCreate.userErrors.map((e) => e.message).join("; "));
  }
  if (!data.cartCreate.cart) throw new Error("Failed to create Shopify cart.");
  return mapCart(data.cartCreate.cart);
}

export async function fetchShopifyCart(domain: string, token: string, cartId: string): Promise<ShopCart | null> {
  const data = await shopifyGraphql<{ cart: RawCart | null }>(
    domain,
    token,
    `query GetCart($id: ID!) {
      cart(id: $id) { ${CART_FIELDS} }
    }`,
    { id: cartId },
  );
  return data.cart ? mapCart(data.cart) : null;
}

export async function addShopifyCartLines(
  domain: string,
  token: string,
  cartId: string,
  lines: { merchandiseId: string; quantity: number }[],
): Promise<ShopCart> {
  const data = await shopifyGraphql<{
    cartLinesAdd: { cart: RawCart | null; userErrors: { message: string }[] };
  }>(
    domain,
    token,
    `mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { message }
      }
    }`,
    { cartId, lines },
  );
  if (data.cartLinesAdd.userErrors.length > 0) {
    throw new Error(data.cartLinesAdd.userErrors.map((e) => e.message).join("; "));
  }
  if (!data.cartLinesAdd.cart) throw new Error("Failed to update Shopify cart.");
  return mapCart(data.cartLinesAdd.cart);
}

export async function updateShopifyCartLines(
  domain: string,
  token: string,
  cartId: string,
  lines: { id: string; quantity: number }[],
): Promise<ShopCart> {
  const data = await shopifyGraphql<{
    cartLinesUpdate: { cart: RawCart | null; userErrors: { message: string }[] };
  }>(
    domain,
    token,
    `mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
      cartLinesUpdate(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { message }
      }
    }`,
    { cartId, lines },
  );
  if (data.cartLinesUpdate.userErrors.length > 0) {
    throw new Error(data.cartLinesUpdate.userErrors.map((e) => e.message).join("; "));
  }
  if (!data.cartLinesUpdate.cart) throw new Error("Failed to update Shopify cart.");
  return mapCart(data.cartLinesUpdate.cart);
}

export async function removeShopifyCartLines(
  domain: string,
  token: string,
  cartId: string,
  lineIds: string[],
): Promise<ShopCart> {
  const data = await shopifyGraphql<{
    cartLinesRemove: { cart: RawCart | null; userErrors: { message: string }[] };
  }>(
    domain,
    token,
    `mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
      cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
        cart { ${CART_FIELDS} }
        userErrors { message }
      }
    }`,
    { cartId, lineIds },
  );
  if (data.cartLinesRemove.userErrors.length > 0) {
    throw new Error(data.cartLinesRemove.userErrors.map((e) => e.message).join("; "));
  }
  if (!data.cartLinesRemove.cart) throw new Error("Failed to remove Shopify cart line.");
  return mapCart(data.cartLinesRemove.cart);
}
