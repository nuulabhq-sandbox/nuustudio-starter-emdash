/**
 * Where a Node host keeps its files. Read when the server starts, not at build time, so one
 * build runs anywhere (Railway, Fly.io, Docker) and nothing about the host is baked into it.
 *
 *   MEDIA_DIR     uploaded media (default ./media). Put it on a persistent volume.
 *   SESSION_DIR   sign-in sessions (default: a "sessions" folder next to MEDIA_DIR, so on
 *                 Railway's /data volume they survive deploys and nobody gets signed out)
 */
import path from "node:path";

export function mediaDir(): string {
	return path.resolve(process.env.MEDIA_DIR?.trim() || "media");
}

export function sessionDir(): string {
	const configured = process.env.SESSION_DIR?.trim();
	return configured ? path.resolve(configured) : path.join(path.dirname(mediaDir()), "sessions");
}
