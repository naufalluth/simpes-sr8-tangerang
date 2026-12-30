import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { academicYears, auditLogs, developmentNotes, students } from "@/db/schema";
import { authenticateIntegrationRequest } from "@/modules/integration-gateway/application/authenticate-integration-request";
import { MAX_INTEGRATION_BATCH_SIZE } from "@/modules/integration-gateway/domain/api-key-policy";

const noteBatchSchema = z.object({
  records: z
    .array(
      z.object({
        externalRefId: z.string().min(1).max(100),
        studentUniqueId: z.string().min(3).max(30),
        category: z.enum([
          "ACADEMIC",
          "CARE_DORM",
          "DISCIPLINE",
          "BK_RECOMMENDATION",
          "HOMEVISIT",
        ]),
        visibility: z.enum(["INTERNAL_AUTHORITY", "LEADERSHIP_ONLY", "PARENT_VISIBLE"]),
        title: z.string().min(2).max(200),
        content: z.string().min(2).max(4000),
        followUpStatus: z.enum(["OPEN", "MONITORING", "RESOLVED"]).default("OPEN"),
      }),
    )
    .min(1)
    .max(MAX_INTEGRATION_BATCH_SIZE),
});

export const POST = async (request: Request) => {
  const auth = await authenticateIntegrationRequest(request, "development_notes:write");
  if (!auth.ok) return auth.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = noteBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_DEVELOPMENT_NOTES_BATCH", details: parsed.error.flatten() },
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
  const studentRows = await db
    .select({ id: students.id, studentUniqueId: students.studentUniqueId })
    .from(students)
    .where(inArray(students.studentUniqueId, uniqueIds));
  const studentIdByUnique = new Map(studentRows.map((s) => [s.studentUniqueId, s.id]));

  const rejected: Array<{ externalRefId: string; reason: string }> = [];
  let upsertedCount = 0;

  for (const item of parsed.data.records) {
    const studentId = studentIdByUnique.get(item.studentUniqueId);
    if (!studentId) {
      rejected.push({
        externalRefId: item.externalRefId,
        reason: `studentUniqueId '${item.studentUniqueId}' tidak ditemukan.`,
      });
      continue;
    }

    const [existing] = await db
      .select({ id: developmentNotes.id })
      .from(developmentNotes)
      .where(
        and(
          eq(developmentNotes.sourceApp, auth.client.clientCode),
          eq(developmentNotes.externalRefId, item.externalRefId),
        ),
      )
      .limit(1);

    if (existing) {
      await db
        .update(developmentNotes)
        .set({
          studentId,
          academicYearId: activeYear.id,
          category: item.category,
          visibility: item.visibility,
          title: item.title,
          content: item.content,
          followUpStatus: item.followUpStatus,
          updatedAt: new Date(),
        })
        .where(eq(developmentNotes.id, existing.id));
    } else {
      await db.insert(developmentNotes).values({
        studentId,
        academicYearId: activeYear.id,
        category: item.category,
        visibility: item.visibility,
        title: item.title,
        content: item.content,
        followUpStatus: item.followUpStatus,
        sourceApp: auth.client.clientCode,
        externalRefId: item.externalRefId,
      });
    }
    upsertedCount++;
  }

  await db.insert(auditLogs).values({
    actorType: "INTEGRATION_CLIENT",
    actorId: auth.client.clientId,
    action: "EXTERNAL_DEVELOPMENT_NOTES_BATCH",
    entityType: "development_notes",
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
