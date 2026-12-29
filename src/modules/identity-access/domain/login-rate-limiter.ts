export interface RateLimitDecision {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

export class LoginRateLimiter {
  private readonly store = new Map<string, { count: number; resetAtMs: number }>();

  constructor(
    private readonly maxAttempts = 5,
    private readonly windowMs = 15 * 60 * 1000,
  ) {}

  check(key: string, nowMs = Date.now()): RateLimitDecision {
    const entry = this.store.get(key);
    if (!entry || entry.resetAtMs <= nowMs) {
      if (entry) this.store.delete(key);
      return {
        allowed: true,
        remainingAttempts: this.maxAttempts,
        retryAfterSeconds: 0,
      };
    }

    if (entry.count >= this.maxAttempts) {
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAtMs - nowMs) / 1000)),
      };
    }

    return {
      allowed: true,
      remainingAttempts: this.maxAttempts - entry.count,
      retryAfterSeconds: 0,
    };
  }

  recordFailure(key: string, nowMs = Date.now()): void {
    const entry = this.store.get(key);
    if (!entry || entry.resetAtMs <= nowMs) {
      this.store.set(key, { count: 1, resetAtMs: nowMs + this.windowMs });
    } else {
      entry.count += 1;
    }
  }

  clear(key: string): void {
    this.store.delete(key);
  }
}

export const staffLoginRateLimiter = new LoginRateLimiter(5, 15 * 60 * 1000);
