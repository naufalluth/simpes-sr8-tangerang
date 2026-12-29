export interface ParentHealthRecord {
  id: string;
  recordedAt: string;
  complaint: string;
  status: "MONITORING" | "RECOVERED" | "REFERRED";
  temperatureC: string | null;
  bloodPressure: string | null;
  heightCm: string | null;
  weightKg: string | null;
  durationNote: string | null;
  treatment: string | null;
  medication: string | null;
  followUp: string | null;
}

export interface ParentReportCardEntry {
  id: string;
  academicYearLabel: string;
  semester: string;
  status: "DRAFT" | "FINAL";
  averageScore: string;
  promotionStatus?: string | null;
  homeroomNotes?: string | null;
  scores: Array<{ subject: string; score: string; gradeLetter?: string | null; description: string | null }>;
}

export interface RawStudentProfileForProjection {
  id: string;
  studentUniqueId: string;
  nisn?: string | null;
  fullName: string;
  gender?: string | null;
  birthPlace?: string | null;
  birthDate?: string | null;
  address?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianPhone?: string | null;
  className: string;
  homeroomTeacherName?: string | null;
  careGroupCode: string | null;
  status: string;
  bpjsNumber?: string | null;
  faskesName?: string | null;
  extracurriculars?: string | null;
  hobbies?: string | null;
  aspirations?: string | null;
  attendanceRatePct: number;
  attendanceLogs: Array<{
    id: string;
    date: string;
    sessionType: string;
    status: string;
    scannedAt: string;
  }>;
  healthRecords?: ParentHealthRecord[];
  achievements: Array<{
    id: string;
    title: string;
    category: string;
    level: string;
    rankOrAward?: string | null;
    achievedDate: string;
  }>;
  reportCard: {
    status: "DRAFT" | "FINAL";
    averageScore: string;
    academicYearLabel?: string;
    semester?: string;
    promotionStatus?: string | null;
    homeroomNotes?: string | null;
    scores: Array<{ subject: string; score: string; gradeLetter?: string | null; description: string | null }>;
  } | null;
  reportCards?: ParentReportCardEntry[];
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
  nisn: string | null;
  fullName: string;
  gender: string | null;
  birthPlace: string | null;
  birthDate: string | null;
  address: string | null;
  guardianName: string | null;
  guardianRelation: string | null;
  guardianPhone: string | null;
  className: string;
  homeroomTeacherName: string | null;
  careGroupCode: string | null;
  status: string;
  attendanceRatePct: number;
  attendanceSummary: {
    present: number;
    permitted: number;
    sick: number;
    absent: number;
    total: number;
  };
  attendanceLogs: RawStudentProfileForProjection["attendanceLogs"];
  healthSummary: {
    bpjsNumber: string | null;
    faskesName: string | null;
    latestStatus: "SEHAT" | "MONITORING" | "RECOVERED" | "REFERRED";
    totalRecords: number;
    records: ParentHealthRecord[];
  };
  interests: {
    extracurriculars: string | null;
    hobbies: string | null;
    aspirations: string | null;
  };
  achievements: RawStudentProfileForProjection["achievements"];
  reportCard: {
    averageScore: string;
    academicYearLabel: string;
    semester: string;
    promotionStatus: string | null;
    homeroomNotes: string | null;
    scores: Array<{ subject: string; score: string; gradeLetter?: string | null; description: string | null }>;
  } | null;
  reportCards: Array<{
    id: string;
    academicYearLabel: string;
    semester: string;
    averageScore: string;
    promotionStatus: string | null;
    homeroomNotes: string | null;
    scores: Array<{ subject: string; score: string; gradeLetter?: string | null; description: string | null }>;
  }>;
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
  // 2. Only expose development notes explicitly marked PARENT_VISIBLE (never BK_RECOMMENDATION / INTERNAL)
  // 3. Never expose Wali Kelas phone/WhatsApp (direct parent communication is reserved for Wali Asuh / Asrama)
  const finalReportCards = (raw.reportCards ?? [])
    .filter((rc) => rc.status === "FINAL")
    .map((rc) => ({
      id: rc.id,
      academicYearLabel: rc.academicYearLabel,
      semester: rc.semester,
      averageScore: rc.averageScore,
      promotionStatus: rc.promotionStatus ?? null,
      homeroomNotes: rc.homeroomNotes ?? null,
      scores: rc.scores,
    }));

