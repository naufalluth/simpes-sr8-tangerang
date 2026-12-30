import { describe, expect, it } from "vitest";
import { classifyPwaRequest } from "./pwa-cache-policy";

describe("classifyPwaRequest", () => {
  it("forces NETWORK_ONLY for all /api/* routes and non-GET methods", () => {
    expect(classifyPwaRequest("GET", "/api/v1/roster", false)).toBe("NETWORK_ONLY");
    expect(classifyPwaRequest("GET", "/api/v1/dashboard/summary", false)).toBe("NETWORK_ONLY");
    expect(classifyPwaRequest("POST", "/scan", false)).toBe("NETWORK_ONLY");
    expect(classifyPwaRequest("PATCH", "/api/v1/students/1", false)).toBe("NETWORK_ONLY");
  });

  it("uses CACHE_FIRST_STATIC for immutable build assets and PWA icons", () => {
    expect(classifyPwaRequest("GET", "/_next/static/chunks/app.js", false)).toBe("CACHE_FIRST_STATIC");
    expect(classifyPwaRequest("GET", "/icons/icon-192.png", false)).toBe("CACHE_FIRST_STATIC");
    expect(classifyPwaRequest("GET", "/icons/icon-512.svg", false)).toBe("CACHE_FIRST_STATIC");
  });

  it("uses NETWORK_FIRST_PAGE for navigable shells and offline fallback", () => {
    expect(classifyPwaRequest("GET", "/scan", true)).toBe("NETWORK_FIRST_PAGE");
    expect(classifyPwaRequest("GET", "/offline", true)).toBe("NETWORK_FIRST_PAGE");
    expect(classifyPwaRequest("GET", "/manifest.webmanifest", false)).toBe("NETWORK_FIRST_PAGE");
  });
});
