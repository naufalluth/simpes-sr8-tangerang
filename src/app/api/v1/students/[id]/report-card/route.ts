import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { academicYears, auditLogs, reportCards, studentEnrollments } from "@/db/schema";
import type { RoleCode } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";
import {
  canMutateRecordInSimpesCore,
  SIMPES_CORE_SOURCE,
} from "@/modules/student-profile/domain/single-writer-policy";

const upsertReportCardSchema = z.object({
  status: z.enum(["DRAFT", "FINAL"]),
  averageScore: z.number().min(0).max(100),
  homeroomNotes: z.string().max(1000).optional(),
  promotionStatus: z.string().max(50).optional(),
});

const REPORT_CARD_WRITER_ROLES: RoleCode[] = [
  "ADMIN",
  "WALI_KELAS",
  "WAKASEK_KURIKULUM",
];

export const POST = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = upsertReportCardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_REPORT_CARD_PAYLOAD" }, { status: 400 });
  }

  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({
      mode: "demo",
      reportCard: {
        studentId,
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

  if (!authContext.roles.some((r) => REPORT_CARD_WRITER_ROLES.includes(r))) {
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

  const [existing] = await db
    .select()
    .from(reportCards)
    .where(
      and(eq(reportCards.studentId, studentId), eq(reportCards.academicYearId, activeYear.id)),
    )
    .limit(1);

  // Enforce Single Writer: block UI edits if report card is managed by app-kurikulum
  if (existing && !canMutateRecordInSimpesCore(existing.sourceApp)) {
    return NextResponse.json(
      { error: "READ_ONLY_EXTERNAL_SOURCE", sourceApp: existing.sourceApp },
      { status: 403 },
    );
  }

  const [enrollment] = await db
    .select({ classroomId: studentEnrollments.classroomId })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.studentId, studentId),
        eq(studentEnrollments.academicYearId, activeYear.id),
      ),
    )
    .limit(1);

  if (!enrollment) {
    return NextResponse.json({ error: "ENROLLMENT_NOT_FOUND" }, { status: 404 });
  }

  const now = new Date();
  const [saved] = await db
    .insert(reportCards)
    .values({
      studentId,
      academicYearId: activeYear.id,
      classroomId: enrollment.classroomId,
      status: parsed.data.status,
      averageScore: parsed.data.averageScore.toFixed(2),
      homeroomNotes: parsed.data.homeroomNotes ?? null,
      promotionStatus: parsed.data.promotionStatus ?? null,
      sourceApp: SIMPES_CORE_SOURCE,
      finalizedBy: parsed.data.status === "FINAL" ? user.id : null,
      finalizedAt: parsed.data.status === "FINAL" ? now : null,
    })
    .onConflictDoUpdate({
      target: [reportCards.studentId, reportCards.academicYearId],
      set: {
        status: parsed.data.status,
        averageScore: parsed.data.averageScore.toFixed(2),
        homeroomNotes: parsed.data.homeroomNotes ?? null,
        promotionStatus: parsed.data.promotionStatus ?? null,
        finalizedBy: parsed.data.status === "FINAL" ? user.id : null,
        finalizedAt: parsed.data.status === "FINAL" ? now : null,
        updatedAt: now,
      },
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "REPORT_CARD_UPSERTED",
    entityType: "report_cards",
    entityId: saved.id,
    metadata: { studentId, status: parsed.data.status, averageScore: parsed.data.averageScore },
  });

  return NextResponse.json({ mode: "live", reportCard: saved });
};
