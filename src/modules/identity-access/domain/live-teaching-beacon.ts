import { formatJpRangeLabel, formatWibTime } from "./schedule-conflict";

export type LiveBeaconStatus =
  | "ACTIVE_BEACON"
  | "UNSCHEDULED_BEACON"
  | "SCHEDULED_PENDING";

export interface TodayScheduleInput {
  scheduleId: string;
  assignmentId: string;
  teacherId: string;
  teacherName: string;
  classroomId: string;
  className: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  dayOfWeek: number;
  slotNumber: number;
  slotEnd?: number | null;
  startTime: string;
  endTime: string;
  roomName: string | null;
}

export interface TodaySubjectSessionInput {
  sessionId: string;
  conductorId: string;
  conductorName: string;
  classroomId: string;
  className: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  sessionSlot: number;
  startedAt: Date;
  serverSyncedAt: Date;
  recordedCount: number;
  presentCount: number;
}

export interface LiveTeachingItem {
  key: string;
  scheduleId: string | null;
  teacherId: string;
  teacherName: string;
  classroomId: string;
  className: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  slotNumber: number;
  slotEnd?: number | null;
  startTime: string | null;
  endTime: string | null;
  timeRangeLabel: string;
  roomName: string | null;
  beaconStatus: LiveBeaconStatus;
  beaconAtWib: string | null;
  recordedStudentsCount: number;
  presentStudentsCount: number;
}

export interface NextUpcomingSlot {
  teacherName: string;
  className: string;
  subjectCode: string;
  subjectName: string;
  slotNumber: number;
  slotEnd?: number | null;
  startTime: string;
  endTime: string;
  roomName: string | null;
}

const STATUS_SORT_PRIORITY: Record<LiveBeaconStatus, number> = {
  ACTIVE_BEACON: 0,
  UNSCHEDULED_BEACON: 1,
  SCHEDULED_PENDING: 2,
};

