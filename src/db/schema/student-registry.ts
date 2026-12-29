import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { academicYears, careGroups, classrooms, users } from "./identity-access";

const uuidPk = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const nowTs = (colName: string) =>
  integer(colName, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const students = sqliteTable(
  "students",
  {
    id: uuidPk(),
    studentUniqueId: text("student_unique_id").notNull().unique(),
    nis: text("nis"),
    nisn: text("nisn").unique(),
    fullName: text("full_name").notNull(),
    shortName: text("short_name").notNull(),
    gender: text("gender").notNull(),
    birthPlace: text("birth_place"),
    birthDate: text("birth_date"),
    religion: text("religion"),
    address: text("address"),
    photoStoragePath: text("photo_storage_path"),
    guardianName: text("guardian_name"),
    guardianRelation: text("guardian_relation"),
    guardianPhone: text("guardian_phone"),
    emergencyContact: text("emergency_contact"),
    bpjsNumber: text("bpjs_number"),
    faskesName: text("faskes_name"),
    extracurriculars: text("extracurriculars"),
    hobbies: text("hobbies"),
    aspirations: text("aspirations"),
    status: text("status").notNull().default("ACTIVE"),
    createdAt: nowTs("created_at"),
    updatedAt: nowTs("updated_at"),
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

export const studentEnrollments = sqliteTable(
  "student_enrollments",
  {
    id: uuidPk(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    classroomId: text("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "restrict" }),
    careGroupId: text("care_group_id").references(() => careGroups.id, {
      onDelete: "restrict",
    }),
    isCurrent: integer("is_current", { mode: "boolean" }).notNull().default(true),
    enrolledAt: nowTs("enrolled_at"),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [
    uniqueIndex("uq_student_year_enrollment").on(t.studentId, t.academicYearId),
    uniqueIndex("uq_student_single_current_enrollment")
      .on(t.studentId)
      .where(sql`${t.isCurrent} = 1`),
    index("idx_enrollment_classroom").on(t.classroomId),
    index("idx_enrollment_care_group").on(t.careGroupId),
    index("idx_enrollment_updated_cursor").on(t.updatedAt, t.id),
  ],
);

export const studentQrCards = sqliteTable(
  "student_qr_cards",
  {
    id: uuidPk(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    qrToken: text("qr_token").notNull().unique(),
    cardVersion: integer("card_version").notNull().default(1),
    status: text("status").notNull().default("ACTIVE"),
    issuedBy: text("issued_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    issuedAt: nowTs("issued_at"),
    revokedBy: text("revoked_by").references(() => users.id, { onDelete: "restrict" }),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    revokeReason: text("revoke_reason"),
  },
  (t) => [
    check("chk_qr_card_status", sql`${t.status} IN ('ACTIVE', 'REVOKED')`),
    uniqueIndex("uq_student_single_active_qr")
      .on(t.studentId)
      .where(sql`${t.status} = 'ACTIVE'`),
  ],
);

export const parentStudentLinks = sqliteTable(
  "parent_student_links",
  {
    parentUserId: text("parent_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    relationship: text("relationship").notNull(),
    verifiedBy: text("verified_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    verifiedAt: nowTs("verified_at"),
  },
  (t) => [primaryKey({ columns: [t.parentUserId, t.studentId] })],
);
