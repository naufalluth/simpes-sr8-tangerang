"use client";

import { BookOpen, Loader2, Lock, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  calculateAverageScore,
  deriveGradeLetter,
} from "@/modules/student-profile/domain/report-card-calculator";

interface SubjectRow {
  id: string;
  code: string;
  name: string;
}

interface ExistingScoreRow {
  subjectId: string;
  numericScore: string;
  gradeLetter: string | null;
  competencyDescription: string | null;
}

interface ReportCardEditorResponse {
  canEdit: boolean;
  sourceApp: string;
  subjects: SubjectRow[];
  reportCard: {
    status: "DRAFT" | "FINAL";
    homeroomNotes: string | null;
    promotionStatus: string | null;
  } | null;
  scores: ExistingScoreRow[];
}

interface ScoreDraft {
  numericScore: string;
  competencyDescription: string;
}

interface ReportCardEditorDrawerProps {
  studentId: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function ReportCardEditorDrawer({
  studentId,
  open,
  onClose,
  onSaved,
}: ReportCardEditorDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [canEdit, setCanEdit] = useState(true);
  const [sourceApp, setSourceApp] = useState("simpes-core");
  const [subjectsList, setSubjectsList] = useState<SubjectRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [status, setStatus] = useState<"DRAFT" | "FINAL">("DRAFT");
  const [promotionStatus, setPromotionStatus] = useState("");
  const [homeroomNotes, setHomeroomNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/students/${studentId}/report-card`);
        if (!res.ok) {
          toast.error("Gagal memuat data rapor akademik.");
          return;
        }
        const data = (await res.json()) as ReportCardEditorResponse;
        if (!active) return;

        setCanEdit(data.canEdit);
        setSourceApp(data.sourceApp);
        setSubjectsList(data.subjects);
        setStatus(data.reportCard?.status ?? "DRAFT");
        setPromotionStatus(data.reportCard?.promotionStatus ?? "");
        setHomeroomNotes(data.reportCard?.homeroomNotes ?? "");

        const nextDrafts: Record<string, ScoreDraft> = {};
        const scoreBySubject = new Map(
          data.scores.map((s) => [s.subjectId, s]),
        );
        for (const sub of data.subjects) {
          const existing = scoreBySubject.get(sub.id);
          nextDrafts[sub.id] = {
            numericScore: existing?.numericScore ?? "",
            competencyDescription: existing?.competencyDescription ?? "",
          };
        }
        setDrafts(nextDrafts);
      } catch {
        toast.error("Gagal menghubungi server.");
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [open, studentId]);

  const parsedNumericScores = useMemo(() => {
    return Object.values(drafts)
      .map((d) => d.numericScore.trim())
      .filter((v) => v !== "")
      .map((v) => Number(v.replace(",", ".")))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);
  }, [drafts]);

  const previewAverage = useMemo(
    () => calculateAverageScore(parsedNumericScores),
    [parsedNumericScores],
  );

  if (!open) return null;

  const updateDraft = (subjectId: string, patch: Partial<ScoreDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [subjectId]: {
        numericScore: prev[subjectId]?.numericScore ?? "",
        competencyDescription: prev[subjectId]?.competencyDescription ?? "",
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canEdit) return;

    const scoresPayload = subjectsList
      .map((sub) => {
        const d = drafts[sub.id];
        if (!d || d.numericScore.trim() === "") return null;
        const num = Number(d.numericScore.replace(",", "."));
        if (!Number.isFinite(num) || num < 0 || num > 100) return null;
        return {
          subjectId: sub.id,
          numericScore: num,
          gradeLetter: deriveGradeLetter(num),
          competencyDescription: d.competencyDescription.trim() || undefined,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    setSaving(true);
    try {
      const res = await fetch(`/api/v1/students/${studentId}/report-card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          averageScore: previewAverage,
          homeroomNotes: homeroomNotes.trim() || undefined,
          promotionStatus: promotionStatus.trim() || undefined,
          scores: scoresPayload,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(
          data.error === "READ_ONLY_EXTERNAL_SOURCE"
            ? "Rapor dikunci Read-Only karena dikelola aplikasi eksternal."
            : (data.error ?? "Gagal menyimpan rapor akademik."),
        );
        return;
      }

      toast.success(
        status === "FINAL"
          ? "Rapor akademik berhasil difinalisasi dan tampil di Portal Orang Tua."
          : "Draft rapor akademik berhasil disimpan.",
      );
      onSaved();
      onClose();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kelola Rapor Akademik"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-bold text-sm leading-tight">Kelola Rapor Akademik</h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Rata-rata sementara:{" "}
                <strong className="font-mono-tabular text-[var(--text-primary)]">
                  {previewAverage.toFixed(2)}
                </strong>{" "}
                ({parsedNumericScores.length} mapel diisi)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor rapor"
            className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)] inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat mata pelajaran &amp; nilai...
            </div>
          ) : (
            <>
              {!canEdit ? (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--status-info-bg)] text-[var(--status-info)] text-xs font-medium">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Rapor bersifat Read-Only (sumber: <strong>{sourceApp}</strong> atau peran Anda
                    tidak memiliki akses tulis).
                  </span>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Status Penerbitan
                  </label>
                  <select
                    disabled={!canEdit}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "DRAFT" | "FINAL")}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] disabled:opacity-60"
                  >
                    <option value="DRAFT">DRAFT (Internal Staf)</option>
                    <option value="FINAL">FINAL (Tampil &amp; Cetak di Portal Orang Tua)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Status Kenaikan / Semester
                  </label>
                  <input
                    disabled={!canEdit}
                    placeholder="Contoh: Lulus Semester Ganjil"
                    value={promotionStatus}
                    onChange={(e) => setPromotionStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Catatan Wali Kelas
                </label>
                <textarea
                  disabled={!canEdit}
                  rows={2}
                  placeholder="Ringkasan perkembangan belajar dan sikap peserta didik..."
                  value={homeroomNotes}
                  onChange={(e) => setHomeroomNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] disabled:opacity-60"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Nilai Per Mata Pelajaran (0–100)
                </div>

                {subjectsList.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-4 text-center rounded-xl border border-dashed border-[var(--border-default)]">
                    Belum ada mata pelajaran aktif. Jalankan{" "}
                    <code className="font-mono-tabular">npm run db:seed</code> untuk mengisi 10
                    mapel dasar SMP.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {subjectsList.map((sub) => {
                      const d = drafts[sub.id] ?? {
                        numericScore: "",
                        competencyDescription: "",
                      };
                      const parsed = Number(d.numericScore.replace(",", "."));
                      const validNum =
                        d.numericScore.trim() !== "" &&
                        Number.isFinite(parsed) &&
                        parsed >= 0 &&
                        parsed <= 100;
                      const letter = validNum ? deriveGradeLetter(parsed) : "-";

                      return (
                        <div
                          key={sub.id}
                          className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-mono-tabular font-semibold text-[var(--text-muted)] mr-1.5">
                                {sub.code}
                              </span>
                              <span className="font-semibold text-xs">{sub.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="0.1"
                                disabled={!canEdit}
                                placeholder="0-100"
                                value={d.numericScore}
                                onChange={(e) =>
                                  updateDraft(sub.id, { numericScore: e.target.value })
                                }
                                className="w-20 px-2.5 py-1.5 text-xs text-right rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] font-mono-tabular disabled:opacity-60"
                              />
                              <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold flex items-center justify-center">
                                {letter}
                              </span>
                            </div>
                          </div>
                          <input
                            disabled={!canEdit}
                            placeholder="Deskripsi capaian kompetensi singkat (opsional)"
                            value={d.competencyDescription}
                            onChange={(e) =>
                              updateDraft(sub.id, {
                                competencyDescription: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] disabled:opacity-60"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
          >
            Batal
          </button>
          {canEdit ? (
            <button
              type="submit"
              disabled={saving || loading}
              className="px-5 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>
                {saving
                  ? "Menyimpan..."
                  : status === "FINAL"
                    ? "Finalisasi & Terbitkan Rapor"
                    : "Simpan Draft Rapor"}
              </span>
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
