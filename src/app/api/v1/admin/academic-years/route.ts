import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { academicYears, auditLogs } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const createYearSchema = z.object({
  name: z.string().regex(/^\d{4}\/\d{4}$/),
  semester: z.enum(["GANJIL", "GENAP"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  activateNow: z.boolean().default(true),
});

const DEMO_YEARS = [
  { id: "ay-1", name: "2026/2027", semester: "GANJIL", startDate: "2026-07-13", endDate: "2026-12-19", isActive: true },
];

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", academicYears: DEMO_YEARS });
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(academicYears)
    .orderBy(desc(academicYears.startDate));
  return NextResponse.json({ mode: "live", academicYears: rows });
};

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = createYearSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_ACADEMIC_YEAR" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      academicYear: { id: crypto.randomUUID(), ...parsed.data, isActive: parsed.data.activateNow },
    });
  }

  const db = getDb();
  const created = await db.transaction(async (tx) => {
    if (parsed.data.activateNow) {
      await tx
        .update(academicYears)
        .set({ isActive: false })
        .where(eq(academicYears.isActive, true));
    }

    const [inserted] = await tx
      .insert(academicYears)
      .values({
        name: parsed.data.name,
        semester: parsed.data.semester,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        isActive: parsed.data.activateNow,
      })
      .returning();

    await tx.insert(auditLogs).values({
      actorType: "USER",
      actorId: guard.userId,
      action: "ACADEMIC_YEAR_CREATED",
      entityType: "academic_years",
      entityId: inserted.id,
      metadata: parsed.data,
    });

    return inserted;
  });

  return NextResponse.json({ mode: "live", academicYear: created }, { status: 201 });
};
