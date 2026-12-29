import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  studentEnrollments,
  studentHealthRecords,
} from "@/db/schema";
import {
  canReadStudent,
  type RoleCode,
} from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";

const createHealthRecordSchema = z.object({
  complaint: z.string().trim().min(3).max(200),
  status: z.enum(["MONITORING", "RECOVERED", "REFERRED"]).default("MONITORING"),
  temperatureC: z.string().trim().max(10).optional().or(z.literal("")),
  bloodPressure: z.string().trim().max(20).optional().or(z.literal("")),
  heightCm: z.string().trim().max(10).optional().or(z.literal("")),
  weightKg: z.string().trim().max(10).optional().or(z.literal("")),
  durationNote: z.string().trim().max(60).optional().or(z.literal("")),
  treatment: z.string().trim().max(1000).optional().or(z.literal("")),
  medication: z.string().trim().max(500).optional().or(z.literal("")),
  followUp: z.string().trim().max(1000).optional().or(z.literal("")),
});

const UKS_AUTHOR_ROLES: RoleCode[] = [
  "ADMIN",
  "WALI_KELAS",
  "WAKASEK_KESISWAAN",
  "GURU_BK",
];

const parseOptionalNumeric = (value?: string): string | null => {
  if (!value || value.trim() === "") return null;
  const num = Number(value.replace(",", "."));
  return Number.isFinite(num) ? num.toFixed(1) : null;
};

export const GET = async (
  _request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      records: [
        {
          id: "uks-demo-1",
          recordedAt: "2026-12-24T09:15:00Z",
          complaint: "Pusing dan demam ringan saat jam olahraga",
          status: "RECOVERED",
          temperatureC: "37.6",
          bloodPressure: "110/70",
          heightCm: "158.0",
          weightKg: "48.5",
          durationNote: "1 hari",
          treatment: "Istirahat di ruang UKS & kompres hangat.",
          medication: "Paracetamol 500mg",
          followUp: "Kondisi membaik dan kembali mengikuti pelajaran.",
        },
      ],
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

  const records = await db
    .select()
    .from(studentHealthRecords)
    .where(eq(studentHealthRecords.studentId, studentId))
    .orderBy(desc(studentHealthRecords.recordedAt))
    .limit(30);

  return NextResponse.json({ mode: "live", records });
};

export const POST = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = createHealthRecordSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_HEALTH_RECORD_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      record: {
        id: crypto.randomUUID(),
        recordedAt: new Date().toISOString(),
        ...parsed.data,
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

  if (!authContext.roles.some((r) => UKS_AUTHOR_ROLES.includes(r))) {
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
      classroomId: studentEnrollments.classroomId,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
      className: classrooms.name,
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

  const [created] = await db
    .insert(studentHealthRecords)
    .values({
      studentId,
      academicYearId: activeYear.id,
      complaint: parsed.data.complaint,
      status: parsed.data.status,
      temperatureC: parseOptionalNumeric(parsed.data.temperatureC),
      bloodPressure: parsed.data.bloodPressure || null,
      heightCm: parseOptionalNumeric(parsed.data.heightCm),
      weightKg: parseOptionalNumeric(parsed.data.weightKg),
      durationNote: parsed.data.durationNote || null,
      treatment: parsed.data.treatment || null,
      medication: parsed.data.medication || null,
      followUp: parsed.data.followUp || null,
      recordedBy: user.id,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "HEALTH_RECORD_CREATE",
    entityType: "student_health_records",
    entityId: created.id,
    metadata: { studentId, status: parsed.data.status, className: enrollment.className },
  });

  return NextResponse.json({ mode: "live", record: created }, { status: 201 });
};
