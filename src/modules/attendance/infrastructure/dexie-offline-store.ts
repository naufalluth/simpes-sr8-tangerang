"use client";

import Dexie, { type EntityTable } from "dexie";

// Strict Data Minimization: NO family PII, NO addresses, NO photos, NO BK notes
export interface OfflineRosterStudent {
  studentId: string;
  qrToken: string;
  shortName: string;
  classroomId?: string;
  className: string;
  careGroupId: string | null;
  todayDailyStatus?:
    | "PRESENT"
    | "LATE"
    | "SICK"
    | "EXCUSED"
    | "DISPENSATION"
    | "ABSENT"
    | null;
}

export interface OfflineAttendanceScan {
  clientScanId: string;
  clientSessionId: string;
  studentId: string;
  status: "PRESENT" | "LATE" | "SICK" | "EXCUSED" | "DISPENSATION" | "ABSENT";
  method: "QR_SCAN" | "MANUAL_FALLBACK";
  scannedAtIso: string;
  notes?: string;
}

export interface OfflineAttendanceSessionDraft {
  clientSessionId: string;
  sessionType: "DAILY_IN" | "DAILY_OUT" | "SUBJECT";
  sessionDate: string;
  classroomId?: string;
  subjectId?: string;
  startedAtIso: string;
  startLat?: number;
  startLng?: number;
  startAccuracyM?: number;
  synced: boolean;
}

class SimpesOfflineDatabase extends Dexie {
  roster!: EntityTable<OfflineRosterStudent, "studentId">;
  sessionDrafts!: EntityTable<OfflineAttendanceSessionDraft, "clientSessionId">;
  scanEntries!: EntityTable<OfflineAttendanceScan, "clientScanId">;

  constructor() {
    super("simpes_sr8_offline_v1");
    this.version(1).stores({
      roster: "studentId, &qrToken, careGroupId",
      sessionDrafts: "clientSessionId, synced, sessionDate",
      scanEntries: "clientScanId, clientSessionId, studentId",
    });
  }
}

export const offlineDb = new SimpesOfflineDatabase();

// Mandatory security auto-wipe on logout or 401 Unauthorized
export const wipeOfflineDatabase = async (): Promise<void> => {
  await offlineDb.delete();
};
