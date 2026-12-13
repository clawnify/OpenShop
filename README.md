# OpenShop

**An editorial Shopify storefront you own.**

[![Deploy to Clawnify](https://app.clawnify.com/deploy-button.svg)](https://app.clawnify.com/deploy?repo=clawnify/OpenShop)

An open-source app template provided by [Clawnify.com](https://clawnify.com).

OpenShop pairs a fast React storefront inspired by `vercel.shop` with a Hono API and SQLite storage. Connect your Shopify Storefront API credentials to serve live products, collections, variants, and Shop Pay checkout — or explore immediately with the built-in 8-product demo catalog.

## What it does

- **Public storefront (`/store`, `/store/products/:handle`)**: Editorial monochrome grid, collection filters, live search, variant picker, slide-over bag drawer, free-shipping progress bar, and hosted Shopify Checkout handoff.
- **Agent-ready catalog (`/store/llms.txt`)**: Clean Markdown catalog with prices, collections, stock availability, and product links for AI shopping agents and answer engines.
- **Built-in Demo Mode**: Seeds 4 collections and 8 developer-supply products into SQLite on first visit, with a working cart and simulated order confirmation until Shopify is connected.
- **Store Admin (`/`, `/catalog`, `/orders`, `/settings`)**: Configure `SHOPIFY_STORE_DOMAIN` and `SHOPIFY_STOREFRONT_TOKEN`, run a live GraphQL connection test, customize branding, and manage demo products.

## Run it locally

```bash
pnpm install
pnpm dev
```

`pnpm test` runs the test suite. `pnpm typecheck` and `pnpm build` verify types and the production bundle.
