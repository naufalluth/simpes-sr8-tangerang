import { describe, expect, it } from "vitest";
import {
  createParentSessionToken,
  normalizeBirthDate,
  verifyParentSessionToken,
} from "./parent-session-token";

describe("parent-session-token", () => {
  const secret = "unit-test-parent-secret";

  it("creates and verifies a valid parent session token", () => {
    const token = createParentSessionToken(
      { studentId: "stu-001", nisn: "0111000001" },
      3600,
      secret,
    );
    const verified = verifyParentSessionToken(token, secret);
    expect(verified).not.toBeNull();
    expect(verified?.studentId).toBe("stu-001");
    expect(verified?.nisn).toBe("0111000001");
  });

  it("rejects tampered tokens and expired tokens", () => {
    const token = createParentSessionToken(
      { studentId: "stu-001", nisn: "0111000001" },
      60,
      secret,
    );
    expect(verifyParentSessionToken(`${token}x`, secret)).toBeNull();
    expect(
      verifyParentSessionToken(token, secret, Math.floor(Date.now() / 1000) + 120),
    ).toBeNull();
  });

  it("normalizes YYYY-MM-DD and DD/MM/YYYY birth dates", () => {
    expect(normalizeBirthDate("2011-01-26")).toBe("2011-01-26");
    expect(normalizeBirthDate("26/01/2011")).toBe("2011-01-26");
    expect(normalizeBirthDate("31/13/2011")).toBeNull();
    expect(normalizeBirthDate("invalid")).toBeNull();
  });
});
