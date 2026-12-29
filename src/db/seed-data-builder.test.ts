import { describe, expect, it } from "vitest";
import { buildSr8SeedDataset } from "./seed-data-builder";

describe("SR 8 Seed Dataset Builder (Teacher-Only)", () => {
  it("generates exact teacher-only scale: 1 Admin, 18 teachers, 8 classrooms, 200 students", () => {
    const data = buildSr8SeedDataset();

    expect(data.classrooms).toHaveLength(8);
    expect(data.teacherIds).toHaveLength(18);
    expect(data.staffUsers).toHaveLength(19); // 1 Admin + 18 Guru
    expect(data.students).toHaveLength(200);

    // Every classroom has exactly 25 students
    const byClass = new Map<string, number>();
    for (const stu of data.students) {
      byClass.set(stu.classroomId, (byClass.get(stu.classroomId) ?? 0) + 1);
      expect(stu.careGroupId).toBeNull();
    }
    expect(Array.from(byClass.values())).toEqual(Array(8).fill(25));

    // All 200 student_unique_id and qr_token are unique & qr_token != student_unique_id
    expect(data.students[0].studentUniqueId).toBe("SR8-2026-0001");
    expect(data.students[199].studentUniqueId).toBe("SR8-2026-0200");
    const qrTokens = new Set(data.students.map((s) => s.qrToken));
    expect(qrTokens.size).toBe(200);
    expect(data.students.every((s) => s.qrToken !== s.studentUniqueId)).toBe(true);
  });
});
