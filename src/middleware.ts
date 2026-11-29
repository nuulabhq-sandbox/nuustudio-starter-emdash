/**
 * NuuStudio Site Mode (Theme Builder → Site mode): while Coming Soon or
 * Maintenance is on, visitors get src/pages/nuu-site-mode.astro. Signed-in
 * team members, the preview link and /_emdash (admin + sign-in) get through.
 */
import { nuuSiteMode } from "@nuustudio/emdash/site-mode";

export const onRequest = nuuSiteMode();
