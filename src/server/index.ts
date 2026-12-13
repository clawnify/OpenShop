import { createApp } from "@clawnify/app";
import type { Env } from "./env.js";
import { registerAdmin } from "./routes/admin.js";
import { registerPublic } from "./routes/public.js";

const app = createApp<Env>({
  title: "OpenShop",
  version: "1.0.0",
  description:
    "Editorial Shopify storefront powered by the Storefront API, with persistent cart, Shop Pay checkout handoff, /store/llms.txt agent catalog, and built-in demo mode.",
});

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message || String(err) }, 500);
});

registerAdmin(app);
registerPublic(app);

export default app;
