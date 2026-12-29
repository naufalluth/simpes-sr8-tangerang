import { sql } from "drizzle-orm";
import {
  check,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  real,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  academicYears,
  careGroups,
  classrooms,
  subjects,
  users,
} from "./identity-access";
import { students } from "./student-registry";

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientSessionId: uuid("client_session_id").notNull().unique(),
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    sessionType: varchar("session_type", { length: 20 }).notNull(),
    sessionDate: date("session_date").notNull(),
    sessionSlot: smallint("session_slot").notNull().default(1),
    shiftCode: varchar("shift_code", { length: 10 }),
    classroomId: uuid("classroom_id").references(() => classrooms.id, {
      onDelete: "restrict",
    }),
    careGroupId: uuid("care_group_id").references(() => careGroups.id, {
      onDelete: "restrict",
    }),
    subjectId: uuid("subject_id").references(() => subjects.id, {
      onDelete: "restrict",
    }),
    cutoffTime: time("cutoff_time"),
    conductedBy: uuid("conducted_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    clientSubmittedAt: timestamp("client_submitted_at", { withTimezone: true }).notNull(),
    serverSyncedAt: timestamp("server_synced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    clockSkewSeconds: integer("clock_skew_seconds").notNull().default(0),
    startLat: doublePrecision("start_lat"),
    startLng: doublePrecision("start_lng"),
    startAccuracyM: real("start_accuracy_m"),
    syncLat: doublePrecision("sync_lat"),
    syncLng: doublePrecision("sync_lng"),
    syncAccuracyM: real("sync_accuracy_m"),
    distanceMeters: real("distance_meters"),
    locationStatus: varchar("location_status", { length: 25 }).notNull(),
    syncStatus: varchar("sync_status", { length: 25 }).notNull().default("SYNCED"),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "restrict" }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidReason: text("void_reason"),
  },
  (t) => [
    check(
      "chk_session_type",
      sql`${t.sessionType} IN ('DAILY_IN', 'DAILY_OUT', 'SUBJECT', 'CARE_SHIFT')`,
    ),
    check("chk_session_slot", sql`${t.sessionSlot} >= 1`),
    check(
      "chk_session_shift_code",
      sql`${t.shiftCode} IS NULL OR ${t.shiftCode} IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3')`,
    ),
    check(
      "chk_session_care_shift_fields",
      sql`${t.sessionType} <> 'CARE_SHIFT' OR (${t.careGroupId} IS NOT NULL AND ${t.shiftCode} IS NOT NULL)`,
    ),
    check(
      "chk_session_subject_fields",
      sql`${t.sessionType} <> 'SUBJECT' OR (${t.classroomId} IS NOT NULL AND ${t.subjectId} IS NOT NULL)`,
    ),
    check(
      "chk_session_location_status",
      sql`${t.locationStatus} IN ('VALID', 'OUT_OF_RANGE_FLAGGED', 'NO_GPS')`,
    ),
    check(
      "chk_session_sync_status",
      sql`${t.syncStatus} IN ('SYNCED', 'PENDING_ADMIN_APPROVAL', 'VOIDED')`,
    ),
    check(
      "chk_session_void_metadata",
      sql`${t.syncStatus} <> 'VOIDED' OR (${t.voidedBy} IS NOT NULL AND ${t.voidedAt} IS NOT NULL AND ${t.voidReason} IS NOT NULL)`,
    ),
    index("idx_sessions_date_type").on(t.sessionDate, t.sessionType),
    index("idx_sessions_conductor_date").on(t.conductedBy, t.sessionDate),
    index("idx_sessions_pending_approval")
      .on(t.syncStatus)
      .where(sql`${t.syncStatus} = 'PENDING_ADMIN_APPROVAL'`),
  ],
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "restrict" }),
    clientScanId: uuid("client_scan_id").notNull().unique(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    attendanceDate: date("attendance_date").notNull(),
    sessionType: varchar("session_type", { length: 20 }).notNull(),
    dedupScopeKey: varchar("dedup_scope_key", { length: 120 }).notNull(),
    status: varchar("status", { length: 20 }).notNull(),
    method: varchar("method", { length: 25 }).notNull(),
    scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull(),
    lateMinutes: integer("late_minutes").notNull().default(0),
    notes: text("notes"),
    evidenceStoragePath: text("evidence_storage_path"),
    recordState: varchar("record_state", { length: 25 }).notNull().default("ACTIVE"),
    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "chk_record_session_type",
      sql`${t.sessionType} IN ('DAILY_IN', 'DAILY_OUT', 'SUBJECT', 'CARE_SHIFT')`,
    ),
    check(
      "chk_record_status",
      sql`${t.status} IN ('PRESENT', 'LATE', 'SICK', 'EXCUSED', 'DISPENSATION', 'ABSENT')`,
    ),
    check(
      "chk_record_method",
      sql`${t.method} IN ('QR_SCAN', 'MANUAL_FALLBACK', 'MANUAL_CORRECTION')`,
    ),
    check("chk_record_late_minutes", sql`${t.lateMinutes} >= 0`),
    check(
      "chk_record_state",
      sql`${t.recordState} IN ('ACTIVE', 'PENDING_APPROVAL', 'VOIDED')`,
    ),
    uniqueIndex("uq_attendance_active_record")
      .on(t.studentId, t.attendanceDate, t.dedupScopeKey)
      .where(sql`${t.recordState} = 'ACTIVE'`),
    index("idx_attendance_hot_date_status")
      .on(t.attendanceDate, t.status)
      .where(sql`${t.recordState} = 'ACTIVE'`),
    index("idx_attendance_hot_student_date")
      .on(t.studentId, t.attendanceDate)
      .where(sql`${t.recordState} = 'ACTIVE'`),
    index("idx_attendance_updated_cursor").on(t.updatedAt, t.id),
  ],
);
