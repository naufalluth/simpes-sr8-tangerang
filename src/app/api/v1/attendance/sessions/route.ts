import { desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { attendanceRecords, attendanceSessions, users } from "@/db/schema";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";

const DEMO_SESSIONS = [
  {
    id: "33333333-3333-4333-a333-000000000001",
    sessionDate: "2026-12-29",
    sessionType: "CARE_SHIFT",
    shiftCode: "SHIFT_2",
    conductorName: "Ibu Sari (Wali Asuh)",
    locationStatus: "VALID",
    distanceMeters: 142,
    syncStatus: "SYNCED",
    presentCount: 7,
    lateCount: 1,
    absentCount: 0,
  },
  {
    id: "33333333-3333-4333-a333-000000000002",
    sessionDate: "2026-12-29",
    sessionType: "DAILY_IN",
    shiftCode: null,
    conductorName: "Rini Nur Latifah, S.Pd., Gr.",
    locationStatus: "OUT_OF_RANGE_FLAGGED",
    distanceMeters: 268,
    syncStatus: "SYNCED",
    presentCount: 23,
    lateCount: 2,
    absentCount: 0,
  },
  {
    id: "33333333-3333-4333-a333-000000000003",
    sessionDate: "2026-12-26",
    sessionType: "CARE_SHIFT",
    shiftCode: "SHIFT_3",
    conductorName: "Pak Dimas (Wali Asuh)",
    locationStatus: "VALID",
    distanceMeters: 95,
    syncStatus: "PENDING_ADMIN_APPROVAL",
    presentCount: 8,
    lateCount: 0,
    absentCount: 0,
  },
];

export const GET = async () => {
  if (!process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ mode: "demo", sessions: DEMO_SESSIONS });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: attendanceSessions.id,
      sessionDate: attendanceSessions.sessionDate,
      sessionType: attendanceSessions.sessionType,
      shiftCode: attendanceSessions.shiftCode,
      conductorName: users.fullName,
      locationStatus: attendanceSessions.locationStatus,
      distanceMeters: attendanceSessions.distanceMeters,
      syncStatus: attendanceSessions.syncStatus,
      presentCount: sql<number>`count(${attendanceRecords.id}) filter (where ${attendanceRecords.status} = 'PRESENT')::int`,
      lateCount: sql<number>`count(${attendanceRecords.id}) filter (where ${attendanceRecords.status} = 'LATE')::int`,
      absentCount: sql<number>`count(${attendanceRecords.id}) filter (where ${attendanceRecords.status} = 'ABSENT')::int`,
    })
    .from(attendanceSessions)
    .innerJoin(users, eq(users.id, attendanceSessions.conductedBy))
    .leftJoin(attendanceRecords, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .groupBy(attendanceSessions.id, users.fullName)
    .orderBy(desc(attendanceSessions.sessionDate), desc(attendanceSessions.serverSyncedAt))
    .limit(50);

  return NextResponse.json({ mode: "live", sessions: rows });
};
