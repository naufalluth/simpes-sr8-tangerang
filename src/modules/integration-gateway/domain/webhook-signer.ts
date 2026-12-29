import crypto from "node:crypto";

export const signWebhookPayload = (
  secret: string,
  timestampUnixSeconds: number,
  rawBody: string,
): string => {
  const signedContent = `${timestampUnixSeconds}.${rawBody}`;
  const hmac = crypto.createHmac("sha256", secret).update(signedContent).digest("hex");
  return `t=${timestampUnixSeconds},v1=${hmac}`;
};

export const verifyWebhookSignature = (
  secret: string,
  headerValue: string,
  rawBody: string,
  nowUnixSeconds: number,
  toleranceSeconds = 300,
): boolean => {
  const parts = Object.fromEntries(
    headerValue.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    }),
  );

  const ts = Number(parts.t);
  const sig = parts.v1;
  if (!Number.isFinite(ts) || !sig) return false;
  if (Math.abs(nowUnixSeconds - ts) > toleranceSeconds) return false;

  const expected = signWebhookPayload(secret, ts, rawBody).split("v1=")[1];
  if (!expected || expected.length !== sig.length) return false;

  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
};
