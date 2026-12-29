import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, parentStudentLinks } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const linkSchema = z.object({
  parentUserId: z.string().uuid(),
  studentId: z.string().uuid(),
  relationship: z.string().min(2).max(30).default("Orang Tua"),
});

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = linkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_PARENT_LINK_PAYLOAD" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", linked: true, ...parsed.data });
  }

  const db = getDb();
  await db
    .insert(parentStudentLinks)
    .values({
      parentUserId: parsed.data.parentUserId,
      studentId: parsed.data.studentId,
      relationship: parsed.data.relationship,
      verifiedBy: guard.userId,
    })
    .onConflictDoNothing();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "PARENT_STUDENT_LINKED",
    entityType: "parent_student_links",
    entityId: parsed.data.studentId,
    metadata: parsed.data,
  });

  return NextResponse.json({ mode: "live", linked: true, ...parsed.data }, { status: 201 });
};

export const DELETE = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = linkSchema.pick({ parentUserId: true, studentId: true }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_UNLINK_PAYLOAD" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", unlinked: true, ...parsed.data });
  }

  const db = getDb();
  await db
    .delete(parentStudentLinks)
    .where(
      and(
        eq(parentStudentLinks.parentUserId, parsed.data.parentUserId),
        eq(parentStudentLinks.studentId, parsed.data.studentId),
      ),
    );

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "PARENT_STUDENT_UNLINKED",
    entityType: "parent_student_links",
    entityId: parsed.data.studentId,
    metadata: parsed.data,
  });

  return NextResponse.json({ mode: "live", unlinked: true, ...parsed.data });
};
