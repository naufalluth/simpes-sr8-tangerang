import { describe, expect, it } from "vitest";
import {
  resolveLiveTeachingBeacons,
  type TodayScheduleInput,
  type TodaySubjectSessionInput,
} from "./live-teaching-beacon";

const scheduleSlot1: TodayScheduleInput = {
  scheduleId: "sch-1",
  assignmentId: "asg-1",
  teacherId: "t-1",
  teacherName: "Budi Santoso",
  classroomId: "cls-7a",
  className: "VII-A",
  subjectId: "sub-mtk",
  subjectCode: "MTK",
  subjectName: "Matematika",
  dayOfWeek: 2,
  slotNumber: 1,
  startTime: "07:30",
  endTime: "09:00",
  roomName: "Ruang VII-A",
};

const scheduleSlot2: TodayScheduleInput = {
  scheduleId: "sch-2",
  assignmentId: "asg-2",
  teacherId: "t-2",
  teacherName: "Siti Aminah",
  classroomId: "cls-7b",
  className: "VII-B",
  subjectId: "sub-ipa",
  subjectCode: "IPA",
  subjectName: "IPA",
  dayOfWeek: 2,
  slotNumber: 2,
  startTime: "09:00",
  endTime: "10:30",
  roomName: "Lab IPA",
};

describe("resolveLiveTeachingBeacons", () => {
  it("marks active scheduled slot without attendance session as SCHEDULED_PENDING", () => {
    const now = new Date("2026-12-29T01:00:00.000Z"); // 08:00 WIB
    const result = resolveLiveTeachingBeacons({
      now,
      currentTimeHHMM: "08:00",
      schedulesToday: [scheduleSlot1, scheduleSlot2],
      subjectSessionsToday: [],
    });

    expect(result.activeClasses).toHaveLength(1);
    expect(result.activeClasses[0].beaconStatus).toBe("SCHEDULED_PENDING");
    expect(result.activeClasses[0].className).toBe("VII-A");
    expect(result.nextUpcomingSlot?.className).toBe("VII-B");
  });

  it("upgrades scheduled slot to ACTIVE_BEACON when matching attendance session is synced", () => {
    const now = new Date("2026-12-29T01:15:00.000Z"); // 08:15 WIB
    const session: TodaySubjectSessionInput = {
      sessionId: "ses-1",
      conductorId: "t-1",
      conductorName: "Budi Santoso",
      classroomId: "cls-7a",
      className: "VII-A",
      subjectId: "sub-mtk",
      subjectCode: "MTK",
      subjectName: "Matematika",
      sessionSlot: 1,
      startedAt: new Date("2026-12-29T00:35:00.000Z"),
      serverSyncedAt: new Date("2026-12-29T00:42:00.000Z"), // 07:42 WIB
      recordedCount: 25,
      presentCount: 24,
    };

    const result = resolveLiveTeachingBeacons({
      now,
      currentTimeHHMM: "08:15",
      schedulesToday: [scheduleSlot1, scheduleSlot2],
      subjectSessionsToday: [session],
    });

    expect(result.activeClasses).toHaveLength(1);
    expect(result.activeClasses[0].beaconStatus).toBe("ACTIVE_BEACON");
    expect(result.activeClasses[0].beaconAtWib).toBe("07:42 WIB");
    expect(result.activeClasses[0].presentStudentsCount).toBe(24);
    expect(result.activeClasses[0].recordedStudentsCount).toBe(25);
  });

  it("includes unscheduled recent attendance beacon within 90m and ignores expired ones", () => {
    const now = new Date("2026-12-29T04:00:00.000Z"); // 11:00 WIB (past both slots)
    const recentSession: TodaySubjectSessionInput = {
      sessionId: "ses-recent",
      conductorId: "t-3",
      conductorName: "Andi Wijaya",
      classroomId: "cls-8a",
      className: "VIII-A",
      subjectId: "sub-bind",
      subjectCode: "BIND",
      subjectName: "Bahasa Indonesia",
      sessionSlot: 3,
      startedAt: new Date("2026-12-29T03:30:00.000Z"),
      serverSyncedAt: new Date("2026-12-29T03:40:00.000Z"), // 20 mins ago
      recordedCount: 22,
      presentCount: 22,
    };
    const expiredSession: TodaySubjectSessionInput = {
      ...recentSession,
      sessionId: "ses-expired",
      className: "IX-A",
      serverSyncedAt: new Date("2026-12-29T02:00:00.000Z"), // 120 mins ago
    };

    const result = resolveLiveTeachingBeacons({
      now,
      currentTimeHHMM: "11:00",
      schedulesToday: [scheduleSlot1, scheduleSlot2],
      subjectSessionsToday: [recentSession, expiredSession],
    });

    expect(result.activeClasses).toHaveLength(1);
    expect(result.activeClasses[0].beaconStatus).toBe("UNSCHEDULED_BEACON");
    expect(result.activeClasses[0].className).toBe("VIII-A");
    expect(result.nextUpcomingSlot).toBeNull();
  });

  it("formats multi-period JP block label on active scheduled slot", () => {
    const now = new Date("2026-12-29T01:30:00.000Z"); // 08:30 WIB
    const blockSchedule: TodayScheduleInput = {
      ...scheduleSlot1,
      slotNumber: 1,
      slotEnd: 3,
      startTime: "07:30",
      endTime: "09:45",
    };

    const result = resolveLiveTeachingBeacons({
      now,
      currentTimeHHMM: "08:30",
      schedulesToday: [blockSchedule],
      subjectSessionsToday: [],
    });

    expect(result.activeClasses).toHaveLength(1);
    expect(result.activeClasses[0].timeRangeLabel).toBe("JP 1–3 (07:30–09:45)");
    expect(result.activeClasses[0].slotEnd).toBe(3);
  });
});
