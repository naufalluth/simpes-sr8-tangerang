export type AttendanceSessionType = "DAILY_IN" | "DAILY_OUT" | "SUBJECT";

export interface DedupScopeInput {
  sessionType: AttendanceSessionType;
  subjectId?: string | null;
  sessionSlot?: number;
}

export const buildDedupScopeKey = (input: DedupScopeInput): string => {
  if (input.sessionType === "SUBJECT") {
    if (!input.subjectId) {
      throw new Error("subjectId is required for SUBJECT sessions");
    }
    const slot = input.sessionSlot ?? 1;
    return `SUBJECT:${input.subjectId}:${slot}`;
  }

  return input.sessionType;
};
