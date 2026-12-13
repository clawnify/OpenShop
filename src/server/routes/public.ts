import { type App } from "../env.js";
import { renderProductSvg } from "../media.js";
import {
  addShopifyCartLines,
  createShopifyCart,
  fetchShopifyCart,
  fetchShopifyCollections,
  fetchShopifyProductByHandle,
  fetchShopifyProducts,
  removeShopifyCartLines,
  updateShopifyCartLines,
} from "../shopify.js";
import {
  addDemoCartLine,
  createDemoOrder,
  getDemoProductByHandle,
  getOrCreateDemoCart,
  getSettings,
  isShopifyConfigured,
  listDemoCollections,
  listDemoProducts,
  resolvePublicOrgId,
  updateDemoCartLine,
} from "../store.js";

function formatPrice(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function registerPublic(app: App) {
  // Public storefront artwork for demo catalog items
  app.get("/api/public/store/media/:file", (c) => {
    const file = c.req.param("file");
    const key = file.replace(/\.svg$/i, "");
    return c.body(renderProductSvg(key), 200, {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  });

  // Storefront bootstrap (branding + collections, never credentials)
  app.get("/api/public/store/bootstrap", async (c) => {
    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    const collections = live
      ? await fetchShopifyCollections(settings.shopifyDomain, settings.shopifyStorefrontToken)
      : await listDemoCollections(org);

    return c.json({
      storeName: settings.storeName,
      tagline: settings.tagline,
      announcement: settings.announcement,
      mode: live ? "shopify" : "demo",
      freeShippingThresholdCents: settings.freeShippingThresholdCents,
      currency: settings.currency,
      featuredCollection: settings.featuredCollection,
      collections,
    });
  });

  // Product list with optional collection + search query
  app.get("/api/public/store/products", async (c) => {
    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);
    const collection = c.req.query("collection") || undefined;
    const query = c.req.query("q") || undefined;

    const products = live
      ? await fetchShopifyProducts(settings.shopifyDomain, settings.shopifyStorefrontToken, {
          collection,
          query,
        })
      : await listDemoProducts(org, { collection, query });

    return c.json({ mode: live ? "shopify" : "demo", products });
  });

  // Single product by handle
  app.get("/api/public/store/products/:handle", async (c) => {
    const handle = c.req.param("handle");
    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    const product = live
      ? await fetchShopifyProductByHandle(
          settings.shopifyDomain,
          settings.shopifyStorefrontToken,
          handle,
        )
      : await getDemoProductByHandle(org, handle);

    if (!product) return c.json({ error: "Product not found" }, 404);
    return c.json({ mode: live ? "shopify" : "demo", product });
  });

  // Fetch or create cart
  app.get("/api/public/store/cart", async (c) => {
    const cartId = c.req.query("cartId") || "";
    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    if (live) {
      if (cartId && cartId.startsWith("gid://shopify/Cart/")) {
        const existing = await fetchShopifyCart(
          settings.shopifyDomain,
          settings.shopifyStorefrontToken,
          cartId,
        );
        if (existing) return c.json(existing);
      }
      const created = await createShopifyCart(
        settings.shopifyDomain,
        settings.shopifyStorefrontToken,
        [],
      );
      return c.json(created);
    }

    const demoCart = await getOrCreateDemoCart(org, cartId || undefined);
    return c.json(demoCart);
  });

  // Add line to cart
  app.post("/api/public/store/cart/lines", async (c) => {
    const body = (await c.req.json()) as {
      cartId?: string;
      variantId?: string;
      quantity?: number;
    };
    const variantId = body.variantId?.trim();
    const quantity = Math.max(1, Math.min(99, Number(body.quantity) || 1));
    if (!variantId) return c.json({ error: "variantId is required" }, 400);

    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    if (live) {
      const cart =
        body.cartId && body.cartId.startsWith("gid://shopify/Cart/")
          ? await addShopifyCartLines(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              body.cartId,
              [{ merchandiseId: variantId, quantity }],
            )
          : await createShopifyCart(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              [{ merchandiseId: variantId, quantity }],
            );
      return c.json(cart);
    }

    const cart = await addDemoCartLine(org, body.cartId ?? "", variantId, quantity);
    return c.json(cart);
  });

  // Update line quantity in cart
  app.patch("/api/public/store/cart/lines", async (c) => {
    const body = (await c.req.json()) as {
      cartId?: string;
      lineId?: string;
      quantity?: number;
    };
    if (!body.cartId || !body.lineId) {
      return c.json({ error: "cartId and lineId are required" }, 400);
    }
    const quantity = Math.max(0, Math.min(99, Number(body.quantity) || 0));

    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    if (live) {
      const cart =
        quantity === 0
          ? await removeShopifyCartLines(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              body.cartId,
              [body.lineId],
            )
          : await updateShopifyCartLines(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              body.cartId,
              [{ id: body.lineId, quantity }],
            );
      return c.json(cart);
    }

    const cart = await updateDemoCartLine(org, body.cartId, body.lineId, quantity);
    return c.json(cart);
  });

  // Remove line from cart
  app.delete("/api/public/store/cart/lines", async (c) => {
    const body = (await c.req.json()) as { cartId?: string; lineId?: string };
    if (!body.cartId || !body.lineId) {
      return c.json({ error: "cartId and lineId are required" }, 400);
    }

    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    if (live) {
      const cart = await removeShopifyCartLines(
        settings.shopifyDomain,
        settings.shopifyStorefrontToken,
        body.cartId,
        [body.lineId],
      );
      return c.json(cart);
    }

    const cart = await updateDemoCartLine(org, body.cartId, body.lineId, 0);
    return c.json(cart);
  });

  // Checkout (returns Shopify checkoutUrl in live mode, or creates demo order)
  app.post("/api/public/store/checkout", async (c) => {
    const body = (await c.req.json()) as {
      cartId?: string;
      customerName?: string;
      customerEmail?: string;
    };
    if (!body.cartId) return c.json({ error: "cartId is required" }, 400);

    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);

    if (live) {
      const cart = await fetchShopifyCart(
        settings.shopifyDomain,
        settings.shopifyStorefrontToken,
        body.cartId,
      );
      if (!cart || !cart.checkoutUrl) {
        return c.json({ error: "Shopify cart not found or empty" }, 404);
      }
      return c.json({ mode: "shopify", checkoutUrl: cart.checkoutUrl });
    }

    const customerName = body.customerName?.trim() || "Demo Customer";
    const customerEmail = body.customerEmail?.trim() || "customer@example.com";
    const order = await createDemoOrder(org, body.cartId, customerName, customerEmail);
    return c.json({ mode: "demo", order });
  });

  // Agent-ready catalog (AEO / GEO, inspired by vercel.shop/llms.txt)
  app.get("/store/llms.txt", async (c) => {
    const org = await resolvePublicOrgId(c.env);
    const settings = await getSettings(org, c.env);
    const live = isShopifyConfigured(settings);
    const origin = new URL(c.req.url).origin;

    const [collections, products] = await Promise.all([
      live
        ? fetchShopifyCollections(settings.shopifyDomain, settings.shopifyStorefrontToken)
        : listDemoCollections(org),
      live
        ? fetchShopifyProducts(settings.shopifyDomain, settings.shopifyStorefrontToken, { limit: 50 })
        : listDemoProducts(org),
    ]);

    const lines: string[] = [
      `# ${settings.storeName}`,
      "",
      `> ${settings.tagline}`,
      "",
      `Mode: ${live ? `Live Shopify (${settings.shopifyDomain})` : "Demo Catalog"}`,
      `Storefront: ${origin}/store`,
      "",
      "## Collections",
      ...collections.map((col) => `- [${col.title}](${origin}/store?collection=${col.handle}): ${col.description || col.handle}`),
      "",
      "## Products",
      ...products.flatMap((p) => [
        `### ${p.title}`,
        `- URL: ${origin}/store/products/${p.handle}`,
        `- Price: ${formatPrice(p.priceCents, p.currency)}`,
        `- Collection: ${p.collectionHandle}`,
        `- Availability: ${p.availableForSale ? "In stock" : "Out of stock"}`,
        `- Variants: ${p.variants.map((v) => v.title).join(", ")}`,
        p.description ? `- Description: ${p.description}` : "",
        "",
      ]),
    ];

    return c.text(lines.join("\n"), 200, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    });
  });
}
