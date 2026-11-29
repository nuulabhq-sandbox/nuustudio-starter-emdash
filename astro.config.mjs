import { fileURLToPath } from "node:url";

import react from "@astrojs/react";
import { nuuStudio } from "@nuustudio/emdash";
import { defineConfig } from "astro/config";
import { postgres } from "emdash/db";
import emdash, { local } from "emdash/astro";

/**
 * Where the site runs, from NUU_HOST at build time:
 *
 *   cloudflare (default)  Cloudflare Workers: content in D1, media in R2 (wrangler.jsonc)
 *   node                  a long-running Node server (Railway, Fly.io, Docker): content in
 *                         PostgreSQL (DATABASE_URL), media and sign-in sessions on disk
 *                         (MEDIA_DIR). Start it with `pnpm start`.
 *
 * The Node host reads DATABASE_URL, MEDIA_DIR and the rest when the server starts (src/host/),
 * so the build has no secrets in it and one build runs on any Node host.
 */
const host = (process.env.NUU_HOST || "cloudflare").trim().toLowerCase();
const hosts = { cloudflare: cloudflareHost, node: nodeHost };
if (!Object.hasOwn(hosts, host)) {
	throw new Error(`NUU_HOST is "${process.env.NUU_HOST}". Use "cloudflare" (the default) or "node".`);
}
const site = await hosts[host]();

export default defineConfig({
	output: "server",
	adapter: site.adapter,
	...(site.session && { session: site.session }),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: site.database,
			storage: site.storage,
			...(site.trustedProxyHeaders && { trustedProxyHeaders: site.trustedProxyHeaders }),
			plugins: [
				// NuuStudio: visual page builder + Theme Builder.
				// Pages are built in the "nuu_layout" field (see seed/seed.json).
				nuuStudio({ collections: ["pages"], field: "nuu_layout" }),
			],
		}),
	],
	devToolbar: { enabled: false },
});

async function cloudflareHost() {
	const { default: cloudflare } = await import("@astrojs/cloudflare");
	const { d1, r2 } = await import("@emdash-cms/cloudflare");
	return {
		adapter: cloudflare(),
		// Content in D1, media in R2 (bindings DB and MEDIA in wrangler.jsonc). Sign-in sessions
		// use the SESSION KV namespace the adapter adds; co-editing rooms and the maintenance cron
		// live in src/worker.ts.
		database: d1({ binding: "DB", session: "auto", coalesce: true }),
		storage: r2({ binding: "MEDIA" }),
		// The visitor's real IP, for rate limits on forms and analytics
		trustedProxyHeaders: ["cf-connecting-ip"],
	};
}

async function nodeHost() {
	const { default: node } = await import("@astrojs/node");
	const file = (path) => fileURLToPath(new URL(path, import.meta.url));
	return {
		adapter: node({ mode: "standalone" }),
		// Files in SESSION_DIR, next to the media by default, so a redeploy doesn't sign anyone out
		session: { driver: { entrypoint: file("./src/host/node-sessions.ts"), config: {} } },
		// EmDash's PostgreSQL adapter, connected with DATABASE_URL at startup
		database: { ...postgres({}), entrypoint: file("./src/host/node-database.ts") },
		// EmDash's local storage, in MEDIA_DIR at startup
		storage: {
			...local({ directory: "media", baseUrl: "/_emdash/api/media/file" }),
			entrypoint: file("./src/host/node-storage.ts"),
		},
		// The visitor's real IP comes from EMDASH_TRUSTED_PROXY_HEADERS, which `pnpm start` sets
		// for Railway and Fly.io (scripts/start.mjs).
	};
}
