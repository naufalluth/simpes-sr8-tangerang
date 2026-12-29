export interface AttendanceExportRow {
  attendanceDate: string;
  studentUniqueId: string;
  studentName: string;
  className: string;
  sessionType: string;
  status: string;
  method: string;
  scannedAt: string;
  notes: string | null;
}

// Neutralize CSV formula injection (=, +, -, @) and escape quotes/commas per RFC 4180
export const sanitizeCsvCell = (value: string | null | undefined): string => {
  const raw = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
};

export const buildAttendanceExportCsv = (rows: AttendanceExportRow[]): string => {
  const header = [
    "Tanggal",
    "ID Unik",
    "Nama Siswa",
    "Kelas",
    "Jenis Sesi",
    "Status",
    "Metode",
    "Waktu Scan",
    "Catatan",
  ].join(",");

  const body = rows.map((r) =>
    [
      sanitizeCsvCell(r.attendanceDate),
      sanitizeCsvCell(r.studentUniqueId),
      sanitizeCsvCell(r.studentName),
      sanitizeCsvCell(r.className),
      sanitizeCsvCell(r.sessionType),
      sanitizeCsvCell(r.status),
      sanitizeCsvCell(r.method),
      sanitizeCsvCell(r.scannedAt),
      sanitizeCsvCell(r.notes),
    ].join(","),
  );

  return [header, ...body].join("\n");
};
