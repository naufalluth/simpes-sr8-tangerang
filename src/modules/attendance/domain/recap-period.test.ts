import { describe, expect, it } from "vitest";
import { resolveRecapDateRange } from "./recap-period";

describe("resolveRecapDateRange", () => {
  it("resolves DAILY range", () => {
    const res = resolveRecapDateRange({
      period: "DAILY",
      anchorDateIso: "2026-12-30",
    });
    expect(res.fromDate).toBe("2026-12-30");
    expect(res.toDate).toBe("2026-12-30");
    expect(res.label).toContain("Harian");
  });

  it("resolves WEEKLY range across month boundary (Monday to Sunday)", () => {
    // 2026-12-30 is Wednesday -> Mon 2026-12-28 to Sun 2027-01-03
    const res = resolveRecapDateRange({
      period: "WEEKLY",
      anchorDateIso: "2026-12-30",
    });
    expect(res.fromDate).toBe("2026-12-28");
    expect(res.toDate).toBe("2027-01-03");
  });

  it("resolves MONTHLY range including leap and non-leap February", () => {
    expect(
      resolveRecapDateRange({
        period: "MONTHLY",
        anchorDateIso: "2026-12-30",
        month: "2024-02",
      }),
    ).toMatchObject({ fromDate: "2024-02-01", toDate: "2024-02-29" });

    expect(
      resolveRecapDateRange({
        period: "MONTHLY",
        anchorDateIso: "2026-12-30",
        month: "2026-02",
      }),
    ).toMatchObject({ fromDate: "2026-02-01", toDate: "2026-02-28" });
  });

  it("resolves SEMESTER range from academicYear record", () => {
    const res = resolveRecapDateRange({
      period: "SEMESTER",
      anchorDateIso: "2026-12-30",
      academicYear: {
        id: "ay-1",
        name: "2026/2027",
        semester: "GANJIL",
        startDate: "2026-07-13",
        endDate: "2026-12-19",
        isActive: true,
      },
    });
    expect(res.fromDate).toBe("2026-07-13");
    expect(res.toDate).toBe("2026-12-19");
    expect(res.label).toContain("2026/2027");
  });

  it("resolves YEARLY range", () => {
    const res = resolveRecapDateRange({
      period: "YEARLY",
      anchorDateIso: "2026-12-30",
      year: "2026",
    });
    expect(res.fromDate).toBe("2026-01-01");
    expect(res.toDate).toBe("2026-12-31");
  });
});
