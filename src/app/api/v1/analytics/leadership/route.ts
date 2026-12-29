import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  achievements,
  attendanceRecords,
  classrooms,
  reportCards,
  studentEnrollments,
} from "@/db/schema";
import type { RoleCode } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";

const LEADERSHIP_ROLES: RoleCode[] = [
  "ADMIN",
  "WAKASEK_KURIKULUM",
  "WAKASEK_KESISWAAN",
  "GURU_BK",
];

const DEMO_ANALYTICS = {
  classroomAttendance: [
    { className: "VII-A", studentCount: 25, presentPct: 96, latePct: 3, absentPct: 1, finalizedReports: 25 },
    { className: "VII-B", studentCount: 25, presentPct: 92, latePct: 5, absentPct: 3, finalizedReports: 21 },
    { className: "VII-C", studentCount: 25, presentPct: 95, latePct: 3, absentPct: 2, finalizedReports: 24 },
    { className: "VIII-A", studentCount: 25, presentPct: 97, latePct: 2, absentPct: 1, finalizedReports: 25 },
    { className: "VIII-B", studentCount: 25, presentPct: 90, latePct: 6, absentPct: 4, finalizedReports: 19 },
    { className: "VIII-C", studentCount: 25, presentPct: 94, latePct: 4, absentPct: 2, finalizedReports: 23 },
    { className: "IX-A", studentCount: 25, presentPct: 98, latePct: 1, absentPct: 1, finalizedReports: 25 },
    { className: "IX-B", studentCount: 25, presentPct: 93, latePct: 5, absentPct: 2, finalizedReports: 22 },
  ],
  achievementsByLevel: [
    { level: "SCHOOL", count: 14 },
    { level: "DISTRICT", count: 7 },
    { level: "REGENCY", count: 5 },
    { level: "PROVINCE", count: 2 },
    { level: "NATIONAL", count: 1 },
  ],
};

export const GET = async () => {
  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ mode: "demo", ...DEMO_ANALYTICS });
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

  if (!authContext.roles.some((r) => LEADERSHIP_ROLES.includes(r))) {
    return NextResponse.json({ error: "FORBIDDEN_LEADERSHIP_ONLY" }, { status: 403 });
  }

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ mode: "live", classroomAttendance: [], achievementsByLevel: [] });
  }

  const [classRows, achievementRows] = await Promise.all([
    db
      .select({
        className: classrooms.name,
        studentCount: sql<number>`count(distinct ${studentEnrollments.studentId})::int`,
        presentCount: sql<number>`count(${attendanceRecords.id}) filter (where ${attendanceRecords.status} = 'PRESENT' and ${attendanceRecords.recordState} = 'ACTIVE')::int`,
        lateCount: sql<number>`count(${attendanceRecords.id}) filter (where ${attendanceRecords.status} = 'LATE' and ${attendanceRecords.recordState} = 'ACTIVE')::int`,
        absentCount: sql<number>`count(${attendanceRecords.id}) filter (where ${attendanceRecords.status} = 'ABSENT' and ${attendanceRecords.recordState} = 'ACTIVE')::int`,
        finalizedReports: sql<number>`count(distinct ${reportCards.id}) filter (where ${reportCards.status} = 'FINAL')::int`,
      })
      .from(classrooms)
      .leftJoin(
        studentEnrollments,
        and(
          eq(studentEnrollments.classroomId, classrooms.id),
          eq(studentEnrollments.academicYearId, activeYear.id),
        ),
      )
      .leftJoin(attendanceRecords, eq(attendanceRecords.studentId, studentEnrollments.studentId))
      .leftJoin(
        reportCards,
        and(
          eq(reportCards.studentId, studentEnrollments.studentId),
          eq(reportCards.academicYearId, activeYear.id),
        ),
      )
      .where(eq(classrooms.academicYearId, activeYear.id))
      .groupBy(classrooms.name),
    db
      .select({
        level: achievements.level,
        count: sql<number>`count(*)::int`,
      })
      .from(achievements)
      .where(eq(achievements.academicYearId, activeYear.id))
      .groupBy(achievements.level),
  ]);

  const classroomAttendance = classRows.map((c) => {
    const total = Math.max(c.presentCount + c.lateCount + c.absentCount, 1);
    return {
      className: c.className,
      studentCount: c.studentCount,
      presentPct: Math.round((c.presentCount / total) * 100),
      latePct: Math.round((c.lateCount / total) * 100),
      absentPct: Math.round((c.absentCount / total) * 100),
      finalizedReports: c.finalizedReports,
    };
  });

  return NextResponse.json({
    mode: "live",
    classroomAttendance,
    achievementsByLevel: achievementRows,
  });
};
