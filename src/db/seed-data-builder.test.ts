import { describe, expect, it } from "vitest";
import { buildSr8SeedDataset } from "./seed-data-builder";

describe("SR 8 Seed Dataset Builder", () => {
  it("generates exact SR 8 operational scale: 8 classrooms, 25 care groups (3 shifts), 18 teachers, 60 wali asuh, 200 students", () => {
    const data = buildSr8SeedDataset();

    expect(data.classrooms).toHaveLength(8);
    expect(data.careGroups).toHaveLength(25);
    expect(data.teacherIds).toHaveLength(18);
    expect(data.waliAsuhIds).toHaveLength(60);
    expect(data.shiftAssignments).toHaveLength(75); // 25 care groups * 3 shifts
    expect(data.students).toHaveLength(200);

    // Every Wali Asuh (all 60) has at least 1 active shift assignment
    const assignedWaliAsuh = new Set(data.shiftAssignments.map((s) => s.userId));
    expect(assignedWaliAsuh.size).toBe(60);

    // Every classroom has exactly 25 students
    const byClass = new Map<string, number>();
    const byGroup = new Map<string, number>();
    for (const stu of data.students) {
      byClass.set(stu.classroomId, (byClass.get(stu.classroomId) ?? 0) + 1);
      byGroup.set(stu.careGroupId, (byGroup.get(stu.careGroupId) ?? 0) + 1);
    }
    expect(Array.from(byClass.values())).toEqual(Array(8).fill(25));
    expect(Array.from(byGroup.values())).toEqual(Array(25).fill(8));

    // All 200 student_unique_id and qr_token are unique & qr_token != student_unique_id
    expect(data.students[0].studentUniqueId).toBe("SR8-2026-0001");
    expect(data.students[199].studentUniqueId).toBe("SR8-2026-0200");
    const qrTokens = new Set(data.students.map((s) => s.qrToken));
    expect(qrTokens.size).toBe(200);
    expect(data.students.every((s) => s.qrToken !== s.studentUniqueId)).toBe(true);
  });
});
