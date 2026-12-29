import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, classrooms, studentEnrollments, students } from "@/db/schema";
import {
  canReadStudent,
  type RoleCode,
} from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";

const updateSchoolProfileSchema = z.object({
  bpjsNumber: z.string().trim().max(30).optional().or(z.literal("")),
  faskesName: z.string().trim().max(120).optional().or(z.literal("")),
  extracurriculars: z.string().trim().max(400).optional().or(z.literal("")),
  hobbies: z.string().trim().max(400).optional().or(z.literal("")),
  aspirations: z.string().trim().max(300).optional().or(z.literal("")),
});

const PROFILE_EDITOR_ROLES: RoleCode[] = [
  "ADMIN",
  "WALI_KELAS",
  "WAKASEK_KESISWAAN",
];

export const PATCH = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateSchoolProfileSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_SCHOOL_PROFILE_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      updated: parsed.data,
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

  if (!authContext.roles.some((r) => PROFILE_EDITOR_ROLES.includes(r))) {
    return NextResponse.json({ error: "FORBIDDEN_ROLE" }, { status: 403 });
  }

  const db = getDb();
  const [enrollment] = await db
    .select({
      classroomId: studentEnrollments.classroomId,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
    })
    .from(studentEnrollments)
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
    .where(and(eq(studentEnrollments.studentId, studentId), eq(studentEnrollments.isCurrent, true)))
    .limit(1);

  if (
    !enrollment ||
    !canReadStudent(authContext, {
      studentId,
      classroomId: enrollment.classroomId,
      gradeLevel: enrollment.gradeLevel,
      careGroupId: enrollment.careGroupId,
    })
  ) {
    return NextResponse.json({ error: "FORBIDDEN_OUT_OF_SCOPE" }, { status: 403 });
  }

  const [updated] = await db
    .update(students)
    .set({
      bpjsNumber: parsed.data.bpjsNumber || null,
      faskesName: parsed.data.faskesName || null,
      extracurriculars: parsed.data.extracurriculars || null,
      hobbies: parsed.data.hobbies || null,
      aspirations: parsed.data.aspirations || null,
      updatedAt: new Date(),
    })
    .where(eq(students.id, studentId))
    .returning({
      id: students.id,
      bpjsNumber: students.bpjsNumber,
      faskesName: students.faskesName,
      extracurriculars: students.extracurriculars,
      hobbies: students.hobbies,
      aspirations: students.aspirations,
    });

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "STUDENT_SCHOOL_PROFILE_UPDATE",
    entityType: "students",
    entityId: studentId,
    metadata: { fields: Object.keys(parsed.data) },
  });

  return NextResponse.json({ mode: "live", updated });
};
