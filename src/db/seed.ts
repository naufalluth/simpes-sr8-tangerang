import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { getDb } from "./client";
import {
  academicYears,
  careGroups,
  careGroupShiftAssignments,
  classrooms,
  integrationClients,
  permissions,
  roles,
  schoolSettings,
  studentEnrollments,
  studentQrCards,
  students,
  userRoles,
  users,
} from "./schema";
import {
  buildSr8SeedDataset,
  SEED_PERMISSIONS,
  SEED_ROLES,
} from "./seed-data-builder";

const DEFAULT_SEED_PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? "SimpesSR8!2026";

const syncSupabaseAuthUsers = async (
  staffUsers: Array<{ id: string; email: string; fullName: string }>,
) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    console.log(
      "Skipping Supabase Auth user creation (set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to create loginable accounts).",
    );
    return;
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Create Admin + sample accounts (or all if SEED_ALL_AUTH=true)
  const targets =
    process.env.SEED_ALL_AUTH === "true" ? staffUsers : staffUsers.slice(0, 12);

  for (const staff of targets) {
    const { error } = await adminClient.auth.admin.createUser({
      id: staff.id,
      email: staff.email,
      password: DEFAULT_SEED_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: staff.fullName },
    });
    if (error && !error.message.toLowerCase().includes("already")) {
      console.warn(`Supabase Auth warning for ${staff.email}: ${error.message}`);
    }
  }
  console.log(`Synced ${targets.length} Supabase Auth accounts.`);
};

const runSeed = async () => {
  const db = getDb();
  const data = buildSr8SeedDataset();

  console.log("Seeding SIMPES SR 8 Kabupaten Tangerang dataset...");

  await syncSupabaseAuthUsers(data.staffUsers);

  // 1. Roles & Permissions
  await db.insert(roles).values(SEED_ROLES).onConflictDoNothing();
  await db.insert(permissions).values(SEED_PERMISSIONS).onConflictDoNothing();

  const roleRows = await db.select().from(roles);
  const roleIdByCode = new Map(roleRows.map((r) => [r.code, r.id]));

  // 2. Staff Users (1 Admin + 18 Teachers + 60 Wali Asuh = 79 accounts)
  await db
    .insert(users)
    .values(
      data.staffUsers.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        nipOrCode: u.nipOrCode,
        isActive: true,
      })),
    )
    .onConflictDoNothing();

  const userRoleRows = data.staffUsers.flatMap((u) =>
    u.roles
      .map((roleCode) => {
        const roleId = roleIdByCode.get(roleCode);
        if (!roleId) return null;
        return { userId: u.id, roleId, assignedBy: data.adminId };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null),
  );
  await db.insert(userRoles).values(userRoleRows).onConflictDoNothing();

  // 3. School Settings Singleton
  await db
    .insert(schoolSettings)
    .values({
      id: 1,
      schoolName: "Sekolah Rakyat 8 Kabupaten Tangerang",
      geofenceLat: -6.1783,
      geofenceLng: 106.5303,
      geofenceRadiusMeters: 200,
      geofencePolicy: "SOFT_FLAG",
      syncWindowHours: 24,
      updatedBy: data.adminId,
    })
    .onConflictDoNothing();

  // 4. Active Academic Year, 8 Classrooms, 25 Care Groups, 75 Shift Slots
  const existingYear = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.id, data.academicYear.id))
    .limit(1);
  if (existingYear.length === 0) {
    await db.insert(academicYears).values(data.academicYear).onConflictDoNothing();
  }

  await db.insert(classrooms).values(data.classrooms).onConflictDoNothing();
  await db.insert(careGroups).values(data.careGroups).onConflictDoNothing();
  await db
    .insert(careGroupShiftAssignments)
    .values(data.shiftAssignments)
    .onConflictDoNothing();

  // 5. 200 Students + Enrollments + 200 Active Opaque QR Cards
  await db
    .insert(students)
    .values(
      data.students.map((s) => ({
        id: s.id,
        studentUniqueId: s.studentUniqueId,
        nis: s.nis,
        nisn: s.nisn,
        fullName: s.fullName,
        shortName: s.shortName,
        gender: s.gender,
        birthPlace: s.birthPlace,
        birthDate: s.birthDate,
        bpjsNumber: s.bpjsNumber,
        faskesName: s.faskesName,
        extracurriculars: s.extracurriculars,
        hobbies: s.hobbies,
        aspirations: s.aspirations,
        status: "ACTIVE",
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(studentEnrollments)
    .values(
      data.students.map((s) => ({
        id: s.enrollmentId,
        studentId: s.id,
        academicYearId: data.academicYear.id,
        classroomId: s.classroomId,
        careGroupId: s.careGroupId,
        isCurrent: true,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(studentQrCards)
    .values(
      data.students.map((s) => ({
        id: s.qrCardId,
        studentId: s.id,
        qrToken: s.qrToken,
        cardVersion: 1,
        status: "ACTIVE",
        issuedBy: data.adminId,
      })),
    )
    .onConflictDoNothing();

  // 6. Registered Satellite Apps (inactive until Admin issues API keys)
  await db
    .insert(integrationClients)
    .values([
      {
        code: "app-msgc-bk",
        name: "MSGC — Aplikasi BK Lokal",
        connectionMode: "LOCAL_OUTBOUND",
        rateLimitPerMin: 60,
        isActive: false,
        createdBy: data.adminId,
      },
      {
        code: "app-kurikulum",
        name: "Aplikasi Wakasek Kurikulum",
        connectionMode: "CLOUD",
        rateLimitPerMin: 60,
        isActive: false,
        createdBy: data.adminId,
      },
      {
        code: "app-kesiswaan",
        name: "Aplikasi Wakasek Kesiswaan",
        connectionMode: "CLOUD",
        rateLimitPerMin: 60,
        isActive: false,
        createdBy: data.adminId,
      },
    ])
    .onConflictDoNothing();

  console.log(
    `Seed selesai: 1 Admin, 18 Guru, 60 Wali Asuh, 8 Kelas, 25 Kelompok Asuh (75 shift), 200 Siswa & 200 Kartu QR.`,
  );
  process.exit(0);
};

runSeed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