export const resolveLiveTeachingBeacons = (params: {
  now: Date;
  currentTimeHHMM: string;
  schedulesToday: TodayScheduleInput[];
  subjectSessionsToday: TodaySubjectSessionInput[];
  unscheduledWindowMinutes?: number;
}): {
  activeClasses: LiveTeachingItem[];
  nextUpcomingSlot: NextUpcomingSlot | null;
} => {
  const {
    now,
    currentTimeHHMM,
    schedulesToday,
    subjectSessionsToday,
    unscheduledWindowMinutes = 90,
  } = params;

  const consumedSessionIds = new Set<string>();
  const activeClasses: LiveTeachingItem[] = [];

  // 1. Evaluate currently active scheduled slots
  for (const schedule of schedulesToday) {
    const isNow =
      schedule.startTime <= currentTimeHHMM && currentTimeHHMM < schedule.endTime;
    if (!isNow) continue;

    // Prefer latest synced attendance session matching (classroomId, subjectId, sessionSlot)
    const matchingSessions = subjectSessionsToday
      .filter(
        (ses) =>
          ses.classroomId === schedule.classroomId &&
          ses.subjectId === schedule.subjectId &&
          ses.sessionSlot === schedule.slotNumber,
      )
      .sort((a, b) => b.serverSyncedAt.getTime() - a.serverSyncedAt.getTime());

    const latestMatch = matchingSessions[0];
    if (latestMatch) {
      for (const ses of matchingSessions) {
        consumedSessionIds.add(ses.sessionId);
      }

      activeClasses.push({
        key: `sch:${schedule.scheduleId}`,
        scheduleId: schedule.scheduleId,
        teacherId: schedule.teacherId,
        teacherName: schedule.teacherName,
        classroomId: schedule.classroomId,
        className: schedule.className,
        subjectId: schedule.subjectId,
        subjectCode: schedule.subjectCode,
        subjectName: schedule.subjectName,
        slotNumber: schedule.slotNumber,
        slotEnd: schedule.slotEnd ?? null,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        timeRangeLabel: `${formatJpRangeLabel(schedule.slotNumber, schedule.slotEnd)} (${schedule.startTime}–${schedule.endTime})`,
        roomName: schedule.roomName,
        beaconStatus: "ACTIVE_BEACON",
        beaconAtWib: formatWibTime(latestMatch.serverSyncedAt),
        recordedStudentsCount: latestMatch.recordedCount,
        presentStudentsCount: latestMatch.presentCount,
      });
    } else {
      activeClasses.push({
        key: `sch:${schedule.scheduleId}`,
        scheduleId: schedule.scheduleId,
        teacherId: schedule.teacherId,
        teacherName: schedule.teacherName,
        classroomId: schedule.classroomId,
        className: schedule.className,
        subjectId: schedule.subjectId,
        subjectCode: schedule.subjectCode,
        subjectName: schedule.subjectName,
        slotNumber: schedule.slotNumber,
        slotEnd: schedule.slotEnd ?? null,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        timeRangeLabel: `${formatJpRangeLabel(schedule.slotNumber, schedule.slotEnd)} (${schedule.startTime}–${schedule.endTime})`,
        roomName: schedule.roomName,
        beaconStatus: "SCHEDULED_PENDING",
        beaconAtWib: null,
        recordedStudentsCount: 0,
        presentStudentsCount: 0,
      });
    }
  }

  // 2. Include unscheduled / substitute SUBJECT beacons synced recently
  const windowMs = unscheduledWindowMinutes * 60_000;
  const maxFutureSkewMs = 5 * 60_000;

  for (const ses of subjectSessionsToday) {
    if (consumedSessionIds.has(ses.sessionId)) continue;
    const ageMs = now.getTime() - ses.serverSyncedAt.getTime();
    if (ageMs > windowMs || ageMs < -maxFutureSkewMs) continue;

    const wib = formatWibTime(ses.serverSyncedAt);
    activeClasses.push({
      key: `ses:${ses.sessionId}`,
      scheduleId: null,
      teacherId: ses.conductorId,
      teacherName: ses.conductorName,
      classroomId: ses.classroomId,
      className: ses.className,
      subjectId: ses.subjectId,
      subjectCode: ses.subjectCode,
      subjectName: ses.subjectName,
      slotNumber: ses.sessionSlot,
      slotEnd: null,
      startTime: null,
      endTime: null,
      timeRangeLabel: `JP ${ses.sessionSlot} • Absen ${wib}`,
      roomName: null,
      beaconStatus: "UNSCHEDULED_BEACON",
      beaconAtWib: wib,
      recordedStudentsCount: ses.recordedCount,
      presentStudentsCount: ses.presentCount,
    });
  }

  activeClasses.sort((a, b) => {
    const prioDiff =
      STATUS_SORT_PRIORITY[a.beaconStatus] - STATUS_SORT_PRIORITY[b.beaconStatus];
    if (prioDiff !== 0) return prioDiff;
    return a.className.localeCompare(b.className);
  });

  // 3. Determine nearest upcoming slot today
  const upcoming = schedulesToday
    .filter((s) => s.startTime > currentTimeHHMM)
    .sort((a, b) => {
      const tDiff = a.startTime.localeCompare(b.startTime);
      return tDiff !== 0 ? tDiff : a.className.localeCompare(b.className);
    });

  const nextUpcomingSlot: NextUpcomingSlot | null = upcoming[0]
    ? {
        teacherName: upcoming[0].teacherName,
        className: upcoming[0].className,
        subjectCode: upcoming[0].subjectCode,
        subjectName: upcoming[0].subjectName,
        slotNumber: upcoming[0].slotNumber,
        slotEnd: upcoming[0].slotEnd ?? null,
        startTime: upcoming[0].startTime,
        endTime: upcoming[0].endTime,
        roomName: upcoming[0].roomName,
      }
    : null;

  return { activeClasses, nextUpcomingSlot };
};
