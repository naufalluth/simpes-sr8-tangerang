import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  academicYears,
  auditLogs,
  classrooms,
  subjects,
  teacherSubjectAssignments,
  teachingSchedules,
  users,
} from "@/db/schema";
import {
  detectScheduleConflict,
  isValidTimeRange,
} from "@/modules/identity-access/domain/schedule-conflict";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

const createScheduleSchema = z.object({
  assignmentId: z.string().uuid(),
  dayOfWeek: z.number().int().min(1).max(6),
  slotNumber: z.number().int().min(1).max(12),
  slotEnd: z.number().int().min(1).max(12).nullable().optional(),
  startTime: z.string().trim(),
  endTime: z.string().trim(),
  roomName: z.string().trim().max(80).nullable().optional(),
});

const requireScheduleManager = async () => {
  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }),
    };
  }
  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 }),
    };
  }
  const allowed =
    authContext.roles.includes("ADMIN") ||
    authContext.roles.includes("WAKASEK_KURIKULUM");
  if (!allowed) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }),
    };
  }
  return { ok: true as const, userId: user.id };
};

export const GET = async () => {
  const guard = await requireScheduleManager();
  if (!guard.ok) return guard.response;

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ schedules: [] });
  }

  const rows = await db
    .select({
      id: teachingSchedules.id,
      assignmentId: teachingSchedules.assignmentId,
      dayOfWeek: teachingSchedules.dayOfWeek,
      slotNumber: teachingSchedules.slotNumber,
      slotEnd: teachingSchedules.slotEnd,
      startTime: teachingSchedules.startTime,
      endTime: teachingSchedules.endTime,
      roomName: teachingSchedules.roomName,
      sourceApp: teachingSchedules.sourceApp,
      teacherId: users.id,
      teacherName: users.fullName,
      classroomId: classrooms.id,
      className: classrooms.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
    })
    .from(teachingSchedules)
    .innerJoin(
      teacherSubjectAssignments,
      eq(teacherSubjectAssignments.id, teachingSchedules.assignmentId),
    )
    .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
    .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
    .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
    .where(eq(teachingSchedules.academicYearId, activeYear.id))
    .orderBy(
      asc(teachingSchedules.dayOfWeek),
      asc(teachingSchedules.startTime),
      asc(classrooms.name),
    );

  return NextResponse.json({ schedules: rows });
};

export const POST = async (request: Request) => {
  const guard = await requireScheduleManager();
  if (!guard.ok) return guard.response;

  const body: unknown = await request.json().catch(() => null);
  const parsed = createScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data jadwal tidak valid.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (!isValidTimeRange(parsed.data.startTime, parsed.data.endTime)) {
    return NextResponse.json(
      { error: "Format jam harus HH:MM dan jam selesai harus lebih besar dari jam mulai." },
      { status: 400 },
    );
  }

  const resolvedSlotEnd = parsed.data.slotEnd ?? parsed.data.slotNumber;
  if (resolvedSlotEnd < parsed.data.slotNumber) {
    return NextResponse.json(
      { error: "Jam selesai (JP) tidak boleh lebih kecil dari jam mulai." },
      { status: 400 },
    );
  }

  const db = getDb();
  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);

  if (!activeYear) {
    return NextResponse.json({ error: "NO_ACTIVE_ACADEMIC_YEAR" }, { status: 409 });
  }

  const [assignment] = await db
    .select({
      id: teacherSubjectAssignments.id,
      teacherId: users.id,
      teacherName: users.fullName,
      classroomId: classrooms.id,
      className: classrooms.name,
      subjectId: subjects.id,
      subjectName: subjects.name,
    })
    .from(teacherSubjectAssignments)
    .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
    .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
    .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
    .where(
      and(
        eq(teacherSubjectAssignments.id, parsed.data.assignmentId),
        eq(teacherSubjectAssignments.academicYearId, activeYear.id),
      ),
    )
    .limit(1);

  if (!assignment) {
    return NextResponse.json(
      { error: "Penugasan Guru Mapel tidak ditemukan pada tahun ajaran aktif." },
      { status: 404 },
    );
  }

  const existingSameDay = await db
    .select({
      id: teachingSchedules.id,
      dayOfWeek: teachingSchedules.dayOfWeek,
      startTime: teachingSchedules.startTime,
      endTime: teachingSchedules.endTime,
      teacherId: users.id,
      teacherName: users.fullName,
      classroomId: classrooms.id,
      className: classrooms.name,
      subjectName: subjects.name,
    })
    .from(teachingSchedules)
    .innerJoin(
      teacherSubjectAssignments,
      eq(teacherSubjectAssignments.id, teachingSchedules.assignmentId),
    )
    .innerJoin(users, eq(users.id, teacherSubjectAssignments.userId))
    .innerJoin(classrooms, eq(classrooms.id, teacherSubjectAssignments.classroomId))
    .innerJoin(subjects, eq(subjects.id, teacherSubjectAssignments.subjectId))
    .where(
      and(
        eq(teachingSchedules.academicYearId, activeYear.id),
        eq(teachingSchedules.dayOfWeek, parsed.data.dayOfWeek),
      ),
    );

  const conflictCheck = detectScheduleConflict(
    {
      dayOfWeek: parsed.data.dayOfWeek,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      teacherId: assignment.teacherId,
      teacherName: assignment.teacherName,
      classroomId: assignment.classroomId,
      className: assignment.className,
      subjectName: assignment.subjectName,
    },
    existingSameDay,
  );

  if (conflictCheck.conflict) {
    return NextResponse.json(
      { error: conflictCheck.message, conflictKind: conflictCheck.kind },
      { status: 409 },
    );
  }

  const [inserted] = await db
    .insert(teachingSchedules)
    .values({
      academicYearId: activeYear.id,
      assignmentId: assignment.id,
      dayOfWeek: parsed.data.dayOfWeek,
      slotNumber: parsed.data.slotNumber,
      slotEnd: resolvedSlotEnd,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      roomName: parsed.data.roomName?.trim() || null,
      sourceApp: "simpes-core",
    })
    .returning();

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "TEACHING_SCHEDULE_CREATED",
    entityType: "teaching_schedules",
    entityId: inserted.id,
    metadata: {
      assignmentId: assignment.id,
      dayOfWeek: parsed.data.dayOfWeek,
      slotNumber: parsed.data.slotNumber,
      slotEnd: resolvedSlotEnd,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      roomName: parsed.data.roomName?.trim() || null,
    },
  });

  return NextResponse.json({ ok: true, schedule: inserted }, { status: 201 });
};

export const DELETE = async (request: Request) => {
  const guard = await requireScheduleManager();
  if (!guard.ok) return guard.response;

  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "MISSING_SCHEDULE_ID" }, { status: 400 });
  }

  const db = getDb();
  await db.delete(teachingSchedules).where(eq(teachingSchedules.id, id));

  await db.insert(auditLogs).values({
    actorType: "USER",
    actorId: guard.userId,
    action: "TEACHING_SCHEDULE_REMOVED",
    entityType: "teaching_schedules",
    entityId: id,
  });

  return NextResponse.json({ ok: true, id });
};
