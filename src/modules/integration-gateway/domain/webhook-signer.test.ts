import { describe, expect, it } from "vitest";
import { signWebhookPayload, verifyWebhookSignature } from "./webhook-signer";

describe("Webhook HMAC-SHA256 Signer", () => {
  it("verifies valid signatures and rejects tampered payloads or expired timestamps", () => {
    const secret = "whsec_test_sr8_secret";
    const ts = 1798531200;
    const body = JSON.stringify({ event: "attendance.session.synced", syncedCount: 8 });
    const header = signWebhookPayload(secret, ts, body);

    expect(verifyWebhookSignature(secret, header, body, ts + 30)).toBe(true);
    expect(verifyWebhookSignature(secret, header, `${body} `, ts + 30)).toBe(false);
    expect(verifyWebhookSignature(secret, header, body, ts + 600)).toBe(false);
  });
});
