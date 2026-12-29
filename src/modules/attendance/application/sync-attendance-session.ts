import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  academicYears,
  attendanceRecords,
  attendanceSessions,
  schoolSettings,
  students,
  webhookOutbox,
} from "@/db/schema";
import {
  adjustScannedTimestamp,
  computeClockSkewSeconds,
  evaluateSyncWindow,
} from "../domain/clock-skew-adjuster";
import { buildDedupScopeKey, type AttendanceSessionType } from "../domain/dedup-scope-key";
import { validateGeofence, type GpsReading } from "../domain/geofence-validator";

export interface SyncAttendanceEntryInput {
  clientScanId: string;
  studentId: string;
  status: "PRESENT" | "LATE" | "SICK" | "EXCUSED" | "DISPENSATION" | "ABSENT";
  method: "QR_SCAN" | "MANUAL_FALLBACK" | "MANUAL_CORRECTION";
  scannedAtIso: string;
  notes?: string;
}

export interface SyncAttendanceSessionInput {
  conductorUserId: string;
  clientSessionId: string;
  sessionType: AttendanceSessionType;
  sessionDate: string;
  sessionSlot: number;
  shiftCode?: "SHIFT_1" | "SHIFT_2" | "SHIFT_3" | null;
  classroomId?: string | null;
  careGroupId?: string | null;
  subjectId?: string | null;
  startedAtIso: string;
  clientSubmittedAtIso: string;
  gps?: GpsReading | null;
  entries: SyncAttendanceEntryInput[];
}

export interface SyncAttendanceResult {
  clientSessionId: string;
  syncStatus: "SYNCED" | "PENDING_ADMIN_APPROVAL";
  clockSkewSeconds: number;
  locationStatus: "VALID" | "OUT_OF_RANGE_FLAGGED" | "NO_GPS";
  distanceMeters: number | null;
  syncedCount: number;
  skippedDuplicates: number;
  rejectedItems: Array<{ clientScanId: string; studentId: string; reason: string }>;
}

export const syncAttendanceSessionToDb = async (
  input: SyncAttendanceSessionInput,
): Promise<{ status: number; body: SyncAttendanceResult | { error: string; distanceMeters?: number | null } }> => {
  const db = getDb();
  const serverNow = new Date();

  const [settingsRow] = await db.select().from(schoolSettings).limit(1);
  const geofence = validateGeofence(
    {
      schoolLat: settingsRow?.geofenceLat ?? -6.1783,
      schoolLng: settingsRow?.geofenceLng ?? 106.5303,
      radiusMeters: settingsRow?.geofenceRadiusMeters ?? 200,
      policy: (settingsRow?.geofencePolicy as "SOFT_FLAG" | "STRICT_BLOCK") ?? "SOFT_FLAG",
    },
    input.gps ?? null,
  );

  if (!geofence.allowed) {
    return {
      status: 403,
      body: { error: "OUT_OF_GEOFENCE_RADIUS", distanceMeters: geofence.distanceMeters },
    };
  }

  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return { status: 409, body: { error: "NO_ACTIVE_ACADEMIC_YEAR" } };
  }

  const clockSkewSeconds = computeClockSkewSeconds(
    serverNow,
    new Date(input.clientSubmittedAtIso),
  );
  const syncStatus = evaluateSyncWindow(
    input.sessionDate,
    serverNow,
    settingsRow?.syncWindowHours ?? 24,
  );
  const recordState = syncStatus === "SYNCED" ? "ACTIVE" : "PENDING_APPROVAL";
  const dedupScopeKey = buildDedupScopeKey({
    sessionType: input.sessionType,
    shiftCode: input.shiftCode,
    subjectId: input.subjectId,
    sessionSlot: input.sessionSlot,
  });

  // Upsert session idempotently via clientSessionId
  const [insertedSession] = await db
    .insert(attendanceSessions)
    .values({
      clientSessionId: input.clientSessionId,
      academicYearId: activeYear.id,
      sessionType: input.sessionType,
      sessionDate: input.sessionDate,
      sessionSlot: input.sessionSlot,
      shiftCode: input.shiftCode ?? null,
      classroomId: input.classroomId ?? null,
      careGroupId: input.careGroupId ?? null,
      subjectId: input.subjectId ?? null,
      conductedBy: input.conductorUserId,
      startedAt: new Date(input.startedAtIso),
      clientSubmittedAt: new Date(input.clientSubmittedAtIso),
      serverSyncedAt: serverNow,
      clockSkewSeconds,
      syncLat: input.gps?.lat ?? null,
      syncLng: input.gps?.lng ?? null,
      syncAccuracyM: input.gps?.accuracyMeters ?? null,
      distanceMeters: geofence.distanceMeters,
      locationStatus: geofence.locationStatus,
      syncStatus,
    })
    .onConflictDoNothing({ target: attendanceSessions.clientSessionId })
    .returning({ id: attendanceSessions.id });

  const sessionRow =
    insertedSession ??
    (
      await db
        .select({ id: attendanceSessions.id })
        .from(attendanceSessions)
        .where(eq(attendanceSessions.clientSessionId, input.clientSessionId))
        .limit(1)
    )[0];

  // Validate active students in one batch query for Partial Success reporting
  const requestedStudentIds = Array.from(new Set(input.entries.map((e) => e.studentId)));
  const activeStudentRows = await db
    .select({ id: students.id })
    .from(students)
    .where(and(inArray(students.id, requestedStudentIds), eq(students.status, "ACTIVE")));
  const activeStudentSet = new Set(activeStudentRows.map((s) => s.id));

  const rejectedItems: SyncAttendanceResult["rejectedItems"] = [];
  const validRows: Array<typeof attendanceRecords.$inferInsert> = [];

  for (const entry of input.entries) {
    if (!activeStudentSet.has(entry.studentId)) {
      rejectedItems.push({
        clientScanId: entry.clientScanId,
        studentId: entry.studentId,
        reason: "Siswa tidak ditemukan atau berstatus tidak aktif (Mutasi/Lulus).",
      });
      continue;
    }

    validRows.push({
      sessionId: sessionRow.id,
      clientScanId: entry.clientScanId,
      studentId: entry.studentId,
      attendanceDate: input.sessionDate,
      sessionType: input.sessionType,
      dedupScopeKey,
      status: entry.status,
      method: entry.method,
      scannedAt: adjustScannedTimestamp(new Date(entry.scannedAtIso), clockSkewSeconds),
      notes: entry.notes ?? null,
      recordState,
      recordedBy: input.conductorUserId,
    });
  }

  let syncedCount = 0;
  if (validRows.length > 0) {
    const inserted = await db
      .insert(attendanceRecords)
      .values(validRows)
      .onConflictDoNothing()
      .returning({ id: attendanceRecords.id });
    syncedCount = inserted.length;
  }

  const skippedDuplicates = validRows.length - syncedCount;

  // Non-blocking Transactional Outbox event for cloud satellite apps (0ms external call)
  if (syncedCount > 0) {
    await db.insert(webhookOutbox).values({
      eventType: "attendance.session.synced",
      payload: {
        clientSessionId: input.clientSessionId,
        sessionDate: input.sessionDate,
        sessionType: input.sessionType,
        syncedCount,
        syncStatus,
      },
      status: "PENDING",
    });
  }

  return {
    status: 200,
    body: {
      clientSessionId: input.clientSessionId,
      syncStatus,
      clockSkewSeconds,
      locationStatus: geofence.locationStatus,
      distanceMeters: geofence.distanceMeters,
      syncedCount,
      skippedDuplicates,
      rejectedItems,
    },
  };
};
