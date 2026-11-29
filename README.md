# NuuStudio Brochure site (EmDash on Cloudflare)

A starter for client brochure sites: [EmDash](https://github.com/emdash-cms/emdash) on Astro, with the
[NuuStudio](https://nuu.studio) visual builder, running on Cloudflare Workers. Content lives in D1,
media in R2.

It comes with Home, About, Services and Contact pages and a primary menu. Design each page in
NuuStudio, and the header, footer, popups and 404 page in Theme Builder.

## NuuStudio Launch sets it up

**Dashboard → Launch → Brochure site** on [nuu.studio](https://nuu.studio) does everything for you, on
your own GitHub and Cloudflare accounts:

1. It creates the client's private repo from this template.
2. It creates a D1 database and an R2 bucket on your Cloudflare account, named after the site.
3. It stores the deploy secrets and variables on the repo and runs **Deploy** (`.github/workflows/deploy.yml`).
4. The site goes live at `https://<site>.<your-subdomain>.workers.dev`. Its admin is at `/_emdash/admin`.
   Open the admin to finish EmDash's setup and create the first account.

After that, every push to `main` deploys again.

### What the workflow uses

| Name | Kind | What it's for |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | `wrangler deploy` |
| `CLOUDFLARE_ACCOUNT_ID` | secret | `wrangler deploy` |
| `NUU_LICENSE_KEY` | secret | installs `@nuustudio/*` from the NuuStudio registry |
| `NUU_WORKER_NAME` | variable | the Worker's name |
| `NUU_D1_DATABASE_NAME`, `NUU_D1_DATABASE_ID` | variables | the D1 database (binding `DB`) |
| `NUU_R2_BUCKET` | variable | the R2 bucket (binding `MEDIA`) |
| `NUU_NPM_REGISTRY` | variable | the NuuStudio registry (default `https://nuu.studio/api/npm`) |

`scripts/wrangler-config.mjs` writes the variables into `wrangler.jsonc` before the build. Pushes are
skipped until `NUU_WORKER_NAME` is set, so a repo fresh from the template doesn't fail.

There's no D1 migration step: EmDash creates and upgrades its tables itself on the first request and
during setup.

On deploy, Wrangler also creates a KV namespace for sessions (binding `SESSION`, used for sign-in), so
the API token needs **Workers KV Storage (edit)** as well as Workers Scripts, D1 and R2.

### Cloudflare plan

The Worker is about 7.7 MB gzipped: EmDash's admin and NuuStudio's builder are served from it. That's
over the 3 MB limit of the Workers Free plan, so the account needs **Workers Paid**. Its limit is 10 MB.

## Run it locally

You need Node 22.12 or newer, pnpm 11 and a NuuStudio license key.

pnpm 11 doesn't expand `${NUU_LICENSE_KEY}` in a project's `.npmrc` (a safety rule for files that
are committed), so give it the key once in your user-level config:

```bash
pnpm config set "//nuu.studio/api/npm/:_authToken" "NUU-XXXXX-XXXXX-XXXXX-XXXXX"
```

Then:

```bash
pnpm install
pnpm dev
```

Open http://localhost:4321/_emdash/admin and complete the setup wizard. It applies `seed/seed.json` (the
pages, the menu and the `nuu_layout` field NuuStudio builds into). `pnpm dev` runs the site in workerd,
with a local D1 and R2 under `.wrangler/`. Localhost never needs a license key to open the builder.

To build and deploy by hand to your own account:

```bash
NUU_WORKER_NAME=my-site NUU_D1_DATABASE_NAME=my-site NUU_D1_DATABASE_ID=<id> NUU_R2_BUCKET=my-site \
  pnpm wrangler:config
pnpm deploy
```

## Where things are

- `astro.config.mjs`: Cloudflare adapter, EmDash with D1 and R2, and the NuuStudio plugin
- `src/pages/index.astro`: the front page, which is the page with the slug `home`
- `src/pages/[slug].astro`: every other page, with its NuuStudio design or its regular content
- `src/layouts/Base.astro`: Theme Builder header, footer and popups, falling back to a plain header and footer
- `src/middleware.ts` and `src/pages/nuu-site-mode.astro`: Coming Soon and Maintenance (Theme Builder → Site mode)
- `src/worker.ts`: the Worker entry, with EmDash's co-editing Durable Object and maintenance cron
- `seed/seed.json`: the pages collection, starter pages and menu

## Lockfile

The template ships without `pnpm-lock.yaml`: `@nuustudio/*` can't be resolved without a license key.
CI installs without one, and uses a committed lockfile if you add one. After a `pnpm install` with
your key, committing `pnpm-lock.yaml` in the client's repo is fine. It records registry packages by
integrity, not by local paths.
