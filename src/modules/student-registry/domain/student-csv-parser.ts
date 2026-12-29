export interface ParsedStudentCsvRow {
  rowNumber: number;
  fullName: string;
  shortName: string;
  gender: "L" | "P";
  className: string;
  careGroupCode: string | null;
  nisn: string | null;
  emergencyContact: string | null;
}

export interface CsvRowValidationError {
  rowNumber: number;
  reason: string;
}

export interface StudentCsvParseResult {
  validRows: ParsedStudentCsvRow[];
  errors: CsvRowValidationError[];
}

const buildShortName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[1][0]}.`;
};

export const parseStudentCsv = (csvText: string): StudentCsvParseResult => {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length <= 1) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, reason: "CSV harus berisi header dan minimal 1 baris data." }],
    };
  }

  const validRows: ParsedStudentCsvRow[] = [];
  const errors: CsvRowValidationError[] = [];
  const seenNisn = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const rowNumber = i + 1;
    const cols = lines[i].split(",").map((c) => c.trim());
    const [fullName, rawGender, className, rawCareGroup, rawNisn, rawEmergency] = cols;

    if (!fullName) {
      errors.push({ rowNumber, reason: "Kolom full_name wajib diisi." });
      continue;
    }

    const gender = rawGender?.toUpperCase();
    if (gender !== "L" && gender !== "P") {
      errors.push({ rowNumber, reason: `Kolom gender tidak valid ('${rawGender ?? ""}'), harus L atau P.` });
      continue;
    }

    if (!className) {
      errors.push({ rowNumber, reason: "Kolom class_name wajib diisi." });
      continue;
    }

    const nisn = rawNisn ? rawNisn : null;
    if (nisn) {
      if (seenNisn.has(nisn)) {
        errors.push({ rowNumber, reason: `Duplikat NISN '${nisn}' dalam berkas CSV.` });
        continue;
      }
      seenNisn.add(nisn);
    }

    validRows.push({
      rowNumber,
      fullName,
      shortName: buildShortName(fullName),
      gender,
      className,
      careGroupCode: rawCareGroup ? rawCareGroup : null,
      nisn,
      emergencyContact: rawEmergency ? rawEmergency : null,
    });
  }

  return { validRows, errors };
};
