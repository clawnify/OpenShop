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
  updateDemoCartLine,
} from "../store.js";

const CATALOG_CACHE = "public, max-age=30, stale-while-revalidate=300";

function formatPrice(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

function requestIp(headers: Headers): string | undefined {
  return (
    headers.get("CF-Connecting-IP") ||
    headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    undefined
  );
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
    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    const collections = live
      ? await fetchShopifyCollections(settings.shopifyDomain, settings.shopifyStorefrontToken, ip)
      : await listDemoCollections();

    return c.json(
      {
        storeName: settings.storeName,
        tagline: settings.tagline,
        announcement: settings.announcement,
        mode: live ? "shopify" : "demo",
        freeShippingThresholdCents: settings.freeShippingThresholdCents,
        currency: settings.currency,
        featuredCollection: settings.featuredCollection,
        collections,
      },
      200,
      { "Cache-Control": CATALOG_CACHE },
    );
  });

  // Product list with optional collection + search query
  app.get("/api/public/store/products", async (c) => {
    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const collection = c.req.query("collection") || undefined;
    const query = c.req.query("q") || undefined;
    const ip = requestIp(c.req.raw.headers);

    const products = live
      ? await fetchShopifyProducts(settings.shopifyDomain, settings.shopifyStorefrontToken, {
          collection,
          query,
          buyerIp: ip,
        })
      : await listDemoProducts({ collection, query });

    return c.json(
      { mode: live ? "shopify" : "demo", products },
      200,
      { "Cache-Control": CATALOG_CACHE },
    );
  });

  // Single product by handle
  app.get("/api/public/store/products/:handle", async (c) => {
    const handle = c.req.param("handle");
    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    const product = live
      ? await fetchShopifyProductByHandle(
          settings.shopifyDomain,
          settings.shopifyStorefrontToken,
          handle,
          ip,
        )
      : await getDemoProductByHandle(handle);

    if (!product) return c.json({ error: "Product not found" }, 404);
    return c.json(
      { mode: live ? "shopify" : "demo", product },
      200,
      { "Cache-Control": CATALOG_CACHE },
    );
  });

  // Fetch or create cart
  app.get("/api/public/store/cart", async (c) => {
    const cartId = c.req.query("cartId") || "";
    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    if (live) {
      if (cartId && cartId.startsWith("gid://shopify/Cart/")) {
        const existing = await fetchShopifyCart(
          settings.shopifyDomain,
          settings.shopifyStorefrontToken,
          cartId,
          ip,
        );
        if (existing) return c.json(existing);
      }
      const created = await createShopifyCart(
        settings.shopifyDomain,
        settings.shopifyStorefrontToken,
        [],
        ip,
      );
      return c.json(created);
    }

    const demoCart = await getOrCreateDemoCart(cartId || undefined);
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

    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    if (live) {
      const cart =
        body.cartId && body.cartId.startsWith("gid://shopify/Cart/")
          ? await addShopifyCartLines(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              body.cartId,
              [{ merchandiseId: variantId, quantity }],
              ip,
            )
          : await createShopifyCart(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              [{ merchandiseId: variantId, quantity }],
              ip,
            );
      return c.json(cart);
    }

    const cart = await addDemoCartLine(body.cartId ?? "", variantId, quantity);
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

    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    if (live) {
      const cart =
        quantity === 0
          ? await removeShopifyCartLines(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              body.cartId,
              [body.lineId],
              ip,
            )
          : await updateShopifyCartLines(
              settings.shopifyDomain,
              settings.shopifyStorefrontToken,
              body.cartId,
              [{ id: body.lineId, quantity }],
              ip,
            );
      return c.json(cart);
    }

    const cart = await updateDemoCartLine(body.cartId, body.lineId, quantity);
    return c.json(cart);
  });

  // Remove line from cart
  app.delete("/api/public/store/cart/lines", async (c) => {
    const body = (await c.req.json()) as { cartId?: string; lineId?: string };
    if (!body.cartId || !body.lineId) {
      return c.json({ error: "cartId and lineId are required" }, 400);
    }

    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    if (live) {
      const cart = await removeShopifyCartLines(
        settings.shopifyDomain,
        settings.shopifyStorefrontToken,
        body.cartId,
        [body.lineId],
        ip,
      );
      return c.json(cart);
    }

    const cart = await updateDemoCartLine(body.cartId, body.lineId, 0);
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

    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const ip = requestIp(c.req.raw.headers);

    if (live) {
      const cart = await fetchShopifyCart(
        settings.shopifyDomain,
        settings.shopifyStorefrontToken,
        body.cartId,
        ip,
      );
      if (!cart || !cart.checkoutUrl) {
        return c.json({ error: "Shopify cart not found or empty" }, 404);
      }
      return c.json({ mode: "shopify", checkoutUrl: cart.checkoutUrl });
    }

    const customerName = body.customerName?.trim() || "Demo Customer";
    const customerEmail = body.customerEmail?.trim() || "customer@example.com";
    const order = await createDemoOrder(body.cartId, customerName, customerEmail);
    return c.json({ mode: "demo", order });
  });

  // Agent-ready catalog (AEO / GEO, inspired by vercel.shop/llms.txt)
  app.get("/store/llms.txt", async (c) => {
    const settings = await getSettings(c.env);
    const live = isShopifyConfigured(settings);
    const origin = new URL(c.req.url).origin;
    const ip = requestIp(c.req.raw.headers);

    const [collections, products] = await Promise.all([
      live
        ? fetchShopifyCollections(settings.shopifyDomain, settings.shopifyStorefrontToken, ip)
        : listDemoCollections(),
      live
        ? fetchShopifyProducts(settings.shopifyDomain, settings.shopifyStorefrontToken, {
            limit: 50,
            buyerIp: ip,
          })
        : listDemoProducts(),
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
      ...collections.map(
        (col) => `- [${col.title}](${origin}/store?collection=${col.handle}): ${col.description || col.handle}`,
      ),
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
