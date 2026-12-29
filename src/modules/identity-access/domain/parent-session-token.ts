import crypto from "node:crypto";

export const PARENT_SESSION_COOKIE_NAME = "simpes_parent_session";

export interface ParentSessionPayload {
  studentId: string;
  nisn: string;
  exp: number; // Unix timestamp (seconds)
}

const getSessionSecret = (overrideSecret?: string): string => {
  return (
    overrideSecret ??
    process.env.PARENT_SESSION_SECRET ??
    process.env.CRON_SECRET ??
    "simpes-sr8-dev-parent-secret"
  );
};

const signSegment = (encodedPayload: string, secret: string): string => {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
};

export const createParentSessionToken = (
  payload: Omit<ParentSessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 24,
  overrideSecret?: string,
): string => {
  const fullPayload: ParentSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = signSegment(encoded, getSessionSecret(overrideSecret));
  return `${encoded}.${sig}`;
};

export const verifyParentSessionToken = (
  token: string | undefined | null,
  overrideSecret?: string,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
): ParentSessionPayload | null => {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signSegment(encoded, getSessionSecret(overrideSecret));
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const providedBuf = Buffer.from(providedSig, "utf8");
  if (expectedBuf.length !== providedBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<ParentSessionPayload>;
    if (
      typeof parsed.studentId !== "string" ||
      typeof parsed.nisn !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= nowUnixSeconds) return null;
    return {
      studentId: parsed.studentId,
      nisn: parsed.nisn,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
};

/**
 * Normalizes either YYYY-MM-DD (from <input type="date">) or DD/MM/YYYY
 * into canonical ISO date YYYY-MM-DD for exact comparison with PostgreSQL DATE.
 */
export const normalizeBirthDate = (input: string): string | null => {
  const trimmed = input.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const month = Number(m);
    const day = Number(d);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const month = Number(m);
    const day = Number(d);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  return null;
};