  const safeReportCard =
    raw.reportCard && raw.reportCard.status === "FINAL"
      ? {
          averageScore: raw.reportCard.averageScore,
          academicYearLabel: raw.reportCard.academicYearLabel ?? "2026/2027",
          semester: raw.reportCard.semester ?? "GANJIL",
          promotionStatus: raw.reportCard.promotionStatus ?? null,
          homeroomNotes: raw.reportCard.homeroomNotes ?? null,
          scores: raw.reportCard.scores,
        }
      : finalReportCards[0]
        ? {
            averageScore: finalReportCards[0].averageScore,
            academicYearLabel: finalReportCards[0].academicYearLabel,
            semester: finalReportCards[0].semester,
            promotionStatus: finalReportCards[0].promotionStatus,
            homeroomNotes: finalReportCards[0].homeroomNotes,
            scores: finalReportCards[0].scores,
          }
        : null;

  const normalizedReportCards =
    finalReportCards.length > 0
      ? finalReportCards
      : safeReportCard
        ? [
            {
              id: "latest-final",
              ...safeReportCard,
            },
          ]
        : [];

  const publicNotes = raw.developmentNotes
    .filter(
      (note) =>
        note.visibility === "PARENT_VISIBLE" && note.category !== "BK_RECOMMENDATION",
    )
    .map(({ id, category, title, content, followUpStatus }) => ({
      id,
      category,
      title,
      content,
      followUpStatus,
    }));

  const attendanceSummary = raw.attendanceLogs.reduce(
    (acc, log) => {
      const normalized = log.status.toUpperCase();
      if (normalized === "PRESENT" || normalized === "LATE") acc.present += 1;
      else if (normalized === "PERMITTED" || normalized === "EXCUSED") acc.permitted += 1;
      else if (normalized === "SICK") acc.sick += 1;
      else acc.absent += 1;
      acc.total += 1;
      return acc;
    },
    { present: 0, permitted: 0, sick: 0, absent: 0, total: 0 },
  );

  const healthRecords = raw.healthRecords ?? [];
  const latestHealthStatus =
    healthRecords.length === 0 ? "SEHAT" : healthRecords[0].status;

  return {
    id: raw.id,
    studentUniqueId: raw.studentUniqueId,
    nisn: raw.nisn ?? null,
    fullName: raw.fullName,
    gender: raw.gender ?? null,
    birthPlace: raw.birthPlace ?? null,
    birthDate: raw.birthDate ?? null,
    address: raw.address ?? null,
    guardianName: raw.guardianName ?? null,
    guardianRelation: raw.guardianRelation ?? null,
    guardianPhone: raw.guardianPhone ?? null,
    className: raw.className,
    homeroomTeacherName: raw.homeroomTeacherName ?? null,
    careGroupCode: raw.careGroupCode,
    status: raw.status,
    attendanceRatePct: raw.attendanceRatePct,
    attendanceSummary,
    attendanceLogs: raw.attendanceLogs,
    healthSummary: {
      bpjsNumber: raw.bpjsNumber ?? null,
      faskesName: raw.faskesName ?? null,
      latestStatus: latestHealthStatus,
      totalRecords: healthRecords.length,
      records: healthRecords,
    },
    interests: {
      extracurriculars: raw.extracurriculars ?? null,
      hobbies: raw.hobbies ?? null,
      aspirations: raw.aspirations ?? null,
    },
    achievements: raw.achievements,
    reportCard: safeReportCard,
    reportCards: normalizedReportCards,
    publicNotes,
  };
};
