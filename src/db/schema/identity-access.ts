import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const uuidPk = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const nowTs = (colName: string) =>
  integer(colName, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const users = sqliteTable("users", {
  id: uuidPk(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  fullName: text("full_name").notNull(),
  nipOrCode: text("nip_or_code"),
  phone: text("phone"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  mustChangePassword: integer("must_change_password", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: nowTs("created_at"),
  updatedAt: nowTs("updated_at"),
});

export const roles = sqliteTable("roles", {
  id: uuidPk(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

export const permissions = sqliteTable("permissions", {
  id: uuidPk(),
  code: text("code").notNull().unique(),
  description: text("description"),
});

export const rolePermissions = sqliteTable(
  "role_permissions",
  {
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: text("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const userRoles = sqliteTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: text("assigned_by").references(() => users.id, { onDelete: "restrict" }),
    assignedAt: nowTs("assigned_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] })],
);

export const academicYears = sqliteTable(
  "academic_years",
  {
    id: uuidPk(),
    name: text("name").notNull(),
    semester: text("semester").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    check("chk_academic_semester", sql`${t.semester} IN ('GANJIL', 'GENAP')`),
    uniqueIndex("uq_academic_year_semester").on(t.name, t.semester),
    uniqueIndex("uq_academic_year_single_active")
      .on(t.isActive)
      .where(sql`${t.isActive} = 1`),
  ],
);

export const classrooms = sqliteTable(
  "classrooms",
  {
    id: uuidPk(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    gradeLevel: integer("grade_level").notNull(),
    homeroomTeacherId: text("homeroom_teacher_id").references(() => users.id, {
      onDelete: "restrict",
    }),
  },
  (t) => [uniqueIndex("uq_classroom_year_name").on(t.academicYearId, t.name)],
);

export const subjects = sqliteTable("subjects", {
  id: uuidPk(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const teacherSubjectAssignments = sqliteTable(
  "teacher_subject_assignments",
  {
    id: uuidPk(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    classroomId: text("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "restrict" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
  },
  (t) => [
    uniqueIndex("uq_teacher_subject_scope").on(
      t.academicYearId,
      t.userId,
      t.classroomId,
      t.subjectId,
    ),
  ],
);

export const teachingSchedules = sqliteTable(
  "teaching_schedules",
  {
    id: uuidPk(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => teacherSubjectAssignments.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(), // 1 = Senin .. 6 = Sabtu
    slotNumber: integer("slot_number").notNull(), // Jam ke-1..N (awal blok)
    slotEnd: integer("slot_end"), // Jam ke-N (akhir blok, opsional; default = slotNumber)
    startTime: text("start_time").notNull(), // "HH:MM"
    endTime: text("end_time").notNull(), // "HH:MM"
    roomName: text("room_name"),
    sourceApp: text("source_app").notNull().default("simpes-core"),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    check("chk_teaching_day_of_week", sql`${t.dayOfWeek} BETWEEN 1 AND 6`),
    check("chk_teaching_slot_number", sql`${t.slotNumber} >= 1`),
    check("chk_teaching_time_range", sql`${t.endTime} > ${t.startTime}`),
    index("idx_teaching_schedule_year_day").on(t.academicYearId, t.dayOfWeek, t.startTime),
    index("idx_teaching_schedule_assignment").on(t.assignmentId, t.dayOfWeek),
  ],
);

export const counselorScopeAssignments = sqliteTable(
  "counselor_scope_assignments",
  {
    id: uuidPk(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    classroomId: text("classroom_id").references(() => classrooms.id, {
      onDelete: "restrict",
    }),
    gradeLevel: integer("grade_level"),
    isAllStudents: integer("is_all_students", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    check(
      "chk_counselor_scope_non_empty",
      sql`${t.isAllStudents} = 1 OR ${t.classroomId} IS NOT NULL OR ${t.gradeLevel} IS NOT NULL`,
    ),
  ],
);

export const careGroups = sqliteTable(
  "care_groups",
  {
    id: uuidPk(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("uq_care_group_year_code").on(t.academicYearId, t.code)],
);

export const careGroupShiftAssignments = sqliteTable(
  "care_group_shift_assignments",
  {
    id: uuidPk(),
    careGroupId: text("care_group_id")
      .notNull()
      .references(() => careGroups.id, { onDelete: "restrict" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    shiftCode: text("shift_code").notNull(),
    effectiveFrom: text("effective_from").notNull(),
    effectiveTo: text("effective_to"),
  },
  (t) => [
    check("chk_shift_code", sql`${t.shiftCode} IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3')`),
    check(
      "chk_shift_effective_range",
      sql`${t.effectiveTo} IS NULL OR ${t.effectiveTo} >= ${t.effectiveFrom}`,
    ),
    uniqueIndex("uq_care_group_active_shift")
      .on(t.careGroupId, t.shiftCode)
      .where(sql`${t.effectiveTo} IS NULL`),
    index("idx_shift_user").on(t.userId, t.shiftCode),
    index("idx_shift_group").on(t.careGroupId, t.shiftCode),
  ],
);

export const shiftSubstitutions = sqliteTable(
  "shift_substitutions",
  {
    id: uuidPk(),
    careGroupId: text("care_group_id")
      .notNull()
      .references(() => careGroups.id, { onDelete: "restrict" }),
    shiftCode: text("shift_code").notNull(),
    originalUserId: text("original_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    substituteUserId: text("substitute_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    substitutionDate: text("substitution_date").notNull(),
    reason: text("reason").notNull(),
    approvedBy: text("approved_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    check("chk_sub_shift_code", sql`${t.shiftCode} IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3')`),
    check("chk_sub_distinct_users", sql`${t.originalUserId} <> ${t.substituteUserId}`),
    uniqueIndex("uq_shift_substitution_slot").on(
      t.careGroupId,
      t.shiftCode,
      t.substitutionDate,
    ),
    index("idx_sub_user_date").on(t.substituteUserId, t.substitutionDate),
  ],
);

export const schoolSettings = sqliteTable(
  "school_settings",
  {
    id: integer("id").primaryKey().default(1),
    schoolName: text("school_name").notNull(),
    geofenceLat: real("geofence_lat").notNull(),
    geofenceLng: real("geofence_lng").notNull(),
    geofenceRadiusMeters: integer("geofence_radius_meters").notNull().default(200),
    geofencePolicy: text("geofence_policy").notNull().default("SOFT_FLAG"),
    syncWindowHours: integer("sync_window_hours").notNull().default(24),
    updatedBy: text("updated_by").references(() => users.id, { onDelete: "restrict" }),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [
    check("chk_school_settings_singleton", sql`${t.id} = 1`),
    check(
      "chk_geofence_radius",
      sql`${t.geofenceRadiusMeters} BETWEEN 100 AND 300`,
    ),
    check(
      "chk_geofence_policy",
      sql`${t.geofencePolicy} IN ('SOFT_FLAG', 'STRICT_BLOCK')`,
    ),
    check("chk_sync_window_hours", sql`${t.syncWindowHours} BETWEEN 1 AND 168`),
  ],
);
