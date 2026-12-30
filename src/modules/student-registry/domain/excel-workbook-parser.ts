import * as XLSX from "xlsx";

export interface ParsedStudentImportRow {
  fullName: string;
  gender: "L" | "P";
  className: string;
  nisn?: string;
  birthPlace?: string;
  birthDate?: string;
  emergencyContact?: string;
}

export interface ParsedHomeroomMapping {
  className: string;
  teacherName: string;
}

export interface ParsedWorkbookResult {
  format: "FLAT_TEMPLATE" | "MULTI_SHEET_ATTENDANCE";
  students: ParsedStudentImportRow[];
  homerooms: ParsedHomeroomMapping[];
  warnings: string[];
  sheetCount: number;
}

const SKIP_SHEET_NAMES = new Set(["wali kelas", "recap", "rekap", "summary", "ringkasan"]);

const cleanText = (value: unknown): string =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

const normalizeGender = (raw: string): "L" | "P" | null => {
  const v = raw.trim().toUpperCase();
  if (v === "L" || v === "LAKI-LAKI" || v === "LAKI" || v === "M") return "L";
  if (v === "P" || v === "PEREMPUAN" || v === "F") return "P";
  return null;
};

export const inferGradeLevelFromClassName = (className: string): number => {
  const upper = className.trim().toUpperCase();
  if (/^(XII|12)([\s.\-]|$)/.test(upper)) return 12;
  if (/^(XI|11)([\s.\-]|$)/.test(upper)) return 11;
  if (/^(X|10)([\s.\-]|$)/.test(upper)) return 10;
  if (/^(IX|9)([\s.\-]|$)/.test(upper)) return 9;
  if (/^(VIII|8)([\s.\-]|$)/.test(upper)) return 8;
  if (/^(VII|7)([\s.\-]|$)/.test(upper)) return 7;
  const numericMatch = /^(12|11|10|9|8|7)/.exec(upper);
  if (numericMatch) return Number(numericMatch[1]);
  return 7;
};

const getCell = (row: Record<string, unknown>, keys: string[]): string => {
  const lowered = new Map(
    Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v]),
  );
  for (const key of keys) {
    const val = lowered.get(key);
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return cleanText(val);
    }
  }
  return "";
};

const isClassNameLike = (value: string): boolean =>
  /^(7|8|9|10|11|12|VII|VIII|IX|X|XI|XII)([.\-\s]\w+)?$/i.test(value.trim());

const isFooterOrSummaryName = (name: string): boolean => {
  const upper = name.trim().toUpperCase();
  return (
    upper === "L" ||
    upper === "P" ||
    upper === "TOTAL" ||
    upper === "JUMLAH" ||
    upper.startsWith("KEPALA SEKOLAH") ||
    upper.startsWith("WALI KELAS") ||
    upper.startsWith("NIP.")
  );
};

const parseHomeroomSheet = (sheet: XLSX.WorkSheet): ParsedHomeroomMapping[] => {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
  });
  const mappings: ParsedHomeroomMapping[] = [];
  for (const row of matrix) {
    const className = cleanText(row[0]);
    const teacherName = cleanText(row[1]);
    if (className && teacherName && isClassNameLike(className)) {
      mappings.push({ className, teacherName });
    }
  }
  return mappings;
};

