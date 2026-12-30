import { and, asc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  academicYears,
  attendanceRecords,
  attendanceSessions,
  classrooms,
  schoolSettings,
  studentEnrollments,
  students,
  users,
} from "@/db/schema";
import {
  formatIndonesianMonthLabel,
  mapStatusToSheetCode,
  pickHigherPriorityCode,
  type SheetDayCode,
} from "@/modules/attendance/domain/monthly-sheet-mapper";
import { getJakartaNowParts } from "@/modules/identity-access/domain/schedule-conflict";
import { canReadStudent } from "@/modules/identity-access/domain/scope-authorizer";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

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
  const rawMonth = searchParams.get("month")?.trim() ?? "";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth)
    ? rawMonth
    : jakartaToday.slice(0, 7);

  const classroomFilter = searchParams.get("classroomId")?.trim() || null;
  const rawSessionType = (searchParams.get("sessionType") ?? "ALL").toUpperCase();
  const sessionType = VALID_SESSION_TYPES.has(rawSessionType) ? rawSessionType : "ALL";
  const subjectFilter = searchParams.get("subjectId")?.trim() || null;

  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fromDate = `${month}-01`;
  const toDate = `${month}-${String(lastDay).padStart(2, "0")}`;

  const db = getDb();
  const [[settingsRow], [activeYear], enrollmentRows] = await Promise.all([
    db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1),
    db.select().from(academicYears).where(eq(academicYears.isActive, true)).limit(1),
    db
      .select({
        studentId: students.id,
        studentUniqueId: students.studentUniqueId,
        nis: students.nis,
        nisn: students.nisn,
        fullName: students.fullName,
        gender: students.gender,
        classroomId: classrooms.id,
        className: classrooms.name,
        gradeLevel: classrooms.gradeLevel,
        careGroupId: studentEnrollments.careGroupId,
        homeroomTeacherName: users.fullName,
        homeroomTeacherNip: users.nipOrCode,
      })
      .from(students)
      .innerJoin(
        studentEnrollments,
        and(eq(studentEnrollments.studentId, students.id), eq(studentEnrollments.isCurrent, true)),
      )
      .innerJoin(classrooms, eq(classrooms.id, studentEnrollments.classroomId))
      .leftJoin(users, eq(users.id, classrooms.homeroomTeacherId))
      .where(eq(students.status, "ACTIVE"))
      .orderBy(asc(classrooms.gradeLevel), asc(classrooms.name), asc(students.fullName)),
  ]);

  const scopedStudents = enrollmentRows
    .filter((row) =>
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
    )
    .filter((row) => (classroomFilter ? row.classroomId === classroomFilter : true));

  const studentIds = scopedStudents.map((s) => s.studentId);
  const daysByStudent = new Map<string, Record<number, SheetDayCode>>();

  if (studentIds.length > 0) {
    const conditions = [
      eq(attendanceRecords.recordState, "ACTIVE"),
      ne(attendanceSessions.syncStatus, "VOIDED"),
      gte(attendanceRecords.attendanceDate, fromDate),
      lte(attendanceRecords.attendanceDate, toDate),
      inArray(attendanceRecords.studentId, studentIds),
    ];

    if (sessionType !== "ALL") {
      conditions.push(eq(attendanceRecords.sessionType, sessionType));
    }
    if (subjectFilter) {
      conditions.push(eq(attendanceSessions.subjectId, subjectFilter));
    }

    const recRows = await db
      .select({
        studentId: attendanceRecords.studentId,
        attendanceDate: attendanceRecords.attendanceDate,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceSessions.id, attendanceRecords.sessionId))
      .where(and(...conditions));

    for (const rec of recRows) {
      const dayNum = Number(rec.attendanceDate.slice(8, 10));
      if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) continue;
      const incoming = mapStatusToSheetCode(rec.status);
      const map = daysByStudent.get(rec.studentId) ?? {};
      const existing = map[dayNum] ?? "";
      map[dayNum] = pickHigherPriorityCode(existing, incoming);
      daysByStudent.set(rec.studentId, map);
    }
  }

  // Group into one sheet per classroom
  const classBuckets = new Map<
    string,
    {
      classroomId: string;
      className: string;
      gradeLevel: number;
      homeroomTeacherName: string | null;
      homeroomTeacherNip: string | null;
      maleCount: number;
      femaleCount: number;
      students: Array<{
        no: number;
        nis: string;
        studentUniqueId: string;
        fullName: string;
        gender: string;
        days: Record<number, SheetDayCode>;
        sickCount: number;
        excusedCount: number;
        absentCount: number;
        totalNonPresent: number;
      }>;
    }
  >();

  for (const stu of scopedStudents) {
    let bucket = classBuckets.get(stu.classroomId);
    if (!bucket) {
      bucket = {
        classroomId: stu.classroomId,
        className: stu.className,
        gradeLevel: stu.gradeLevel,
        homeroomTeacherName: stu.homeroomTeacherName,
        homeroomTeacherNip: stu.homeroomTeacherNip,
        maleCount: 0,
        femaleCount: 0,
        students: [],
      };
      classBuckets.set(stu.classroomId, bucket);
    }

    if (stu.gender === "L") bucket.maleCount += 1;
    else if (stu.gender === "P") bucket.femaleCount += 1;

    const days = daysByStudent.get(stu.studentId) ?? {};
    let sickCount = 0;
    let excusedCount = 0;
    let absentCount = 0;

    for (let d = 1; d <= 31; d++) {
      const code = days[d] ?? "";
      if (code === "S") sickCount += 1;
      else if (code === "I") excusedCount += 1;
      else if (code === "A") absentCount += 1;
    }

    bucket.students.push({
      no: bucket.students.length + 1,
      nis: stu.nis || stu.nisn || "",
      studentUniqueId: stu.studentUniqueId,
      fullName: stu.fullName,
      gender: stu.gender,
      days,
      sickCount,
      excusedCount,
      absentCount,
      totalNonPresent: sickCount + excusedCount + absentCount,
    });
  }

  return NextResponse.json({
    schoolName: settingsRow?.schoolName ?? "Sekolah Rakyat 8 Kabupaten Tangerang",
    academicYearName: activeYear?.name ?? "2026/2027",
    semester: activeYear?.semester ?? "GANJIL",
    month,
    monthLabel: formatIndonesianMonthLabel(month),
    principalName: "AHMAD NURHIDAYAT, S.Ag., M.Pd.",
    principalNip: "19750830 200701 1 005",
    sheets: Array.from(classBuckets.values()),
  });
};
