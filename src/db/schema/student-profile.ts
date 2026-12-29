import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { academicYears, classrooms, subjects, users } from "./identity-access";
import { students } from "./student-registry";

const uuidPk = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const nowTs = (colName: string) =>
  integer(colName, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const achievements = sqliteTable(
  "achievements",
  {
    id: uuidPk(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    category: text("category").notNull(),
    level: text("level").notNull(),
    rankOrAward: text("rank_or_award").notNull(),
    organizer: text("organizer"),
    achievedDate: text("achieved_date").notNull(),
    certificateStoragePath: text("certificate_storage_path"),
    sourceApp: text("source_app").notNull().default("simpes-core"),
    externalRefId: text("external_ref_id"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "restrict" }),
    createdAt: nowTs("created_at"),
    updatedAt: nowTs("updated_at"),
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

export const reportCards = sqliteTable(
  "report_cards",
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
    status: text("status").notNull().default("DRAFT"),
    homeroomNotes: text("homeroom_notes"),
    promotionStatus: text("promotion_status"),
    averageScore: text("average_score"),
    sourceApp: text("source_app").notNull().default("simpes-core"),
    externalRefId: text("external_ref_id"),
    finalizedBy: text("finalized_by").references(() => users.id, { onDelete: "restrict" }),
    finalizedAt: integer("finalized_at", { mode: "timestamp_ms" }),
    createdAt: nowTs("created_at"),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [
    check("chk_report_card_status", sql`${t.status} IN ('DRAFT', 'FINAL')`),
    uniqueIndex("uq_report_card_student_year").on(t.studentId, t.academicYearId),
  ],
);

export const reportCardScores = sqliteTable(
  "report_card_scores",
  {
    id: uuidPk(),
    reportCardId: text("report_card_id")
      .notNull()
      .references(() => reportCards.id, { onDelete: "cascade" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    numericScore: text("numeric_score").notNull(),
    gradeLetter: text("grade_letter"),
    competencyDescription: text("competency_description"),
    sourceApp: text("source_app").notNull().default("simpes-core"),
    externalRefId: text("external_ref_id"),
    updatedBy: text("updated_by").references(() => users.id, { onDelete: "restrict" }),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [uniqueIndex("uq_report_score_card_subject").on(t.reportCardId, t.subjectId)],
);

export const developmentNotes = sqliteTable(
  "development_notes",
  {
    id: uuidPk(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    category: text("category").notNull(),
    visibility: text("visibility").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    followUpStatus: text("follow_up_status").notNull().default("OPEN"),
    sourceApp: text("source_app").notNull().default("simpes-core"),
    externalRefId: text("external_ref_id"),
    authorId: text("author_id").references(() => users.id, { onDelete: "restrict" }),
    createdAt: nowTs("created_at"),
    updatedAt: nowTs("updated_at"),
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

export const studentHealthRecords = sqliteTable(
  "student_health_records",
  {
    id: uuidPk(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    recordedAt: nowTs("recorded_at"),
    complaint: text("complaint").notNull(),
    status: text("status").notNull().default("MONITORING"),
    temperatureC: text("temperature_c"),
    bloodPressure: text("blood_pressure"),
    heightCm: text("height_cm"),
    weightKg: text("weight_kg"),
    durationNote: text("duration_note"),
    treatment: text("treatment"),
    medication: text("medication"),
    followUp: text("follow_up"),
    recordedBy: text("recorded_by").references(() => users.id, { onDelete: "restrict" }),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    check(
      "chk_health_record_status",
      sql`${t.status} IN ('MONITORING', 'RECOVERED', 'REFERRED')`,
    ),
    index("idx_health_records_student_date").on(t.studentId, t.recordedAt),
  ],
);
