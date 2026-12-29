"use client";

import { HeartPulse, Loader2, Sparkles, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

export interface HealthRecordItem {
  id: string;
  recordedAt: string;
  complaint: string;
  status: "MONITORING" | "RECOVERED" | "REFERRED";
  temperatureC: string | null;
  bloodPressure: string | null;
  heightCm: string | null;
  weightKg: string | null;
  durationNote: string | null;
  treatment: string | null;
  medication: string | null;
  followUp: string | null;
}

interface AddHealthRecordDrawerProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
  onCreated: (record: HealthRecordItem) => void;
}

export function AddHealthRecordDrawer({
  open,
  onClose,
  studentId,
  onCreated,
}: AddHealthRecordDrawerProps) {
  const [complaint, setComplaint] = useState("");
  const [status, setStatus] = useState<"MONITORING" | "RECOVERED" | "REFERRED">("MONITORING");
  const [temperatureC, setTemperatureC] = useState("");
  const [bloodPressure, setBloodPressure] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [durationNote, setDurationNote] = useState("");
  const [treatment, setTreatment] = useState("");
  const [medication, setMedication] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/students/${studentId}/health-records`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          complaint,
          status,
          temperatureC,
          bloodPressure,
          heightCm,
          weightKg,
          durationNote,
          treatment,
          medication,
          followUp,
        }),
      });
      const data = (await res.json()) as { record?: HealthRecordItem; error?: string };
      if (!res.ok || !data.record) {
        toast.error(data.error ?? "Gagal menyimpan catatan UKS.");
        return;
      }
      onCreated(data.record);
      toast.success("Catatan kesehatan UKS berhasil disimpan.");
      setComplaint("");
      setTreatment("");
      setMedication("");
      setFollowUp("");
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
      aria-label="Tambah Catatan Kesehatan UKS"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-bold text-sm">Catat Pemeriksaan UKS</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Keluhan Utama *</label>
          <input
            required
            minLength={3}
            placeholder="Contoh: Demam ringan & pusing saat jam olahraga"
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Status Kondisi</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "MONITORING" | "RECOVERED" | "REFERRED")}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            >
              <option value="MONITORING">Dalam Pantauan</option>
              <option value="RECOVERED">Sembuh / Sehat</option>
              <option value="REFERRED">Dirujuk ke Faskes</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Lama Keluhan</label>
            <input
              placeholder="Contoh: 1 hari"
              value={durationNote}
              onChange={(e) => setDurationNote(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input
            placeholder="Suhu (°C)"
            value={temperatureC}
            onChange={(e) => setTemperatureC(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <input
            placeholder="Tensi (110/70)"
            value={bloodPressure}
            onChange={(e) => setBloodPressure(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <input
            placeholder="TB (cm)"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <input
            placeholder="BB (kg)"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
        </div>

        <textarea
          rows={2}
          placeholder="Penanganan di UKS (contoh: istirahat & kompres hangat)"
          value={treatment}
          onChange={(e) => setTreatment(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        />
        <input
          placeholder="Obat yang diberikan (opsional)"
          value={medication}
          onChange={(e) => setMedication(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        />
        <input
          placeholder="Tindak lanjut (opsional)"
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>{saving ? "Menyimpan..." : "Simpan Catatan UKS"}</span>
        </button>
      </form>
    </div>
  );
}

interface EditSchoolProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  studentId: string;
}

export function EditSchoolProfileDrawer({
  open,
  onClose,
  studentId,
}: EditSchoolProfileDrawerProps) {
  const [bpjsNumber, setBpjsNumber] = useState("");
  const [faskesName, setFaskesName] = useState("");
  const [extracurriculars, setExtracurriculars] = useState("");
  const [hobbies, setHobbies] = useState("");
  const [aspirations, setAspirations] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/students/${studentId}/school-profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bpjsNumber,
          faskesName,
          extracurriculars,
          hobbies,
          aspirations,
        }),
      });
      if (!res.ok) {
        toast.error("Gagal memperbarui data BPJS & minat bakat.");
        return;
      }
      toast.success("Data BPJS, Faskes & Minat Bakat berhasil diperbarui.");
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
      aria-label="Edit BPJS dan Minat Bakat Siswa"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-bold text-sm">Edit BPJS, Faskes &amp; Minat Bakat</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full border border-[var(--border-default)] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            placeholder="Nomor BPJS Siswa"
            value={bpjsNumber}
            onChange={(e) => setBpjsNumber(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] font-mono-tabular"
          />
          <input
            placeholder="Faskes Terdaftar (contoh: Puskesmas Cikupa)"
            value={faskesName}
            onChange={(e) => setFaskesName(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          />
        </div>
        <input
          placeholder="Ekstrakurikuler (contoh: Pramuka, Sains Club)"
          value={extracurriculars}
          onChange={(e) => setExtracurriculars(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        />
        <input
          placeholder="Hobi & Minat"
          value={hobbies}
          onChange={(e) => setHobbies(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        />
        <input
          placeholder="Cita-cita"
          value={aspirations}
          onChange={(e) => setAspirations(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </button>
      </form>
    </div>
  );
}
