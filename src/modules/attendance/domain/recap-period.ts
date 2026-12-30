export type RecapPeriod = "DAILY" | "WEEKLY" | "MONTHLY" | "SEMESTER" | "YEARLY";

export interface AcademicYearRange {
  id: string;
  name: string;
  semester: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface RecapDateRange {
  fromDate: string;
  toDate: string;
  label: string;
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

const formatUtcDate = (date: Date): string =>
  `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;

const parseIsoUtc = (isoDate: string): Date => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return new Date();
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
};

export const resolveRecapDateRange = (params: {
  period: RecapPeriod;
  anchorDateIso: string;
  month?: string | null;
  year?: string | null;
  academicYear?: AcademicYearRange | null;
}): RecapDateRange => {
  const { period, anchorDateIso, month, year, academicYear } = params;

  switch (period) {
    case "DAILY": {
      return {
        fromDate: anchorDateIso,
        toDate: anchorDateIso,
        label: `Harian • ${anchorDateIso}`,
      };
    }

    case "WEEKLY": {
      const anchor = parseIsoUtc(anchorDateIso);
      const utcDay = anchor.getUTCDay(); // 0=Sun..6=Sat
      const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
      const monday = new Date(anchor.getTime());
      monday.setUTCDate(monday.getUTCDate() + diffToMonday);
      const sunday = new Date(monday.getTime());
      sunday.setUTCDate(sunday.getUTCDate() + 6);
      const fromDate = formatUtcDate(monday);
      const toDate = formatUtcDate(sunday);
      return {
        fromDate,
        toDate,
        label: `Mingguan • ${fromDate} s.d. ${toDate}`,
      };
    }

    case "MONTHLY": {
      const safeMonth =
        month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
          ? month
          : anchorDateIso.slice(0, 7);
      const [y, m] = safeMonth.split("-").map(Number);
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return {
        fromDate: `${safeMonth}-01`,
        toDate: `${safeMonth}-${pad2(lastDay)}`,
        label: `Bulanan • ${safeMonth}`,
      };
    }

    case "SEMESTER": {
      if (academicYear) {
        return {
          fromDate: academicYear.startDate,
          toDate: academicYear.endDate,
          label: `Semester • ${academicYear.name} (${academicYear.semester})`,
        };
      }
      const [y, m] = anchorDateIso.split("-").map(Number);
      if (m <= 6) {
        return {
          fromDate: `${y}-01-01`,
          toDate: `${y}-06-30`,
          label: `Semester • ${y} (GENAP)`,
        };
      }
      return {
        fromDate: `${y}-07-01`,
        toDate: `${y}-12-31`,
        label: `Semester • ${y} (GANJIL)`,
      };
    }

    case "YEARLY": {
      const safeYear =
        year && /^\d{4}$/.test(year) ? year : anchorDateIso.slice(0, 4);
      return {
        fromDate: `${safeYear}-01-01`,
        toDate: `${safeYear}-12-31`,
        label: `Tahunan • ${safeYear}`,
      };
    }
  }
};
