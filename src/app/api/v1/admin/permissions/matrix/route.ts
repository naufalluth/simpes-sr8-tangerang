import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, permissions, rolePermissions, roles } from "@/db/schema";
import { SEED_PERMISSIONS, SEED_ROLES } from "@/db/seed-data-builder";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const togglePermissionSchema = z.object({
  roleCode: z.string().min(2).max(50),
  permissionCode: z.string().min(2).max(80),
  granted: z.boolean(),
});

const DEMO_DEFAULT_GRANTS: Record<string, string[]> = {
  ADMIN: SEED_PERMISSIONS.map((p) => p.code),
  WALI_ASUH: ["students:read", "attendance:sync", "attendance:read", "achievements:read", "achievements:write", "development_notes:read", "development_notes:write"],
  WALI_KELAS: ["students:read", "attendance:sync", "attendance:read", "achievements:read", "achievements:write", "report_cards:read", "report_cards:write", "development_notes:read", "development_notes:write"],
  GURU_MAPEL: ["students:read", "attendance:sync", "attendance:read", "report_cards:write", "development_notes:write"],
  GURU_BK: ["students:read", "attendance:read", "achievements:read", "report_cards:read", "development_notes:read", "development_notes:write"],
  WAKASEK_KURIKULUM: ["students:read", "attendance:read", "achievements:read", "report_cards:read", "report_cards:write", "development_notes:read"],
  WAKASEK_KESISWAAN: ["students:read", "attendance:read", "attendance:void", "achievements:read", "achievements:write", "development_notes:read", "development_notes:write"],
  ORANG_TUA: ["students:read", "attendance:read", "achievements:read", "report_cards:read"],
};

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  if (guard.mode === "demo") {
    return NextResponse.json({
      mode: "demo",
      roles: SEED_ROLES,
      permissions: SEED_PERMISSIONS,
      grants: DEMO_DEFAULT_GRANTS,
    });
  }

  const db = getDb();
  const [roleRows, permRows, linkRows] = await Promise.all([
    db.select().from(roles),
    db.select().from(permissions),
    db.select().from(rolePermissions),
  ]);

  const roleCodeById = new Map(roleRows.map((r) => [r.id, r.code]));
  const permCodeById = new Map(permRows.map((p) => [p.id, p.code]));
  const grants: Record<string, string[]> = {};
  for (const r of roleRows) grants[r.code] = [];
  for (const link of linkRows) {
    const rc = roleCodeById.get(link.roleId);
    const pc = permCodeById.get(link.permissionId);
    if (rc && pc) grants[rc].push(pc);
  }

  return NextResponse.json({
    mode: "live",
    roles: roleRows,
    permissions: permRows,
    grants,
  });
};

export const PUT = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = togglePermissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_PERMISSION_TOGGLE" }, { status: 400 });
  }

  if (guard.mode === "demo") {
    return NextResponse.json({ mode: "demo", ...parsed.data });
  }

  const db = getDb();
  const [[roleRow], [permRow]] = await Promise.all([
    db.select().from(roles).where(eq(roles.code, parsed.data.roleCode)).limit(1),
    db
      .select()
      .from(permissions)
      .where(eq(permissions.code, parsed.data.permissionCode))
      .limit(1),
  ]);

  if (!roleRow || !permRow) {
    return NextResponse.json({ error: "ROLE_OR_PERMISSION_NOT_FOUND" }, { status: 404 });
  }

  if (parsed.data.granted) {
    await db
      .insert(rolePermissions)
      .values({ roleId: roleRow.id, permissionId: permRow.id })
      .onConflictDoNothing();
  } else {
    await db
      .delete(rolePermissions)
      .where(
        and(
          eq(rolePermissions.roleId, roleRow.id),
          eq(rolePermissions.permissionId, permRow.id),
        ),
      );
  }

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "ROLE_PERMISSION_UPDATED",
    entityType: "role_permissions",
    metadata: parsed.data,
  });

  return NextResponse.json({ mode: "live", ...parsed.data });
};
