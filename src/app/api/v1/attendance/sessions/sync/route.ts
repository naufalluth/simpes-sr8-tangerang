import { NextResponse } from "next/server";
import { z } from "zod";
import {
  adjustScannedTimestamp,
  computeClockSkewSeconds,
  evaluateSyncWindow,
} from "@/modules/attendance/domain/clock-skew-adjuster";
import { buildDedupScopeKey } from "@/modules/attendance/domain/dedup-scope-key";
import { validateGeofence } from "@/modules/attendance/domain/geofence-validator";
import { MAX_INTEGRATION_BATCH_SIZE } from "@/modules/integration-gateway/domain/api-key-policy";

const scanEntrySchema = z.object({
  clientScanId: z.string().uuid(),
  studentId: z.string().uuid(),
  status: z.enum(["PRESENT", "LATE", "SICK", "EXCUSED", "DISPENSATION", "ABSENT"]),
  method: z.enum(["QR_SCAN", "MANUAL_FALLBACK", "MANUAL_CORRECTION"]),
  scannedAtIso: z.string().datetime(),
  notes: z.string().max(500).optional(),
});

const batchSyncSchema = z.object({
  clientSessionId: z.string().uuid(),
  sessionType: z.enum(["DAILY_IN", "DAILY_OUT", "SUBJECT", "CARE_SHIFT"]),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionSlot: z.number().int().min(1).default(1),
  shiftCode: z.enum(["SHIFT_1", "SHIFT_2", "SHIFT_3"]).nullable().optional(),
  classroomId: z.string().uuid().nullable().optional(),
  careGroupId: z.string().uuid().nullable().optional(),
  subjectId: z.string().uuid().nullable().optional(),
  startedAtIso: z.string().datetime(),
  clientSubmittedAtIso: z.string().datetime(),
  gps: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracyMeters: z.number().min(0).optional(),
    })
    .nullable()
    .optional(),
  entries: z.array(scanEntrySchema).min(1).max(MAX_INTEGRATION_BATCH_SIZE),
});

export const POST = async (request: Request) => {
  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = batchSyncSchema.safeParse(rawBody);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_BATCH_PAYLOAD", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const payload = parsed.data;
  const serverNow = new Date();
  const clockSkewSeconds = computeClockSkewSeconds(
    serverNow,
    new Date(payload.clientSubmittedAtIso),
  );
  const syncStatus = evaluateSyncWindow(payload.sessionDate, serverNow, 24);

  // Placeholder school coordinates until DB school_settings repository is wired in next sprint
  const geofence = validateGeofence(
    {
      schoolLat: -6.1783,
      schoolLng: 106.5303,
      radiusMeters: 200,
      policy: "SOFT_FLAG",
    },
    payload.gps ?? null,
  );

  if (!geofence.allowed) {
    return NextResponse.json(
      {
        error: "OUT_OF_GEOFENCE_RADIUS",
        distanceMeters: geofence.distanceMeters,
        locationStatus: geofence.locationStatus,
      },
      { status: 403 },
    );
  }

  const dedupScopeKey = buildDedupScopeKey({
    sessionType: payload.sessionType,
    shiftCode: payload.shiftCode,
    subjectId: payload.subjectId,
    sessionSlot: payload.sessionSlot,
  });

  const normalizedEntries = payload.entries.map((entry) => ({
    ...entry,
    dedupScopeKey,
    adjustedScannedAtIso: adjustScannedTimestamp(
      new Date(entry.scannedAtIso),
      clockSkewSeconds,
    ).toISOString(),
  }));

  return NextResponse.json({
    clientSessionId: payload.clientSessionId,
    syncStatus,
    clockSkewSeconds,
    locationStatus: geofence.locationStatus,
    distanceMeters: geofence.distanceMeters,
    syncedCount: normalizedEntries.length,
    skippedDuplicates: 0,
    rejectedItems: [],
  });
};
