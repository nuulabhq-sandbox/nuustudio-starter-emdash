// Runs during `pnpm install`: just a hint when the license key is missing.
//
// On Railway this script also has to exist: Railpack only passes the service variables
// (including NUU_LICENSE_KEY) to the install step when package.json has an install lifecycle
// script. The key itself reaches pnpm through .pnpmfile.cjs.
if (!process.env.NUU_LICENSE_KEY?.trim()) {
	console.warn(
		"[nuustudio] NUU_LICENSE_KEY isn't set. That's fine if you saved your key with `pnpm config set`;\n" +
			"            otherwise @nuustudio/* can't be installed. See the README.",
	);
}
