import { describe, expect, it } from "vitest";
import {
  calculateAverageScore,
  deriveGradeLetter,
} from "./report-card-calculator";

describe("report-card-calculator", () => {
  it("derives grade letter at exact boundaries", () => {
    expect(deriveGradeLetter(100)).toBe("A");
    expect(deriveGradeLetter(88)).toBe("A");
    expect(deriveGradeLetter(87.9)).toBe("B");
    expect(deriveGradeLetter(76)).toBe("B");
    expect(deriveGradeLetter(75.5)).toBe("C");
    expect(deriveGradeLetter(65)).toBe("C");
    expect(deriveGradeLetter(64.9)).toBe("D");
    expect(deriveGradeLetter(0)).toBe("D");
  });

  it("calculates rounded average score and handles empty input", () => {
    expect(calculateAverageScore([])).toBe(0);
    expect(calculateAverageScore([90, 80, 85])).toBe(85);
    expect(calculateAverageScore([88, 89, 90])).toBe(89);
    expect(calculateAverageScore([80, 81, 82, 84])).toBe(81.75);
    expect(calculateAverageScore([85, 86, 86])).toBe(85.67);
  });
});
