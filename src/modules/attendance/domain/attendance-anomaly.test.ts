import { describe, expect, it } from "vitest";
import { detectDailySubjectAnomalies } from "./attendance-anomaly";

describe("detectDailySubjectAnomalies", () => {
  it("flags TRUANCY_SUSPECTED when daily is PRESENT/LATE and subject is ABSENT", () => {
    const anomalies = detectDailySubjectAnomalies([
      { date: "2026-12-30", sessionType: "DAILY_IN", status: "PRESENT", subjectCode: null },
      { date: "2026-12-30", sessionType: "SUBJECT", status: "PRESENT", subjectCode: "MTK" },
      { date: "2026-12-30", sessionType: "SUBJECT", status: "ABSENT", subjectCode: "BIO" },
      { date: "2026-12-30", sessionType: "SUBJECT", status: "ABSENT", subjectCode: "BIO" },
    ]);

    expect(anomalies).toHaveLength(1);
    expect(anomalies[0].kind).toBe("TRUANCY_SUSPECTED");
    expect(anomalies[0].label).toBe("Indikasi Bolos");
    expect(anomalies[0].subjectCodes).toEqual(["BIO"]);
  });

  it("flags LATE_ENTRY_AFTER_ABSENT when daily is ABSENT and subject is PRESENT/LATE", () => {
    const anomalies = detectDailySubjectAnomalies([
      { date: "2026-12-29", sessionType: "DAILY_IN", status: "ABSENT", subjectCode: null },
      { date: "2026-12-29", sessionType: "SUBJECT", status: "PRESENT", subjectCode: "BIND" },
    ]);

    expect(anomalies).toHaveLength(1);
    expect(anomalies[0].kind).toBe("LATE_ENTRY_AFTER_ABSENT");
    expect(anomalies[0].label).toBe("Masuk Menyusul");
    expect(anomalies[0].hint).toContain("cek koreksi absen harian");
  });

  it("flags RETURNED_FROM_EXCUSED when daily is SICK/EXCUSED and subject is PRESENT", () => {
    const anomalies = detectDailySubjectAnomalies([
      { date: "2026-12-28", sessionType: "DAILY_IN", status: "SICK", subjectCode: null },
      { date: "2026-12-28", sessionType: "SUBJECT", status: "PRESENT", subjectCode: "IPA" },
    ]);

    expect(anomalies).toHaveLength(1);
    expect(anomalies[0].kind).toBe("RETURNED_FROM_EXCUSED");
    expect(anomalies[0].subjectCodes).toEqual(["IPA"]);
  });

  it("returns no anomaly for consistent days or dates with only one session type", () => {
    const anomalies = detectDailySubjectAnomalies([
      { date: "2026-12-27", sessionType: "DAILY_IN", status: "PRESENT", subjectCode: null },
      { date: "2026-12-27", sessionType: "SUBJECT", status: "PRESENT", subjectCode: "MTK" },
      { date: "2026-12-26", sessionType: "DAILY_IN", status: "ABSENT", subjectCode: null },
      { date: "2026-12-25", sessionType: "SUBJECT", status: "ABSENT", subjectCode: "IPS" },
    ]);

    expect(anomalies).toEqual([]);
  });
});
