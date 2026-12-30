export type AttendanceAnomalyKind =
  | "TRUANCY_SUSPECTED"
  | "LATE_ENTRY_AFTER_ABSENT"
  | "RETURNED_FROM_EXCUSED";

export interface AttendanceRecordComparable {
  date: string;
  sessionType: string;
  status: string;
  subjectCode: string | null;
}

export interface AttendanceAnomalyItem {
  date: string;
  kind: AttendanceAnomalyKind;
  dailyStatus: string;
  subjectCodes: string[];
  label: string;
  hint: string;
}

/**
 * Reconciles same-day DAILY_IN vs SUBJECT attendance records for a single student.
 * Expects records sorted newest-first (or picks the first DAILY_IN encountered per date).
 */
export const detectDailySubjectAnomalies = (
  records: AttendanceRecordComparable[],
): AttendanceAnomalyItem[] => {
  const byDate = new Map<
    string,
    { dailyStatus: string | null; subjectRecords: AttendanceRecordComparable[] }
  >();

  for (const rec of records) {
    let bucket = byDate.get(rec.date);
    if (!bucket) {
      bucket = { dailyStatus: null, subjectRecords: [] };
      byDate.set(rec.date, bucket);
    }

    if (rec.sessionType === "DAILY_IN" && bucket.dailyStatus === null) {
      bucket.dailyStatus = rec.status;
    } else if (rec.sessionType === "SUBJECT") {
      bucket.subjectRecords.push(rec);
    }
  }

  const anomalies: AttendanceAnomalyItem[] = [];

  for (const [date, bucket] of byDate.entries()) {
    const daily = bucket.dailyStatus;
    if (!daily || bucket.subjectRecords.length === 0) continue;

    if (daily === "PRESENT" || daily === "LATE") {
      const absentSubjects = Array.from(
        new Set(
          bucket.subjectRecords
            .filter((r) => r.status === "ABSENT")
            .map((r) => r.subjectCode ?? "Mapel"),
        ),
      );

      if (absentSubjects.length > 0) {
        anomalies.push({
          date,
          kind: "TRUANCY_SUSPECTED",
          dailyStatus: daily,
          subjectCodes: absentSubjects,
          label: "Indikasi Bolos",
          hint: `Absen pagi ${daily === "LATE" ? "Terlambat" : "Hadir"}, namun Alpha di mapel: ${absentSubjects.join(", ")}.`,
        });
      }
      continue;
    }

    if (daily === "ABSENT") {
      const presentSubjects = Array.from(
        new Set(
          bucket.subjectRecords
            .filter((r) => r.status === "PRESENT" || r.status === "LATE")
            .map((r) => r.subjectCode ?? "Mapel"),
        ),
      );

      if (presentSubjects.length > 0) {
        anomalies.push({
          date,
          kind: "LATE_ENTRY_AFTER_ABSENT",
          dailyStatus: daily,
          subjectCodes: presentSubjects,
          label: "Masuk Menyusul",
          hint: `Siswa hadir di mapel (${presentSubjects.join(", ")}) meski absen pagi Alpha — cek koreksi absen harian.`,
        });
      }
      continue;
    }

    if (daily === "SICK" || daily === "EXCUSED") {
      const presentSubjects = Array.from(
        new Set(
          bucket.subjectRecords
            .filter((r) => r.status === "PRESENT" || r.status === "LATE")
            .map((r) => r.subjectCode ?? "Mapel"),
        ),
      );

      if (presentSubjects.length > 0) {
        anomalies.push({
          date,
          kind: "RETURNED_FROM_EXCUSED",
          dailyStatus: daily,
          subjectCodes: presentSubjects,
          label: "Masuk Menyusul",
          hint: `Absen pagi ${daily === "SICK" ? "Sakit" : "Izin"}, namun tercatat masuk di mapel: ${presentSubjects.join(", ")}.`,
        });
      }
    }
  }

  anomalies.sort((a, b) => b.date.localeCompare(a.date));
  return anomalies;
};
