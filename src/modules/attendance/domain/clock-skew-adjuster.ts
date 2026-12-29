export type SessionSyncStatus = "SYNCED" | "PENDING_ADMIN_APPROVAL";

export const computeClockSkewSeconds = (
  serverNow: Date,
  clientSubmittedAt: Date,
): number => {
  return Math.round((serverNow.getTime() - clientSubmittedAt.getTime()) / 1000);
};

export const adjustScannedTimestamp = (
  clientScannedAt: Date,
  clockSkewSeconds: number,
): Date => {
  return new Date(clientScannedAt.getTime() + clockSkewSeconds * 1000);
};

export const evaluateSyncWindow = (
  sessionDate: string, // YYYY-MM-DD
  serverNow: Date,
  syncWindowHours: number,
): SessionSyncStatus => {
  const sessionEndOfDay = new Date(`${sessionDate}T23:59:59.999Z`);
  const elapsedHours =
    (serverNow.getTime() - sessionEndOfDay.getTime()) / (1000 * 60 * 60);

  if (elapsedHours > syncWindowHours) {
    return "PENDING_ADMIN_APPROVAL";
  }

  return "SYNCED";
};
