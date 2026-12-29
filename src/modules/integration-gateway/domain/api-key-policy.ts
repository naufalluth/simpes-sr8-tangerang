import crypto from "node:crypto";

export const MAX_INTEGRATION_BATCH_SIZE = 500;
export const API_KEY_PREFIX = "simpes_live_";

export const generateIntegrationApiKey = (): {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
} => {
  const randomSecret = crypto.randomBytes(24).toString("base64url");
  const rawKey = `${API_KEY_PREFIX}${randomSecret}`;
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 18),
    keyHash: hashApiKey(rawKey),
  };
};

export const hashApiKey = (rawKey: string): string => {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
};

export const hasRequiredScope = (
  grantedScopes: string[],
  requiredScope: string,
): boolean => {
  return grantedScopes.includes(requiredScope);
};
