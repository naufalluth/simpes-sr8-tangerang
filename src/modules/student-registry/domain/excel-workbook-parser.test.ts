import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  inferGradeLevelFromClassName,
  parseStudentWorkbook,
} from "./excel-workbook-parser";

describe("excel-workbook-parser", () => {
  it("infers grade levels from numeric and Roman classroom names", () => {
    expect(inferGradeLevelFromClassName("7.1")).toBe(7);
    expect(inferGradeLevelFromClassName("10.4")).toBe(10);
    expect(inferGradeLevelFromClassName("VII-A")).toBe(7);
    expect(inferGradeLevelFromClassName("XII-IPA")).toBe(12);
    expect(inferGradeLevelFromClassName("9B")).toBe(9);
  });

  it("parses multi-sheet SR 8 attendance workbook with homeroom, empty trailing rows, and footers", () => {
    const wb = XLSX.utils.book_new();

    const waliKelas = XLSX.utils.aoa_to_sheet([
      ["Daftar Wali Kelas"],
      [],
      ["7.1", "Asviana Dwi Setyari, S.Pd.,Gr."],
      ["10.2", "Rini Nur Latifah, S.Pd.,Gr."],
    ]);
    XLSX.utils.book_append_sheet(wb, waliKelas, "Wali Kelas");

    const sheet71 = XLSX.utils.aoa_to_sheet([
      ["DAFTAR KEHADIRAN PESERTA DIDIK"],
      ["TAHUN AJARAN 2026/2027"],
      [],
      ["NO", "NIS", "NAMA SISWA", "JK", "TANGGAL"],
      ["", "", "", "", "1", "2"],
      [1, "", "AHMAD ALIF GUNAWAN", "L", "", ""],
      [2, "", "FAZA NAYLA SUSI SAFAR  ", "P", "", ""],
      [3, "", "", "", "", ""],
      ["", "", "L", "=", 1],
      ["", "", "Kepala Sekolah,"],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet71, "7.1");

    const sheet102 = XLSX.utils.aoa_to_sheet([
      ["DAFTAR KEHADIRAN PESERTA DIDIK"],
      ["NO", "NIS", "NAMA SISWA", "JK"],
      ["", "", "", ""],
      [1, "010123", "FADELI HAERUL IZHAM", "L"],
      ["", "", "P", "=", 0],
    ]);
    XLSX.utils.book_append_sheet(wb, sheet102, "10.2");

    const recap = XLSX.utils.aoa_to_sheet([
      ["Kelas", "Laki-laki", "Perempuan"],
      ["7.1", 1, 1],
    ]);
    XLSX.utils.book_append_sheet(wb, recap, "Recap");

    const result = parseStudentWorkbook(wb);

    expect(result.format).toBe("MULTI_SHEET_ATTENDANCE");
    expect(result.sheetCount).toBe(2);
    expect(result.homerooms).toHaveLength(2);
    expect(result.students).toEqual([
      { fullName: "AHMAD ALIF GUNAWAN", gender: "L", className: "7.1", nisn: undefined },
      { fullName: "FAZA NAYLA SUSI SAFAR", gender: "P", className: "7.1", nisn: undefined },
      { fullName: "FADELI HAERUL IZHAM", gender: "L", className: "10.2", nisn: "010123" },
    ]);
    expect(result.warnings).toHaveLength(0);
  });

  it("falls back to flat 1-sheet template format", () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet([
      { nama_lengkap: "Arif Budiman", jenis_kelamin: "L", kelas: "VII-A", nisn: "0119000201" },
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, "Data Siswa");

    const result = parseStudentWorkbook(wb);
    expect(result.format).toBe("FLAT_TEMPLATE");
    expect(result.students).toHaveLength(1);
    expect(result.students[0].className).toBe("VII-A");
  });
});
