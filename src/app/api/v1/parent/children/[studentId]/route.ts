import { and, desc, eq, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  achievements,
  attendanceRecords,
  careGroups,
  classrooms,
  developmentNotes,
  reportCards,
  reportCardScores,
  studentEnrollments,
  studentHealthRecords,
  students,
  subjects,
  users,
} from "@/db/schema";
import {
  PARENT_SESSION_COOKIE_NAME,
  verifyParentSessionToken,
} from "@/modules/identity-access/domain/parent-session-token";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { projectProfileForParent } from "@/modules/student-profile/domain/parent-profile-projection";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (
  _request: Request,
  context: { params: Promise<{ studentId: string }> },
) => {
  const { studentId } = await context.params;
  const cookieStore = await cookies();
  const parentSession = verifyParentSessionToken(
    cookieStore.get(PARENT_SESSION_COOKIE_NAME)?.value,
  );

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const demo = DEMO_STUDENTS.find((s) => s.id === studentId) ?? DEMO_STUDENTS[0];
    const projected = projectProfileForParent({
      id: demo.id,
      studentUniqueId: demo.studentUniqueId,
      nisn: parentSession?.nisn ?? "0111000001",
      fullName: demo.fullName,
      gender: "L",
      birthPlace: "Tangerang",
      birthDate: "2011-05-14",
      address: "Kec. Cikupa, Kabupaten Tangerang, Banten",
      guardianName: "Bpk. Hendra Wijaya",
      guardianRelation: "Ayah Kandung",
      guardianPhone: "0812-8800-1122",
      className: demo.className,
      homeroomTeacherName: "Ibu Sari Anggraini, S.Pd.",
      careGroupCode: demo.careGroupCode,
      status: demo.status,
      bpjsNumber: "0002081000001",
      faskesName: "Puskesmas Cikupa Kab. Tangerang",
      extracurriculars: "Pramuka, Sains Club",
      hobbies: "Membaca & Eksperimen Sains",
      aspirations: "Insinyur Energi Terbarukan",
      attendanceRatePct: demo.attendanceRatePct,
      attendanceLogs: [
        { id: "p1", date: "2026-12-29", sessionType: "DAILY_IN", status: "PRESENT", scannedAt: "07:08" },
        { id: "p2", date: "2026-12-28", sessionType: "DAILY_IN", status: "PRESENT", scannedAt: "07:04" },
        { id: "p3", date: "2026-12-27", sessionType: "SUBJECT_CLASS", status: "PRESENT", scannedAt: "08:15" },
        { id: "p4", date: "2026-12-24", sessionType: "DAILY_IN", status: "SICK", scannedAt: "07:30" },
      ],
      healthRecords: [
        {
          id: "uks-1",
          recordedAt: "2026-12-24T09:15:00Z",
          complaint: "Pusing dan demam ringan saat jam olahraga",
          status: "RECOVERED",
          temperatureC: "37.6",
          bloodPressure: "110/70",
          heightCm: "158.0",
          weightKg: "48.5",
          durationNote: "1 hari",
          treatment: "Istirahat di ruang UKS, kompres hangat, dan pemberian air mineral.",
          medication: "Paracetamol 500mg (1 tablet)",
          followUp: "Kondisi membaik, siswa kembali mengikuti KBM keesokan harinya.",
        },
      ],
      achievements: [
        {
          id: "ac1",
          title: "Juara 2 Olimpiade Sains Kabupaten",
          category: "ACADEMIC",
          level: "REGENCY",
          rankOrAward: "Juara 2",
          achievedDate: "2026-11-14",
        },
        {
          id: "ac2",
          title: "Peserta Terbaik Lomba Pramuka Penggalang",
          category: "NON_ACADEMIC",
          level: "DISTRICT",
          rankOrAward: "Terbaik 1",
          achievedDate: "2026-10-08",
        },
      ],
      reportCard: {
        status: "FINAL",
        academicYearLabel: "2026/2027",
        semester: "GANJIL",
        averageScore: "88.2",
        promotionStatus: "Lulus Semester Ganjil",
        homeroomNotes:
          "Ananda menunjukkan kedisiplinan, keaktifan diskusi, dan semangat belajar yang sangat baik sepanjang semester.",
        scores: [
          { subject: "Pendidikan Agama & Budi Pekerti", score: "90", gradeLetter: "A", description: "Sangat baik dalam penerapan sikap sehari-hari" },
          { subject: "Bahasa Indonesia", score: "88", gradeLetter: "A", description: "Aktif berdiskusi dan terampil menulis teks laporan" },
          { subject: "Matematika", score: "89", gradeLetter: "A", description: "Sangat baik dalam pemecahan masalah aljabar" },
          { subject: "Ilmu Pengetahuan Alam (IPA)", score: "91", gradeLetter: "A", description: "Unggul dalam praktikum dan analisis data" },
          { subject: "Bahasa Inggris", score: "85", gradeLetter: "B+", description: "Cukup percaya diri dalam percakapan lisan" },
          { subject: "Ilmu Pengetahuan Sosial (IPS)", score: "86", gradeLetter: "A-", description: "Memahami dinamika sosial dengan baik" },
        ],
      },
      developmentNotes: [
        {
          id: "n-internal",
          category: "BK_RECOMMENDATION",
          visibility: "INTERNAL_AUTHORITY",
          title: "Catatan Internal Staf (Tersaring Otomatis)",
          content: "Tidak pernah tampil di Portal Orang Tua.",
          followUpStatus: "MONITORING",
        },
        {
          id: "n-public",
          category: "ACADEMIC",
          visibility: "PARENT_VISIBLE",
          title: "Apresiasi Keaktifan Kelompok Belajar",
          content: "Ananda konsisten membantu teman sebaya pada sesi praktikum IPA dan tepat waktu mengumpulkan tugas.",
          followUpStatus: "RESOLVED",
        },
      ],
    });
    return NextResponse.json({ mode: "demo", profile: projected });
  }

  // Authorize via Path 1 (NISN + Birth Date signed cookie) OR Path 2 (Supabase ORANG_TUA / ADMIN)
  let authorized = false;

  if (parentSession) {
    if (parentSession.studentId === studentId) {
      authorized = true;
    } else {
      return NextResponse.json({ error: "FORBIDDEN_NOT_YOUR_CHILD" }, { status: 403 });
    }
  } else {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const authContext = await loadUserAuthorizationContext(user.id);
    if (!authContext || !authContext.isActive) {
      return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
    }

    const isParentOfStudent =
      authContext.roles.includes("ORANG_TUA") &&
      authContext.linkedStudentIds.includes(studentId);

    if (isParentOfStudent || authContext.roles.includes("ADMIN")) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: "FORBIDDEN_NOT_YOUR_CHILD" }, { status: 403 });
  }

  const db = getDb();
  const [row] = await db
    .select({
      student: students,
      className: classrooms.name,
      homeroomTeacherName: users.fullName,
      careGroupCode: careGroups.code,
    })
    .from(students)
    .innerJoin(
      studentEnrollments,
      and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
    )
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .leftJoin(users, eq(users.id, classrooms.homeroomTeacherId))
    .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
    .where(eq(students.id, studentId))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "STUDENT_NOT_FOUND" }, { status: 404 });
  }

  const [attendanceRows, achievementRows, noteRows, healthRows, reportCardRows] =
    await Promise.all([
      db
        .select()
        .from(attendanceRecords)
        .where(
          and(
            eq(attendanceRecords.studentId, studentId),
            eq(attendanceRecords.recordState, "ACTIVE"),
          ),
        )
        .orderBy(desc(attendanceRecords.attendanceDate))
        .limit(60),
      db.select().from(achievements).where(eq(achievements.studentId, studentId)),
      db.select().from(developmentNotes).where(eq(developmentNotes.studentId, studentId)),
      db
        .select()
        .from(studentHealthRecords)
        .where(eq(studentHealthRecords.studentId, studentId))
        .orderBy(desc(studentHealthRecords.recordedAt))
        .limit(30),
      db
        .select({
          reportCard: reportCards,
          yearName: academicYears.name,
          semester: academicYears.semester,
        })
        .from(reportCards)
        .innerJoin(academicYears, eq(academicYears.id, reportCards.academicYearId))
        .where(eq(reportCards.studentId, studentId))
        .orderBy(desc(reportCards.updatedAt)),
    ]);

  const reportCardIds = reportCardRows.map((r) => r.reportCard.id);
  const allScoreRows =
    reportCardIds.length > 0
      ? await db
          .select({
            reportCardId: reportCardScores.reportCardId,
            subject: subjects.name,
            score: reportCardScores.numericScore,
            gradeLetter: reportCardScores.gradeLetter,
            description: reportCardScores.competencyDescription,
          })
          .from(reportCardScores)
          .innerJoin(subjects, eq(subjects.id, reportCardScores.subjectId))
          .where(inArray(reportCardScores.reportCardId, reportCardIds))
      : [];

  const scoresByCardId = new Map<
    string,
    Array<{ subject: string; score: string; gradeLetter: string | null; description: string | null }>
  >();
  for (const s of allScoreRows) {
    const list = scoresByCardId.get(s.reportCardId) ?? [];
    list.push({
      subject: s.subject,
      score: s.score,
      gradeLetter: s.gradeLetter,
      description: s.description,
    });
    scoresByCardId.set(s.reportCardId, list);
  }

  const totalAtt = attendanceRows.length;
  const presentAtt = attendanceRows.filter(
    (a) => a.status === "PRESENT" || a.status === "LATE",
  ).length;
  const attendanceRatePct =
    totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  const formattedReportCards = reportCardRows.map((entry) => ({
    id: entry.reportCard.id,
    academicYearLabel: entry.yearName,
    semester: entry.semester,
    status: entry.reportCard.status as "DRAFT" | "FINAL",
    averageScore: entry.reportCard.averageScore ?? "-",
    promotionStatus: entry.reportCard.promotionStatus,
    homeroomNotes: entry.reportCard.homeroomNotes,
    scores: scoresByCardId.get(entry.reportCard.id) ?? [],
  }));

  const projected = projectProfileForParent({
    id: row.student.id,
    studentUniqueId: row.student.studentUniqueId,
    nisn: row.student.nisn,
    fullName: row.student.fullName,
    gender: row.student.gender,
    birthPlace: row.student.birthPlace,
    birthDate: row.student.birthDate,
    address: row.student.address,
    guardianName: row.student.guardianName,
    guardianRelation: row.student.guardianRelation,
    guardianPhone: row.student.guardianPhone,
    className: row.className,
    homeroomTeacherName: row.homeroomTeacherName,
    careGroupCode: row.careGroupCode,
    status: row.student.status,
    bpjsNumber: row.student.bpjsNumber,
    faskesName: row.student.faskesName,
    extracurriculars: row.student.extracurriculars,
    hobbies: row.student.hobbies,
    aspirations: row.student.aspirations,
    attendanceRatePct,
    attendanceLogs: attendanceRows.map((a) => ({
      id: a.id,
      date: a.attendanceDate,
      sessionType: a.sessionType,
      status: a.status,
      scannedAt: a.scannedAt.toISOString().slice(11, 16),
    })),
    healthRecords: healthRows.map((h) => ({
      id: h.id,
      recordedAt: h.recordedAt.toISOString(),
      complaint: h.complaint,
      status: h.status as "MONITORING" | "RECOVERED" | "REFERRED",
      temperatureC: h.temperatureC,
      bloodPressure: h.bloodPressure,
      heightCm: h.heightCm,
      weightKg: h.weightKg,
      durationNote: h.durationNote,
      treatment: h.treatment,
      medication: h.medication,
      followUp: h.followUp,
    })),
    achievements: achievementRows.map((ac) => ({
      id: ac.id,
      title: ac.title,
      category: ac.category,
      level: ac.level,
      rankOrAward: ac.rankOrAward,
      achievedDate: ac.achievedDate,
    })),
    reportCard: formattedReportCards[0] ?? null,
    reportCards: formattedReportCards,
    developmentNotes: noteRows.map((n) => ({
      id: n.id,
      category: n.category,
      visibility: n.visibility as "INTERNAL_AUTHORITY" | "LEADERSHIP_ONLY" | "PARENT_VISIBLE",
      title: n.title,
      content: n.content,
      followUpStatus: n.followUpStatus,
    })),
  });

  return NextResponse.json({ mode: "live", profile: projected });
};
