import { getJpCount } from "./schedule-conflict";

export interface RealizationScheduleInput {
  scheduleId: string;
  teacherId: string;
  teacherName: string;
  classroomId: string;
  subjectId: string;
  dayOfWeek: number; // 1 = Senin .. 6 = Sabtu
  slotNumber: number;
  slotEnd?: number | null;
}

export interface RealizationSessionInput {
  sessionId: string;
  sessionDate: string; // YYYY-MM-DD
  conductorId: string;
  conductorName: string;
  classroomId: string;
  subjectId: string;
  sessionSlot: number;
}

export interface TeacherRealizationRow {
  teacherId: string;
  teacherName: string;
  weeklySlotsCount: number;
  weeklyJpCount: number;
  scheduledSessionsCount: number;
  confirmedScheduledCount: number;
  confirmedJpCount: number;
  unscheduledBeaconCount: number;
  totalConfirmedCount: number;
  realizationPct: number;
}

const getIsoWeekday = (year: number, month1To12: number, day: number): number => {
  const utcDay = new Date(Date.UTC(year, month1To12 - 1, day)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay; // 1 = Mon .. 7 = Sun
};

const getIsoWeekdayFromDateString = (isoDate: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return getIsoWeekday(year, month, day);
};

export const countWeekdayOccurrencesInMonth = (
  year: number,
  month1To12: number,
  dayOfWeek1To6: number,
  upToIsoDate?: string,
): number => {
  const daysInMonth = new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
  const monthStr = String(month1To12).padStart(2, "0");
  let count = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${monthStr}-${String(day).padStart(2, "0")}`;
    if (upToIsoDate && iso > upToIsoDate) break;
    if (getIsoWeekday(year, month1To12, day) === dayOfWeek1To6) {
      count++;
    }
  }

  return count;
};

export const computeTeachingRealization = (params: {
  year: number;
  month1To12: number;
  upToIsoDate?: string;
  schedules: RealizationScheduleInput[];
  subjectSessions: RealizationSessionInput[];
}): TeacherRealizationRow[] => {
  const { year, month1To12, upToIsoDate, schedules, subjectSessions } = params;

  const teacherMap = new Map<string, TeacherRealizationRow>();
  const scheduledJpByKey = new Map<string, number>();

  const ensureTeacher = (teacherId: string, teacherName: string): TeacherRealizationRow => {
    let row = teacherMap.get(teacherId);
    if (!row) {
      row = {
        teacherId,
        teacherName,
        weeklySlotsCount: 0,
        weeklyJpCount: 0,
        scheduledSessionsCount: 0,
        confirmedScheduledCount: 0,
        confirmedJpCount: 0,
        unscheduledBeaconCount: 0,
        totalConfirmedCount: 0,
        realizationPct: 0,
      };
      teacherMap.set(teacherId, row);
    }
    return row;
  };

  for (const sch of schedules) {
    const jpWeight = getJpCount(sch.slotNumber, sch.slotEnd);
    const row = ensureTeacher(sch.teacherId, sch.teacherName);
    row.weeklySlotsCount += 1;
    row.weeklyJpCount += jpWeight;
    row.scheduledSessionsCount += countWeekdayOccurrencesInMonth(
      year,
      month1To12,
      sch.dayOfWeek,
      upToIsoDate,
    );
    scheduledJpByKey.set(
      `${sch.teacherId}:${sch.dayOfWeek}:${sch.classroomId}:${sch.subjectId}:${sch.slotNumber}`,
      jpWeight,
    );
  }

  // Deduplicate multiple syncs for the same teacher/date/class/subject/slot
  const seenSessions = new Set<string>();
  for (const ses of subjectSessions) {
    const dedupKey = `${ses.conductorId}:${ses.sessionDate}:${ses.classroomId}:${ses.subjectId}:${ses.sessionSlot}`;
    if (seenSessions.has(dedupKey)) continue;
    seenSessions.add(dedupKey);

    const row = ensureTeacher(ses.conductorId, ses.conductorName);
    const weekday = getIsoWeekdayFromDateString(ses.sessionDate);
    const matchKey = weekday
      ? `${ses.conductorId}:${weekday}:${ses.classroomId}:${ses.subjectId}:${ses.sessionSlot}`
      : "";

    if (matchKey && scheduledJpByKey.has(matchKey)) {
      row.confirmedScheduledCount += 1;
      row.confirmedJpCount += scheduledJpByKey.get(matchKey) ?? 1;
    } else {
      row.unscheduledBeaconCount += 1;
      row.confirmedJpCount += 1;
    }
  }

  const rows = Array.from(teacherMap.values()).map((row) => {
    const totalConfirmedCount = row.confirmedScheduledCount + row.unscheduledBeaconCount;
    const realizationPct =
      row.scheduledSessionsCount > 0
        ? Math.min(100, Math.round((row.confirmedScheduledCount / row.scheduledSessionsCount) * 100))
        : totalConfirmedCount > 0
          ? 100
          : 0;

    return {
      ...row,
      totalConfirmedCount,
      realizationPct,
    };
  });

  rows.sort((a, b) => a.teacherName.localeCompare(b.teacherName));
  return rows;
};
