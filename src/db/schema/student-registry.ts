import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { academicYears, careGroups, classrooms, users } from "./identity-access";

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentUniqueId: varchar("student_unique_id", { length: 30 }).notNull().unique(),
    nis: varchar("nis", { length: 30 }),
    nisn: varchar("nisn", { length: 20 }).unique(),
    fullName: varchar("full_name", { length: 150 }).notNull(),
    shortName: varchar("short_name", { length: 80 }).notNull(),
    gender: char("gender", { length: 1 }).notNull(),
    birthPlace: varchar("birth_place", { length: 100 }),
    birthDate: date("birth_date"),
    religion: varchar("religion", { length: 30 }),
    address: text("address"),
    photoStoragePath: text("photo_storage_path"),
    guardianName: varchar("guardian_name", { length: 150 }),
    guardianRelation: varchar("guardian_relation", { length: 50 }),
    guardianPhone: varchar("guardian_phone", { length: 30 }),
    emergencyContact: varchar("emergency_contact", { length: 150 }),
    bpjsNumber: varchar("bpjs_number", { length: 30 }),
    faskesName: varchar("faskes_name", { length: 120 }),
    extracurriculars: text("extracurriculars"),
    hobbies: text("hobbies"),
    aspirations: text("aspirations"),
    status: varchar("status", { length: 20 }).notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_student_gender", sql`${t.gender} IN ('L', 'P')`),
    check(
      "chk_student_status",
      sql`${t.status} IN ('ACTIVE', 'GRADUATED', 'TRANSFERRED', 'INACTIVE')`,
    ),
    index("idx_students_updated_cursor").on(t.updatedAt, t.id),
    index("idx_students_status").on(t.status),
  ],
);

export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "restrict" }),
    careGroupId: uuid("care_group_id").references(() => careGroups.id, {
      onDelete: "restrict",
    }),
    isCurrent: boolean("is_current").notNull().default(true),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_student_year_enrollment").on(t.studentId, t.academicYearId),
    uniqueIndex("uq_student_single_current_enrollment")
      .on(t.studentId)
      .where(sql`${t.isCurrent} = true`),
    index("idx_enrollment_classroom").on(t.classroomId),
    index("idx_enrollment_care_group").on(t.careGroupId),
    index("idx_enrollment_updated_cursor").on(t.updatedAt, t.id),
  ],
);

export const studentQrCards = pgTable(
  "student_qr_cards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    qrToken: varchar("qr_token", { length: 64 }).notNull().unique(),
    cardVersion: integer("card_version").notNull().default(1),
    status: varchar("status", { length: 15 }).notNull().default("ACTIVE"),
    issuedBy: uuid("issued_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    revokedBy: uuid("revoked_by").references(() => users.id, { onDelete: "restrict" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokeReason: text("revoke_reason"),
  },
  (t) => [
    check("chk_qr_card_status", sql`${t.status} IN ('ACTIVE', 'REVOKED')`),
    uniqueIndex("uq_student_single_active_qr")
      .on(t.studentId)
      .where(sql`${t.status} = 'ACTIVE'`),
  ],
);

export const parentStudentLinks = pgTable(
  "parent_student_links",
  {
    parentUserId: uuid("parent_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    relationship: varchar("relationship", { length: 30 }).notNull(),
    verifiedBy: uuid("verified_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.parentUserId, t.studentId] })],
);
