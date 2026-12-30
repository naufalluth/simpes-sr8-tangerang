export type SheetDayCode = "" | "H" | "T" | "S" | "I" | "D" | "A";

const CODE_PRIORITY: Record<SheetDayCode, number> = {
  "": 0,
  H: 1,
  T: 2,
  D: 3,
  I: 4,
  S: 5,
  A: 6,
};

const ID_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export const mapStatusToSheetCode = (status: string): SheetDayCode => {
  switch (status.toUpperCase()) {
    case "PRESENT":
      return "H";
    case "LATE":
      return "T";
    case "SICK":
      return "S";
    case "EXCUSED":
      return "I";
    case "DISPENSATION":
      return "D";
    case "ABSENT":
      return "A";
    default:
      return "";
  }
};

export const pickHigherPriorityCode = (
  existing: SheetDayCode,
  incoming: SheetDayCode,
): SheetDayCode =>
  CODE_PRIORITY[incoming] >= CODE_PRIORITY[existing] ? incoming : existing;

export const formatIndonesianMonthLabel = (yyyyMm: string): string => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(yyyyMm);
  if (!match) return yyyyMm;
  const year = match[1];
  const monthIndex = Number(match[2]) - 1;
  return `${ID_MONTHS[monthIndex] ?? match[2]} ${year}`;
};
