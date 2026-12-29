import { describe, expect, it } from "vitest";
import { projectProfileForParent } from "./parent-profile-projection";

describe("ParentProfileProjectionPolicy", () => {
  it("strips INTERNAL_AUTHORITY, LEADERSHIP_ONLY notes and DRAFT report cards", () => {
    const projected = projectProfileForParent({
      id: "stu-1",
      studentUniqueId: "SR8-2026-0001",
      fullName: "Ahmad Fauzi",
      className: "VII-A",
      careGroupCode: "A-01",
      status: "ACTIVE",
      attendanceRatePct: 96,
      attendanceLogs: [],
      achievements: [],
      reportCard: {
        status: "DRAFT",
        averageScore: "87.4",
        homeroomNotes: "Belum final",
        scores: [{ subject: "Matematika", score: "89", description: null }],
      },
      developmentNotes: [
        {
          id: "n1",
          category: "BK_RECOMMENDATION",
          visibility: "INTERNAL_AUTHORITY",
          title: "Internal BK",
          content: "Hanya untuk staf",
          followUpStatus: "OPEN",
        },
        {
          id: "n2",
          category: "DISCIPLINE",
          visibility: "LEADERSHIP_ONLY",
          title: "Pimpinan saja",
          content: "Terbatas pimpinan",
          followUpStatus: "MONITORING",
        },
        {
          id: "n3",
          category: "CARE_DORM",
          visibility: "PARENT_VISIBLE",
          title: "Apresiasi Kemandirian",
          content: "Rutin membantu piket pagi",
          followUpStatus: "RESOLVED",
        },
      ],
    });

    expect(projected.reportCard).toBeNull();
    expect(projected.publicNotes).toHaveLength(1);
    expect(projected.publicNotes[0].id).toBe("n3");
  });
});
