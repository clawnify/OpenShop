import { createRoute, hasRole, orgId, z } from "@clawnify/app";
import { run } from "../db.js";
import { fail, now, ok, OkSchema, slugify, uid, type App } from "../env.js";
import {
  fetchShopifyCollections,
  fetchShopifyProducts,
  normalizeShopifyDomain,
  testShopifyConnection,
} from "../shopify.js";
import {
  getSettings,
  isShopifyConfigured,
  listDemoCollections,
  listDemoOrders,
  listDemoProducts,
} from "../store.js";

function maskToken(token: string): string {
  const t = token.trim();
  if (!t) return "";
  if (t.length <= 8) return "••••••••";
  return `${t.slice(0, 6)}••••${t.slice(-4)}`;
}

const SettingsViewSchema = z
  .object({
    storeName: z.string(),
    tagline: z.string(),
    announcement: z.string(),
    shopifyDomain: z.string(),
    hasToken: z.boolean(),
    tokenPreview: z.string(),
    tokenSource: z.enum(["db", "env", "none"]),
    mode: z.enum(["shopify", "demo"]),
    freeShippingThresholdCents: z.number(),
    currency: z.string(),
    featuredCollection: z.string(),
  })
  .openapi("SettingsView");

const UpdateSettingsBody = z
  .object({
    storeName: z.string().min(1).max(80).optional(),
    tagline: z.string().max(200).optional(),
    announcement: z.string().max(200).optional(),
    shopifyDomain: z.string().max(120).optional(),
    shopifyStorefrontToken: z.string().max(200).optional(),
    clearToken: z.boolean().optional(),
    freeShippingThresholdCents: z.number().int().min(0).optional(),
    currency: z.string().min(3).max(3).optional(),
    featuredCollection: z.string().max(80).optional(),
  })
  .openapi("UpdateSettingsBody");

const CreateProductBody = z
  .object({
    title: z.string().min(1).max(120),
    description: z.string().max(1000).optional(),
    collectionHandle: z.string().min(1).max(60).optional(),
    priceCents: z.number().int().min(0),
    compareAtCents: z.number().int().min(0).nullable().optional(),
    badge: z.string().max(24).optional(),
    imageUrl: z.string().max(500).optional(),
    sizes: z.array(z.string().min(1).max(32)).max(12).optional(),
    featured: z.boolean().optional(),
  })
  .openapi("CreateProductBody");

