import { asc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, roles, userRoles, users } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { requireRoleActor } from "@/modules/identity-access/application/require-role-actor";
import { hashPassword } from "@/modules/identity-access/domain/password-hash";

const ALLOWED_ROLE_CODES = [
  "ADMIN",
  "WALI_KELAS",
  "GURU_MAPEL",
  "GURU_BK",
  "WAKASEK_KURIKULUM",
  "WAKASEK_KESISWAAN",
  "ORANG_TUA",
] as const;

const roleCodeEnum = z.enum(ALLOWED_ROLE_CODES);

const createUserSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(3).max(150),
  nipOrCode: z.string().trim().max(50).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  temporaryPassword: z.string().min(8, "Password sementara minimal 8 karakter.").max(128),
  roleCodes: z.array(roleCodeEnum).min(1, "Pilih minimal 1 peran guru/staf."),
});

const patchUserSchema = z
  .object({
    userId: z.string().uuid(),
    isActive: z.boolean().optional(),
    roleCodes: z.array(roleCodeEnum).min(1).optional(),
  })
  .refine((data) => data.isActive !== undefined || data.roleCodes !== undefined, {
    message: "Minimal satu perubahan (isActive atau roleCodes) harus dikirim.",
  });

export const GET = async () => {
  const guard = await requireRoleActor(["ADMIN", "WAKASEK_KURIKULUM"]);
  if (!guard.ok) return guard.response;

  const db = getDb();
  const [userRows, roleRows, linkRows] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        nipOrCode: users.nipOrCode,
        phone: users.phone,
        isActive: users.isActive,
        mustChangePassword: users.mustChangePassword,
      })
      .from(users)
      .orderBy(asc(users.email))
      .limit(200),
    db.select({ id: roles.id, code: roles.code }).from(roles),
    db.select({ userId: userRoles.userId, roleId: userRoles.roleId }).from(userRoles),
  ]);

  const roleCodeById = new Map(roleRows.map((r) => [r.id, r.code]));
  const rolesByUserId = new Map<string, string[]>();
  for (const link of linkRows) {
    const code = roleCodeById.get(link.roleId);
    if (!code || code === "WALI_ASUH") continue;
    const list = rolesByUserId.get(link.userId) ?? [];
    if (!list.includes(code)) list.push(code);
    rolesByUserId.set(link.userId, list);
  }

  return NextResponse.json({
    mode: "live",
    users: userRows.map((u) => ({
      ...u,
      roles: rolesByUserId.get(u.id) ?? [],
    })),
  });
};

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data akun guru tidak valid.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const db = getDb();

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: "Email guru/staf tersebut sudah terdaftar." },
      { status: 409 },
    );
  }

  const roleRows = await db
    .select({ id: roles.id, code: roles.code })
    .from(roles)
    .where(inArray(roles.code, parsed.data.roleCodes));

  if (roleRows.length === 0) {
    return NextResponse.json(
      { error: "Peran (role) yang dipilih tidak ditemukan di database." },
      { status: 400 },
    );
  }

  const [created] = await db
    .insert(users)
    .values({
      email: normalizedEmail,
      passwordHash: hashPassword(parsed.data.temporaryPassword),
      fullName: parsed.data.fullName,
      nipOrCode: parsed.data.nipOrCode || null,
      phone: parsed.data.phone || null,
      isActive: true,
      mustChangePassword: true,
    })
    .returning({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      nipOrCode: users.nipOrCode,
      phone: users.phone,
      isActive: users.isActive,
      mustChangePassword: users.mustChangePassword,
    });

  await db.insert(userRoles).values(
    roleRows.map((r) => ({
      userId: created.id,
      roleId: r.id,
      assignedBy: guard.userId,
    })),
  );

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "USER_CREATED",
    entityType: "users",
    entityId: created.id,
    metadata: { email: created.email, roles: parsed.data.roleCodes },
  });

  return NextResponse.json(
    {
      mode: "live",
      user: {
        ...created,
        roles: roleRows.map((r) => r.code),
      },
    },
    { status: 201 },
  );
};

export const PATCH = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_USER_PATCH", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const db = getDb();

  if (parsed.data.isActive !== undefined) {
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
  }

  let updatedRoles: string[] | undefined;
  if (parsed.data.roleCodes) {
    const roleRows = await db
      .select({ id: roles.id, code: roles.code })
      .from(roles)
      .where(inArray(roles.code, parsed.data.roleCodes));

    if (roleRows.length === 0) {
      return NextResponse.json(
        { error: "Peran (role) yang dipilih tidak ditemukan di database." },
        { status: 400 },
      );
    }

    await db.delete(userRoles).where(eq(userRoles.userId, parsed.data.userId));
    await db.insert(userRoles).values(
      roleRows.map((r) => ({
        userId: parsed.data.userId,
        roleId: r.id,
        assignedBy: guard.userId,
      })),
    );

    updatedRoles = roleRows.map((r) => r.code);

    await db.insert(auditLogs).values({
      actorType: "USER",
      actorId: guard.userId,
      action: "USER_ROLES_UPDATED",
      entityType: "users",
      entityId: parsed.data.userId,
      metadata: { roles: updatedRoles },
    });
  }

  return NextResponse.json({
    mode: "live",
    userId: parsed.data.userId,
    isActive: parsed.data.isActive,
    roles: updatedRoles,
  });
};
