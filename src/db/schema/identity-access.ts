import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey(), // 1-to-1 with Supabase auth.users.id
  email: varchar("email", { length: 255 }).notNull().unique(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  nipOrCode: varchar("nip_or_code", { length: 50 }),
  phone: varchar("phone", { length: 30 }),
  isActive: boolean("is_active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
});

export const permissions = pgTable("permissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 80 }).notNull().unique(),
  description: text("description"),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "restrict" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] })],
);

export const academicYears = pgTable(
  "academic_years",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 20 }).notNull(),
    semester: varchar("semester", { length: 10 }).notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    isActive: boolean("is_active").notNull().default(false),
  },
  (t) => [
    check("chk_academic_semester", sql`${t.semester} IN ('GANJIL', 'GENAP')`),
    uniqueIndex("uq_academic_year_semester").on(t.name, t.semester),
    uniqueIndex("uq_academic_year_single_active")
      .on(t.isActive)
      .where(sql`${t.isActive} = true`),
  ],
);

export const classrooms = pgTable(
  "classrooms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 50 }).notNull(),
    gradeLevel: smallint("grade_level").notNull(),
    homeroomTeacherId: uuid("homeroom_teacher_id").references(() => users.id, {
      onDelete: "restrict",
    }),
  },
  (t) => [uniqueIndex("uq_classroom_year_name").on(t.academicYearId, t.name)],
);

export const subjects = pgTable("subjects", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 30 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const teacherSubjectAssignments = pgTable(
  "teacher_subject_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "restrict" }),
    subjectId: uuid("subject_id")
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

export const counselorScopeAssignments = pgTable(
  "counselor_scope_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    classroomId: uuid("classroom_id").references(() => classrooms.id, {
      onDelete: "restrict",
    }),
    gradeLevel: smallint("grade_level"),
    isAllStudents: boolean("is_all_students").notNull().default(false),
  },
  (t) => [
    check(
      "chk_counselor_scope_non_empty",
      sql`${t.isAllStudents} = true OR ${t.classroomId} IS NOT NULL OR ${t.gradeLevel} IS NOT NULL`,
    ),
  ],
);

export const careGroups = pgTable(
  "care_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 20 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
  },
  (t) => [uniqueIndex("uq_care_group_year_code").on(t.academicYearId, t.code)],
);

export const careGroupShiftAssignments = pgTable(
  "care_group_shift_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    careGroupId: uuid("care_group_id")
      .notNull()
      .references(() => careGroups.id, { onDelete: "restrict" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    shiftCode: varchar("shift_code", { length: 10 }).notNull(),
    effectiveFrom: date("effective_from").notNull(),
    effectiveTo: date("effective_to"),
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

export const shiftSubstitutions = pgTable(
  "shift_substitutions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    careGroupId: uuid("care_group_id")
      .notNull()
      .references(() => careGroups.id, { onDelete: "restrict" }),
    shiftCode: varchar("shift_code", { length: 10 }).notNull(),
    originalUserId: uuid("original_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    substituteUserId: uuid("substitute_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    substitutionDate: date("substitution_date").notNull(),
    reason: text("reason").notNull(),
    approvedBy: uuid("approved_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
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

export const schoolSettings = pgTable(
  "school_settings",
  {
    id: smallint("id").primaryKey().default(1),
    schoolName: varchar("school_name", { length: 150 }).notNull(),
    geofenceLat: doublePrecision("geofence_lat").notNull(),
    geofenceLng: doublePrecision("geofence_lng").notNull(),
    geofenceRadiusMeters: integer("geofence_radius_meters").notNull().default(200),
    geofencePolicy: varchar("geofence_policy", { length: 20 })
      .notNull()
      .default("SOFT_FLAG"),
    syncWindowHours: integer("sync_window_hours").notNull().default(24),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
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