export function registerAdmin(app: App) {
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/overview",
      summary: "Storefront overview and KPIs",
      responses: {
        200: ok(
          "Store overview",
          z.object({
            storeName: z.string(),
            mode: z.enum(["shopify", "demo"]),
            shopifyDomain: z.string(),
            productCount: z.number(),
            collectionCount: z.number(),
            orderCount: z.number(),
            storefrontPath: z.string(),
            llmsTxtPath: z.string(),
          }),
        ),
        401: fail("Unauthorized"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);

      const settings = await getSettings(c.env);
      const live = isShopifyConfigured(settings);
      const [collections, products, orders] = await Promise.all([
        live
          ? fetchShopifyCollections(settings.shopifyDomain, settings.shopifyStorefrontToken).catch(() => [])
          : listDemoCollections(),
        live
          ? fetchShopifyProducts(settings.shopifyDomain, settings.shopifyStorefrontToken, { limit: 50 }).catch(() => [])
          : listDemoProducts(),
        listDemoOrders(),
      ]);

      return c.json(
        {
          storeName: settings.storeName,
          mode: (live ? "shopify" : "demo") as "shopify" | "demo",
          shopifyDomain: settings.shopifyDomain,
          productCount: products.length,
          collectionCount: collections.length,
          orderCount: orders.length,
          storefrontPath: "/store",
          llmsTxtPath: "/store/llms.txt",
        },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/settings",
      summary: "Get store branding and Shopify connection status",
      responses: {
        200: ok("Settings", SettingsViewSchema),
        401: fail("Unauthorized"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);

      const s = await getSettings(c.env);
      const live = isShopifyConfigured(s);
      return c.json(
        {
          storeName: s.storeName,
          tagline: s.tagline,
          announcement: s.announcement,
          shopifyDomain: s.shopifyDomain,
          hasToken: Boolean(s.shopifyStorefrontToken),
          tokenPreview: maskToken(s.shopifyStorefrontToken),
          tokenSource: s.tokenSource,
          mode: (live ? "shopify" : "demo") as "shopify" | "demo",
          freeShippingThresholdCents: s.freeShippingThresholdCents,
          currency: s.currency,
          featuredCollection: s.featuredCollection,
        },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "put",
      path: "/api/settings",
      summary: "Update store branding or Shopify Storefront API credentials",
      request: { body: { content: { "application/json": { schema: UpdateSettingsBody } } } },
      responses: {
        200: ok("Updated settings", SettingsViewSchema),
        401: fail("Unauthorized"),
        403: fail("Forbidden"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);
      if (!hasRole(c, "admin")) {
        return c.json({ error: "Only admins can update store settings." }, 403);
      }

      const body = c.req.valid("json");
      const current = await getSettings(c.env);

      let nextDomain =
        body.shopifyDomain !== undefined
          ? normalizeShopifyDomain(body.shopifyDomain)
          : current.shopifyDomain;

      let nextToken = current.tokenSource === "db" ? current.shopifyStorefrontToken : "";
      let nextDisabled = current.shopifyDisabled;

      if (body.clearToken) {
        nextDomain = "";
        nextToken = "";
        nextDisabled = true;
      } else if (body.shopifyStorefrontToken !== undefined && body.shopifyStorefrontToken.trim()) {
        nextToken = body.shopifyStorefrontToken.trim();
        nextDisabled = false;
      } else if (body.shopifyDomain !== undefined && nextDomain) {
        nextDisabled = false;
      }

      await run(
        `UPDATE shop_settings SET
          store_name = ?,
          tagline = ?,
          announcement = ?,
          shopify_domain = ?,
          shopify_storefront_token = ?,
          shopify_disabled = ?,
          free_shipping_threshold_cents = ?,
          currency = ?,
          featured_collection = ?,
          updated_at = ?
        WHERE id = 1`,
        [
          body.storeName ?? current.storeName,
          body.tagline ?? current.tagline,
          body.announcement ?? current.announcement,
          nextDomain,
          nextToken,
          nextDisabled ? 1 : 0,
          body.freeShippingThresholdCents ?? current.freeShippingThresholdCents,
          (body.currency ?? current.currency).toUpperCase(),
          body.featuredCollection ?? current.featuredCollection,
          now(),
        ],
      );

      const updated = await getSettings(c.env);
      const live = isShopifyConfigured(updated);
      return c.json(
        {
          storeName: updated.storeName,
          tagline: updated.tagline,
          announcement: updated.announcement,
          shopifyDomain: updated.shopifyDomain,
          hasToken: Boolean(updated.shopifyStorefrontToken),
          tokenPreview: maskToken(updated.shopifyStorefrontToken),
          tokenSource: updated.tokenSource,
          mode: (live ? "shopify" : "demo") as "shopify" | "demo",
          freeShippingThresholdCents: updated.freeShippingThresholdCents,
          currency: updated.currency,
          featuredCollection: updated.featuredCollection,
        },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/api/settings/test-shopify",
      summary: "Test live Shopify Storefront API connection",
      request: {
        body: {
          content: {
            "application/json": {
              schema: z.object({
                shopifyDomain: z.string().optional(),
                shopifyStorefrontToken: z.string().optional(),
              }),
            },
          },
        },
      },
      responses: {
        200: ok(
          "Shopify shop info",
          z.object({
            ok: z.boolean(),
            name: z.string(),
            primaryDomainUrl: z.string(),
            currencyCode: z.string(),
          }),
        ),
        400: fail("Missing or invalid credentials"),
        401: fail("Unauthorized"),
        403: fail("Forbidden"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);
      if (!hasRole(c, "admin")) {
        return c.json({ error: "Only admins can test Shopify credentials." }, 403);
      }

      const body = c.req.valid("json");
      const current = await getSettings(c.env);
      const domain = normalizeShopifyDomain(body.shopifyDomain || current.shopifyDomain);
      const token = (body.shopifyStorefrontToken || current.shopifyStorefrontToken).trim();

      if (!domain || !token) {
        return c.json({ error: "Provide both Shopify domain and Storefront access token." }, 400);
      }

      try {
        const info = await testShopifyConnection(domain, token);
        return c.json({ ok: true, ...info }, 200);
      } catch (err) {
        return c.json({ error: err instanceof Error ? err.message : String(err) }, 400);
      }
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/catalog",
      summary: "List products and collections in the active store",
      responses: {
        200: ok(
          "Catalog",
          z.object({
            mode: z.enum(["shopify", "demo"]),
            collections: z.array(z.any()),
            products: z.array(z.any()),
          }),
        ),
        401: fail("Unauthorized"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);

      const settings = await getSettings(c.env);
      const live = isShopifyConfigured(settings);
      const [collections, products] = await Promise.all([
        live
          ? fetchShopifyCollections(settings.shopifyDomain, settings.shopifyStorefrontToken)
          : listDemoCollections(),
        live
          ? fetchShopifyProducts(settings.shopifyDomain, settings.shopifyStorefrontToken, { limit: 50 })
          : listDemoProducts(),
      ]);

      return c.json(
        { mode: (live ? "shopify" : "demo") as "shopify" | "demo", collections, products },
        200,
      );
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/api/catalog",
      summary: "Add a product to the demo catalog",
      request: { body: { content: { "application/json": { schema: CreateProductBody } } } },
      responses: {
        201: ok("Created product", z.object({ id: z.string(), handle: z.string() })),
        401: fail("Unauthorized"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);

      const body = c.req.valid("json");
      const id = uid();
      const handle = `${slugify(body.title)}-${id.slice(0, 4)}`;
      const sizes = body.sizes && body.sizes.length > 0 ? body.sizes : ["Standard"];
      const variants = sizes.map((size, i) => ({
        id: `${id}-v${i + 1}`,
        title: size,
        availableForSale: true,
        priceCents: body.priceCents,
        compareAtCents: body.compareAtCents ?? null,
        currency: "USD",
        selectedOptions: [{ name: sizes.length > 1 ? "Size" : "Edition", value: size }],
      }));

      await run(
        `INSERT INTO demo_products (
          id, handle, title, description, collection_handle,
          price_cents, compare_at_cents, currency, badge, image_url,
          variants_json, in_stock, featured, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, 1, ?, ?)`,
        [
          id,
          handle,
          body.title,
          body.description ?? "",
          body.collectionHandle ?? "apparel",
          body.priceCents,
          body.compareAtCents ?? null,
          body.badge ?? "",
          body.imageUrl || "/api/public/store/media/hoodie.svg",
          JSON.stringify(variants),
          body.featured ? 1 : 0,
          now(),
        ],
      );

      return c.json({ id, handle }, 201);
    },
  );

  app.openapi(
    createRoute({
      method: "delete",
      path: "/api/catalog/:id",
      summary: "Delete a product from the demo catalog",
      request: { params: z.object({ id: z.string() }) },
      responses: {
        200: ok("Deleted", OkSchema),
        401: fail("Unauthorized"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);

      const { id } = c.req.valid("param");
      await run("DELETE FROM demo_products WHERE id = ?", [id]);
      return c.json({ ok: true }, 200);
    },
  );

  app.openapi(
    createRoute({
      method: "get",
      path: "/api/orders",
      summary: "List recent demo storefront orders",
      responses: {
        200: ok(
          "Orders",
          z.object({
            orders: z.array(
              z.object({
                id: z.string(),
                orderNumber: z.string(),
                customerEmail: z.string(),
                customerName: z.string(),
                items: z.array(z.unknown()),
                subtotalCents: z.number(),
                currency: z.string(),
                status: z.string(),
                createdAt: z.string(),
              }),
            ),
          }),
        ),
        401: fail("Unauthorized"),
      },
    }),
    async (c) => {
      if (!orgId(c)) return c.json({ error: "Unauthorized" }, 401);
      const orders = await listDemoOrders();
      return c.json({ orders }, 200);
    },
  );
}
