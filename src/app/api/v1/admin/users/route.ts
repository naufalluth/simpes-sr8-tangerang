import { asc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { auditLogs, roles, userRoles, users } from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";
import { hashPassword } from "@/modules/identity-access/domain/password-hash";

const createUserSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(3).max(150),
  nipOrCode: z.string().trim().max(50).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  temporaryPassword: z.string().min(8, "Password sementara minimal 8 karakter.").max(128),
  roleCodes: z
    .array(
      z.enum([
        "ADMIN",
        "WALI_ASUH",
        "WALI_KELAS",
        "GURU_MAPEL",
        "GURU_BK",
        "WAKASEK_KURIKULUM",
        "WAKASEK_KESISWAAN",
        "ORANG_TUA",
      ]),
    )
    .min(1),
});

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  isActive: z.boolean(),
});

export const GET = async () => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const db = getDb();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      nipOrCode: users.nipOrCode,
      isActive: users.isActive,
      mustChangePassword: users.mustChangePassword,
    })
    .from(users)
    .orderBy(asc(users.email))
    .limit(150);

  return NextResponse.json({ mode: "live", users: rows });
};

export const POST = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data akun staf tidak valid.", details: parsed.error.flatten() },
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
      { error: "Email staf tersebut sudah terdaftar." },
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

  return NextResponse.json({ mode: "live", user: created }, { status: 201 });
};

export const PATCH = async (request: Request) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_USER_PATCH" }, { status: 400 });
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
