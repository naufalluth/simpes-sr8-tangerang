import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  achievements,
  attendanceRecords,
  attendanceSessions,
  auditLogs,
  classrooms,
  counselorScopeAssignments,
  developmentNotes,
  integrationApiKeys,
  integrationClients,
  parentStudentLinks,
  reportCards,
  roles,
  schoolSettings,
  studentHealthRecords,
  studentQrCards,
  teacherSubjectAssignments,
  userRoles,
  users,
} from "@/db/schema";
import { requireAdminActor } from "@/modules/identity-access/application/require-admin-actor";

const ALLOWED_ROLE_CODES = [
  "ADMIN",
  "WALI_KELAS",
  "GURU_MAPEL",
  "GURU_BK",
  "WAKASEK_KURIKULUM",
  "WAKASEK_KESISWAAN",
  "ORANG_TUA",
] as const;

const updateStaffSchema = z.object({
  fullName: z.string().trim().min(3).max(150),
  email: z.string().trim().email(),
  nipOrCode: z.string().trim().max(50).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  isActive: z.boolean(),
  roleCodes: z.array(z.enum(ALLOWED_ROLE_CODES)).min(1, "Pilih minimal 1 peran."),
});

const countActiveAdminsExcluding = async (excludeUserId: string): Promise<number> => {
  const db = getDb();
  const [adminRole] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, "ADMIN"))
    .limit(1);

  if (!adminRole) return 0;

  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(userRoles)
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(
      and(
        eq(userRoles.roleId, adminRole.id),
        eq(users.isActive, true),
        ne(users.id, excludeUserId),
      ),
    );
  return Number(row?.count ?? 0);
};

export const PATCH = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data akun staf tidak valid.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (id === guard.userId && !parsed.data.isActive) {
    return NextResponse.json(
      { error: "Anda tidak dapat menonaktifkan akun Anda sendiri." },
      { status: 409 },
    );
  }

  const willBeActiveAdmin =
    parsed.data.isActive && parsed.data.roleCodes.includes("ADMIN");

  if (!willBeActiveAdmin) {
    const otherAdmins = await countActiveAdminsExcluding(id);
    if (otherAdmins === 0) {
      return NextResponse.json(
        { error: "Tidak dapat mencabut atau menonaktifkan Admin aktif terakhir." },
        { status: 409 },
      );
    }
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const db = getDb();

  const [dup] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, normalizedEmail), ne(users.id, id)))
    .limit(1);

  if (dup) {
    return NextResponse.json(
      { error: `Email '${normalizedEmail}' sudah digunakan akun lain.` },
      { status: 409 },
    );
  }

  const roleRows = await db
    .select({ id: roles.id, code: roles.code })
    .from(roles)
    .where(inArray(roles.code, parsed.data.roleCodes));

  if (roleRows.length === 0) {
    return NextResponse.json(
      { error: "Peran yang dipilih tidak ditemukan di database." },
      { status: 400 },
    );
  }

  const [updated] = await db
    .update(users)
    .set({
      fullName: parsed.data.fullName,
      email: normalizedEmail,
      nipOrCode: parsed.data.nipOrCode?.trim() || null,
      phone: parsed.data.phone?.trim() || null,
      isActive: parsed.data.isActive,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      nipOrCode: users.nipOrCode,
      phone: users.phone,
      isActive: users.isActive,
      mustChangePassword: users.mustChangePassword,
    });

  if (!updated) {
    return NextResponse.json({ error: "Akun staf tidak ditemukan." }, { status: 404 });
  }

  await db.delete(userRoles).where(eq(userRoles.userId, id));
  await db.insert(userRoles).values(
    roleRows.map((r) => ({
      userId: id,
      roleId: r.id,
      assignedBy: guard.userId,
    })),
  );

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "USER_UPDATED",
    entityType: "users",
    entityId: id,
    metadata: { email: normalizedEmail, isActive: parsed.data.isActive, roles: parsed.data.roleCodes },
  });

  return NextResponse.json({
    ok: true,
    user: {
      ...updated,
      roles: roleRows.map((r) => r.code),
    },
  });
};

