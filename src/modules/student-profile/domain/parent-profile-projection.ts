export interface RawStudentProfileForProjection {
  id: string;
  studentUniqueId: string;
  fullName: string;
  className: string;
  careGroupCode: string | null;
  status: string;
  attendanceRatePct: number;
  attendanceLogs: Array<{
    id: string;
    date: string;
    sessionType: string;
    status: string;
    scannedAt: string;
  }>;
  achievements: Array<{
    id: string;
    title: string;
    category: string;
    level: string;
    achievedDate: string;
  }>;
  reportCard: {
    status: "DRAFT" | "FINAL";
    averageScore: string;
    homeroomNotes?: string | null;
    scores: Array<{ subject: string; score: string; description: string | null }>;
  } | null;
  developmentNotes: Array<{
    id: string;
    category: string;
    visibility: "INTERNAL_AUTHORITY" | "LEADERSHIP_ONLY" | "PARENT_VISIBLE";
    title: string;
    content: string;
    followUpStatus: string;
  }>;
}

export interface ParentSafeStudentProfile {
  id: string;
  studentUniqueId: string;
  fullName: string;
  className: string;
  careGroupCode: string | null;
  status: string;
  attendanceRatePct: number;
  attendanceLogs: RawStudentProfileForProjection["attendanceLogs"];
  achievements: RawStudentProfileForProjection["achievements"];
  reportCard: {
    averageScore: string;
    homeroomNotes: string | null;
    scores: Array<{ subject: string; score: string; description: string | null }>;
  } | null;
  publicNotes: Array<{
    id: string;
    category: string;
    title: string;
    content: string;
    followUpStatus: string;
  }>;
}

export const projectProfileForParent = (
  raw: RawStudentProfileForProjection,
): ParentSafeStudentProfile => {
  // Strict Privacy Projection:
  // 1. Only expose FINAL report cards (never DRAFT)
  // 2. Only expose development notes explicitly marked PARENT_VISIBLE
  const safeReportCard =
    raw.reportCard && raw.reportCard.status === "FINAL"
      ? {
          averageScore: raw.reportCard.averageScore,
          homeroomNotes: raw.reportCard.homeroomNotes ?? null,
          scores: raw.reportCard.scores,
        }
      : null;

  const publicNotes = raw.developmentNotes
    .filter((note) => note.visibility === "PARENT_VISIBLE")
    .map(({ id, category, title, content, followUpStatus }) => ({
      id,
      category,
      title,
      content,
      followUpStatus,
    }));

  return {
    id: raw.id,
    studentUniqueId: raw.studentUniqueId,
    fullName: raw.fullName,
    className: raw.className,
    careGroupCode: raw.careGroupCode,
    status: raw.status,
    attendanceRatePct: raw.attendanceRatePct,
    attendanceLogs: raw.attendanceLogs,
    achievements: raw.achievements,
    reportCard: safeReportCard,
    publicNotes,
  };
};
