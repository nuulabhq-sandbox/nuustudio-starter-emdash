/**
 * EmDash's local media storage for a Node host, in MEDIA_DIR (see paths.ts).
 */
import { createStorage as createLocalStorage } from "emdash/storage/local";

import { mediaDir } from "./paths";

export function createStorage(config: Record<string, unknown>) {
	return createLocalStorage({ ...config, directory: mediaDir() });
}
