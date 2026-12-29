import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { careGroups, classrooms, studentEnrollments, students } from "@/db/schema";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { DEMO_STUDENTS } from "@/modules/student-registry/domain/demo-students";

export const GET = async () => {
  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      children: [DEMO_STUDENTS[0]],
    });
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

  if (!authContext.roles.includes("ORANG_TUA") && !authContext.roles.includes("ADMIN")) {
    return NextResponse.json({ error: "FORBIDDEN_PARENT_PORTAL" }, { status: 403 });
  }

  if (authContext.linkedStudentIds.length === 0) {
    return NextResponse.json({ mode: "live", children: [] });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: students.id,
      studentUniqueId: students.studentUniqueId,
      fullName: students.fullName,
      className: classrooms.name,
      careGroupCode: careGroups.code,
      status: students.status,
    })
    .from(students)
    .innerJoin(
      studentEnrollments,
      and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
    )
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .leftJoin(careGroups, eq(careGroups.id, studentEnrollments.careGroupId))
    .where(inArray(students.id, authContext.linkedStudentIds));

  return NextResponse.json({ mode: "live", children: rows });
};
