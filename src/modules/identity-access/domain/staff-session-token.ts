import crypto from "node:crypto";

export const STAFF_SESSION_COOKIE_NAME = "simpes_staff_session";
export const STAFF_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface StaffSessionPayload {
  userId: string;
  email: string;
  exp: number;
}

const getAppSecret = (overrideSecret?: string): string => {
  return (
    overrideSecret ??
    process.env.APP_SECRET ??
    process.env.CRON_SECRET ??
    "simpes-sr8-dev-staff-secret"
  );
};

const signSegment = (encodedPayload: string, secret: string): string => {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
};

export const createStaffSessionToken = (
  payload: Omit<StaffSessionPayload, "exp">,
  ttlSeconds = STAFF_SESSION_TTL_SECONDS,
  overrideSecret?: string,
): string => {
  const fullPayload: StaffSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = signSegment(encoded, getAppSecret(overrideSecret));
  return `${encoded}.${sig}`;
};

export const verifyStaffSessionToken = (
  token: string | undefined | null,
  overrideSecret?: string,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
): StaffSessionPayload | null => {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signSegment(encoded, getAppSecret(overrideSecret));
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const providedBuf = Buffer.from(providedSig, "utf8");
  if (expectedBuf.length !== providedBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<StaffSessionPayload>;
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= nowUnixSeconds) return null;
    return {
      userId: parsed.userId,
      email: parsed.email,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
};
