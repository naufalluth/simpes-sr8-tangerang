"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Drawer } from "vaul";

export interface CreatedAchievementItem {
  id: string;
  title: string;
  category: string;
  level: string;
  achievedDate: string;
  sourceApp: string;
}

export interface CreatedDevelopmentNoteItem {
  id: string;
  category: string;
  title: string;
  content: string;
  sourceApp: string;
  followUpStatus: string;
}

export const AddAchievementDrawer = ({
  studentId,
  open,
  onOpenChange,
  onCreated,
}: {
  studentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (item: CreatedAchievementItem) => void;
}) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<"ACADEMIC" | "NON_ACADEMIC">("NON_ACADEMIC");
  const [level, setLevel] = useState<
    "SCHOOL" | "DISTRICT" | "REGENCY" | "PROVINCE" | "NATIONAL" | "INTERNATIONAL"
  >("SCHOOL");
  const [rankOrAward, setRankOrAward] = useState("Juara 1");
  const [achievedDate, setAchievedDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/students/${studentId}/achievements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, level, rankOrAward, achievedDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Gagal menambahkan prestasi.");
        return;
      }
      onCreated(data.achievement as CreatedAchievementItem);
      toast.success("Prestasi siswa tersimpan di SIMPES Core.");
      setTitle("");
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/55 z-30" />
        <Drawer.Content className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md rounded-t-3xl bg-[var(--bg-surface)] border-t border-[var(--border-default)] p-5 outline-none">
          <div className="w-10 h-1 rounded-full bg-[var(--border-default)] mx-auto mb-4" />
          <Drawer.Title className="font-bold text-base mb-1">Tambah Prestasi Siswa</Drawer.Title>
          <Drawer.Description className="text-xs text-[var(--text-muted)] mb-4">
            Tercatat sebagai sumber <strong>SIMPES Core</strong> (dapat dikelola oleh staf berwenang).
          </Drawer.Description>
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              required
              minLength={3}
              placeholder="Judul prestasi / lomba"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as "ACADEMIC" | "NON_ACADEMIC")}
                className="px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              >
                <option value="ACADEMIC">Akademik</option>
                <option value="NON_ACADEMIC">Non-Akademik</option>
              </select>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as typeof level)}
                className="px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              >
                <option value="SCHOOL">Sekolah</option>
                <option value="DISTRICT">Kecamatan</option>
                <option value="REGENCY">Kabupaten</option>
                <option value="PROVINCE">Provinsi</option>
                <option value="NATIONAL">Nasional</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Peringkat / Penghargaan"
                value={rankOrAward}
                onChange={(e) => setRankOrAward(e.target.value)}
                className="px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              />
              <input
                type="date"
                required
                value={achievedDate}
                onChange={(e) => setAchievedDate(e.target.value)}
                className="px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[42px] disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Prestasi"}
            </button>
          </form>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
};

export const AddDevelopmentNoteDrawer = ({
  studentId,
  open,
  onOpenChange,
  onCreated,
}: {
  studentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (item: CreatedDevelopmentNoteItem) => void;
}) => {
  const [category, setCategory] = useState<"CARE_DORM" | "ACADEMIC" | "DISCIPLINE" | "HOMEVISIT">(
    "CARE_DORM",
  );
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/students/${studentId}/development-notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          visibility: "INTERNAL_AUTHORITY",
          title,
          content,
          followUpStatus: "OPEN",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Gagal menambahkan catatan perkembangan.");
        return;
      }
      onCreated(data.note as CreatedDevelopmentNoteItem);
      toast.success("Catatan perkembangan tersimpan di SIMPES Core.");
      setTitle("");
      setContent("");
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/55 z-30" />
        <Drawer.Content className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md rounded-t-3xl bg-[var(--bg-surface)] border-t border-[var(--border-default)] p-5 outline-none">
          <div className="w-10 h-1 rounded-full bg-[var(--border-default)] mx-auto mb-4" />
          <Drawer.Title className="font-bold text-base mb-1">
            Tambah Catatan Perkembangan
          </Drawer.Title>
          <Drawer.Description className="text-xs text-[var(--text-muted)] mb-4">
            Catatan untuk serah terima shift Wali Asuh &amp; koordinasi Wali Kelas (non-rahasia BK).
          </Drawer.Description>
          <form onSubmit={handleSubmit} className="space-y-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            >
              <option value="CARE_DORM">Pengasuhan / Asrama (Wali Asuh)</option>
              <option value="ACADEMIC">Akademik (Wali Kelas / Guru)</option>
              <option value="DISCIPLINE">Perilaku &amp; Kedisiplinan</option>
              <option value="HOMEVISIT">Ringkasan Homevisit</option>
            </select>
            <input
              type="text"
              required
              minLength={3}
              placeholder="Judul singkat catatan"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
            <textarea
              rows={3}
              required
              minLength={5}
              placeholder="Tuliskan observasi atau arahan tindak lanjut..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[42px] disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan Catatan"}
            </button>
          </form>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
};
