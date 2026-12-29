import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { academicYears, achievements, auditLogs, students } from "@/db/schema";
import { authenticateIntegrationRequest } from "@/modules/integration-gateway/application/authenticate-integration-request";
import { MAX_INTEGRATION_BATCH_SIZE } from "@/modules/integration-gateway/domain/api-key-policy";

const achievementBatchSchema = z.object({
  records: z
    .array(
      z.object({
        externalRefId: z.string().min(1).max(100),
        studentUniqueId: z.string().min(3).max(30),
        title: z.string().min(2).max(200),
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
      }),
    )
    .min(1)
    .max(MAX_INTEGRATION_BATCH_SIZE),
});

export const POST = async (request: Request) => {
  const auth = await authenticateIntegrationRequest(request, "achievements:write");
  if (!auth.ok) return auth.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = achievementBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_ACHIEVEMENTS_BATCH", details: parsed.error.flatten() },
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

    await db
      .insert(achievements)
      .values({
        studentId,
        academicYearId: activeYear.id,
        title: item.title,
        category: item.category,
        level: item.level,
        rankOrAward: item.rankOrAward,
        organizer: item.organizer ?? null,
        achievedDate: item.achievedDate,
        sourceApp: auth.client.clientCode,
        externalRefId: item.externalRefId,
      })
      .onConflictDoNothing();
    upsertedCount++;
  }

  await db.insert(auditLogs).values({
    actorType: "INTEGRATION_CLIENT",
    actorId: auth.client.clientId,
    action: "EXTERNAL_ACHIEVEMENTS_BATCH",
    entityType: "achievements",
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
