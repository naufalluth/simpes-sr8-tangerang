import { describe, expect, it } from "vitest";
import {
  canMutateRecordInSimpesCore,
  getSourceAppDisplayLabel,
  isReadOnlyExternalRecord,
} from "./single-writer-policy";

describe("Single Writer Policy", () => {
  it("allows mutations only for simpes-core records and locks external satellite records", () => {
    expect(canMutateRecordInSimpesCore("simpes-core")).toBe(true);
    expect(isReadOnlyExternalRecord("simpes-core")).toBe(false);

    for (const external of ["app-msgc-bk", "app-kurikulum", "app-kesiswaan"]) {
      expect(canMutateRecordInSimpesCore(external)).toBe(false);
      expect(isReadOnlyExternalRecord(external)).toBe(true);
    }
  });

  it("maps sourceApp codes to clear Indonesian labels", () => {
    expect(getSourceAppDisplayLabel("app-msgc-bk")).toBe("MSGC BK Lokal");
    expect(getSourceAppDisplayLabel("app-kurikulum")).toBe("Aplikasi Wakasek Kurikulum");
  });
});
