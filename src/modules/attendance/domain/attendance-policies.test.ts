import { describe, expect, it } from "vitest";
import {
  adjustScannedTimestamp,
  computeClockSkewSeconds,
  evaluateSyncWindow,
} from "./clock-skew-adjuster";
import { buildDedupScopeKey } from "./dedup-scope-key";
import { validateGeofence } from "./geofence-validator";

describe("Attendance Domain Policies", () => {
  it("evaluates geofence within radius and respects SOFT_FLAG vs STRICT_BLOCK", () => {
    const inside = validateGeofence(
      { schoolLat: -6.1783, schoolLng: 106.5303, radiusMeters: 200, policy: "STRICT_BLOCK" },
      { lat: -6.1785, lng: 106.5305, accuracyMeters: 15 },
    );
    expect(inside.locationStatus).toBe("VALID");
    expect(inside.allowed).toBe(true);

    const farSoft = validateGeofence(
      { schoolLat: -6.1783, schoolLng: 106.5303, radiusMeters: 200, policy: "SOFT_FLAG" },
      { lat: -6.19, lng: 106.55, accuracyMeters: 10 },
    );
    expect(farSoft.locationStatus).toBe("OUT_OF_RANGE_FLAGGED");
    expect(farSoft.allowed).toBe(true);

    const farStrict = validateGeofence(
      { schoolLat: -6.1783, schoolLng: 106.5303, radiusMeters: 200, policy: "STRICT_BLOCK" },
      { lat: -6.19, lng: 106.55, accuracyMeters: 10 },
    );
    expect(farStrict.allowed).toBe(false);
  });

  it("flags backdated offline sessions beyond 24h sync window as PENDING_ADMIN_APPROVAL", () => {
    const now = new Date("2026-12-29T08:00:00Z");
    expect(evaluateSyncWindow("2026-12-29", now, 24)).toBe("SYNCED");
    expect(evaluateSyncWindow("2026-12-26", now, 24)).toBe("PENDING_ADMIN_APPROVAL");
  });

  it("corrects client clock skew accurately", () => {
    const serverNow = new Date("2026-12-29T08:00:00Z");
    const clientSubmitted = new Date("2026-12-29T07:55:00Z"); // 5 min behind
    const skew = computeClockSkewSeconds(serverNow, clientSubmitted);
    expect(skew).toBe(300);

    const adjusted = adjustScannedTimestamp(new Date("2026-12-29T07:10:00Z"), skew);
    expect(adjusted.toISOString()).toBe("2026-12-29T07:15:00.000Z");
  });

  it("builds deterministic non-null dedup keys for multi-slot subjects and shifts", () => {
    expect(buildDedupScopeKey({ sessionType: "DAILY_IN" })).toBe("DAILY_IN");
    expect(buildDedupScopeKey({ sessionType: "CARE_SHIFT", shiftCode: "SHIFT_2" })).toBe(
      "CARE_SHIFT:SHIFT_2",
    );
    expect(
      buildDedupScopeKey({
        sessionType: "SUBJECT",
        subjectId: "math-101",
        sessionSlot: 2,
      }),
    ).toBe("SUBJECT:math-101:2");
  });
});
