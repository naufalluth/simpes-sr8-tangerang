import { describe, expect, it } from "vitest";
import { LoginRateLimiter } from "./login-rate-limiter";

describe("LoginRateLimiter", () => {
  it("blocks after maxAttempts failures and recovers after window expires", () => {
    const limiter = new LoginRateLimiter(3, 60_000);
    const t0 = 1_700_000_000_000;

    expect(limiter.check("ip:admin", t0).allowed).toBe(true);
    limiter.recordFailure("ip:admin", t0);
    limiter.recordFailure("ip:admin", t0 + 1000);
    expect(limiter.check("ip:admin", t0 + 2000).remainingAttempts).toBe(1);

    limiter.recordFailure("ip:admin", t0 + 3000);
    const blocked = limiter.check("ip:admin", t0 + 4000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Recovers after window expires
    expect(limiter.check("ip:admin", t0 + 61_000).allowed).toBe(true);
  });

  it("clears failures after successful login", () => {
    const limiter = new LoginRateLimiter(2, 60_000);
    limiter.recordFailure("ip:user", 1000);
    limiter.recordFailure("ip:user", 2000);
    expect(limiter.check("ip:user", 3000).allowed).toBe(false);

    limiter.clear("ip:user");
    expect(limiter.check("ip:user", 3000).allowed).toBe(true);
  });
});
