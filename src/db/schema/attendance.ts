import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import {
  academicYears,
  careGroups,
  classrooms,
  subjects,
  users,
} from "./identity-access";
import { students } from "./student-registry";

const uuidPk = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const nowTs = (colName: string) =>
  integer(colName, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const attendanceSessions = sqliteTable(
  "attendance_sessions",
  {
    id: uuidPk(),
    clientSessionId: text("client_session_id").notNull().unique(),
    academicYearId: text("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    sessionType: text("session_type").notNull(),
    sessionDate: text("session_date").notNull(),
    sessionSlot: integer("session_slot").notNull().default(1),
    shiftCode: text("shift_code"),
    classroomId: text("classroom_id").references(() => classrooms.id, {
      onDelete: "restrict",
    }),
    careGroupId: text("care_group_id").references(() => careGroups.id, {
      onDelete: "restrict",
    }),
    subjectId: text("subject_id").references(() => subjects.id, {
      onDelete: "restrict",
    }),
    cutoffTime: text("cutoff_time"),
    conductedBy: text("conducted_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    clientSubmittedAt: integer("client_submitted_at", { mode: "timestamp_ms" }).notNull(),
    serverSyncedAt: nowTs("server_synced_at"),
    clockSkewSeconds: integer("clock_skew_seconds").notNull().default(0),
    startLat: real("start_lat"),
    startLng: real("start_lng"),
    startAccuracyM: real("start_accuracy_m"),
    syncLat: real("sync_lat"),
    syncLng: real("sync_lng"),
    syncAccuracyM: real("sync_accuracy_m"),
    distanceMeters: real("distance_meters"),
    locationStatus: text("location_status").notNull(),
    syncStatus: text("sync_status").notNull().default("SYNCED"),
    voidedBy: text("voided_by").references(() => users.id, { onDelete: "restrict" }),
    voidedAt: integer("voided_at", { mode: "timestamp_ms" }),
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

export const attendanceRecords = sqliteTable(
  "attendance_records",
  {
    id: uuidPk(),
    sessionId: text("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "restrict" }),
    clientScanId: text("client_scan_id").notNull().unique(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    attendanceDate: text("attendance_date").notNull(),
    sessionType: text("session_type").notNull(),
    dedupScopeKey: text("dedup_scope_key").notNull(),
    status: text("status").notNull(),
    method: text("method").notNull(),
    scannedAt: integer("scanned_at", { mode: "timestamp_ms" }).notNull(),
    lateMinutes: integer("late_minutes").notNull().default(0),
    notes: text("notes"),
    evidenceStoragePath: text("evidence_storage_path"),
    recordState: text("record_state").notNull().default("ACTIVE"),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedBy: text("updated_by").references(() => users.id, { onDelete: "restrict" }),
    updatedAt: nowTs("updated_at"),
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
