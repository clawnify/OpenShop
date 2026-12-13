import { get, query, run } from "./db.js";
import { now, uid, type Env } from "./env.js";
import {
  normalizeShopifyDomain,
  type ShopCart,
  type ShopCartLine,
  type ShopCollection,
  type ShopProduct,
  type ShopVariant,
} from "./shopify.js";

export interface ShopSettings {
  orgId: string;
  storeName: string;
  tagline: string;
  announcement: string;
  shopifyDomain: string;
  shopifyStorefrontToken: string;
  freeShippingThresholdCents: number;
  currency: string;
  featuredCollection: string;
  updatedAt: string;
}

interface SettingsRow {
  org_id: string;
  store_name: string;
  tagline: string;
  announcement: string;
  shopify_domain: string;
  shopify_storefront_token: string;
  free_shipping_threshold_cents: number;
  currency: string;
  featured_collection: string;
  updated_at: string;
}

interface ProductRow {
  id: string;
  org_id: string;
  handle: string;
  title: string;
  description: string;
  collection_handle: string;
  price_cents: number;
  compare_at_cents: number | null;
  currency: string;
  badge: string;
  image_url: string;
  variants_json: string;
  in_stock: number;
  featured: number;
}

interface CollectionRow {
  id: string;
  org_id: string;
  handle: string;
  title: string;
  description: string;
  sort_order: number;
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

export function isShopifyConfigured(settings: ShopSettings): boolean {
  return Boolean(
    normalizeShopifyDomain(settings.shopifyDomain) && settings.shopifyStorefrontToken.trim(),
  );
}

export async function resolvePublicOrgId(env: Env["Bindings"]): Promise<string> {
  const row = await get<{ org_id: string }>(
    "SELECT org_id FROM shop_settings ORDER BY updated_at DESC LIMIT 1",
    [],
  );
  return row?.org_id ?? "default";
}

export async function getSettings(
  orgId: string,
  env: Env["Bindings"],
): Promise<ShopSettings> {
  let row = await get<SettingsRow>(
    "SELECT * FROM shop_settings WHERE org_id = ?",
    [orgId],
  );

  if (!row) {
    const defaultDomain = normalizeShopifyDomain(env.SHOPIFY_STORE_DOMAIN ?? "");
    const timestamp = now();
    await run(
      `INSERT OR IGNORE INTO shop_settings (
        org_id, store_name, tagline, announcement, shopify_domain,
        shopify_storefront_token, free_shipping_threshold_cents, currency,
        featured_collection, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orgId,
        "OpenShop Supply",
        "Essential objects for builders and teams.",
        "Free shipping on orders over $100 · Powered by Shopify Storefront API",
        defaultDomain,
        "",
        10000,
        "USD",
        "apparel",
        timestamp,
      ],
    );
    row = await get<SettingsRow>("SELECT * FROM shop_settings WHERE org_id = ?", [orgId]);
  }

  const dbDomain = normalizeShopifyDomain(row?.shopify_domain ?? "");
  const envDomain = normalizeShopifyDomain(env.SHOPIFY_STORE_DOMAIN ?? "");
  const dbToken = (row?.shopify_storefront_token ?? "").trim();
  const envToken = (env.SHOPIFY_STOREFRONT_TOKEN ?? "").trim();

  return {
    orgId,
    storeName: row?.store_name ?? "OpenShop Supply",
    tagline: row?.tagline ?? "Essential objects for builders and teams.",
    announcement:
      row?.announcement ?? "Free shipping on orders over $100 · Powered by Shopify Storefront API",
    shopifyDomain: dbDomain || envDomain,
    shopifyStorefrontToken: dbToken || envToken,
    freeShippingThresholdCents: row?.free_shipping_threshold_cents ?? 10000,
    currency: row?.currency ?? "USD",
    featuredCollection: row?.featured_collection ?? "apparel",
    updatedAt: row?.updated_at ?? now(),
  };
}

const SEED_COLLECTIONS = [
  { handle: "apparel", title: "Apparel", description: "Heavyweight organic cotton and technical outerwear.", sortOrder: 1 },
  { handle: "accessories", title: "Accessories", description: "Everyday carry, headwear, and utility gear.", sortOrder: 2 },
  { handle: "workspace", title: "Workspace", description: "Tactile tools for desks and studios.", sortOrder: 3 },
  { handle: "drinkware", title: "Drinkware", description: "Ceramic and insulated vessels for long builds.", sortOrder: 4 },
];

const SEED_PRODUCTS = [
  {
    handle: "monolith-heavyweight-hoodie",
    title: "Monolith Heavyweight Hoodie",
    description:
      "480gsm combed organic cotton fleece with a double-lined hood, dropped shoulders, and tonal chest mark. Pre-shrunk and garment-washed for structure.",
    collectionHandle: "apparel",
    priceCents: 9800,
    compareAtCents: null,
    badge: "Featured",
    imageUrl: "/api/public/store/media/hoodie.svg",
    featured: true,
    sizes: ["S", "M", "L", "XL"],
  },
  {
    handle: "grid-oversized-tee",
    title: "Grid Oversized Tee",
    description:
      "280gsm heavyweight jersey tee in crisp optical white with minimal geometric back print and reinforced collar rib.",
    collectionHandle: "apparel",
    priceCents: 4400,
    compareAtCents: null,
    badge: "New",
    imageUrl: "/api/public/store/media/tee.svg",
    featured: true,
    sizes: ["S", "M", "L", "XL"],
  },
  {
    handle: "ripstop-field-tote",
    title: "Ripstop Field Tote",
    description:
      "Water-resistant 420D nylon ripstop carryall with padded 16-inch laptop sleeve, internal key leash, and reinforced webbing handles.",
    collectionHandle: "accessories",
    priceCents: 6800,
    compareAtCents: 7800,
    badge: "Drop",
    imageUrl: "/api/public/store/media/tote.svg",
    featured: false,
    sizes: ["One Size"],
  },
  {
    handle: "anodized-keycap-set",
    title: "Anodized Keycap Set",
    description:
      "PBT dye-sublimated monochrome keycap set with crimson Esc accent. Compatible with Cherry MX and standard 60%–100% layouts.",
    collectionHandle: "workspace",
    priceCents: 6400,
    compareAtCents: null,
    badge: "Limited",
    imageUrl: "/api/public/store/media/keycaps.svg",
    featured: true,
    sizes: ["Base Kit"],
  },
  {
    handle: "matte-ceramic-mug",
    title: "Matte Ceramic Mug",
    description:
      "12oz stoneware mug finished in satin obsidian glaze with a raw ceramic foot ring. Dishwasher and microwave safe.",
    collectionHandle: "drinkware",
    priceCents: 2800,
    compareAtCents: null,
    badge: "",
    imageUrl: "/api/public/store/media/mug.svg",
    featured: false,
    sizes: ["12 oz"],
  },
  {
    handle: "studio-twill-cap",
    title: "Studio Twill Cap",
    description:
      "Unstructured 6-panel brushed cotton twill cap with low-profile crown, tonal embroidery, and brushed steel strap clasp.",
    collectionHandle: "accessories",
    priceCents: 3600,
    compareAtCents: null,
    badge: "",
    imageUrl: "/api/public/store/media/cap.svg",
    featured: false,
    sizes: ["Adjustable"],
  },
  {
    handle: "vacuum-travel-flask",
    title: "Vacuum Travel Flask",
    description:
      "Double-wall 18/8 stainless steel insulated bottle with powder-coated matte finish. Keeps drinks cold 24h or hot 12h.",
    collectionHandle: "drinkware",
    priceCents: 4200,
    compareAtCents: null,
    badge: "",
    imageUrl: "/api/public/store/media/flask.svg",
    featured: false,
    sizes: ["500 ml"],
  },
  {
    handle: "merino-wool-desk-mat",
    title: "Merino Wool Desk Mat",
    description:
      "4mm dense architectural felt desk pad with stitched perimeter and anti-slip natural rubber base. Sized for full keyboard + mouse setups.",
    collectionHandle: "workspace",
    priceCents: 5400,
    compareAtCents: null,
    badge: "New",
    imageUrl: "/api/public/store/media/deskmat.svg",
    featured: false,
    sizes: ["900 × 400 mm"],
  },
];

export async function ensureDemoCatalog(orgId: string): Promise<void> {
  const existing = await get<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM demo_collections WHERE org_id = ?",
    [orgId],
  );
  if ((existing?.cnt ?? 0) > 0) return;

  for (const col of SEED_COLLECTIONS) {
    await run(
      `INSERT OR IGNORE INTO demo_collections (id, org_id, handle, title, description, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [uid(), orgId, col.handle, col.title, col.description, col.sortOrder],
    );
  }

  for (const p of SEED_PRODUCTS) {
    const prodId = uid();
    const variants: ShopVariant[] = p.sizes.map((size, idx) => ({
      id: `${prodId}-v${idx + 1}`,
      title: size,
      availableForSale: true,
      priceCents: p.priceCents,
      compareAtCents: p.compareAtCents,
      currency: "USD",
      selectedOptions: [{ name: p.sizes.length > 1 ? "Size" : "Edition", value: size }],
    }));

    await run(
      `INSERT OR IGNORE INTO demo_products (
        id, org_id, handle, title, description, collection_handle,
        price_cents, compare_at_cents, currency, badge, image_url,
        variants_json, in_stock, featured, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        prodId,
        orgId,
        p.handle,
        p.title,
        p.description,
        p.collectionHandle,
        p.priceCents,
        p.compareAtCents,
        "USD",
        p.badge,
        p.imageUrl,
        JSON.stringify(variants),
        p.featured ? 1 : 0,
        now(),
      ],
    );
  }
}

function mapDemoProduct(row: ProductRow): ShopProduct {
  let variants: ShopVariant[] = [];
  try {
    variants = JSON.parse(row.variants_json) as ShopVariant[];
  } catch {
    variants = [];
  }
  if (variants.length === 0) {
    variants = [
      {
        id: `${row.id}-default`,
        title: "Default",
        availableForSale: row.in_stock === 1,
        priceCents: row.price_cents,
        compareAtCents: row.compare_at_cents,
        currency: row.currency,
        selectedOptions: [{ name: "Edition", value: "Standard" }],
      },
    ];
  }
  return {
    id: row.id,
    handle: row.handle,
    title: row.title,
    description: row.description,
    collectionHandle: row.collection_handle,
    badge: row.badge,
    priceCents: row.price_cents,
    compareAtCents: row.compare_at_cents,
    currency: row.currency,
    images: row.image_url ? [{ url: row.image_url, altText: row.title }] : [],
    variants,
    availableForSale: row.in_stock === 1,
    featured: row.featured === 1,
  };
}

export async function listDemoCollections(orgId: string): Promise<ShopCollection[]> {
  await ensureDemoCatalog(orgId);
  const rows = await query<CollectionRow>(
    "SELECT id, org_id, handle, title, description, sort_order FROM demo_collections WHERE org_id = ? ORDER BY sort_order ASC",
    [orgId],
  );
  return rows.map((r) => ({
    id: r.id,
    handle: r.handle,
    title: r.title,
    description: r.description,
  }));
}

export async function listDemoProducts(
  orgId: string,
  opts: { collection?: string; query?: string } = {},
): Promise<ShopProduct[]> {
  await ensureDemoCatalog(orgId);
  const clauses = ["org_id = ?"];
  const params: unknown[] = [orgId];

  if (opts.collection && opts.collection !== "all") {
    clauses.push("collection_handle = ?");
    params.push(opts.collection);
  }
  if (opts.query?.trim()) {
    clauses.push("(LOWER(title) LIKE ? OR LOWER(description) LIKE ?)");
    const q = `%${opts.query.trim().toLowerCase()}%`;
    params.push(q, q);
  }

  const rows = await query<ProductRow>(
    `SELECT * FROM demo_products WHERE ${clauses.join(" AND ")} ORDER BY featured DESC, created_at ASC`,
    params,
  );
  return rows.map(mapDemoProduct);
}

export async function getDemoProductByHandle(
  orgId: string,
  handle: string,
): Promise<ShopProduct | null> {
  await ensureDemoCatalog(orgId);
  const row = await get<ProductRow>(
    "SELECT * FROM demo_products WHERE org_id = ? AND handle = ?",
    [orgId, handle],
  );
  return row ? mapDemoProduct(row) : null;
}

export async function getOrCreateDemoCart(orgId: string, cartId?: string): Promise<ShopCart> {
  if (cartId) {
    const row = await get<{ id: string; items_json: string }>(
      "SELECT id, items_json FROM demo_carts WHERE id = ? AND org_id = ?",
      [cartId, orgId],
    );
    if (row) {
      return buildDemoCart(row.id, safeParseLines(row.items_json));
    }
  }
  const newId = uid();
  await run(
    "INSERT INTO demo_carts (id, org_id, shopify_cart_id, items_json, updated_at) VALUES (?, ?, '', '[]', ?)",
    [newId, orgId, now()],
  );
  return buildDemoCart(newId, []);
}

function safeParseLines(json: string): ShopCartLine[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as ShopCartLine[]) : [];
  } catch {
    return [];
  }
}

function buildDemoCart(id: string, lines: ShopCartLine[]): ShopCart {
  const totalQuantity = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  return {
    id,
    mode: "demo",
    checkoutUrl: null,
    totalQuantity,
    subtotalCents,
    currency: lines[0]?.currency ?? "USD",
    lines,
  };
}

export async function addDemoCartLine(
  orgId: string,
  cartId: string,
  variantId: string,
  quantity: number,
): Promise<ShopCart> {
  const cart = await getOrCreateDemoCart(orgId, cartId);
  const products = await listDemoProducts(orgId);

  let matchedProduct: ShopProduct | undefined;
  let matchedVariant: ShopVariant | undefined;
  for (const p of products) {
    const v = p.variants.find((item) => item.id === variantId);
    if (v) {
      matchedProduct = p;
      matchedVariant = v;
      break;
    }
  }
  if (!matchedProduct || !matchedVariant) {
    throw new Error("Product variant not found.");
  }

  const lines = [...cart.lines];
  const existingIdx = lines.findIndex((l) => l.variantId === variantId);
  if (existingIdx >= 0) {
    const nextQty = lines[existingIdx].quantity + quantity;
    lines[existingIdx] = {
      ...lines[existingIdx],
      quantity: nextQty,
      lineTotalCents: nextQty * matchedVariant.priceCents,
    };
  } else {
    lines.push({
      id: uid(),
      variantId: matchedVariant.id,
      productHandle: matchedProduct.handle,
      productTitle: matchedProduct.title,
      variantTitle: matchedVariant.title,
      imageUrl: matchedProduct.images[0]?.url ?? "",
      quantity,
      unitPriceCents: matchedVariant.priceCents,
      lineTotalCents: quantity * matchedVariant.priceCents,
      currency: matchedVariant.currency,
    });
  }

  await run(
    "UPDATE demo_carts SET items_json = ?, updated_at = ? WHERE id = ? AND org_id = ?",
    [JSON.stringify(lines), now(), cart.id, orgId],
  );
  return buildDemoCart(cart.id, lines);
}

export async function updateDemoCartLine(
  orgId: string,
  cartId: string,
  lineId: string,
  quantity: number,
): Promise<ShopCart> {
  const cart = await getOrCreateDemoCart(orgId, cartId);
  const lines =
    quantity <= 0
      ? cart.lines.filter((l) => l.id !== lineId)
      : cart.lines.map((l) =>
          l.id === lineId
            ? { ...l, quantity, lineTotalCents: quantity * l.unitPriceCents }
            : l,
        );

  await run(
    "UPDATE demo_carts SET items_json = ?, updated_at = ? WHERE id = ? AND org_id = ?",
    [JSON.stringify(lines), now(), cart.id, orgId],
  );
  return buildDemoCart(cart.id, lines);
}

export async function createDemoOrder(
  orgId: string,
  cartId: string,
  customerName: string,
  customerEmail: string,
): Promise<DemoOrder> {
  const cart = await getOrCreateDemoCart(orgId, cartId);
  if (cart.lines.length === 0) {
    throw new Error("Cart is empty.");
  }

  const orderId = uid();
  const orderNumber = `OS-${Math.floor(10000 + Math.random() * 90000)}`;
  const createdAt = now();

  await run(
    `INSERT INTO demo_orders (
      id, org_id, order_number, customer_email, customer_name,
      items_json, subtotal_cents, currency, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
    [
      orderId,
      orgId,
      orderNumber,
      customerEmail,
      customerName,
      JSON.stringify(cart.lines),
      cart.subtotalCents,
      cart.currency,
      createdAt,
    ],
  );

  // Clear the cart after order confirmation
  await run(
    "UPDATE demo_carts SET items_json = '[]', updated_at = ? WHERE id = ? AND org_id = ?",
    [now(), cart.id, orgId],
  );

  return {
    id: orderId,
    orderNumber,
    customerEmail,
    customerName,
    items: cart.lines,
    subtotalCents: cart.subtotalCents,
    currency: cart.currency,
    status: "confirmed",
    createdAt,
  };
}

export async function listDemoOrders(orgId: string): Promise<DemoOrder[]> {
  const rows = await query<{
    id: string;
    order_number: string;
    customer_email: string;
    customer_name: string;
    items_json: string;
    subtotal_cents: number;
    currency: string;
    status: string;
    created_at: string;
  }>(
    "SELECT * FROM demo_orders WHERE org_id = ? ORDER BY created_at DESC LIMIT 50",
    [orgId],
  );

  return rows.map((r) => ({
    id: r.id,
    orderNumber: r.order_number,
    customerEmail: r.customer_email,
    customerName: r.customer_name,
    items: safeParseLines(r.items_json),
    subtotalCents: r.subtotal_cents,
    currency: r.currency,
    status: r.status,
    createdAt: r.created_at,
  }));
}
