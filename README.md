# OpenShop

**Your Shopify storefront and commerce workspace, in one deploy.**

[![Deploy to Clawnify](https://app.clawnify.com/deploy-button.svg)](https://app.clawnify.com/deploy?repo=clawnify/OpenShop)

An open-source bundle provided by [Clawnify.com](https://clawnify.com).

OpenShop pairs an editorial Astro storefront inspired by `vercel.shop` with the apps and AI agents that run a Shopify store day to day — while Shopify Admin stays your system of record for products, inventory, taxes, and Shop Pay checkout:

- **Website (Storefront)** — Server-rendered Astro storefront powered by the Shopify Storefront API (`2026-10`), with Schema.org product metadata, `/llms.txt` for AI shopping agents, instant bag drawer, Shop Pay checkout handoff, and a built-in sample catalog (with AI-generated product photos) until your store is connected. Your Shopify domain is enough to connect it; if Shopify is ever unreachable, shoppers see that the catalog is unavailable, never sample products.
- **Site chat (`OpenSiteChat`)** — Branded storefront assistant for sizing, shipping, and stock questions with human takeover.
- **Inbox (`OpenChannels`)** — Shared customer support inbox for order and return inquiries.
- **Returns (`OpenReturns`)** — Branded self-serve shopper returns portal (`/portal`), bonus store credit and exchange policy engine, prepaid EasyPost/Shippo labels, warehouse inspection, and chargeback evidence packets synced with Shopify Admin.
- **Newsletter (`OpenNewsletter`)** — Drop announcements, restock alerts, and customer campaigns.
- **Studio (`OpenStudio`)** — Product photography and launch campaign visuals.
- **Agents** — **Merchandiser** (hired on install), plus **Support** and **Creative** ready to hire in the sidebar.

<!-- clawnify:access:start -->
## Sign-in and access

On [Clawnify](https://clawnify.com), sign-in, access and roles are run by the platform, not written into these apps: they are the code where one mistake exposes your data.

- **One sign-in for every app.** Your team signs in to Clawnify once. These apps have no login page, password reset or user table of their own.
- **Private by default.** Only your workspace's members and agents can open them. Every other request is refused before it reaches the app's code. Owners can require two-factor sign-in. The bundle's website is public, as a website is; the apps behind it are not.
- **People and roles.** Each request carries the verified person (`user(c)` from `@clawnify/app`), and `members(env)` (0.4.20 and later) lists the workspace with names, photos and roles. `hasRole(c, "admin")` keeps an action to admins on Team plans and above.
- **Public only where declared.** Each app's own `clawnify.json` lists the paths it opens to anyone under `api.public_routes`. Everything else stays private.

Running these apps outside Clawnify? There is no sign-in in the code, so put your own in front of it. [How access works](https://docs.clawnify.com/concepts/apps/#who-can-open-your-app)
<!-- clawnify:access:end -->
