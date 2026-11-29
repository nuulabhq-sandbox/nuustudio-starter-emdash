#!/usr/bin/env node
/**
 * Starts the site on a Node host (a `NUU_HOST=node pnpm build`): Astro's standalone server on
 * 0.0.0.0:$PORT. Railway, Fly.io and Docker run this with `pnpm start`.
 *
 * It checks the environment first, so a missing setting fails here with a clear message
 * instead of on the first request:
 *
 *   DATABASE_URL            required: PostgreSQL, where the content lives
 *   SITE_URL                required in production: the public https:// URL (passkeys,
 *                           sign-in links, emails)
 *   MEDIA_DIR               uploaded media, on a persistent volume (default ./media)
 *   SESSION_DIR             sign-in sessions (default: "sessions" next to MEDIA_DIR)
 *   EMDASH_ENCRYPTION_KEY   encrypts SMTP and plugin secrets in the database
 *   PORT, HOST              where to listen (default 4321 on 0.0.0.0)
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const entry = fileURLToPath(new URL("../dist/server/entry.mjs", import.meta.url));
const env = process.env;
const problems = [];
const warnings = [];

if (!existsSync(entry)) {
	fail(`There's no Node build in dist/. Build it with NUU_HOST=node first:\n\n  NUU_HOST=node pnpm build`);
}

if (!env.DATABASE_URL?.trim()) {
	problems.push("DATABASE_URL isn't set. Set it to the PostgreSQL database's postgres:// URL.");
} else if (!/^postgres(ql)?:\/\//.test(env.DATABASE_URL.trim())) {
	problems.push("DATABASE_URL must be a postgres:// or postgresql:// URL.");
}

const siteUrl = (env.SITE_URL || env.EMDASH_SITE_URL || "").trim();
if (siteUrl) {
	try {
		const { protocol } = new URL(siteUrl);
		if (protocol !== "https:" && protocol !== "http:") throw new Error();
	} catch {
		problems.push(`SITE_URL "${siteUrl}" isn't an http(s) URL. Set it to the site's public URL.`);
	}
} else if (env.NODE_ENV === "production") {
	problems.push("SITE_URL isn't set. Set it to the site's public https:// URL (passkeys and sign-in links use it).");
} else {
	warnings.push("SITE_URL isn't set, so the site uses the URL each request arrives on.");
}

const key = env.EMDASH_ENCRYPTION_KEY?.trim();
if (!key) {
	warnings.push(
		"EMDASH_ENCRYPTION_KEY isn't set, so SMTP settings and plugin secrets can't be saved. " +
			"Generate one with: node -e \"console.log('emdash_enc_v1_' + require('crypto').randomBytes(32).toString('base64url'))\"",
	);
} else if (!key.split(",").every((k) => /^emdash_enc_v1_[A-Za-z0-9_-]{43}$/.test(k.trim()))) {
	problems.push("EMDASH_ENCRYPTION_KEY must be emdash_enc_v1_ followed by 43 base64url characters (32 random bytes).");
}

if (problems.length) fail(problems.join("\n"));
for (const warning of warnings) console.warn(`[nuustudio] ${warning}`);

// Media and sessions: create the folders on the volume
const mediaDir = path.resolve(env.MEDIA_DIR?.trim() || "media");
const sessionDir = env.SESSION_DIR?.trim()
	? path.resolve(env.SESSION_DIR.trim())
	: path.join(path.dirname(mediaDir), "sessions");
for (const dir of [mediaDir, sessionDir]) mkdirSync(dir, { recursive: true });

// The visitor's real IP, for EmDash's rate limits, from the header the platform's proxy sets
if (!env.EMDASH_TRUSTED_PROXY_HEADERS) {
	if (env.RAILWAY_ENVIRONMENT_ID || env.RAILWAY_PROJECT_ID) env.EMDASH_TRUSTED_PROXY_HEADERS = "x-real-ip";
	else if (env.FLY_APP_NAME) env.EMDASH_TRUSTED_PROXY_HEADERS = "fly-client-ip";
}

env.HOST ||= "0.0.0.0";
env.PORT ||= "4321";
console.log(`[nuustudio] media in ${mediaDir}, sessions in ${sessionDir}`);

await import(pathToFileURL(entry).href);

function fail(message) {
	console.error(`[nuustudio] ${message.replaceAll("\n", "\n            ")}`);
	process.exit(1);
}
