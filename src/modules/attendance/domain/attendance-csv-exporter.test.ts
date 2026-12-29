import { describe, expect, it } from "vitest";
import { buildAttendanceExportCsv, sanitizeCsvCell } from "./attendance-csv-exporter";

describe("Attendance CSV Exporter", () => {
  it("neutralizes spreadsheet formula injection and escapes commas/quotes", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell('Sakit, "demam tinggi"')).toBe('"Sakit, ""demam tinggi"""');
  });

  it("generates RFC-4180 CSV with Indonesian headers", () => {
    const csv = buildAttendanceExportCsv([
      {
        attendanceDate: "2026-12-29",
        studentUniqueId: "SR8-2026-0001",
        studentName: "Ahmad Fauzi",
        className: "VII-A",
        sessionType: "CARE_SHIFT",
        status: "PRESENT",
        method: "QR_SCAN",
        scannedAt: "15:02",
        notes: null,
      },
    ]);

    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Tanggal,ID Unik,Nama Siswa");
    expect(lines[1]).toContain("2026-12-29,SR8-2026-0001,Ahmad Fauzi,VII-A");
  });
});
