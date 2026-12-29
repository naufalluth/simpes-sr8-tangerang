export type AttendanceSessionType =
  | "DAILY_IN"
  | "DAILY_OUT"
  | "SUBJECT"
  | "CARE_SHIFT";

export interface DedupScopeInput {
  sessionType: AttendanceSessionType;
  shiftCode?: string | null;
  subjectId?: string | null;
  sessionSlot?: number;
}

export const buildDedupScopeKey = (input: DedupScopeInput): string => {
  if (input.sessionType === "CARE_SHIFT") {
    if (!input.shiftCode) {
      throw new Error("shiftCode is required for CARE_SHIFT sessions");
    }
    return `CARE_SHIFT:${input.shiftCode}`;
  }

  if (input.sessionType === "SUBJECT") {
    if (!input.subjectId) {
      throw new Error("subjectId is required for SUBJECT sessions");
    }
    const slot = input.sessionSlot ?? 1;
    return `SUBJECT:${input.subjectId}:${slot}`;
  }

  return input.sessionType;
};
