import { describe, expect, it } from "vitest";
import { parseStudentCsv } from "./student-csv-parser";

describe("parseStudentCsv", () => {
  it("parses valid rows and isolates row-level errors including duplicate NISN", () => {
    const csv = [
      "full_name,gender,class_name,care_group_code,nisn,emergency_contact",
      "Ahmad Fauzi,L,VII-A,A-01,0111000001,081200000001",
      "Siti Nurhaliza,P,VII-A,A-01,0111000002,081200000002",
      "Invalid Gender,X,VII-B,A-02,0111000003,081200000003",
      "Duplikat NISN,L,VII-B,A-02,0111000001,081200000004",
      ",L,VII-B,A-02,0111000005,",
    ].join("\n");

    const result = parseStudentCsv(csv);
    expect(result.validRows).toHaveLength(2);
    expect(result.validRows[0].shortName).toBe("Ahmad F.");
    expect(result.errors).toHaveLength(3);
    expect(result.errors.map((e) => e.rowNumber)).toEqual([4, 5, 6]);
  });
});
