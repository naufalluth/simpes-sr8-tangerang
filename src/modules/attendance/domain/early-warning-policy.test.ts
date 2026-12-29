import { describe, expect, it } from "vitest";
import { evaluateAttendanceRisk } from "./early-warning-policy";

describe("Early Warning Attendance Risk Policy", () => {
  it("classifies HIGH, MEDIUM, and NORMAL risk thresholds accurately", () => {
    expect(evaluateAttendanceRisk(3, 0).level).toBe("HIGH");
    expect(evaluateAttendanceRisk(0, 5).level).toBe("HIGH");
    expect(evaluateAttendanceRisk(2, 1).level).toBe("MEDIUM");
    expect(evaluateAttendanceRisk(0, 3).level).toBe("MEDIUM");
    expect(evaluateAttendanceRisk(1, 2).level).toBe("NORMAL");
  });
});
