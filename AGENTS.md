# OpenShop workspace

This repo is a Clawnify **bundle**: a public Shopify storefront website, five
app repos, and three agents that together run an online store around Shopify
Admin. Apps are **referenced by repo** and never copied here; each keeps its
own verification pin and update path. Layout:

- `clawnify.json` — the root manifest: `bundle.website` (the `website/` overlay),
  `bundle.apps[]` by repo (with the display `name` each member gets at install),
  `bundle.agents[]` by path with a `required` flag, `deploy.prompts`.
  `workspace.org` is `null` because this repo is a template; it is bound to an
  org at install.
- `website/` — the public storefront website overlay (`src/components/ShopStorefront.astro`,
  `src/tree/`, `src/theme.json`, `DESIGN.md`).
- `agents/<name>/` — the bundle's agents (`AGENT.md`).
- `apps/<slug>/` — each member app as a git submodule pinned at its verified
  commit, moved forward weekly by `.github/workflows/sync-member-pins.yml`.
  Read-only here: install ignores these folders, and member changes go upstream
  to the member repo.
- `docs/` — the getting-started narrative.

## Editing rules

- **Fix a member app upstream.** There is no copy of Site chat, Inbox, Returns,
  Newsletter, or Studio here to edit. A generic improvement is a PR to its
  `clawnify/Open*` repo; re-verification advances the pin every install uses.
- **Bundle-level work belongs here:** `website/*`, `agents/*`, `docs/`, the
  root manifest.
- **Never commit `.env` files or `.clawnify/` folders.** Never echo tokens.
- This repo never knows about an org. Do not `clawnify link` or `clawnify org
  use` inside it.

## Installing by hand

Inside a workspace bound to the target org, deploy the storefront overlay, each
member app from its repo, then the agents from this repo:

```bash
clawnify deploy --from clawnify/OpenSiteChat
clawnify deploy --from clawnify/OpenChannels
clawnify deploy --from clawnify/OpenReturns
clawnify deploy --from clawnify/OpenNewsletter
clawnify deploy --from clawnify/OpenStudio
clawnify deploy agents/merchandiser            # required
clawnify deploy agents/support agents/creative # optional, plan permitting
```

Then read `docs/GETTING-STARTED.md` with the agent.

Docs: https://docs.clawnify.com/llms.txt
