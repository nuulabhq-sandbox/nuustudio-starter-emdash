import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { nuuStudio } from "@nuustudio/emdash";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			// Content in D1, media in R2 (bindings DB and MEDIA in wrangler.jsonc)
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			// The visitor's real IP, for rate limits on forms and analytics
			trustedProxyHeaders: ["cf-connecting-ip"],
			plugins: [
				// NuuStudio: visual page builder + Theme Builder.
				// Pages are built in the "nuu_layout" field (see seed/seed.json).
				nuuStudio({ collections: ["pages"], field: "nuu_layout" }),
			],
		}),
	],
	devToolbar: { enabled: false },
});
