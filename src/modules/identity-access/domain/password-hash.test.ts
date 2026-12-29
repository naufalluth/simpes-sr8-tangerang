import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password-hash";

describe("password-hash (scrypt)", () => {
  it("hashes and verifies matching password", () => {
    const hash = hashPassword("SimpesSR8!2026");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("SimpesSR8!2026", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("SimpesSR8!2026", null)).toBe(false);
  });
});
