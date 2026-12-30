import { and, asc, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  attendanceRecords,
  attendanceSessions,
  classrooms,
  studentEnrollments,
  students,
  subjects,
  users,
} from "@/db/schema";
import {
  detectDailySubjectAnomalies,
  type AttendanceAnomalyItem,
  type AttendanceRecordComparable,
} from "@/modules/attendance/domain/attendance-anomaly";
import {
  resolveRecapDateRange,
  type RecapPeriod,
} from "@/modules/attendance/domain/recap-period";
import { getJakartaNowParts } from "@/modules/identity-access/domain/schedule-conflict";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

const VALID_PERIODS = new Set<RecapPeriod>([
  "DAILY",
  "WEEKLY",
  "MONTHLY",
  "SEMESTER",
  "YEARLY",
]);

const VALID_SESSION_TYPES = new Set(["ALL", "DAILY_IN", "DAILY_OUT", "SUBJECT"]);

export const GET = async (request: Request) => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const jakartaToday = getJakartaNowParts(new Date()).isoDate;

  const rawPeriod = (searchParams.get("period") ?? "DAILY").toUpperCase() as RecapPeriod;
  const period: RecapPeriod = VALID_PERIODS.has(rawPeriod) ? rawPeriod : "DAILY";

  const rawDate = searchParams.get("date")?.trim() ?? "";
  const anchorDateIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : jakartaToday;
  const month = searchParams.get("month")?.trim() || null;
  const year = searchParams.get("year")?.trim() || null;
  const academicYearId = searchParams.get("academicYearId")?.trim() || null;

  const rawSessionType = (searchParams.get("sessionType") ?? "ALL").toUpperCase();
  const sessionType = VALID_SESSION_TYPES.has(rawSessionType) ? rawSessionType : "ALL";

  const classroomFilter = searchParams.get("classroomId")?.trim() || null;
  const subjectFilter = searchParams.get("subjectId")?.trim() || null;

  const db = getDb();
  const [yearRows, subjectRows, enrollmentRows] = await Promise.all([
    db
      .select()
      .from(academicYears)
      .orderBy(desc(academicYears.isActive), desc(academicYears.startDate)),
    db
      .select({ id: subjects.id, code: subjects.code, name: subjects.name })
      .from(subjects)
      .where(eq(subjects.isActive, true))
      .orderBy(asc(subjects.code)),
    db
      .select({
        studentId: students.id,
        studentUniqueId: students.studentUniqueId,
        fullName: students.fullName,
        gender: students.gender,
        classroomId: classrooms.id,
        className: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
        careGroupId: studentEnrollments.careGroupId,
      })
      .from(students)
      .innerJoin(
        studentEnrollments,
        and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
      )
      .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
      .where(eq(students.status, "ACTIVE"))
      .orderBy(asc(classrooms.name), asc(students.fullName)),
  ]);

  const selectedAcademicYear =
    (academicYearId ? yearRows.find((y) => y.id === academicYearId) : null) ??
    yearRows.find((y) => y.isActive) ??
    null;

  const range = resolveRecapDateRange({
    period,
    anchorDateIso,
    month,
    year,
    academicYear: selectedAcademicYear,
  });

  // Enforce ScopeAuthorizer strictly per student
  const scopedStudents = enrollmentRows.filter((row) =>
    canReadStudent(
      authContext,
      {
        studentId: row.studentId,
        classroomId: row.classroomId,
        gradeLevel: row.gradeLevel,
        careGroupId: row.careGroupId,
      },
      jakartaToday,
    ),
  );

  const classMap = new Map<string, { id: string; name: string; gradeLevel: number }>();
  for (const s of scopedStudents) {
    classMap.set(s.classroomId, {
      id: s.classroomId,
      name: s.className,
      gradeLevel: s.gradeLevel,
    });
  }
  const availableClassrooms = Array.from(classMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const targetStudents = classroomFilter
    ? scopedStudents.filter((s) => s.classroomId === classroomFilter)
    : scopedStudents;

  const targetIds = targetStudents.map((s) => s.studentId);

  const rowMap = new Map(
    targetStudents.map((s) => [
      s.studentId,
      {
        studentId: s.studentId,
        studentUniqueId: s.studentUniqueId,
        fullName: s.fullName,
        gender: s.gender,
        classroomId: s.classroomId,
        className: s.className,
        present: 0,
        late: 0,
        sick: 0,
        excused: 0,
        dispensation: 0,
        absent: 0,
        totalRecorded: 0,
        attendancePct: null as number | null,
        needsAttention: false,
        truancyCount: 0,
        lateEntryCount: 0,
        anomalies: [] as AttendanceAnomalyItem[],
        details: [] as Array<{
          date: string;
          sessionType: string;
          subjectCode: string | null;
          status: string;
          notes: string | null;
          recordedByName: string;
        }>,
      },
    ]),
  );

  const recordsForAnomaly = new Map<string, AttendanceRecordComparable[]>();

  if (targetIds.length > 0) {
    const conditions = [
      eq(attendanceRecords.recordState, "ACTIVE"),
      ne(attendanceSessions.syncStatus, "VOIDED"),
      gte(attendanceRecords.attendanceDate, range.fromDate),
      lte(attendanceRecords.attendanceDate, range.toDate),
      inArray(attendanceRecords.studentId, targetIds),
    ];

    if (sessionType !== "ALL") {
      conditions.push(eq(attendanceRecords.sessionType, sessionType));
    }
    if (subjectFilter) {
      conditions.push(eq(attendanceSessions.subjectId, subjectFilter));
    }

    const records = await db
      .select({
        studentId: attendanceRecords.studentId,
        date: attendanceRecords.attendanceDate,
        sessionType: attendanceRecords.sessionType,
        status: attendanceRecords.status,
        notes: attendanceRecords.notes,
        subjectCode: subjects.code,
        recordedByName: users.fullName,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceSessions.id, attendanceRecords.sessionId))
      .innerJoin(users, eq(users.id, attendanceRecords.recordedBy))
      .leftJoin(subjects, eq(subjects.id, attendanceSessions.subjectId))
      .where(and(...conditions))
      .orderBy(desc(attendanceRecords.attendanceDate), desc(attendanceRecords.scannedAt));

    for (const rec of records) {
      const target = rowMap.get(rec.studentId);
      if (!target) continue;

      target.totalRecorded += 1;
      switch (rec.status) {
        case "PRESENT":
          target.present += 1;
          break;
        case "LATE":
          target.late += 1;
          break;
        case "SICK":
          target.sick += 1;
          break;
        case "EXCUSED":
          target.excused += 1;
          break;
        case "DISPENSATION":
          target.dispensation += 1;
          break;
        case "ABSENT":
          target.absent += 1;
          break;
      }

      if (sessionType === "ALL") {
        let bucket = recordsForAnomaly.get(rec.studentId);
        if (!bucket) {
          bucket = [];
          recordsForAnomaly.set(rec.studentId, bucket);
        }
        bucket.push({
          date: rec.date,
          sessionType: rec.sessionType,
          status: rec.status,
          subjectCode: rec.subjectCode,
        });
      }

      if (target.details.length < 30) {
        target.details.push({
          date: rec.date,
          sessionType: rec.sessionType,
          subjectCode: rec.subjectCode,
          status: rec.status,
          notes: rec.notes,
          recordedByName: rec.recordedByName,
        });
      }
    }
  }

  let sumPresent = 0;
  let sumLate = 0;
  let sumSick = 0;
  let sumExcused = 0;
  let sumDispensation = 0;
  let sumAbsent = 0;
  let sumTotal = 0;
  let attentionCount = 0;
  let truancyAnomaliesCount = 0;
  let lateEntryAnomaliesCount = 0;

  const rows = Array.from(rowMap.values()).map((r) => {
    const anomalies =
      sessionType === "ALL"
        ? detectDailySubjectAnomalies(recordsForAnomaly.get(r.studentId) ?? [])
        : [];
    const truancyCount = anomalies.filter((a) => a.kind === "TRUANCY_SUSPECTED").length;
    const lateEntryCount = anomalies.filter(
      (a) =>
        a.kind === "LATE_ENTRY_AFTER_ABSENT" || a.kind === "RETURNED_FROM_EXCUSED",
    ).length;

    r.anomalies = anomalies;
    r.truancyCount = truancyCount;
    r.lateEntryCount = lateEntryCount;
    r.attendancePct =
      r.totalRecorded > 0
        ? Math.round(((r.present + r.late) / r.totalRecorded) * 100)
        : null;
    r.needsAttention = r.absent >= 1 || r.late >= 2 || truancyCount > 0;

    sumPresent += r.present;
    sumLate += r.late;
    sumSick += r.sick;
    sumExcused += r.excused;
    sumDispensation += r.dispensation;
    sumAbsent += r.absent;
    sumTotal += r.totalRecorded;
    if (r.needsAttention) attentionCount += 1;
    truancyAnomaliesCount += truancyCount;
    lateEntryAnomaliesCount += lateEntryCount;

    return r;
  });

  const attendanceRatePct =
    sumTotal > 0 ? Math.round(((sumPresent + sumLate) / sumTotal) * 100) : null;

  return NextResponse.json({
    periodMeta: {
      period,
      label: range.label,
      fromDate: range.fromDate,
      toDate: range.toDate,
    },
    filters: {
      classrooms: availableClassrooms,
      subjects: subjectRows,
      academicYears: yearRows.map((y) => ({
        id: y.id,
        name: y.name,
        semester: y.semester,
        startDate: y.startDate,
        endDate: y.endDate,
        isActive: y.isActive,
      })),
    },
    summary: {
      totalStudents: rows.length,
      present: sumPresent,
      late: sumLate,
      sick: sumSick,
      excused: sumExcused,
      dispensation: sumDispensation,
      absent: sumAbsent,
      totalRecorded: sumTotal,
      attendanceRatePct,
      attentionCount,
      truancyAnomaliesCount,
      lateEntryAnomaliesCount,
    },
    rows,
  });
};
