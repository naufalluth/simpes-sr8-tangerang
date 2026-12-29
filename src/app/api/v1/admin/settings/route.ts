import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, schoolSettings } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const settingsSchema = z.object({
  schoolName: z.string().min(3).max(150),
  geofenceLat: z.number().min(-90).max(90),
  geofenceLng: z.number().min(-180).max(180),
  geofenceRadiusMeters: z.number().int().min(100).max(300),
  geofencePolicy: z.enum(["SOFT_FLAG", "STRICT_BLOCK"]),
  syncWindowHours: z.number().int().min(1).max(168),
});

const DEFAULT_SETTINGS = {
  schoolName: "Sekolah Rakyat 8 Kabupaten Tangerang",
  geofenceLat: -6.1783,
  geofenceLng: 106.5303,
  geofenceRadiusMeters: 200,
  geofencePolicy: "SOFT_FLAG" as const,
  syncWindowHours: 24,
};

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", settings: DEFAULT_SETTINGS });
  }

  const db = getDb();
  const [row] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1);
  return NextResponse.json({ mode: "live", settings: row ?? DEFAULT_SETTINGS });
};

export const PUT = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_SETTINGS_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", settings: parsed.data });
  }

  const db = getDb();
  const [updated] = await db
    .insert(schoolSettings)
    .values({
      id: 1,
      ...parsed.data,
      updatedBy: guard.userId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schoolSettings.id,
      set: {
        ...parsed.data,
        updatedBy: guard.userId,
        updatedAt: new Date(),
      },
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "SCHOOL_SETTINGS_UPDATED",
    entityType: "school_settings",
    metadata: parsed.data,
  });

  return NextResponse.json({ mode: "live", settings: updated });
};
