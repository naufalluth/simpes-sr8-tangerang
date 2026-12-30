export const DAY_OF_WEEK_LABELS: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
};

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isValidTimeHHMM = (value: string): boolean => TIME_HHMM_REGEX.test(value);

export const isValidTimeRange = (startTime: string, endTime: string): boolean =>
  isValidTimeHHMM(startTime) && isValidTimeHHMM(endTime) && endTime > startTime;

/**
 * Formats a lesson block JP range label: e.g. (1, 3) -> "JP 1–3", (2, 2) -> "JP 2", (4, null) -> "JP 4".
 */
export const formatJpRangeLabel = (
  slotNumber: number,
  slotEnd?: number | null,
): string => {
  if (slotEnd && slotEnd > slotNumber) {
    return `JP ${slotNumber}–${slotEnd}`;
  }
  return `JP ${slotNumber}`;
};

/**
 * Computes how many JP (Jam Pelajaran) a schedule block spans.
 */
export const getJpCount = (
  slotNumber: number,
  slotEnd?: number | null,
): number => {
  if (slotEnd && slotEnd >= slotNumber) {
    return slotEnd - slotNumber + 1;
  }
  return 1;
};

/**
 * Half-open interval overlap check: [startA, endA) vs [startB, endB).
 * Adjacent slots (e.g. 07:30-09:00 and 09:00-10:30) do NOT overlap.
 */
export const timesOverlap = (
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean => startA < endB && endA > startB;

export interface ScheduleSlotComparable {
  id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  teacherId: string;
  teacherName: string;
  classroomId: string;
  className: string;
  subjectName: string;
}

export type ScheduleConflictResult =
  | {
      conflict: true;
      kind: "TEACHER_CONFLICT" | "CLASSROOM_CONFLICT";
      message: string;
      conflictingId?: string;
    }
  | { conflict: false };

export const detectScheduleConflict = (
  candidate: ScheduleSlotComparable,
  existing: ScheduleSlotComparable[],
): ScheduleConflictResult => {
  for (const slot of existing) {
    if (candidate.id && slot.id && candidate.id === slot.id) continue;
    if (slot.dayOfWeek !== candidate.dayOfWeek) continue;
    if (!timesOverlap(candidate.startTime, candidate.endTime, slot.startTime, slot.endTime)) {
      continue;
    }

    const dayLabel = DAY_OF_WEEK_LABELS[candidate.dayOfWeek] ?? `Hari ${candidate.dayOfWeek}`;

    if (slot.teacherId === candidate.teacherId) {
      return {
        conflict: true,
        kind: "TEACHER_CONFLICT",
        conflictingId: slot.id,
        message: `Bentrok jadwal guru: ${candidate.teacherName} sudah mengajar ${slot.subjectName} di Kelas ${slot.className} pada ${dayLabel} (${slot.startTime}–${slot.endTime}).`,
      };
    }

    if (slot.classroomId === candidate.classroomId) {
      return {
        conflict: true,
        kind: "CLASSROOM_CONFLICT",
        conflictingId: slot.id,
        message: `Bentrok jadwal kelas: Kelas ${candidate.className} sudah diisi ${slot.subjectName} oleh ${slot.teacherName} pada ${dayLabel} (${slot.startTime}–${slot.endTime}).`,
      };
    }
  }

  return { conflict: false };
};

const WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export interface JakartaNowParts {
  isoDate: string;
  dayOfWeek: number; // 1 = Senin .. 7 = Minggu
  timeHHMM: string;
  displayLabel: string;
}

export const formatWibTime = (date: Date): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const normalizedHour = hour === "24" ? "00" : hour;
  return `${normalizedHour}:${minute} WIB`;
};

export const getJakartaNowParts = (now: Date = new Date()): JakartaNowParts => {
  const dtf = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = dtf.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  const weekdayShort = get("weekday");
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const rawHour = get("hour");
  const hour = rawHour === "24" ? "00" : rawHour;
  const minute = get("minute");

  const dayOfWeek = WEEKDAY_MAP[weekdayShort] ?? 1;
  const isoDate = `${year}-${month}-${day}`;
  const timeHHMM = `${hour}:${minute}`;

  const idDateLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(now);

  return {
    isoDate,
    dayOfWeek,
    timeHHMM,
    displayLabel: `${idDateLabel} • ${timeHHMM} WIB`,
  };
};
