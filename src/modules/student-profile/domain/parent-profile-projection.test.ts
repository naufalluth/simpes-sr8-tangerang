import { describe, expect, it } from "vitest";
import { projectProfileForParent } from "./parent-profile-projection";

describe("projectProfileForParent (Phase 3 + School Enhancements Privacy Projection)", () => {
  it("strips DRAFT report cards, non-PARENT_VISIBLE notes, and BK recommendations", () => {
    const projected = projectProfileForParent({
      id: "stu-1",
      studentUniqueId: "SR8-2026-0001",
      nisn: "0111000001",
      fullName: "Ahmad Fauzi",
      className: "VII-A",
      careGroupCode: "A-01",
      status: "ACTIVE",
      attendanceRatePct: 95,
      attendanceLogs: [
        { id: "a1", date: "2026-12-28", sessionType: "DAILY_IN", status: "PRESENT", scannedAt: "07:05" },
        { id: "a2", date: "2026-12-27", sessionType: "DAILY_IN", status: "SICK", scannedAt: "07:10" },
        { id: "a3", date: "2026-12-26", sessionType: "DAILY_IN", status: "PERMITTED", scannedAt: "07:00" },
      ],
      achievements: [],
      reportCard: {
        status: "DRAFT",
        averageScore: "82.0",
        scores: [{ subject: "Matematika", score: "82", description: null }],
      },
      developmentNotes: [
        {
          id: "n1",
          category: "BK_RECOMMENDATION",
          visibility: "PARENT_VISIBLE",
          title: "Catatan BK Rahasia",
          content: "Tidak boleh bocor ke orang tua meskipun visibility salah set",
          followUpStatus: "OPEN",
        },
        {
          id: "n2",
          category: "DISCIPLINE",
          visibility: "LEADERSHIP_ONLY",
          title: "Catatan Pimpinan",
          content: "Rahasia pimpinan",
          followUpStatus: "MONITORING",
        },
        {
          id: "n3",
          category: "ACADEMIC",
          visibility: "PARENT_VISIBLE",
          title: "Perkembangan Belajar Baik",
          content: "Ananda aktif di kelas",
          followUpStatus: "RESOLVED",
        },
      ],
    });

    expect(projected.reportCard).toBeNull();
    expect(projected.reportCards).toHaveLength(0);
    expect(projected.publicNotes).toHaveLength(1);
    expect(projected.publicNotes[0].id).toBe("n3");
    expect(projected.attendanceSummary).toEqual({
      present: 1,
      permitted: 1,
      sick: 1,
      absent: 0,
      total: 3,
    });
    expect(projected.healthSummary.latestStatus).toBe("SEHAT");
  });

  it("exposes FINAL report cards, UKS health records, and school interests", () => {
    const projected = projectProfileForParent({
      id: "stu-2",
      studentUniqueId: "SR8-2026-0002",
      nisn: "0111000002",
      fullName: "Siti Nurhaliza",
      className: "VIII-A",
      homeroomTeacherName: "Ibu Dewi Anggraini, S.Pd.",
      careGroupCode: "A-02",
      status: "ACTIVE",
      bpjsNumber: "0002081000002",
      faskesName: "Puskesmas Cikupa",
      extracurriculars: "Pramuka, Sains Club",
      hobbies: "Membaca",
      aspirations: "Dokter",
      attendanceRatePct: 98,
      attendanceLogs: [],
      healthRecords: [
        {
          id: "h1",
          recordedAt: "2026-12-20T09:00:00Z",
          complaint: "Demam ringan",
          status: "RECOVERED",
          temperatureC: "37.8",
          bloodPressure: "110/70",
          heightCm: "156",
          weightKg: "46",
          durationNote: "1 hari",
          treatment: "Istirahat di UKS & kompres hangat",
          medication: "Paracetamol 500mg",
          followUp: "Sudah kembali mengikuti pelajaran",
        },
      ],
      achievements: [],
      reportCard: {
        status: "FINAL",
        academicYearLabel: "2026/2027",
        semester: "GANJIL",
        averageScore: "88.5",
        scores: [{ subject: "IPA", score: "90", gradeLetter: "A", description: "Sangat baik" }],
      },
      developmentNotes: [],
    });

    expect(projected.reportCard?.averageScore).toBe("88.5");
    expect(projected.reportCards).toHaveLength(1);
    expect(projected.healthSummary.latestStatus).toBe("RECOVERED");
    expect(projected.healthSummary.bpjsNumber).toBe("0002081000002");
    expect(projected.interests.extracurriculars).toBe("Pramuka, Sains Club");
  });
});
