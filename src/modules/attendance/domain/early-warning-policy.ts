export type AttendanceRiskLevel = "HIGH" | "MEDIUM" | "NORMAL";

export interface AttendanceRiskEvaluation {
  level: AttendanceRiskLevel;
  reason: string;
}

export const evaluateAttendanceRisk = (
  absentCount14d: number,
  lateCount14d: number,
): AttendanceRiskEvaluation => {
  if (absentCount14d >= 3 || lateCount14d >= 5) {
    return {
      level: "HIGH",
      reason: `Alpha ${absentCount14d}x / Terlambat ${lateCount14d}x dalam 14 hari — perlu koordinasi BK / Homevisit.`,
    };
  }

  if (absentCount14d >= 2 || lateCount14d >= 3) {
    return {
      level: "MEDIUM",
      reason: `Alpha ${absentCount14d}x / Terlambat ${lateCount14d}x dalam 14 hari — perlu pemantauan Wali Kelas & Wali Asuh.`,
    };
  }

  return { level: "NORMAL", reason: "Kehadiran dalam batas normal." };
};
