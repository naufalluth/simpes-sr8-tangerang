export type PwaCacheStrategy =
  | "NETWORK_ONLY"
  | "CACHE_FIRST_STATIC"
  | "NETWORK_FIRST_PAGE";

/**
 * Mirrors the security & caching invariant enforced in public/sw.js.
 * API routes and non-GET requests MUST NEVER enter Cache Storage.
 */
export const classifyPwaRequest = (
  method: string,
  pathname: string,
  isNavigate: boolean,
): PwaCacheStrategy => {
  if (method.toUpperCase() !== "GET") {
    return "NETWORK_ONLY";
  }

  if (pathname.startsWith("/api/")) {
    return "NETWORK_ONLY";
  }

  if (pathname.startsWith("/_next/static/") || pathname.startsWith("/icons/")) {
    return "CACHE_FIRST_STATIC";
  }

  if (isNavigate) {
    return "NETWORK_FIRST_PAGE";
  }

  return "NETWORK_FIRST_PAGE";
};
