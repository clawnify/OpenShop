import { describe, expect, it, vi } from "vitest";
import {
  SHOPIFY_API_VERSION,
  createShopifyCart,
  fetchShopifyProducts,
  normalizeShopifyDomain,
  testShopifyConnection,
} from "./shopify.js";

describe("normalizeShopifyDomain", () => {
  it("normalizes bare handles, full URLs, and trailing slashes", () => {
    expect(normalizeShopifyDomain("acme-supply")).toBe("acme-supply.myshopify.com");
    expect(normalizeShopifyDomain("https://acme-supply.myshopify.com/")).toBe(
      "acme-supply.myshopify.com",
    );
    expect(normalizeShopifyDomain("  Shop.CustomDomain.com/admin ")).toBe("shop.customdomain.com");
    expect(normalizeShopifyDomain("")).toBe("");
  });
});

describe("Shopify Storefront GraphQL client", () => {
  it("uses 2026-10 and public access token header for public tokens", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          shop: {
            name: "Acme Supply",
            primaryDomain: { url: "https://acme-supply.myshopify.com" },
            paymentSettings: { currencyCode: "USD" },
          },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await testShopifyConnection("acme-supply", "pub_storefront_token");
    expect(SHOPIFY_API_VERSION).toBe("2026-10");
    expect(res.name).toBe("Acme Supply");
    expect(res.currencyCode).toBe("USD");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://acme-supply.myshopify.com/api/2026-10/graphql.json",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-Shopify-Storefront-Access-Token": "pub_storefront_token",
        }),
      }),
    );

    vi.unstubAllGlobals();
  });

  it("uses private token header and buyer IP for shpat_ delegate tokens", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          shop: {
            name: "Acme Private",
            primaryDomain: { url: "https://acme-supply.myshopify.com" },
            paymentSettings: { currencyCode: "EUR" },
          },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await testShopifyConnection("acme-supply", "shpat_private_token", "203.0.113.10");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://acme-supply.myshopify.com/api/2026-10/graphql.json",
      expect.objectContaining({
        headers: expect.objectContaining({
          "Shopify-Storefront-Private-Token": "shpat_private_token",
          "Shopify-Storefront-Buyer-IP": "203.0.113.10",
        }),
      }),
    );

    vi.unstubAllGlobals();
  });

  it("maps Shopify Storefront products and variants into ShopProduct", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          products: {
            nodes: [
              {
                id: "gid://shopify/Product/1",
                handle: "monolith-hoodie",
                title: "Monolith Hoodie",
                description: "480gsm organic fleece.",
                availableForSale: true,
                tags: ["Featured"],
                collections: { nodes: [{ handle: "apparel" }] },
                images: { nodes: [{ url: "https://cdn.shopify.com/hoodie.png", altText: "Hoodie" }] },
                variants: {
                  nodes: [
                    {
                      id: "gid://shopify/ProductVariant/11",
                      title: "M",
                      availableForSale: true,
                      price: { amount: "98.00", currencyCode: "USD" },
                      compareAtPrice: null,
                      selectedOptions: [{ name: "Size", value: "M" }],
                    },
                  ],
                },
              },
            ],
          },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const products = await fetchShopifyProducts("acme-supply", "pub_token");
    expect(products).toHaveLength(1);
    expect(products[0].priceCents).toBe(9800);
    expect(products[0].featured).toBe(true);
    expect(products[0].badge).toBe("Featured");
    expect(products[0].variants[0].id).toBe("gid://shopify/ProductVariant/11");

    vi.unstubAllGlobals();
  });

  it("creates a Shopify cart and maps checkoutUrl", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          cartCreate: {
            cart: {
              id: "gid://shopify/Cart/abc",
              checkoutUrl: "https://acme-supply.myshopify.com/cart/c/abc",
              totalQuantity: 2,
              cost: { subtotalAmount: { amount: "196.00", currencyCode: "USD" } },
              lines: {
                nodes: [
                  {
                    id: "gid://shopify/CartLine/1",
                    quantity: 2,
                    cost: { totalAmount: { amount: "196.00", currencyCode: "USD" } },
                    merchandise: {
                      id: "gid://shopify/ProductVariant/11",
                      title: "M",
                      price: { amount: "98.00", currencyCode: "USD" },
                      product: {
                        handle: "monolith-hoodie",
                        title: "Monolith Hoodie",
                        featuredImage: { url: "https://cdn.shopify.com/hoodie.png" },
                      },
                    },
                  },
                ],
              },
            },
            userErrors: [],
          },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const cart = await createShopifyCart("acme-supply", "pub_token", [
      { merchandiseId: "gid://shopify/ProductVariant/11", quantity: 2 },
    ]);
    expect(cart.mode).toBe("shopify");
    expect(cart.checkoutUrl).toBe("https://acme-supply.myshopify.com/cart/c/abc");
    expect(cart.subtotalCents).toBe(19600);
    expect(cart.lines[0].productTitle).toBe("Monolith Hoodie");

    vi.unstubAllGlobals();
  });
});