const parseMultiSheetAttendance = (
  workbook: XLSX.WorkBook,
): { students: ParsedStudentImportRow[]; warnings: string[]; sheetCount: number } => {
  const students: ParsedStudentImportRow[] = [];
  const warnings: string[] = [];
  let matchedSheets = 0;

  for (const sheetName of workbook.SheetNames) {
    const normalizedSheet = sheetName.trim().toLowerCase();
    if (SKIP_SHEET_NAMES.has(normalizedSheet)) continue;

    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
    });

    // Search rows 0..20 for attendance table header (NAMA SISWA + JK)
    let headerRowIndex = -1;
    let nameCol = -1;
    let genderCol = -1;
    let nisCol = -1;
    let noCol = -1;

    for (let r = 0; r < Math.min(20, matrix.length); r++) {
      const row = matrix[r] ?? [];
      let foundName = -1;
      let foundGender = -1;
      let foundNis = -1;
      let foundNo = -1;

      for (let c = 0; c < row.length; c++) {
        const cell = cleanText(row[c]).toUpperCase();
        if (
          foundName === -1 &&
          (cell === "NAMA SISWA" ||
            cell === "NAMA LENGKAP" ||
            cell === "NAMA PESERTA DIDIK" ||
            cell === "NAMA")
        ) {
          foundName = c;
        } else if (
          foundGender === -1 &&
          (cell === "JK" || cell === "L/P" || cell === "JENIS KELAMIN" || cell === "GENDER")
        ) {
          foundGender = c;
        } else if (foundNis === -1 && (cell === "NISN" || cell === "NIS")) {
          foundNis = c;
        } else if (foundNo === -1 && cell === "NO") {
          foundNo = c;
        }
      }

      if (foundName !== -1 && foundGender !== -1) {
        headerRowIndex = r;
        nameCol = foundName;
        genderCol = foundGender;
        nisCol = foundNis;
        noCol = foundNo;
        break;
      }
    }

    // Require header row below row 0 or multiple sheets to avoid stealing flat templates
    if (headerRowIndex === -1) continue;
    if (headerRowIndex === 0 && workbook.SheetNames.length === 1) continue;

    matchedSheets += 1;
    const className = sheetName.trim();

    // Skip possible sub-header row (e.g. row with merged date numbers 1..31)
    let startRow = headerRowIndex + 1;
    if (startRow < matrix.length) {
      const subName = cleanText(matrix[startRow]?.[nameCol]);
      const subGender = cleanText(matrix[startRow]?.[genderCol]);
      if (!subName && !subGender) {
        startRow += 1;
      }
    }

    for (let r = startRow; r < matrix.length; r++) {
      const row = matrix[r] ?? [];
      const rawName = cleanText(row[nameCol]);
      const rawGender = cleanText(row[genderCol]);
      const rawNo = noCol !== -1 ? cleanText(row[noCol]) : "";
      const rawNis = nisCol !== -1 ? cleanText(row[nisCol]) : "";

      if (isFooterOrSummaryName(rawName)) {
        break;
      }

      // Skip blank template slots (e.g. row 24 & 25 with NO filled but empty name)
      if (!rawName) {
        if (!rawNo && !rawGender) continue;
        continue;
      }

      const gender = normalizeGender(rawGender);
      if (!gender) {
        warnings.push(
          `Sheet ${className} baris ${r + 1}: '${rawName}' dilewati (JK '${rawGender || "-"}' bukan L/P).`,
        );
        continue;
      }

      students.push({
        fullName: rawName,
        gender,
        className,
        nisn: rawNis || undefined,
      });
    }
  }

  return { students, warnings, sheetCount: matchedSheets };
};

export const parseStudentWorkbook = (workbook: XLSX.WorkBook): ParsedWorkbookResult => {
  const homeroomSheetName = workbook.SheetNames.find(
    (name) => name.trim().toLowerCase() === "wali kelas",
  );
  const homerooms = homeroomSheetName
    ? parseHomeroomSheet(workbook.Sheets[homeroomSheetName])
    : [];

  // 1. Try multi-sheet SR 8 attendance workbook format first
  const multi = parseMultiSheetAttendance(workbook);
  if (multi.sheetCount > 0 && multi.students.length > 0) {
    return {
      format: "MULTI_SHEET_ATTENDANCE",
      students: multi.students,
      homerooms,
      warnings: multi.warnings,
      sheetCount: multi.sheetCount,
    };
  }

  // 2. Fallback to standard flat 1-sheet template
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      format: "FLAT_TEMPLATE",
      students: [],
      homerooms: [],
      warnings: ["File Excel tidak memiliki sheet."],
      sheetCount: 0,
    };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });

  const valid: ParsedStudentImportRow[] = [];
  const warnings: string[] = [];

  rawRows.forEach((raw, idx) => {
    const excelRow = idx + 2;
    const name = getCell(raw, ["nama_lengkap", "full_name", "nama", "nama siswa"]);
    const rawGender = getCell(raw, ["jenis_kelamin", "gender", "jk", "l/p"]);
    const cls = getCell(raw, ["kelas", "class_name", "rombel", "class"]);
    const rowNisn = getCell(raw, ["nisn"]);
    const rowBirthPlace = getCell(raw, ["tempat_lahir", "birth_place"]);
    const rowBirthDate = getCell(raw, ["tanggal_lahir", "birth_date", "tgl_lahir"]);
    const rowContact = getCell(raw, [
      "kontak_wali",
      "emergency_contact",
      "no_hp_wali",
      "telepon",
    ]);

    if (!name && !cls) return;

    const gender = normalizeGender(rawGender);
    if (!name || !gender || !cls) {
      warnings.push(
        `Baris ${excelRow}: dilewati (nama, jenis kelamin L/P, atau kelas tidak lengkap).`,
      );
      return;
    }

    valid.push({
      fullName: name,
      gender,
      className: cls,
      nisn: rowNisn || undefined,
      birthPlace: rowBirthPlace || undefined,
      birthDate: rowBirthDate || undefined,
      emergencyContact: rowContact || undefined,
    });
  });

  return {
    format: "FLAT_TEMPLATE",
    students: valid,
    homerooms: [],
    warnings,
    sheetCount: 1,
  };
};
