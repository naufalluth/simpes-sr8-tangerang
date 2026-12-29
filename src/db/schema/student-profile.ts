import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { academicYears, classrooms, subjects, users } from "./identity-access";
import { students } from "./student-registry";

export const achievements = pgTable(
  "achievements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    title: varchar("title", { length: 200 }).notNull(),
    category: varchar("category", { length: 20 }).notNull(),
    level: varchar("level", { length: 20 }).notNull(),
    rankOrAward: varchar("rank_or_award", { length: 100 }).notNull(),
    organizer: varchar("organizer", { length: 150 }),
    achievedDate: date("achieved_date").notNull(),
    certificateStoragePath: text("certificate_storage_path"),
    sourceApp: varchar("source_app", { length: 50 }).notNull().default("simpes-core"),
    externalRefId: varchar("external_ref_id", { length: 100 }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_achievement_category", sql`${t.category} IN ('ACADEMIC', 'NON_ACADEMIC')`),
    check(
      "chk_achievement_level",
      sql`${t.level} IN ('SCHOOL', 'DISTRICT', 'REGENCY', 'PROVINCE', 'NATIONAL', 'INTERNATIONAL')`,
    ),
    uniqueIndex("uq_achievement_external_ref")
      .on(t.sourceApp, t.externalRefId)
      .where(sql`${t.externalRefId} IS NOT NULL`),
    index("idx_achievements_student_year").on(t.studentId, t.academicYearId),
  ],
);

export const reportCards = pgTable(
  "report_cards",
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
    status: varchar("status", { length: 15 }).notNull().default("DRAFT"),
    homeroomNotes: text("homeroom_notes"),
    promotionStatus: varchar("promotion_status", { length: 50 }),
    averageScore: numeric("average_score", { precision: 5, scale: 2 }),
    sourceApp: varchar("source_app", { length: 50 }).notNull().default("simpes-core"),
    externalRefId: varchar("external_ref_id", { length: 100 }),
    finalizedBy: uuid("finalized_by").references(() => users.id, { onDelete: "restrict" }),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_report_card_status", sql`${t.status} IN ('DRAFT', 'FINAL')`),
    uniqueIndex("uq_report_card_student_year").on(t.studentId, t.academicYearId),
  ],
);

export const reportCardScores = pgTable(
  "report_card_scores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reportCardId: uuid("report_card_id")
      .notNull()
      .references(() => reportCards.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    numericScore: numeric("numeric_score", { precision: 5, scale: 2 }).notNull(),
    gradeLetter: varchar("grade_letter", { length: 4 }),
    competencyDescription: text("competency_description"),
    sourceApp: varchar("source_app", { length: 50 }).notNull().default("simpes-core"),
    externalRefId: varchar("external_ref_id", { length: 100 }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uq_report_score_card_subject").on(t.reportCardId, t.subjectId)],
);

export const developmentNotes = pgTable(
  "development_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    category: varchar("category", { length: 25 }).notNull(),
    visibility: varchar("visibility", { length: 25 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    content: text("content").notNull(),
    followUpStatus: varchar("follow_up_status", { length: 20 })
      .notNull()
      .default("OPEN"),
    sourceApp: varchar("source_app", { length: 50 }).notNull().default("simpes-core"),
    externalRefId: varchar("external_ref_id", { length: 100 }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "chk_dev_note_category",
      sql`${t.category} IN ('ACADEMIC', 'CARE_DORM', 'DISCIPLINE', 'BK_RECOMMENDATION', 'HOMEVISIT')`,
    ),
    check(
      "chk_dev_note_visibility",
      sql`${t.visibility} IN ('INTERNAL_AUTHORITY', 'LEADERSHIP_ONLY', 'PARENT_VISIBLE')`,
    ),
    check(
      "chk_dev_note_followup",
      sql`${t.followUpStatus} IN ('OPEN', 'MONITORING', 'RESOLVED')`,
    ),
    uniqueIndex("uq_dev_note_external_ref")
      .on(t.sourceApp, t.externalRefId)
      .where(sql`${t.externalRefId} IS NOT NULL`),
    index("idx_dev_notes_student_year").on(t.studentId, t.academicYearId),
  ],
);

export const studentHealthRecords = pgTable(
  "student_health_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    complaint: varchar("complaint", { length: 200 }).notNull(),
    status: varchar("status", { length: 25 }).notNull().default("MONITORING"),
    temperatureC: numeric("temperature_c", { precision: 4, scale: 1 }),
    bloodPressure: varchar("blood_pressure", { length: 20 }),
    heightCm: numeric("height_cm", { precision: 5, scale: 1 }),
    weightKg: numeric("weight_kg", { precision: 5, scale: 1 }),
    durationNote: varchar("duration_note", { length: 60 }),
    treatment: text("treatment"),
    medication: text("medication"),
    followUp: text("follow_up"),
    recordedBy: uuid("recorded_by").references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "chk_health_record_status",
      sql`${t.status} IN ('MONITORING', 'RECOVERED', 'REFERRED')`,
    ),
    index("idx_health_records_student_date").on(t.studentId, t.recordedAt),
  ],
);
