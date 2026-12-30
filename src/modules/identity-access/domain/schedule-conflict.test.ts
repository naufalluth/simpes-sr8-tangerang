import {
  describe,
  expect,
  it,
} from "vitest";
import {
  detectScheduleConflict,
  formatJpRangeLabel,
  formatWibTime,
  getJakartaNowParts,
  getJpCount,
  isValidTimeHHMM,
  isValidTimeRange,
  timesOverlap,
  type ScheduleSlotComparable,
} from "./schedule-conflict";

const baseSlot: ScheduleSlotComparable = {
  id: "slot-1",
  dayOfWeek: 1,
  startTime: "07:30",
  endTime: "09:00",
  teacherId: "teacher-a",
  teacherName: "Budi Santoso",
  classroomId: "class-7a",
  className: "VII-A",
  subjectName: "Matematika",
};

describe("schedule-conflict domain helpers", () => {
  it("validates HH:MM strings and time ranges", () => {
    expect(isValidTimeHHMM("07:30")).toBe(true);
    expect(isValidTimeHHMM("23:59")).toBe(true);
    expect(isValidTimeHHMM("24:00")).toBe(false);
    expect(isValidTimeHHMM("7:30")).toBe(false);

    expect(isValidTimeRange("07:30", "09:00")).toBe(true);
    expect(isValidTimeRange("09:00", "09:00")).toBe(false);
    expect(isValidTimeRange("10:00", "09:00")).toBe(false);
  });

  it("treats adjacent intervals as non-overlapping", () => {
    expect(timesOverlap("07:30", "09:00", "09:00", "10:30")).toBe(false);
    expect(timesOverlap("07:30", "09:00", "08:59", "10:30")).toBe(true);
  });

  it("detects teacher conflict on overlapping slots on the same day", () => {
    const result = detectScheduleConflict(
      {
        dayOfWeek: 1,
        startTime: "08:30",
        endTime: "10:00",
        teacherId: "teacher-a",
        teacherName: "Budi Santoso",
        classroomId: "class-7b",
        className: "VII-B",
        subjectName: "IPA",
      },
      [baseSlot],
    );

    expect(result.conflict).toBe(true);
    if (result.conflict) {
      expect(result.kind).toBe("TEACHER_CONFLICT");
      expect(result.message).toContain("Budi Santoso");
      expect(result.message).toContain("VII-A");
    }
  });

  it("detects classroom conflict on overlapping slots with different teachers", () => {
    const result = detectScheduleConflict(
      {
        dayOfWeek: 1,
        startTime: "08:00",
        endTime: "09:30",
        teacherId: "teacher-b",
        teacherName: "Siti Aminah",
        classroomId: "class-7a",
        className: "VII-A",
        subjectName: "Bahasa Indonesia",
      },
      [baseSlot],
    );

    expect(result.conflict).toBe(true);
    if (result.conflict) {
      expect(result.kind).toBe("CLASSROOM_CONFLICT");
      expect(result.message).toContain("VII-A");
      expect(result.message).toContain("Budi Santoso");
    }
  });

  it("allows different day or adjacent non-overlapping slot", () => {
    expect(
      detectScheduleConflict(
        {
          ...baseSlot,
          id: "slot-2",
          dayOfWeek: 2,
        },
        [baseSlot],
      ),
    ).toEqual({ conflict: false });

    expect(
      detectScheduleConflict(
        {
          ...baseSlot,
          id: "slot-3",
          startTime: "09:00",
          endTime: "10:30",
        },
        [baseSlot],
      ),
    ).toEqual({ conflict: false });
  });

  it("converts UTC timestamp accurately to Asia/Jakarta (WIB)", () => {
    // 2026-12-29T09:39:00Z === Selasa, 29 Des 2026 16:39 WIB
    const utcDate = new Date("2026-12-29T09:39:00.000Z");
    const jakarta = getJakartaNowParts(utcDate);

    expect(jakarta.isoDate).toBe("2026-12-29");
    expect(jakarta.dayOfWeek).toBe(2); // Tuesday
    expect(jakarta.timeHHMM).toBe("16:39");
    expect(jakarta.displayLabel).toContain("16:39 WIB");
    expect(formatWibTime(utcDate)).toBe("16:39 WIB");
  });

  it("formats JP range labels and computes JP counts accurately", () => {
    expect(formatJpRangeLabel(1, 3)).toBe("JP 1–3");
    expect(formatJpRangeLabel(2, 2)).toBe("JP 2");
    expect(formatJpRangeLabel(4, null)).toBe("JP 4");
    expect(formatJpRangeLabel(5, 2)).toBe("JP 5");

    expect(getJpCount(1, 3)).toBe(3);
    expect(getJpCount(2, null)).toBe(1);
    expect(getJpCount(5, 2)).toBe(1);
    expect(getJpCount(3, 3)).toBe(1);
  });
});
