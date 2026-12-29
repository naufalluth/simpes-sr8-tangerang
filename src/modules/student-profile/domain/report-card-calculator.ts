export type GradeLetter = "A" | "B" | "C" | "D";

export const deriveGradeLetter = (numericScore: number): GradeLetter => {
  if (numericScore >= 88) return "A";
  if (numericScore >= 76) return "B";
  if (numericScore >= 65) return "C";
  return "D";
};

export const calculateAverageScore = (scores: number[]): number => {
  if (scores.length === 0) return 0;
  const total = scores.reduce((sum, score) => sum + score, 0);
  return Math.round((total / scores.length) * 100) / 100;
};
