import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  reportCards,
  studentEnrollments,
  students,
} from "@/db/schema";
import { authenticateIntegrationRequest } from "@/modules/integration-gateway/application/authenticate-integration-request";
import { MAX_INTEGRATION_BATCH_SIZE } from "@/modules/integration-gateway/domain/api-key-policy";

const reportCardBatchSchema = z.object({
  records: z
    .array(
      z.object({
        externalRefId: z.string().min(1).max(100),
        studentUniqueId: z.string().min(3).max(30),
        status: z.enum(["DRAFT", "FINAL"]).default("FINAL"),
        averageScore: z.number().min(0).max(100),
        homeroomNotes: z.string().max(1000).optional(),
        promotionStatus: z.string().max(50).optional(),
      }),
    )
    .min(1)
    .max(MAX_INTEGRATION_BATCH_SIZE),
});

export const POST = async (request: Request) => {
  const auth = await authenticateIntegrationRequest(request, "report_cards:write");
  if (!auth.ok) return auth.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = reportCardBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_REPORT_CARDS_BATCH", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (auth.client.mode === "demo") {
    return NextResponse.json({
      sourceApp: auth.client.clientCode,
      upsertedCount: parsed.data.records.length,
      rejected: [],
    });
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

  const uniqueIds = Array.from(new Set(parsed.data.records.map((r) => r.studentUniqueId)));
  const enrollmentRows = await db
    .select({
      studentId: students.id,
      studentUniqueId: students.studentUniqueId,
      classroomId: studentEnrollments.classroomId,
    })
    .from(students)
    .innerJoin(
      studentEnrollments,
      and(
        eq(studentEnrollments.studentId, students.id),
        eq(studentEnrollments.academicYearId, activeYear.id),
      ),
    )
    .where(inArray(students.studentUniqueId, uniqueIds));

  const studentMap = new Map(
    enrollmentRows.map((e) => [
      e.studentUniqueId,
      { studentId: e.studentId, classroomId: e.classroomId },
    ]),
  );

  const rejected: Array<{ externalRefId: string; reason: string }> = [];
  let upsertedCount = 0;

  for (const item of parsed.data.records) {
    const target = studentMap.get(item.studentUniqueId);
    if (!target) {
      rejected.push({
        externalRefId: item.externalRefId,
        reason: `Siswa '${item.studentUniqueId}' belum terdaftar pada Tahun Ajaran aktif.`,
      });
      continue;
    }

    await db
      .insert(reportCards)
      .values({
        studentId: target.studentId,
        academicYearId: activeYear.id,
        classroomId: target.classroomId,
        status: item.status,
        averageScore: item.averageScore.toFixed(2),
        homeroomNotes: item.homeroomNotes ?? null,
        promotionStatus: item.promotionStatus ?? null,
        sourceApp: auth.client.clientCode,
        externalRefId: item.externalRefId,
      })
      .onConflictDoUpdate({
        target: [reportCards.studentId, reportCards.academicYearId],
        set: {
          status: item.status,
          averageScore: item.averageScore.toFixed(2),
          homeroomNotes: item.homeroomNotes ?? null,
          promotionStatus: item.promotionStatus ?? null,
          sourceApp: auth.client.clientCode,
          externalRefId: item.externalRefId,
          updatedAt: new Date(),
        },
      });
    upsertedCount++;
  }

  await db.insert(auditLogs).values({
    actorType: "INTEGRATION_CLIENT",
    actorId: auth.client.clientId,
    action: "EXTERNAL_REPORT_CARDS_BATCH",
    entityType: "report_cards",
    metadata: {
      sourceApp: auth.client.clientCode,
      upsertedCount,
      rejectedCount: rejected.length,
    },
  });

  return NextResponse.json({
    sourceApp: auth.client.clientCode,
    upsertedCount,
    rejected,
  });
};