export const DELETE = async (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => {
  const guard = await requireAdminActor();
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  if (id === guard.userId) {
    return NextResponse.json(
      { error: "Anda tidak dapat menghapus akun Anda sendiri." },
      { status: 409 },
    );
  }

  const mode = new URL(request.url).searchParams.get("mode")?.trim();
  const db = getDb();

  const [target] = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "Akun staf tidak ditemukan." }, { status: 404 });
  }

  const otherAdmins = await countActiveAdminsExcluding(id);
  if (otherAdmins === 0) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus atau mengarsipkan Admin aktif terakhir." },
      { status: 409 },
    );
  }

  const [
    [sesCount],
    [recCount],
    [qrCount],
    [noteCount],
    [achCount],
    [rcCount],
    [hrCount],
    [icCount],
    [ikCount],
  ] = await Promise.all([
    db.select({ c: sql<number>`count(*)` }).from(attendanceSessions).where(eq(attendanceSessions.conductedBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(attendanceRecords).where(eq(attendanceRecords.recordedBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(studentQrCards).where(eq(studentQrCards.issuedBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(developmentNotes).where(eq(developmentNotes.authorId, id)),
    db.select({ c: sql<number>`count(*)` }).from(achievements).where(eq(achievements.createdBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(reportCards).where(eq(reportCards.finalizedBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(studentHealthRecords).where(eq(studentHealthRecords.recordedBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(integrationClients).where(eq(integrationClients.createdBy, id)),
    db.select({ c: sql<number>`count(*)` }).from(integrationApiKeys).where(eq(integrationApiKeys.createdBy, id)),
  ]);

  const historicalCount =
    Number(sesCount?.c ?? 0) +
    Number(recCount?.c ?? 0) +
    Number(qrCount?.c ?? 0) +
    Number(noteCount?.c ?? 0) +
    Number(achCount?.c ?? 0) +
    Number(rcCount?.c ?? 0) +
    Number(hrCount?.c ?? 0) +
    Number(icCount?.c ?? 0) +
    Number(ikCount?.c ?? 0);

  if (historicalCount > 0 && mode !== "archive") {
    return NextResponse.json(
      {
        error: "HAS_HISTORICAL_RECORDS",
        historicalCount,
        message: `Staf ini memiliki ${historicalCount} rekam jejak historis (absensi/QR/catatan/rapor/API key). Gunakan opsi Arsipkan untuk menonaktifkan akun & melepas penugasan tanpa merusak data sekolah.`,
      },
      { status: 409 },
    );
  }

  // Always detach active teaching & homeroom assignments
  await db
    .update(classrooms)
    .set({ homeroomTeacherId: null })
    .where(eq(classrooms.homeroomTeacherId, id));
  await db.delete(teacherSubjectAssignments).where(eq(teacherSubjectAssignments.userId, id));
  await db.delete(counselorScopeAssignments).where(eq(counselorScopeAssignments.userId, id));

  if (mode === "archive" || historicalCount > 0) {
    await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, id));

    await db.insert(auditLogs).values({
      actorType: "USER",
      actorId: guard.userId,
      action: "USER_ARCHIVED",
      entityType: "users",
      entityId: id,
      metadata: { email: target.email, historicalCount },
    });

    return NextResponse.json({ ok: true, mode: "archived", id });
  }

  // Safe hard delete (0 historical references)
  await db
    .update(schoolSettings)
    .set({ updatedBy: null })
    .where(eq(schoolSettings.updatedBy, id));
  await db.delete(userRoles).where(eq(userRoles.userId, id));
  await db.delete(parentStudentLinks).where(eq(parentStudentLinks.parentUserId, id));
  await db.delete(users).where(eq(users.id, id));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "USER_DELETED",
    entityType: "users",
    entityId: id,
    metadata: { email: target.email, fullName: target.fullName },
  });

  return NextResponse.json({ ok: true, mode: "deleted", id });
};
