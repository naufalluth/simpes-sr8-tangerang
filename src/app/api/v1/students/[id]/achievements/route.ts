import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  achievements,
  auditLogs,
  classrooms,
  studentEnrollments,
  students,
} from "@/db/schema";
import {
  canReadStudent,
  type RoleCode,
} from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import { SIMPES_CORE_SOURCE } from "@/modules/student-profile/domain/single-writer-policy";

const createAchievementSchema = z.object({
  title: z.string().min(3).max(200),
  category: z.enum(["ACADEMIC", "NON_ACADEMIC"]),
  level: z.enum([
    "SCHOOL",
    "DISTRICT",
    "REGENCY",
    "PROVINCE",
    "NATIONAL",
    "INTERNATIONAL",
  ]),
  rankOrAward: z.string().min(1).max(100),
  organizer: z.string().max(150).optional(),
  achievedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const ACHIEVEMENT_AUTHOR_ROLES: RoleCode[] = [
  "ADMIN",
  "WALI_ASUH",
  "WALI_KELAS",
  "GURU_MAPEL",
  "WAKASEK_KESISWAAN",
];

export const POST = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = createAchievementSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_ACHIEVEMENT_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      achievement: {
        id: crypto.randomUUID(),
        ...parsed.data,
        sourceApp: SIMPES_CORE_SOURCE,
      },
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

  if (!authContext.roles.some((r) => ACHIEVEMENT_AUTHOR_ROLES.includes(r))) {
    return NextResponse.json({ error: "FORBIDDEN_ROLE" }, { status: 403 });
  }

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ error: "NO_ACTIVE_ACADEMIC_YEAR" }, { status: 409 });
  }

  const [enrollment] = await db
    .select({
      classroomId: classrooms.id,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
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
    .where(eq(students.id, studentId))
    .limit(1);

  if (!enrollment) {
    return NextResponse.json({ error: "STUDENT_NOT_FOUND" }, { status: 404 });
  }

  const allowed = canReadStudent(
    authContext,
    {
      studentId,
      classroomId: enrollment.classroomId,
      gradeLevel: enrollment.gradeLevel,
      careGroupId: enrollment.careGroupId,
    },
    new Date().toISOString().slice(0, 10),
  );

  if (!allowed) {
    return NextResponse.json({ error: "FORBIDDEN_OUT_OF_SCOPE" }, { status: 403 });
  }

  const [inserted] = await db
    .insert(achievements)
    .values({
      studentId,
      academicYearId: activeYear.id,
      title: parsed.data.title,
      category: parsed.data.category,
      level: parsed.data.level,
      rankOrAward: parsed.data.rankOrAward,
      organizer: parsed.data.organizer ?? null,
      achievedDate: parsed.data.achievedDate,
      sourceApp: SIMPES_CORE_SOURCE,
      createdBy: user.id,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "ACHIEVEMENT_CREATED",
    entityType: "achievements",
    entityId: inserted.id,
    metadata: { studentId, title: parsed.data.title, level: parsed.data.level },
  });

  return NextResponse.json({ mode: "live", achievement: inserted }, { status: 201 });
};
