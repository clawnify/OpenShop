// @ts-expect-error node builtins for Vitest test harness only
import fs from "node:fs";
// @ts-expect-error node builtins for Vitest test harness only
import path from "node:path";
// @ts-expect-error node builtins for Vitest test harness only
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import app from "./index.js";

function createTestD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  const schema = fs.readFileSync(path.resolve(process.cwd(), "schema.sql"), "utf8");
  db.exec(schema);

  const makeStmt = (sql: string, params: unknown[] = []) => {
    const clean = params.map((p) => (p === undefined ? null : (p as null | number | string | Uint8Array)));
    const stmt = db.prepare(sql);
    return {
      bind: (...args: unknown[]) => makeStmt(sql, args),
      all: async <T = Record<string, unknown>>() => ({
        results: stmt.all(...(clean as never[])) as T[],
        success: true,
        meta: {},
      }),
      first: async <T = Record<string, unknown>>(col?: string) => {
        const row = stmt.get(...(clean as never[])) as Record<string, unknown> | undefined;
        if (!row) return null;
        return (col ? row[col] : row) as T;
      },
      run: async () => {
        const info = stmt.run(...(clean as never[]));
        return {
          success: true,
          results: [],
          meta: {
            changes: Number(info.changes),
            last_row_id: Number(info.lastInsertRowid),
          },
        };
      },
    };
  };

  return {
    prepare: (sql: string) => makeStmt(sql),
  } as unknown as D1Database;
}

describe("OpenShop routes (real SQLite + schema.sql)", () => {
  it("runs public storefront before admin without tenant split-brain, caches catalog, and enforces admin gates", async () => {
    const DB = createTestD1();
    const env = { DB };

    // 1. Public visitor hits bootstrap before any admin opens the app
    const bootRes = await app.request("/api/public/store/bootstrap", {}, env);
    expect(bootRes.status).toBe(200);
    expect(bootRes.headers.get("Cache-Control")).toContain("max-age=30");
    const boot = (await bootRes.json()) as {
      mode: string;
      storeName: string;
      collections: { handle: string }[];
    };
    expect(boot.mode).toBe("demo");
    expect(boot.collections).toHaveLength(4);

    // 2. Public products + detail
    const listRes = await app.request("/api/public/store/products", {}, env);
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("Cache-Control")).toContain("max-age=30");
    const list = (await listRes.json()) as { products: { handle: string; variants: { id: string }[] }[] };
    expect(list.products).toHaveLength(8);

    const detailRes = await app.request(
      "/api/public/store/products/monolith-heavyweight-hoodie",
      {},
      env,
    );
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as { product: { title: string; variants: { id: string }[] } };
    expect(detail.product.title).toBe("Monolith Heavyweight Hoodie");
    const variantId = detail.product.variants[0].id;

    // 3. Agent-ready /store/llms.txt
    const llmsRes = await app.request("/store/llms.txt", {}, env);
    expect(llmsRes.status).toBe(200);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain("Monolith Heavyweight Hoodie");
    expect(llmsText).toContain("/store/products/monolith-heavyweight-hoodie");

    // 4. Add to cart -> update qty -> demo checkout
    const addRes = await app.request(
      "/api/public/store/cart/lines",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, quantity: 2 }),
      },
      env,
    );
    expect(addRes.status).toBe(200);
    const cart = (await addRes.json()) as {
      id: string;
      totalQuantity: number;
      subtotalCents: number;
      lines: { id: string }[];
    };
    expect(cart.totalQuantity).toBe(2);
    expect(cart.subtotalCents).toBe(19600);

    const patchRes = await app.request(
      "/api/public/store/cart/lines",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cartId: cart.id, lineId: cart.lines[0].id, quantity: 3 }),
      },
      env,
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as { totalQuantity: number; subtotalCents: number };
    expect(patched.totalQuantity).toBe(3);
    expect(patched.subtotalCents).toBe(29400);

    const checkoutRes = await app.request(
      "/api/public/store/checkout",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId: cart.id,
          customerName: "Ada Lovelace",
          customerEmail: "ada@example.com",
        }),
      },
      env,
    );
    expect(checkoutRes.status).toBe(200);
    const checkout = (await checkoutRes.json()) as { mode: string; order: { subtotalCents: number } };
    expect(checkout.mode).toBe("demo");
    expect(checkout.order.subtotalCents).toBe(29400);

    // 5. Admin with a real org ID sees the exact same catalog and order (zero split-brain)
    const unauthOverview = await app.request("/api/overview", {}, env);
    expect(unauthOverview.status).toBe(401);

    const authHeaders = {
      "X-Clawnify-Org-Id": "org-real-999",
      "X-Clawnify-Caller": "user",
      "X-Clawnify-User-Id": "user-1",
      "X-Clawnify-User-Role": "member",
    };

    const overviewRes = await app.request("/api/overview", { headers: authHeaders }, env);
    expect(overviewRes.status).toBe(200);
    const overview = (await overviewRes.json()) as { orderCount: number; productCount: number };
    expect(overview.productCount).toBe(8);
    expect(overview.orderCount).toBe(1);

    // Member cannot update settings (requires admin)
    const memberPut = await app.request(
      "/api/settings",
      {
        method: "PUT",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ storeName: "Hack Shop" }),
      },
      env,
    );
    expect(memberPut.status).toBe(403);

    // Admin can update settings and token is masked on read
    const adminHeaders = {
      ...authHeaders,
      "X-Clawnify-User-Role": "admin",
      "Content-Type": "application/json",
    };
    const adminPut = await app.request(
      "/api/settings",
      {
        method: "PUT",
        headers: adminHeaders,
        body: JSON.stringify({
          storeName: "Vercel Supply",
          shopifyDomain: "vercel-supply",
          shopifyStorefrontToken: "pub_1234567890abcd",
        }),
      },
      env,
    );
    expect(adminPut.status).toBe(200);
    const updated = (await adminPut.json()) as {
      storeName: string;
      shopifyDomain: string;
      mode: string;
      tokenSource: string;
      tokenPreview: string;
    };
    expect(updated.storeName).toBe("Vercel Supply");
    expect(updated.shopifyDomain).toBe("vercel-supply.myshopify.com");
    expect(updated.mode).toBe("shopify");
    expect(updated.tokenSource).toBe("db");
    expect(updated.tokenPreview).toBe("pub_12••••abcd");

    // Disconnecting Shopify works even when env fallback credentials are set
    const envWithFallback = {
      DB,
      SHOPIFY_STORE_DOMAIN: "env-shop.myshopify.com",
      SHOPIFY_STOREFRONT_TOKEN: "env_token_secret",
    };
    const disconnectRes = await app.request(
      "/api/settings",
      {
        method: "PUT",
        headers: adminHeaders,
        body: JSON.stringify({ clearToken: true }),
      },
      envWithFallback,
    );
    expect(disconnectRes.status).toBe(200);
    const disconnected = (await disconnectRes.json()) as {
      mode: string;
      hasToken: boolean;
      tokenSource: string;
    };
    expect(disconnected.mode).toBe("demo");
    expect(disconnected.hasToken).toBe(false);
    expect(disconnected.tokenSource).toBe("none");
  });
});
