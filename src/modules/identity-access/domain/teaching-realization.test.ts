import { describe, expect, it } from "vitest";
import {
  computeTeachingRealization,
  countWeekdayOccurrencesInMonth,
} from "./teaching-realization";

describe("teaching-realization domain helpers", () => {
  it("counts weekday occurrences accurately in a full month and with upToIsoDate cap", () => {
    // December 2026 starts on Tuesday (1 Dec 2026 = Tue).
    // Tuesdays: 1, 8, 15, 22, 29 -> 5 times
    expect(countWeekdayOccurrencesInMonth(2026, 12, 2)).toBe(5);
    // Up to 2026-12-15 -> 1, 8, 15 -> 3 times
    expect(countWeekdayOccurrencesInMonth(2026, 12, 2, "2026-12-15")).toBe(3);
  });

  it("computes realization with scheduled confirmation, duplicate dedup, and substitute beacon", () => {
    const rows = computeTeachingRealization({
      year: 2026,
      month1To12: 12,
      upToIsoDate: "2026-12-15", // 3 Tuesdays: 1, 8, 15
      schedules: [
        {
          scheduleId: "sch-1",
          teacherId: "t-1",
          teacherName: "Budi Santoso",
          classroomId: "cls-7a",
          subjectId: "sub-mtk",
          dayOfWeek: 2, // Tuesday
          slotNumber: 1,
        },
      ],
      subjectSessions: [
        // Confirmed scheduled session on 2026-12-01 (Tuesday)
        {
          sessionId: "ses-1",
          sessionDate: "2026-12-01",
          conductorId: "t-1",
          conductorName: "Budi Santoso",
          classroomId: "cls-7a",
          subjectId: "sub-mtk",
          sessionSlot: 1,
        },
        // Duplicate sync for same teacher/date/class/subject/slot -> should be deduped
        {
          sessionId: "ses-1-dup",
          sessionDate: "2026-12-01",
          conductorId: "t-1",
          conductorName: "Budi Santoso",
          classroomId: "cls-7a",
          subjectId: "sub-mtk",
          sessionSlot: 1,
        },
        // Unscheduled / substitute beacon by Budi on Wednesday
        {
          sessionId: "ses-2",
          sessionDate: "2026-12-02",
          conductorId: "t-1",
          conductorName: "Budi Santoso",
          classroomId: "cls-7b",
          subjectId: "sub-mtk",
          sessionSlot: 2,
        },
        // Substitute teacher with 0 scheduled slots
        {
          sessionId: "ses-3",
          sessionDate: "2026-12-03",
          conductorId: "t-2",
          conductorName: "Andi Wijaya",
          classroomId: "cls-8a",
          subjectId: "sub-ipa",
          sessionSlot: 3,
        },
      ],
    });

    expect(rows).toHaveLength(2);
    expect(rows[0].teacherName).toBe("Andi Wijaya");
    expect(rows[0].scheduledSessionsCount).toBe(0);
    expect(rows[0].unscheduledBeaconCount).toBe(1);
    expect(rows[0].realizationPct).toBe(100);

    expect(rows[1].teacherName).toBe("Budi Santoso");
    expect(rows[1].weeklySlotsCount).toBe(1);
    expect(rows[1].weeklyJpCount).toBe(1);
    expect(rows[1].scheduledSessionsCount).toBe(3);
    expect(rows[1].confirmedScheduledCount).toBe(1);
    expect(rows[1].confirmedJpCount).toBe(2);
    expect(rows[1].unscheduledBeaconCount).toBe(1);
    expect(rows[1].totalConfirmedCount).toBe(2);
    expect(rows[1].realizationPct).toBe(33);
  });

  it("counts a multi-period JP block (1-3) as 1 session and 3 JP", () => {
    const rows = computeTeachingRealization({
      year: 2026,
      month1To12: 12,
      upToIsoDate: "2026-12-15",
      schedules: [
        {
          scheduleId: "sch-block",
          teacherId: "t-bio",
          teacherName: "Dewi Lestari",
          classroomId: "cls-10-1",
          subjectId: "sub-bio",
          dayOfWeek: 2, // Tuesday
          slotNumber: 1,
          slotEnd: 3,
        },
      ],
      subjectSessions: [
        {
          sessionId: "ses-bio-1",
          sessionDate: "2026-12-01",
          conductorId: "t-bio",
          conductorName: "Dewi Lestari",
          classroomId: "cls-10-1",
          subjectId: "sub-bio",
          sessionSlot: 1,
        },
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].weeklySlotsCount).toBe(1);
    expect(rows[0].weeklyJpCount).toBe(3);
    expect(rows[0].confirmedScheduledCount).toBe(1);
    expect(rows[0].confirmedJpCount).toBe(3);
  });
});
