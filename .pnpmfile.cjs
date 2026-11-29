// Gives pnpm the NuuStudio license key from the NUU_LICENSE_KEY environment variable.
//
// @nuustudio/* install from the NuuStudio registry, which needs your license key. pnpm 11 won't
// expand ${NUU_LICENSE_KEY} in this repo's .npmrc (it's committed, so it could leak the key to a
// registry someone else put there), and a `preinstall` script runs too late: pnpm reads its
// credentials before any script. This hook runs when pnpm loads its config, so the key works
// anywhere it's set as an environment variable: Railway, Fly.io, Docker, CI or your shell.
//
//   NUU_LICENSE_KEY    your license key (nothing changes when it's unset, so a key you saved
//                      with `pnpm config set` keeps working)
//   NUU_NPM_REGISTRY   the registry, if not https://nuu.studio/api/npm
//
// The key only goes to that registry (NUU_NPM_REGISTRY or .npmrc), never one a dependency names.
// pnpm 11 keeps registry credentials in config.configByUri (checked with the pinned pnpm 11.9).
"use strict";

const DEFAULT_REGISTRY = "https://nuu.studio/api/npm/";

module.exports = {
	hooks: {
		updateConfig(config) {
			const key = (process.env.NUU_LICENSE_KEY || "").trim();
			const custom = (process.env.NUU_NPM_REGISTRY || "").trim();
			const registry = `${(custom || config.registries?.["@nuustudio"] || DEFAULT_REGISTRY).replace(/\/+$/, "")}/`;

			if (custom && config.registries) config.registries["@nuustudio"] = registry;
			if (!key) return config;

			// Credentials are keyed by the registry URL without its protocol: //host/path/
			const uri = registry.replace(/^https?:/, "");
			config.configByUri = { ...config.configByUri };
			config.configByUri[uri] = { ...config.configByUri[uri], "@": { authToken: key } };
			return config;
		},
	},
};
