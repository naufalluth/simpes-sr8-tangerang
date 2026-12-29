import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const DEMO_STAFF = [
  { id: "00000000-0000-4000-a000-000000000001", email: "admin@sr8tangerang.sch.id", fullName: "Operator Admin SR 8", nipOrCode: "ADM-SR8-001", isActive: true },
  { id: "00000000-0000-4000-a000-000000000002", email: "guru01@sr8tangerang.sch.id", fullName: "Rini Nur Latifah, S.Pd., Gr.", nipOrCode: "GRU-SR8-001", isActive: true },
  { id: "00000000-0000-4000-a000-000000000003", email: "waliasuh01@sr8tangerang.sch.id", fullName: "Pak Hendra (Shift 1)", nipOrCode: "WAS-SR8-001", isActive: true },
  { id: "00000000-0000-4000-a000-000000000004", email: "waliasuh02@sr8tangerang.sch.id", fullName: "Ibu Sari (Shift 2)", nipOrCode: "WAS-SR8-002", isActive: true },
];

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  isActive: z.boolean(),
});

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", users: DEMO_STAFF });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      nipOrCode: users.nipOrCode,
      isActive: users.isActive,
    })
    .from(users)
    .orderBy(asc(users.email))
    .limit(100);

  return NextResponse.json({ mode: "live", users: rows });
};

export const PATCH = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_USER_PATCH" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", ...parsed.data });
  }

  const db = getDb();
  await db
    .update(users)
    .set({ isActive: parsed.data.isActive, updatedAt: new Date() })
    .where(eq(users.id, parsed.data.userId));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: parsed.data.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
    entityType: "users",
    entityId: parsed.data.userId,
    metadata: { isActive: parsed.data.isActive },
  });

  return NextResponse.json({ mode: "live", ...parsed.data });
};
