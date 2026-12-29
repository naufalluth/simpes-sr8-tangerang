import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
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
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { projectProfileForParent } from "@/modules/student-profile/domain/parent-profile-projection";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (
  _request: Request,
  context: { params: Promise<{ studentId: string }> },
) => {
  const { studentId } = await context.params;

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const demo = DEMO_STUDENTS.find((s) => s.id === studentId) ?? DEMO_STUDENTS[0];
    const projected = projectProfileForParent({
      id: demo.id,
      studentUniqueId: demo.studentUniqueId,
      fullName: demo.fullName,
      className: demo.className,
      careGroupCode: demo.careGroupCode,
      status: demo.status,
      attendanceRatePct: demo.attendanceRatePct,
      attendanceLogs: [
        { id: "p1", date: "2026-12-29", sessionType: "DAILY_IN", status: "PRESENT", scannedAt: "07:08" },
        { id: "p2", date: "2026-12-29", sessionType: "CARE_SHIFT", status: "PRESENT", scannedAt: "15:02" },
      ],
      achievements: [
        { id: "ac1", title: "Juara 2 Olimpiade Sains Kabupaten", category: "ACADEMIC", level: "REGENCY", achievedDate: "2026-11-14" },
      ],
      reportCard: {
        status: "FINAL",
        averageScore: "87.4",
        homeroomNotes: "Ananda menunjukkan kedisiplinan dan semangat belajar yang sangat baik.",
        scores: [
          { subject: "Matematika", score: "89", description: "Sangat baik dalam aljabar" },
          { subject: "Bahasa Indonesia", score: "88", description: "Aktif berdiskusi" },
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
          category: "CARE_DORM",
          visibility: "PARENT_VISIBLE",
          title: "Apresiasi Kemandirian Asrama",
          content: "Ananda rutin membantu piket pagi tepat waktu dan aktif dalam kegiatan kelompok asuh.",
          followUpStatus: "RESOLVED",
        },
      ],
    });
    return NextResponse.json({ mode: "demo", profile: projected });
  }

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

  if (!isParentOfStudent && !authContext.roles.includes("ADMIN")) {
    return NextResponse.json({ error: "FORBIDDEN_NOT_YOUR_CHILD" }, { status: 403 });
  }

  const db = getDb();
  const [row] = await db
    .select({
      student: students,
      className: classrooms.name,
      careGroupCode: careGroups.code,
    })
    .from(students)
    .innerJoin(
      studentEnrollments,
      and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
    )
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
    .where(eq(students.id, studentId))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "STUDENT_NOT_FOUND" }, { status: 404 });
  }

  const [attendanceRows, achievementRows, noteRows, reportCardRows] = await Promise.all([
    db
      .select()
      .from(attendanceRecords)
      .where(
        and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.recordState, "ACTIVE")),
      )
      .orderBy(desc(attendanceRecords.attendanceDate))
      .limit(30),
    db.select().from(achievements).where(eq(achievements.studentId, studentId)),
    db.select().from(developmentNotes).where(eq(developmentNotes.studentId, studentId)),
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

  const projected = projectProfileForParent({
    id: row.student.id,
    studentUniqueId: row.student.studentUniqueId,
    fullName: row.student.fullName,
    className: row.className,
    careGroupCode: row.careGroupCode,
    status: row.student.status,
    attendanceRatePct: 96,
    attendanceLogs: attendanceRows.map((a) => ({
      id: a.id,
      date: a.attendanceDate,
      sessionType: a.sessionType,
      status: a.status,
      scannedAt: a.scannedAt.toISOString().slice(11, 16),
    })),
    achievements: achievementRows.map((ac) => ({
      id: ac.id,
      title: ac.title,
      category: ac.category,
      level: ac.level,
      achievedDate: ac.achievedDate,
    })),
    reportCard: reportCardRows[0]
      ? {
          status: reportCardRows[0].status as "DRAFT" | "FINAL",
          averageScore: reportCardRows[0].averageScore ?? "-",
          homeroomNotes: reportCardRows[0].homeroomNotes,
          scores: scoreRows,
        }
      : null,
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
