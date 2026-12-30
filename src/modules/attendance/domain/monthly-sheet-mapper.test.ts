import { describe, expect, it } from "vitest";
import {
  formatIndonesianMonthLabel,
  mapStatusToSheetCode,
  pickHigherPriorityCode,
} from "./monthly-sheet-mapper";

describe("monthly-sheet-mapper", () => {
  it("maps attendance statuses to compact single-letter SR 8 sheet codes", () => {
    expect(mapStatusToSheetCode("PRESENT")).toBe("H");
    expect(mapStatusToSheetCode("LATE")).toBe("T");
    expect(mapStatusToSheetCode("SICK")).toBe("S");
    expect(mapStatusToSheetCode("EXCUSED")).toBe("I");
    expect(mapStatusToSheetCode("DISPENSATION")).toBe("D");
    expect(mapStatusToSheetCode("ABSENT")).toBe("A");
    expect(mapStatusToSheetCode("UNKNOWN")).toBe("");
  });

  it("picks highest-priority code when multiple sessions occur on the same day", () => {
    expect(pickHigherPriorityCode("H", "T")).toBe("T");
    expect(pickHigherPriorityCode("T", "A")).toBe("A");
    expect(pickHigherPriorityCode("A", "H")).toBe("A");
    expect(pickHigherPriorityCode("I", "S")).toBe("S");
    expect(pickHigherPriorityCode("", "H")).toBe("H");
  });

  it("formats YYYY-MM into Indonesian month label", () => {
    expect(formatIndonesianMonthLabel("2026-12")).toBe("Desember 2026");
    expect(formatIndonesianMonthLabel("2027-01")).toBe("Januari 2027");
  });
});
