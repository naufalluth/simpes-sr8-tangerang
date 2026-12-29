import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  reportCardScores,
  reportCards,
  studentEnrollments,
  subjects,
} from "@/db/schema";
import {
  canReadStudent,
  type RoleCode,
} from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";
import {
  calculateAverageScore,
  deriveGradeLetter,
} from "@/modules/student-profile/domain/report-card-calculator";
import {
  canMutateRecordInSimpesCore,
  SIMPES_CORE_SOURCE,
} from "@/modules/student-profile/domain/single-writer-policy";

const scoreItemSchema = z.object({
  subjectId: z.string().min(1),
  numericScore: z.number().min(0).max(100),
  gradeLetter: z.string().trim().max(4).optional(),
  competencyDescription: z.string().trim().max(500).optional(),
});

const upsertReportCardSchema = z.object({
  status: z.enum(["DRAFT", "FINAL"]),
  averageScore: z.number().min(0).max(100).optional(),
  homeroomNotes: z.string().max(1000).optional(),
  promotionStatus: z.string().max(50).optional(),
  scores: z.array(scoreItemSchema).optional(),
});

const REPORT_CARD_WRITER_ROLES: RoleCode[] = [
  "ADMIN",
  "WALI_KELAS",
  "WAKASEK_KURIKULUM",
];

export const GET = async (
  _request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;

  const user = await getAuthenticatedStaffUser();
  if (!user) {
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
    return NextResponse.json({ error: "NO_ACTIVE_ACADEMIC_YEAR" }, { status: 409 });
  }

  const [enrollment] = await db
    .select({
      classroomId: studentEnrollments.classroomId,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
    })
    .from(studentEnrollments)
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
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

  const todayIso = new Date().toISOString().slice(0, 10);
  const allowed = canReadStudent(
    authContext,
    {
      studentId,
      classroomId: enrollment.classroomId,
      gradeLevel: enrollment.gradeLevel,
      careGroupId: enrollment.careGroupId,
    },
    todayIso,
  );

  if (!allowed) {
    return NextResponse.json({ error: "FORBIDDEN_OUT_OF_SCOPE" }, { status: 403 });
  }

  const [subjectRows, existingRows] = await Promise.all([
    db
      .select({
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
      })
      .from(subjects)
      .where(eq(subjects.isActive, true))
      .orderBy(asc(subjects.code)),
    db
      .select()
      .from(reportCards)
      .where(
        and(
          eq(reportCards.studentId, studentId),
          eq(reportCards.academicYearId, activeYear.id),
        ),
      )
      .limit(1),
  ]);

  const existing = existingRows[0] ?? null;
  const scores = existing
    ? await db
        .select({
          id: reportCardScores.id,
          subjectId: reportCardScores.subjectId,
          numericScore: reportCardScores.numericScore,
          gradeLetter: reportCardScores.gradeLetter,
          competencyDescription: reportCardScores.competencyDescription,
          sourceApp: reportCardScores.sourceApp,
        })
        .from(reportCardScores)
        .where(eq(reportCardScores.reportCardId, existing.id))
    : [];

  const canEdit =
    authContext.roles.some((r) => REPORT_CARD_WRITER_ROLES.includes(r)) &&
    (!existing || canMutateRecordInSimpesCore(existing.sourceApp));

  return NextResponse.json({
    mode: "live",
    canEdit,
    sourceApp: existing?.sourceApp ?? SIMPES_CORE_SOURCE,
    subjects: subjectRows,
    reportCard: existing,
    scores,
  });
};

export const POST = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const { id: studentId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = upsertReportCardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_REPORT_CARD_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (process.env.SIMPES_DEMO_MODE === "true") {
    return NextResponse.json({
      mode: "demo",
      reportCard: {
        studentId,
        ...parsed.data,
        sourceApp: SIMPES_CORE_SOURCE,
      },
    });
  }

  const user = await getAuthenticatedStaffUser();
  if (!user) {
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

  const [enrollment] = await db
    .select({
      classroomId: studentEnrollments.classroomId,
      gradeLevel: classrooms.gradeLevel,
      careGroupId: studentEnrollments.careGroupId,
    })
    .from(studentEnrollments)
    .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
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

  const todayIso = new Date().toISOString().slice(0, 10);
  const allowed = canReadStudent(
    authContext,
    {
      studentId,
      classroomId: enrollment.classroomId,
      gradeLevel: enrollment.gradeLevel,
      careGroupId: enrollment.careGroupId,
    },
    todayIso,
  );

  if (!allowed) {
    return NextResponse.json({ error: "FORBIDDEN_OUT_OF_SCOPE" }, { status: 403 });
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

  const incomingScores = parsed.data.scores ?? [];
  const computedAverage =
    incomingScores.length > 0
      ? calculateAverageScore(incomingScores.map((s) => s.numericScore))
      : parsed.data.averageScore ?? 0;

  const now = new Date();
  const [saved] = await db
    .insert(reportCards)
    .values({
      studentId,
      academicYearId: activeYear.id,
      classroomId: enrollment.classroomId,
      status: parsed.data.status,
      averageScore: computedAverage.toFixed(2),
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
        averageScore: computedAverage.toFixed(2),
        homeroomNotes: parsed.data.homeroomNotes ?? null,
        promotionStatus: parsed.data.promotionStatus ?? null,
        finalizedBy: parsed.data.status === "FINAL" ? user.id : null,
        finalizedAt: parsed.data.status === "FINAL" ? now : null,
        updatedAt: now,
      },
    })
    .returning();

  for (const item of incomingScores) {
    const gradeLetter = item.gradeLetter?.trim() || deriveGradeLetter(item.numericScore);
    const competencyDescription = item.competencyDescription?.trim() || null;

    await db
      .insert(reportCardScores)
      .values({
        reportCardId: saved.id,
        subjectId: item.subjectId,
        numericScore: item.numericScore.toFixed(1),
        gradeLetter,
        competencyDescription,
        sourceApp: SIMPES_CORE_SOURCE,
        updatedBy: user.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [reportCardScores.reportCardId, reportCardScores.subjectId],
        set: {
          numericScore: item.numericScore.toFixed(1),
          gradeLetter,
          competencyDescription,
          sourceApp: SIMPES_CORE_SOURCE,
          updatedBy: user.id,
          updatedAt: now,
        },
      });
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: user.id,
    action: "REPORT_CARD_UPSERTED",
    entityType: "report_cards",
    entityId: saved.id,
    metadata: {
      studentId,
      status: parsed.data.status,
      averageScore: computedAverage,
      scoreCount: incomingScores.length,
    },
  });

  return NextResponse.json({ mode: "live", reportCard: saved });
};
