import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, shiftSubstitutions } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const substitutionSchema = z
  .object({
    careGroupId: z.string().uuid(),
    shiftCode: z.enum(["SHIFT_1", "SHIFT_2", "SHIFT_3"]),
    originalUserId: z.string().uuid(),
    substituteUserId: z.string().uuid(),
    substitutionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().min(3).max(300),
  })
  .refine((v) => v.originalUserId !== v.substituteUserId, {
    message: "Wali Asuh pengganti harus berbeda dari Wali Asuh utama.",
  });

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = substitutionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_SUBSTITUTION_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      created: true,
      substitution: parsed.data,
    });
  }

  const db = getDb();
  const [inserted] = await db
    .insert(shiftSubstitutions)
    .values({
      ...parsed.data,
      approvedBy: guard.userId,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "SHIFT_SUBSTITUTION_CREATED",
    entityType: "shift_substitutions",
    entityId: inserted.id,
    metadata: parsed.data,
  });

  return NextResponse.json({ mode: "live", created: true, substitution: inserted });
};
