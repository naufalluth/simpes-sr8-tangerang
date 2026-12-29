import crypto from "node:crypto";

export const generateOpaqueQrToken = (): string => {
  // 128-bit cryptographically random URL-safe opaque token (non-predictable)
  return crypto.randomBytes(16).toString("base64url");
};

export const formatStudentUniqueId = (
  enrollmentYear: number,
  sequenceNumber: number,
): string => {
  const paddedSeq = String(sequenceNumber).padStart(4, "0");
  return `SR8-${enrollmentYear}-${paddedSeq}`;
};
