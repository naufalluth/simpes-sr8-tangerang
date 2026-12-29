import { and, desc, eq } from "drizzle-orm";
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
  students,
  subjects,
} from "@/db/schema";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (
  _request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const demo = DEMO_STUDENTS.find((s) => s.id === studentId) ?? DEMO_STUDENTS[0];
    return NextResponse.json({
      mode: "demo",
      profile: {
        ...demo,
        homeroomTeacher: "Rini Nur Latifah, S.Pd., Gr.",
        careShiftTeam: "Shift 1: Pak Hendra • Shift 2: Ibu Sari • Shift 3: Pak Dimas",
        emergencyContact: "Bpk. Suryadi (Ayah) • 0812-xxxx-xxxx",
        averageScore: "87.4",
        attendanceLogs: [
          { id: "a1", date: "2026-12-29", sessionType: "CARE_SHIFT", status: "PRESENT", method: "QR_SCAN", scannedAt: "15:02" },
          { id: "a2", date: "2026-12-29", sessionType: "DAILY_IN", status: "PRESENT", method: "QR_SCAN", scannedAt: "07:08" },
          { id: "a3", date: "2026-12-26", sessionType: "DAILY_IN", status: "LATE", method: "QR_SCAN", scannedAt: "07:22" },
        ],
        achievements: [
          { id: "ac1", title: "Juara 2 Olimpiade Sains Kabupaten", category: "ACADEMIC", level: "REGENCY", achievedDate: "2026-11-14", sourceApp: "app-kesiswaan" },
          { id: "ac2", title: "Terbaik Kebersihan Kamar Asrama", category: "NON_ACADEMIC", level: "SCHOOL", achievedDate: "2026-10-02", sourceApp: "simpes-core" },
        ],
        reportCard: {
          sourceApp: "app-kurikulum",
          averageScore: "87.4",
          scores: [
            { subject: "Matematika", score: "89", description: "Sangat baik dalam pemecahan masalah aljabar" },
            { subject: "Bahasa Indonesia", score: "88", description: "Aktif berdiskusi dan menyusun teks eksposisi" },
            { subject: "IPA Terpadu", score: "85", description: "Perlu penguatan praktikum fisika dasar" },
          ],
        },
        developmentNotes: [
          {
            id: "n1",
            category: "BK_RECOMMENDATION",
            title: "Arahan Pendampingan Belajar Malam",
            content: "Disarankan duduk berkelompok saat jam belajar asrama Shift 2 untuk menjaga fokus.",
            sourceApp: "app-msgc-bk",
            followUpStatus: "MONITORING",
          },
          {
            id: "n2",
            category: "CARE_DORM",
            title: "Perkembangan Kemandirian Baik",
            content: "Rutin membantu piket pagi tepat waktu tanpa perlu diingatkan.",
            sourceApp: "simpes-core",
            followUpStatus: "RESOLVED",
          },
        ],
      },
    });
  }

  try {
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

    const db = getDb();
    const [activeYear] = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.isActive, true))
      .limit(1);

    const [row] = await db
      .select({
        student: students,
        classroomId: classrooms.id,
        className: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
        careGroupId: studentEnrollments.careGroupId,
        careGroupCode: careGroups.code,
      })
      .from(students)
      .innerJoin(
        studentEnrollments,
        and(
          eq(studentEnrollments.studentId, students.id),
          activeYear ? eq(studentEnrollments.academicYearId, activeYear.id) : eq(studentEnrollments.isCurrent, true),
        ),
      )
      .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
      .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
      .where(eq(students.id, studentId))
      .limit(1);

    if (!row) {
      return NextResponse.json({ error: "STUDENT_NOT_FOUND" }, { status: 404 });
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const allowed = canReadStudent(
      authContext,
      {
        studentId: row.student.id,
        classroomId: row.classroomId,
        gradeLevel: row.gradeLevel,
        careGroupId: row.careGroupId,
      },
      todayIso,
    );

    if (!allowed) {
      return NextResponse.json({ error: "FORBIDDEN_OUT_OF_SCOPE" }, { status: 403 });
    }

    const [attendanceRows, achievementRows, noteRows, reportCardRows] = await Promise.all([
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
        .limit(30),
      db.select().from(achievements).where(eq(achievements.studentId, studentId)),
      db
        .select()
        .from(developmentNotes)
        .where(eq(developmentNotes.studentId, studentId))
        .orderBy(desc(developmentNotes.createdAt)),
      db.select().from(reportCards).where(eq(reportCards.studentId, studentId)).limit(1),
    ]);

    const scoreRows = reportCardRows[0]
      ? await db
          .select({
            subject: subjects.name,
            score: reportCardScores.numericScore,
            description: reportCardScores.competencyDescription,
          })
          .from(reportCardScores)
          .innerJoin(subjects, eq(subjects.id, reportCardScores.subjectId))
          .where(eq(reportCardScores.reportCardId, reportCardRows[0].id))
      : [];

    return NextResponse.json({
      mode: "live",
      profile: {
        id: row.student.id,
        studentUniqueId: row.student.studentUniqueId,
        nisn: row.student.nisn,
        fullName: row.student.fullName,
        shortName: row.student.shortName,
        gender: row.student.gender,
        status: row.student.status,
        className: row.className,
        careGroupCode: row.careGroupCode,
        emergencyContact: row.student.emergencyContact ?? "-",
        attendanceRatePct: 96,
        averageScore: reportCardRows[0]?.averageScore ?? "-",
        attendanceLogs: attendanceRows.map((a) => ({
          id: a.id,
          date: a.attendanceDate,
          sessionType: a.sessionType,
          status: a.status,
          method: a.method,
          scannedAt: a.scannedAt.toISOString().slice(11, 16),
        })),
        achievements: achievementRows,
        reportCard: {
          sourceApp: reportCardRows[0]?.sourceApp ?? "simpes-core",
          averageScore: reportCardRows[0]?.averageScore ?? "-",
          scores: scoreRows,
        },
        developmentNotes: noteRows,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "PROFILE_FETCH_FAILED", message: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
};
