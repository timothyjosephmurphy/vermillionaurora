// Secrets and the optional hex-gallery test fetcher are not wrangler bindings.
// `wrangler types` overwrites worker-configuration.d.ts; this file merges into
// the generated SiteEnv and Cloudflare.Env interfaces.
interface SiteSecrets {
	CATALOG_ADMIN_PASSWORD: string;
	BLOG_ADMIN_PASSWORD: string;
	BLOG_API_TOKEN: string;
	/** Shared Planet Deltoid preview password. Unset means /deltoid stays closed. */
	PREVIEW_PASSWORD?: string;
	/** Optional Basic-auth user for /deltoid. Defaults to preview. */
	PREVIEW_USER?: string;
	PRINT_MASTER_SIGNING_SECRET?: string;
	/** Optional. When unset, climbers can delete only what they added. */
	CLIMB_ADMIN_SECRET?: string;
	/** Optional dedicated D1 database for /climb. When unset, climb tables live in CATALOG_DB. */
	CLIMB_DB?: D1Database;
	/** Optional stand-in for the hex gallery fetch. Not a deployed binding. */
	HEX_FETCH?: Fetcher;
}
interface SiteEnv extends SiteSecrets {}
declare namespace Cloudflare {
	interface Env extends SiteSecrets {}
}
