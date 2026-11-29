/**
 * EmDash's PostgreSQL database for a Node host, connected with DATABASE_URL when the server
 * starts. (EmDash's own `postgres({ connectionString })` would bake the URL, password included,
 * into the build.) EmDash creates and migrates its tables itself on the first request.
 */
import type { PostgresConfig } from "emdash/db";
import { createDialect as createPostgresDialect } from "emdash/db/postgres";

export function createDialect(config: PostgresConfig) {
	const connectionString = process.env.DATABASE_URL?.trim();
	if (!connectionString) {
		throw new Error(
			"[nuustudio] DATABASE_URL isn't set. On a Node host the site keeps its content in PostgreSQL: " +
				"set DATABASE_URL to the database's postgres:// URL.",
		);
	}
	return createPostgresDialect({ ...config, connectionString });
}
