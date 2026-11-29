/**
 * Astro session storage for a Node host: files in SESSION_DIR (see paths.ts). EmDash keeps
 * signed-in users in the Astro session. @astrojs/node's default puts the files under
 * node_modules/.astro, which a redeploy wipes, signing everyone out.
 */
import fsLite from "unstorage/drivers/fs-lite";

import { sessionDir } from "./paths";

export default function nodeSessions(options: Record<string, unknown> = {}) {
	return fsLite({ ...options, base: sessionDir() });
}
