# NuuStudio Brochure site (EmDash)

A starter for client brochure sites: [EmDash](https://github.com/emdash-cms/emdash) on Astro, with the
[NuuStudio](https://nuu.studio) visual builder. The same repo runs on two kinds of host, picked by
`NUU_HOST` at build time:

| `NUU_HOST` | Runs on | Content | Media | Sign-in sessions |
|---|---|---|---|---|
| `cloudflare` (default) | Cloudflare Workers | D1 | R2 | Workers KV |
| `node` | a Node server: Railway, Fly.io, Docker | PostgreSQL | a disk folder (`MEDIA_DIR`) | a disk folder next to it |

It comes with Home, About, Services and Contact pages and a primary menu. Design each page in
NuuStudio, and the header, footer, popups and 404 page in Theme Builder.

## NuuStudio Launch sets it up

**Dashboard → Launch → Brochure site** on [nuu.studio](https://nuu.studio) does everything for you, on
your own GitHub account and your Cloudflare or Railway account.

## On Cloudflare

Launch does this on your GitHub and Cloudflare accounts:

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

The Worker deploys on the **Workers Free** plan. It's about 28 MiB uncompressed (7.5 MiB gzipped),
because EmDash's admin and NuuStudio's builder are served from it. Since
[September 2026](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/)
Cloudflare only checks the uncompressed size, which is limited to 64 MiB on every plan. The old 3 MB
(Free) and 10 MB (Paid) compressed limits are gone.

For a client's live site, **Workers Paid** ($5/mo) is still recommended. Free allows 10 ms of CPU and
50 subrequests (each D1 query or R2 call counts) per request, and 100,000 requests a day. Server-rendered
pages and the admin can go over those. See Cloudflare's
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

## On Railway (or any Node host)

With `NUU_HOST=node` the site is a long-running Node server (Astro's `@astrojs/node`, standalone).
Launch creates a Railway project with a PostgreSQL database and a service built from the client's
repo, mounts a volume at `/data`, and sets the service variables below. Railway builds it with
Railpack: `pnpm install`, `pnpm build`, then `pnpm start`. Railway deploys again on every push to
`main`. The GitHub Actions workflow stays idle there, because `NUU_WORKER_NAME` isn't set.

| Variable | Needed | What it's for |
|---|---|---|
| `NUU_HOST` | yes, `node` | builds for Node instead of Cloudflare |
| `NUU_LICENSE_KEY` | yes, at install | installs `@nuustudio/*` from the NuuStudio registry |
| `DATABASE_URL` | yes, at start | PostgreSQL (`postgres://…`), where the content lives |
| `SITE_URL` | yes, at start | the public `https://` URL: passkeys, sign-in links, emails |
| `MEDIA_DIR` | yes, at start | uploaded media, on the volume (`/data/media`). Default `./media` |
| `EMDASH_ENCRYPTION_KEY` | recommended | encrypts SMTP and plugin secrets in the database (below) |
| `NUU_NPM_REGISTRY` | no | the NuuStudio registry, if not `https://nuu.studio/api/npm` |
| `SESSION_DIR` | no | sign-in sessions. Default: `sessions` next to `MEDIA_DIR` (`/data/sessions`) |
| `PORT`, `HOST` | no | where to listen. Railway sets `PORT`; `HOST` defaults to `0.0.0.0` |

`pnpm start` (`scripts/start.mjs`) checks these first and stops with a clear message when one is
missing or malformed. It reads them when the server starts, so the build holds no secrets and one
build runs on any Node host.

`EMDASH_ENCRYPTION_KEY` is `emdash_enc_v1_` followed by 32 random bytes in base64url (43
characters). Without it the site runs, but SMTP settings and secret plugin settings can't be saved.
Keep it safe: anything encrypted with it is lost if it changes. To make one:

```bash
node -e "console.log('emdash_enc_v1_' + require('crypto').randomBytes(32).toString('base64url'))"
```

EmDash creates and migrates its PostgreSQL tables itself on the first request, as on D1. Open
`/_emdash/admin` to finish setup and create the first account. The maintenance jobs (scheduled
publishing, NuuStudio's content upgrades) run on a timer inside the server, so there's no cron to set
up. Run a single instance: media and sessions are on its volume.

EmDash's full-text search needs SQLite, so on PostgreSQL the pages have no search index. Setup logs
"Failed to enable search for pages" once and carries on. The starter's templates don't use search.

The visitor's real IP, for EmDash's rate limits, comes from the proxy's header: `pnpm start` sets
`EMDASH_TRUSTED_PROXY_HEADERS` to `x-real-ip` on Railway and `fly-client-ip` on Fly.io, unless you
set it yourself.

### How the license key reaches pnpm

pnpm 11 doesn't expand `${NUU_LICENSE_KEY}` in a project's `.npmrc` (a safety rule for files that are
committed), and it reads credentials before any install script runs. So `.pnpmfile.cjs` hands the key
to pnpm from the `NUU_LICENSE_KEY` environment variable when pnpm loads its config, for the
registry in `.npmrc` (or `NUU_NPM_REGISTRY`). The `preinstall` script is there for Railway: Railpack
passes all service variables to the install step only when `package.json` has an install script.

## Run it locally

You need Node 22.12 or newer, pnpm 11 and a NuuStudio license key. Give pnpm the key either in your
shell for each install:

```bash
NUU_LICENSE_KEY=NUU-XXXXX-XXXXX-XXXXX-XXXXX pnpm install
```

or once in your user-level config:

```bash
pnpm config set "//nuu.studio/api/npm/:_authToken" "NUU-XXXXX-XXXXX-XXXXX-XXXXX"
pnpm install
```

### Like Cloudflare

```bash
pnpm dev
```

Open http://localhost:4321/_emdash/admin and complete the setup wizard. It applies `seed/seed.json` (the
pages, the menu and the `nuu_layout` field NuuStudio builds into). `pnpm dev` runs the site in workerd,
with a local D1 and R2 under `.wrangler/`. Localhost never needs a license key to open the builder.

### Like Railway

You need a local PostgreSQL database:

```bash
createdb my_site
NUU_HOST=node DATABASE_URL=postgres://localhost:5432/my_site pnpm dev
```

Media and sessions go in `./media` and `./sessions`. To run the production server instead:

```bash
NUU_HOST=node pnpm build
NUU_HOST=node DATABASE_URL=postgres://localhost:5432/my_site SITE_URL=http://localhost:4321 pnpm start
```

To build and deploy by hand to your own account:

```bash
NUU_WORKER_NAME=my-site NUU_D1_DATABASE_NAME=my-site NUU_D1_DATABASE_ID=<id> NUU_R2_BUCKET=my-site \
  pnpm wrangler:config
pnpm deploy
```

## Where things are

- `astro.config.mjs`: the host from `NUU_HOST` (Cloudflare with D1 and R2, or Node with PostgreSQL
  and a disk folder), EmDash and the NuuStudio plugin
- `src/host/`: the Node host's database, media storage and session storage, which read their
  settings when the server starts
- `scripts/start.mjs`: `pnpm start` on a Node host
- `.pnpmfile.cjs`: gives pnpm the license key from `NUU_LICENSE_KEY`
- `src/pages/index.astro`: the front page, which is the page with the slug `home`
- `src/pages/[slug].astro`: every other page, with its NuuStudio design or its regular content
- `src/layouts/Base.astro`: Theme Builder header, footer and popups, falling back to a plain header and footer
- `src/middleware.ts` and `src/pages/nuu-site-mode.astro`: Coming Soon and Maintenance (Theme Builder → Site mode)
- `src/worker.ts`: the Worker entry on Cloudflare, with EmDash's co-editing Durable Object and maintenance cron
- `seed/seed.json`: the pages collection, starter pages and menu

## Lockfile

The template ships without `pnpm-lock.yaml`: `@nuustudio/*` can't be resolved without a license key.
CI and Railway install without one, and use a committed lockfile if you add one. After a `pnpm install` with
your key, committing `pnpm-lock.yaml` in the client's repo is fine. It records registry packages by
integrity, not by local paths.
