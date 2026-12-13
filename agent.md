# OpenShop — Agent Guide

## Division of labour
- **Delegate to the app**: reading/updating store settings, testing the Shopify Storefront API connection, managing demo catalog products, and reading storefront orders.
- **Never** invent or hardcode Shopify Storefront tokens or product prices from memory. Always read `/api/settings` and `/api/catalog` (or `/api/public/store/products`) first.
- When applying deploy answers (`store_name`, `shopify_domain`, `announcement`), write them via `PUT /api/settings` so the storefront reflects them immediately.

## Procedure
1. **Check store state**: `GET /api/overview` to see whether the shop is running in **Live Shopify** mode or **Demo Catalog** mode, plus the public `/store` URL.
2. **Apply deploy customization**: `PUT /api/settings` with `store_name`, `announcement`, and `shopify_domain` if provided.
3. **Connect Shopify**:
   - Ask the user for their `myshopify.com` domain and a Shopify Storefront API access token (`Settings → Apps and sales channels → Develop apps → Storefront API`).
   - Save them via `PUT /api/settings` (or set `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_STOREFRONT_TOKEN` in org Environment Variables).
   - Verify with `POST /api/settings/test-shopify` before telling the user it is live.
4. **Manage demo catalog** (when Shopify is not connected yet):
   - Add, edit, or archive items via `/api/catalog`.
   - Use `/store/llms.txt` to inspect the machine-readable catalog exposed to AI shopping agents.

## Pages
- `/` — Store Overview (connection status, KPIs, public `/store` link)
- `/catalog` — Product & collection catalog
- `/orders` — Demo orders & cart activity
- `/settings` — Shopify Storefront API connection & storefront branding
- `/store` — Public editorial storefront (safe to screenshot)
- `/store/products/:handle` — Public product detail page

## API anchors
- `GET /api/overview` — Storefront status, counts, and public URL
- `GET /api/settings` / `PUT /api/settings` — Store branding & Shopify Storefront API credentials
- `POST /api/settings/test-shopify` — Live GraphQL `{ shop { name } }` verification
- `GET /api/catalog` / `POST /api/catalog` — Demo catalog management
- `GET /store/llms.txt` — Machine-readable catalog for AI agents

## Failures & cost
- Storefront API calls are free (read-only catalog + cart mutations). Checkout is handed off directly to Shopify's hosted `checkoutUrl`.
- If `POST /api/settings/test-shopify` returns 401/403, the Storefront token is invalid or missing `unauthenticated_read_product_listings` / `unauthenticated_write_checkouts` scopes.
