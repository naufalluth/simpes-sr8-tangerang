import { describe, expect, it } from "vitest";
import {
  API_KEY_PREFIX,
  generateIntegrationApiKey,
  hashApiKey,
  hasRequiredScope,
  MAX_INTEGRATION_BATCH_SIZE,
} from "./api-key-policy";

describe("Integration API Key Policy", () => {
  it("generates prefixed keys and deterministic SHA-256 hashes", () => {
    const issued = generateIntegrationApiKey();
    expect(issued.rawKey.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(issued.keyPrefix).toBe(issued.rawKey.slice(0, 18));
    expect(issued.keyHash).toHaveLength(64);
    expect(hashApiKey(issued.rawKey)).toBe(issued.keyHash);
  });

  it("enforces granular scope checks and 500-record batch limit", () => {
    const msgcScopes = ["students:read", "attendance:read", "development_notes:write"];
    expect(hasRequiredScope(msgcScopes, "students:read")).toBe(true);
    expect(hasRequiredScope(msgcScopes, "development_notes:write")).toBe(true);
    expect(hasRequiredScope(msgcScopes, "report_cards:write")).toBe(false);
    expect(MAX_INTEGRATION_BATCH_SIZE).toBe(500);
  });
});
