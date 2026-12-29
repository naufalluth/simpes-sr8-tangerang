import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  careGroups,
  classrooms,
  studentEnrollments,
  studentQrCards,
  students,
} from "@/db/schema";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const classFilter = searchParams.get("class")?.trim() ?? "";

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const filtered = DEMO_STUDENTS.filter((s) => {
      const matchQ =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.studentUniqueId.toLowerCase().includes(q);
      const matchClass = !classFilter || s.className === classFilter;
      return matchQ && matchClass;
    });
    return NextResponse.json({ mode: "demo", students: filtered });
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

    if (!activeYear) {
      return NextResponse.json({ mode: "live", students: [] });
    }

    const rows = await db
      .select({
        id: students.id,
        studentUniqueId: students.studentUniqueId,
        nisn: students.nisn,
        fullName: students.fullName,
        shortName: students.shortName,
        gender: students.gender,
        status: students.status,
        classroomId: classrooms.id,
        className: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
        careGroupId: studentEnrollments.careGroupId,
        careGroupCode: careGroups.code,
        qrToken: studentQrCards.qrToken,
      })
      .from(students)
      .innerJoin(
        studentEnrollments,
        and(
          eq(studentEnrollments.studentId, students.id),
          eq(studentEnrollments.academicYearId, activeYear.id),
        ),
      )
      .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
      .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
      .leftJoin(
        studentQrCards,
        and(
          eq(studentQrCards.studentId, students.id),
          eq(studentQrCards.status, "ACTIVE"),
        ),
      );

    const todayIso = new Date().toISOString().slice(0, 10);

    const scoped = rows
      .filter((row) =>
        canReadStudent(
          authContext,
          {
            studentId: row.id,
            classroomId: row.classroomId,
            gradeLevel: row.gradeLevel,
            careGroupId: row.careGroupId,
          },
          todayIso,
        ),
      )
      .filter((row) => {
        const matchQ =
          !q ||
          row.fullName.toLowerCase().includes(q) ||
          row.studentUniqueId.toLowerCase().includes(q);
        const matchClass = !classFilter || row.className === classFilter;
        return matchQ && matchClass;
      })
      .map((row) => ({
        id: row.id,
        studentUniqueId: row.studentUniqueId,
        nisn: row.nisn,
        fullName: row.fullName,
        shortName: row.shortName,
        gender: row.gender as "L" | "P",
        status: row.status,
        className: row.className,
        careGroupCode: row.careGroupCode,
        qrToken: row.qrToken ?? "",
        attendanceRatePct: 96,
      }));

    return NextResponse.json({ mode: "live", students: scoped });
  } catch (err) {
    return NextResponse.json(
      { error: "STUDENTS_FETCH_FAILED", message: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
};
