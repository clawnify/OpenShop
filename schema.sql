-- OpenShop D1 Schema
-- Single in-place schema; migrations are managed per deployed instance.

CREATE TABLE IF NOT EXISTS shop_settings (
  org_id TEXT PRIMARY KEY,
  store_name TEXT NOT NULL DEFAULT 'OpenShop Supply',
  tagline TEXT NOT NULL DEFAULT 'Essential objects for builders and teams.',
  announcement TEXT NOT NULL DEFAULT 'Free shipping on orders over $100 · Powered by Shopify Storefront API',
  shopify_domain TEXT NOT NULL DEFAULT '',
  shopify_storefront_token TEXT NOT NULL DEFAULT '',
  free_shipping_threshold_cents INTEGER NOT NULL DEFAULT 10000,
  currency TEXT NOT NULL DEFAULT 'USD',
  featured_collection TEXT NOT NULL DEFAULT 'apparel',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS demo_collections (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE(org_id, handle)
);

CREATE TABLE IF NOT EXISTS demo_products (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  collection_handle TEXT NOT NULL DEFAULT 'apparel',
  price_cents INTEGER NOT NULL,
  compare_at_cents INTEGER,
  currency TEXT NOT NULL DEFAULT 'USD',
  badge TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  variants_json TEXT NOT NULL DEFAULT '[]',
  in_stock INTEGER NOT NULL DEFAULT 1,
  featured INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(org_id, handle)
);

CREATE TABLE IF NOT EXISTS demo_carts (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  shopify_cart_id TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS demo_orders (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_demo_products_org ON demo_products(org_id, featured, created_at);
CREATE INDEX IF NOT EXISTS idx_demo_collections_org ON demo_collections(org_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_demo_orders_org ON demo_orders(org_id, created_at DESC);
