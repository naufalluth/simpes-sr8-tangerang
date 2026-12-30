"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  HeartPulse,
  ShieldAlert,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ComponentType } from "react";
import type {
  OfflineAttendanceScan,
  OfflineRosterStudent,
} from "@/modules/attendance/infrastructure/dexie-offline-store";

export interface StatusPickerModalProps {
  student: OfflineRosterStudent | null;
  onClose: () => void;
  onConfirm: (
    student: OfflineRosterStudent,
    status: OfflineAttendanceScan["status"],
    notes?: string,
  ) => void | Promise<void>;
}

interface StatusOption {
  value: OfflineAttendanceScan["status"];
  code: string;
  label: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  activeClass: string;
  badgeClass: string;
}

const STATUS_OPTIONS: StatusOption[] = [
  {
    value: "SICK",
    code: "S",
    label: "Sakit",
    subtitle: "Tidak masuk karena sakit",
    icon: HeartPulse,
    activeClass: "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/20",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  {
    value: "EXCUSED",
    code: "I",
    label: "Izin",
    subtitle: "Izin resmi orang tua/wali",
    icon: FileCheck2,
    activeClass: "border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/20",
    badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  {
    value: "ABSENT",
    code: "A",
    label: "Alpha",
    subtitle: "Tanpa keterangan",
    icon: AlertCircle,
    activeClass: "border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/20",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  },
  {
    value: "PRESENT",
    code: "P",
    label: "Hadir (Manual)",
    subtitle: "Hadir tanpa scan kartu",
    icon: CheckCircle2,
    activeClass: "border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  {
    value: "DISPENSATION",
    code: "D",
    label: "Dispensasi",
    subtitle: "Tugas sekolah / lomba",
    icon: ShieldAlert,
    activeClass: "border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/20",
    badgeClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  },
  {
    value: "LATE",
    code: "T",
    label: "Terlambat",
    subtitle: "Hadir melewati batas waktu",
    icon: Clock,
    activeClass: "border-orange-500 bg-orange-500/10 ring-2 ring-orange-500/20",
    badgeClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  },
];

const QUICK_NOTES = [
  "Surat dokter",
  "Izin keluarga",
  "Lupa kartu QR",
  "Tugas sekolah",
];

export const StatusPickerModal = ({
  student,
  onClose,
  onConfirm,
}: StatusPickerModalProps) => {
  const [selectedStatus, setSelectedStatus] =
    useState<OfflineAttendanceScan["status"]>("SICK");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (student) {
      setSelectedStatus("SICK");
      setNotes("");
      setSubmitting(false);
    }
  }, [student]);

  useEffect(() => {
    if (!student) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [student, onClose]);

  const handleSave = async () => {
    if (!student || submitting) return;
    setSubmitting(true);
    try {
      await onConfirm(student, selectedStatus, notes.trim() || undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const initials = student
    ? student.shortName
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  return (
    <AnimatePresence>
      {student ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="status-picker-title"
        >
          {/* Animated Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Spring Popup Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 32,
              mass: 0.8,
            }}
            className="relative z-10 w-full max-w-md rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3.5 border-b border-[var(--border-default)]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center font-bold text-xs shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2
                    id="status-picker-title"
                    className="font-bold text-sm leading-tight truncate text-[var(--text-primary)]"
                  >
                    {student.shortName}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] font-mono-tabular truncate">
                    Kelas {student.className} • Pilih Status Kehadiran
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup popup status"
                className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-95 transition-transform shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {STATUS_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = selectedStatus === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSelectedStatus(option.value)}
                      className={`text-left rounded-2xl border p-3 min-h-[68px] flex flex-col gap-1.5 cursor-pointer active:scale-[0.97] transition-all ${
                        isSelected
                          ? option.activeClass
                          : "border-[var(--border-default)] bg-[var(--bg-canvas)] hover:border-[var(--accent)]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-bold inline-flex items-center justify-center ${option.badgeClass}`}
                        >
                          {option.code}
                        </span>
                        <Icon className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                      <div>
                        <div className="font-bold text-xs text-[var(--text-primary)] leading-tight">
                          {option.label}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
                          {option.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Optional Notes */}
              <div className="space-y-2">
                <label
                  htmlFor="status-picker-notes"
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Keterangan singkat (opsional)
                </label>
                <textarea
                  id="status-picker-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Surat dokter terlampir / izin orang tua..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 resize-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_NOTES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNotes(preset)}
                      className="px-2.5 py-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]/40 cursor-pointer active:scale-95 transition-transform"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center gap-2.5 px-5 pb-5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-[0.97] transition-transform min-h-[44px]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSave}
                className="flex-1 py-2.5 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold cursor-pointer active:scale-[0.97] transition-transform min-h-[44px] disabled:opacity-60"
              >
                {submitting ? "Menyimpan..." : "Simpan Status"}
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
};
