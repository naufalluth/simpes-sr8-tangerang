"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  UserPlus,
} from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  parseStudentWorkbook,
  type ParsedStudentImportRow,
} from "@/modules/student-registry/domain/excel-workbook-parser";
import type { RoleCrudCapabilities } from "@/modules/identity-access/domain/crud-policy";
import { StudentCrudTable } from "@/components/admin/student-crud-table";

interface ClassroomOption {
  id: string;
  name: string;
  gradeLevel: number;
}

export const StudentOnboardingPanel = ({
  capabilities,
  onStudentsChanged,
}: {
  capabilities?: RoleCrudCapabilities;
  onStudentsChanged?: () => void;
}) => {
  const canCreateOrImport = capabilities ? capabilities.canCreateStudent : true;
  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([]);
  const [crudRefreshKey, setCrudRefreshKey] = useState(0);

  // Single student form state
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [classroomId, setClassroomId] = useState("");
  const [nisn, setNisn] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [creatingSingle, setCreatingSingle] = useState(false);

  // Excel / CSV file upload state
  const [fileName, setFileName] = useState<string>("");
  const [parsedRows, setParsedRows] = useState<ParsedStudentImportRow[]>([]);
  const [detectedFormat, setDetectedFormat] = useState<
    "FLAT_TEMPLATE" | "MULTI_SHEET_ATTENDANCE" | null
  >(null);
  const [detectedSheetCount, setDetectedSheetCount] = useState<number>(0);
  const [autoCreateClassrooms, setAutoCreateClassrooms] = useState<boolean>(true);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    createdClassroomsCount?: number;
    errors: Array<{ rowNumber: number; reason: string }>;
  } | null>(null);

  useEffect(() => {
    const loadClassrooms = async () => {
      const res = await fetch("/api/v1/admin/classrooms");
      if (!res.ok) return;
      const data = (await res.json()) as { classrooms: ClassroomOption[] };
      setClassrooms(data.classrooms);
      if (data.classrooms[0]) setClassroomId(data.classrooms[0].id);
    };
    loadClassrooms();
  }, []);

  const handleCreateSingle = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingSingle(true);
    try {
      const res = await fetch("/api/v1/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          gender,
          classroomId,
          nisn,
          birthPlace,
          birthDate,
          emergencyContact,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        student?: { studentUniqueId: string; fullName: string };
        error?: string;
      };
      if (!res.ok || !data.student) {
        toast.error(data.error ?? "Gagal menambahkan siswa baru.");
        return;
      }
      toast.success(
        `Siswa ${data.student.fullName} ditambahkan (${data.student.studentUniqueId}) beserta kartu QR 128-bit.`,
      );
      setFullName("");
      setNisn("");
      setBirthPlace("");
      setBirthDate("");
      setEmergencyContact("");
      setCrudRefreshKey((k) => k + 1);
      onStudentsChanged?.();
    } finally {
      setCreatingSingle(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        nama_lengkap: "Arif Budiman",
        jenis_kelamin: "L",
        kelas: classrooms[0]?.name ?? "VII-A",
        nisn: "0119000201",
        tempat_lahir: "Tangerang",
        tanggal_lahir: "2012-05-14",
        kontak_wali: "0812-1111-2222",
      },
      {
        nama_lengkap: "Putri Maharani",
        jenis_kelamin: "P",
        kelas: classrooms[1]?.name ?? "VII-B",
        nisn: "0119000202",
        tempat_lahir: "Tangerang",
        tanggal_lahir: "2012-08-21",
        kontak_wali: "0813-3333-4444",
      },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data Siswa");
    XLSX.writeFile(workbook, "template_siswa_sr8.xlsx");
    toast.success("Template Excel template_siswa_sr8.xlsx diunduh.");
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setImportResult(null);
    setParseWarnings([]);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const parsed = parseStudentWorkbook(workbook);

      setParsedRows(parsed.students);
      setDetectedFormat(parsed.format);
      setDetectedSheetCount(parsed.sheetCount);
      setParseWarnings(parsed.warnings);

      if (parsed.format === "MULTI_SHEET_ATTENDANCE") {
        toast.success(
          `Format Multi-Sheet SR 8 terdeteksi: ${parsed.students.length} siswa dari ${parsed.sheetCount} rombel.`,
        );
      } else {
        toast.success(
          `Terbaca ${parsed.students.length} baris siswa siap diimpor dari ${file.name}.`,
        );
      }
    } catch {
      toast.error("Gagal membaca file. Pastikan format .xlsx, .xls, atau .csv valid.");
    }
  };

  const handleBulkImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/v1/admin/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          students: parsedRows,
          autoCreateClassrooms,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        importedCount?: number;
        createdClassroomsCount?: number;
        errors?: Array<{ rowNumber: number; reason: string }>;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Gagal mengimpor data siswa.");
        setImportResult({ importedCount: 0, errors: data.errors ?? [] });
        return;
      }
      setImportResult({
        importedCount: data.importedCount ?? 0,
        createdClassroomsCount: data.createdClassroomsCount ?? 0,
        errors: data.errors ?? [],
      });
      const extraClassInfo =
        (data.createdClassroomsCount ?? 0) > 0
          ? ` (${data.createdClassroomsCount} rombel baru dibuat otomatis)`
          : "";
      toast.success(
        `${data.importedCount ?? 0} siswa berhasil diimpor${extraClassInfo} beserta ID unik & kartu QR 128-bit.`,
      );
      if ((data.importedCount ?? 0) > 0) {
        setParsedRows([]);
        setFileName("");
        setDetectedFormat(null);
        setDetectedSheetCount(0);
        setCrudRefreshKey((k) => k + 1);
        onStudentsChanged?.();
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {canCreateOrImport ? (
        <>
          {/* A. Tambah Siswa Satuan (Form) */}
      <form
        onSubmit={handleCreateSingle}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div>
          <h2 className="font-bold text-sm flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[var(--accent)]" />
            <span>Tambah Peserta Didik Satuan</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Sistem otomatis membuatkan ID Unik (<code className="font-mono-tabular">SR8-YYYY-XXXX</code>) dan token kartu QR 128-bit aktif.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Nama Lengkap *</label>
            <input
              required
              minLength={2}
              placeholder="Contoh: Arif Budiman"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Jenis Kelamin *</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "L" | "P")}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            >
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Kelas *</label>
            <select
              required
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">NISN (opsional)</label>
            <input
              placeholder="Contoh: 0119000201"
              value={nisn}
              onChange={(e) => setNisn(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Tempat Lahir</label>
            <input
              placeholder="Tangerang"
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Tanggal Lahir</label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-2">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Kontak Wali / Darurat</label>
            <input
              placeholder="Contoh: 0812-1111-2222 (Ibu/Ayah)"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={creatingSingle}
              className="w-full px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] disabled:opacity-60 min-h-[36px]"
            >
              {creatingSingle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>{creatingSingle ? "Menyimpan..." : "Simpan Siswa Baru"}</span>
            </button>
          </div>
        </div>
      </form>

      {/* B. Impor File Excel (.xlsx / .xls / .csv) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-sm flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[var(--accent)]" />
              <span>Impor Massal via File Excel (.xlsx / .xls) atau .csv</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Unggah file spreadsheet langsung — tidak perlu menempelkan teks CSV mentah. Pratinjau data tampil sebelum disimpan.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs font-semibold cursor-pointer active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Template Excel (.xlsx)</span>
          </button>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-default)] bg-[var(--bg-canvas)] p-6 text-center cursor-pointer hover:border-[var(--accent)] transition-colors">
          <Upload className="w-6 h-6 text-[var(--accent)]" />
          <div className="text-xs font-semibold">
            {fileName ? `File dipilih: ${fileName}` : "Klik untuk memilih file Excel (.xlsx, .xls) atau .csv"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Kolom wajib: <strong>nama_lengkap</strong>, <strong>jenis_kelamin</strong> (L/P), <strong>kelas</strong> (contoh: VII-A)
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {parseWarnings.length > 0 ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1 text-xs text-amber-800 dark:text-amber-300">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{parseWarnings.length} baris dilewati saat membaca file:</span>
            </div>
            <ul className="list-disc list-inside text-[11px] space-y-0.5">
              {parseWarnings.slice(0, 5).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {parsedRows.length > 0 ? (
          <div className="space-y-3">
            {detectedFormat === "MULTI_SHEET_ATTENDANCE" ? (
              <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs text-[var(--accent)] font-medium">
                Format <strong>Multi-Sheet Absensi SR 8</strong> terdeteksi:{" "}
                <strong>{parsedRows.length} siswa</strong> dari{" "}
                <strong>{detectedSheetCount} rombel</strong> siap diimpor langsung.
              </div>
            ) : null}

            <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoCreateClassrooms}
                onChange={(e) => setAutoCreateClassrooms(e.target.checked)}
                className="rounded border-[var(--border-default)]"
              />
              <span>
                Otomatis buat rombel/kelas baru jika belum ada di SIMPES (contoh: 7.1, 10.1)
              </span>
            </label>

            <div className="overflow-x-auto rounded-xl border border-[var(--border-default)]">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 text-left">Nama Lengkap</th>
                    <th className="px-3 py-2 text-center">L/P</th>
                    <th className="px-3 py-2 text-left">Kelas</th>
                    <th className="px-3 py-2 text-left">NISN</th>
                    <th className="px-3 py-2 text-left">Tgl Lahir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {parsedRows.slice(0, 10).map((r, i) => (
                    <tr key={`${r.fullName}-${i}`}>
                      <td className="px-3 py-2 font-medium">{r.fullName}</td>
                      <td className="px-3 py-2 text-center font-mono-tabular">{r.gender}</td>
                      <td className="px-3 py-2">{r.className}</td>
                      <td className="px-3 py-2 font-mono-tabular">{r.nisn ?? "-"}</td>
                      <td className="px-3 py-2 font-mono-tabular">{r.birthDate ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--text-muted)]">
                Menampilkan {Math.min(10, parsedRows.length)} dari {parsedRows.length} siswa siap diimpor.
              </span>
              <button
                type="button"
                disabled={importing}
                onClick={handleBulkImport}
                className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] disabled:opacity-60"
              >
                {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{importing ? "Mengimpor..." : `Simpan & Impor ${parsedRows.length} Siswa`}</span>
              </button>
            </div>
          </div>
        ) : null}

        {importResult ? (
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs space-y-1">
            <div className="font-semibold text-[var(--status-present)]">
              Berhasil diimpor: {importResult.importedCount} siswa
            </div>
            {importResult.errors.map((err) => (
              <div key={`${err.rowNumber}-${err.reason}`} className="text-rose-600 dark:text-rose-400">
                Baris {err.rowNumber}: {err.reason}
              </div>
            ))}
          </div>
        ) : null}
      </section>
        </>
      ) : null}

      {/* C. Daftar & Manajemen Data Siswa (Read / Update / Delete / Bulk Delete) */}
      <StudentCrudTable
        refreshKey={crudRefreshKey}
        capabilities={capabilities}
        onStudentsChanged={onStudentsChanged}
      />
    </div>
  );
};
