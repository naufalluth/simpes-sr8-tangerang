"use client";

import { FileText, Printer, X } from "lucide-react";
import { useState } from "react";
import type { ParentSafeStudentProfile } from "@/modules/student-profile/domain/parent-profile-projection";

interface ReportCardA4ModalProps {
  open: boolean;
  onClose: () => void;
  profile: ParentSafeStudentProfile;
  reportCard: ParentSafeStudentProfile["reportCards"][number];
}

type PaperSize = "A4" | "F4";

export function ReportCardA4Modal({
  open,
  onClose,
  profile,
  reportCard,
}: ReportCardA4ModalProps) {
  const [paperSize, setPaperSize] = useState<PaperSize>("A4");

  if (!open) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Cetak Rapor Akademik"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col"
    >
      {/* Dynamic print page size */}
      <style>{`
        @media print {
          @page {
            size: ${paperSize === "A4" ? "210mm 297mm" : "215mm 330mm"};
            margin: 14mm;
          }
          body * {
            visibility: hidden;
          }
          #simpes-rapor-print-sheet,
          #simpes-rapor-print-sheet * {
            visibility: visible;
          }
          #simpes-rapor-print-sheet {
            position: fixed;
            left: 0;
            top: 0;
            width: 100%;
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)] text-[var(--text-primary)] print:hidden">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[var(--accent)]" />
          <span className="font-semibold text-sm">
            Rapor Akademik Resmi ({reportCard.academicYearLabel} • {reportCard.semester})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPaperSize("A4")}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                paperSize === "A4"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              A4
            </button>
            <button
              type="button"
              onClick={() => setPaperSize("F4")}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                paperSize === "F4"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              F4
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / Simpan PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau rapor"
            className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A4/F4 Sheet Preview */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div
          id="simpes-rapor-print-sheet"
          className={`mx-auto bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 p-6 sm:p-10 space-y-6 ${
            paperSize === "A4" ? "max-w-[794px]" : "max-w-[812px]"
          }`}
        >
          {/* Official Header */}
          <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
            <div className="text-[11px] font-semibold tracking-wider uppercase text-slate-600">
              Kementerian Sosial Republik Indonesia
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight uppercase">
              Sekolah Rakyat 8 Kabupaten Tangerang
            </h2>
            <p className="text-xs text-slate-600">
              Laporan Hasil Belajar Peserta Didik (Rapor Akademik Final)
            </p>
          </div>

          {/* Student Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Nama Peserta Didik</span>
              <span className="font-semibold text-right">{profile.fullName}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Kelas</span>
              <span className="font-semibold text-right">{profile.className}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">NISN / ID Unik</span>
              <span className="font-mono-tabular font-semibold text-right">
                {profile.nisn ?? "-"} / {profile.studentUniqueId}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Tahun Ajaran / Semester</span>
              <span className="font-semibold text-right">
                {reportCard.academicYearLabel} ({reportCard.semester})
              </span>
            </div>
          </div>

          {/* Academic Scores Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              A. Capaian Nilai Mata Pelajaran
            </h3>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-10">No</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Mata Pelajaran</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-16">Nilai</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-16">Predikat</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">
                    Deskripsi Capaian Kompetensi
                  </th>
                </tr>
              </thead>
              <tbody>
                {reportCard.scores.map((row, idx) => (
                  <tr key={row.subject}>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-mono-tabular">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 font-medium">
                      {row.subject}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-bold font-mono-tabular">
                      {row.score}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-semibold">
                      {row.gradeLetter ?? "-"}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-slate-600">
                      {row.description ?? "-"}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={2} className="border border-slate-300 px-2.5 py-2 text-right">
                    Rata-Rata Nilai
                  </td>
                  <td
                    colSpan={3}
                    className="border border-slate-300 px-2.5 py-2 font-mono-tabular"
                  >
                    {reportCard.averageScore}
                    {reportCard.promotionStatus ? ` — ${reportCard.promotionStatus}` : ""}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Attendance Recap & Homeroom Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-300 rounded-lg p-3 space-y-1.5">
              <div className="font-bold uppercase tracking-wider text-slate-700">
                B. Rekap Kehadiran Sekolah
              </div>
              <div className="grid grid-cols-2 gap-1 font-mono-tabular">
                <span>Hadir: {profile.attendanceSummary.present}</span>
                <span>Izin: {profile.attendanceSummary.permitted}</span>
                <span>Sakit: {profile.attendanceSummary.sick}</span>
                <span>Alpa: {profile.attendanceSummary.absent}</span>
              </div>
            </div>

            <div className="border border-slate-300 rounded-lg p-3 space-y-1.5">
              <div className="font-bold uppercase tracking-wider text-slate-700">
                C. Catatan Wali Kelas
              </div>
              <p className="text-slate-700 leading-relaxed">
                {reportCard.homeroomNotes ?? "Terus tingkatkan semangat belajar dan kedisiplinan."}
              </p>
            </div>
          </div>

          {/* Signature Block */}
          <div className="grid grid-cols-2 gap-6 pt-6 text-xs text-center">
            <div>
              <div className="text-slate-500">Mengetahui,</div>
              <div className="font-semibold">Orang Tua / Wali</div>
              <div className="h-14" />
              <div className="font-semibold border-t border-slate-400 inline-block px-6 pt-1">
                {profile.guardianName ?? "................................"}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Kabupaten Tangerang,</div>
              <div className="font-semibold">Wali Kelas {profile.className}</div>
              <div className="h-14" />
              <div className="font-semibold border-t border-slate-400 inline-block px-6 pt-1">
                {profile.homeroomTeacherName ?? "Wali Kelas SR 8"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
