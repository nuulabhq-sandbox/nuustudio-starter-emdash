#!/usr/bin/env node
/**
 * Writes this client's Cloudflare names into wrangler.jsonc before the build.
 *
 * NuuStudio Launch creates the D1 database and R2 bucket, then stores their
 * names as repo Actions variables. The deploy workflow passes them in here:
 *
 *   NUU_WORKER_NAME        Worker name (the site is <name>.<subdomain>.workers.dev)
 *   NUU_D1_DATABASE_NAME   D1 database name
 *   NUU_D1_DATABASE_ID     D1 database id
 *   NUU_R2_BUCKET          R2 bucket for media
 *
 * Everything else in wrangler.jsonc (bindings, Durable Objects, cron) is kept.
 * Run it before `astro build`: the Cloudflare adapter copies the config into
 * the build output that `wrangler deploy` uses.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(new URL("../wrangler.jsonc", import.meta.url));
const names = {
	worker: "NUU_WORKER_NAME",
	database: "NUU_D1_DATABASE_NAME",
	databaseId: "NUU_D1_DATABASE_ID",
	bucket: "NUU_R2_BUCKET",
};

const values = Object.fromEntries(Object.entries(names).map(([key, env]) => [key, (process.env[env] ?? "").trim()]));
const missing = Object.entries(names).filter(([key]) => !values[key]).map(([, env]) => env);
if (missing.length) {
	console.error(`Missing ${missing.join(", ")}. NuuStudio Launch sets these as repo Actions variables.`);
	process.exit(1);
}
// Worker names: lowercase letters, digits and dashes, up to 63 characters
if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(values.worker)) {
	console.error(`NUU_WORKER_NAME "${values.worker}" isn't a valid Worker name (lowercase letters, digits and dashes).`);
	process.exit(1);
}

const config = parseJsonc(readFileSync(file, "utf8"));
config.name = values.worker;
config.workers_dev = true;
config.d1_databases = [{ binding: "DB", database_name: values.database, database_id: values.databaseId }];
config.r2_buckets = [{ binding: "MEDIA", bucket_name: values.bucket }];

writeFileSync(file, `${JSON.stringify(config, null, "\t")}\n`);
console.log(`wrangler.jsonc: worker ${values.worker}, D1 ${values.database} (${values.databaseId}), R2 ${values.bucket}`);

/** JSON with comments and trailing commas, as Wrangler reads it. */
function parseJsonc(text) {
	let out = "";
	let inString = false;
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (inString) {
			out += c;
			if (c === "\\") out += text[++i] ?? "";
			else if (c === '"') inString = false;
		} else if (c === '"') {
			inString = true;
			out += c;
		} else if (c === "/" && text[i + 1] === "/") {
			while (i < text.length && text[i] !== "\n") i++;
			out += "\n";
		} else if (c === "/" && text[i + 1] === "*") {
			i = text.indexOf("*/", i + 2);
			if (i === -1) break;
			i++;
		} else {
			out += c;
		}
	}
	return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}
