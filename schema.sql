-- OpenShop SQLite Schema
-- Single in-place schema; each deployed instance owns its own isolated database.

CREATE TABLE IF NOT EXISTS shop_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'OpenShop Supply',
  tagline TEXT NOT NULL DEFAULT 'Essential objects for builders and teams.',
  announcement TEXT NOT NULL DEFAULT 'Free shipping on orders over $100 · Powered by Shopify Storefront API',
  shopify_domain TEXT NOT NULL DEFAULT '',
  shopify_storefront_token TEXT NOT NULL DEFAULT '',
  shopify_disabled INTEGER NOT NULL DEFAULT 0,
  free_shipping_threshold_cents INTEGER NOT NULL DEFAULT 10000,
  currency TEXT NOT NULL DEFAULT 'USD',
  featured_collection TEXT NOT NULL DEFAULT 'apparel',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS demo_collections (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS demo_products (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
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
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS demo_carts (
  id TEXT PRIMARY KEY,
  shopify_cart_id TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS demo_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_demo_products_featured ON demo_products(featured, created_at);
CREATE INDEX IF NOT EXISTS idx_demo_collections_sort ON demo_collections(sort_order);
CREATE INDEX IF NOT EXISTS idx_demo_orders_created ON demo_orders(created_at DESC);
