"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Drawer } from "vaul";
import { QrCameraViewport } from "@/components/attendance/qr-camera-viewport";
import { StatusPickerModal } from "@/components/attendance/status-picker-modal";
import {
  offlineDb,
  wipeOfflineDatabase,
  type OfflineAttendanceScan,
  type OfflineRosterStudent,
} from "@/modules/attendance/infrastructure/dexie-offline-store";

interface SyncReport {
  syncStatus: string;
  locationStatus: string;
  distanceMeters: number | null;
  syncedCount: number;
  skippedDuplicates: number;
  rejectedItems: Array<{ clientScanId: string; studentId: string; reason: string }>;
}

const playFeedbackBeep = (tone: "ok" | "warn") => {
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = tone === "ok" ? 880 : 420;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Ignore audio context block before gesture
  }
};

const captureCurrentGps = (): Promise<{
  lat: number;
  lng: number;
  accuracyMeters: number;
} | null> =>
  new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 6000 },
    );
  });

interface ScheduleOptions {
  assignments: Array<{
    id: string;
    teacherName: string;
    classroomId: string;
    className: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
  }>;
  classrooms: Array<{
    id: string;
    name: string;
    gradeLevel: number;
  }>;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
  }>;
}

function ScanAttendanceContent() {
  const searchParams = useSearchParams();
  const initialTypeParam = searchParams.get("type");
  const initialClassroomId = searchParams.get("classroomId");
  const initialSubjectId = searchParams.get("subjectId");
  const initialSlotParam = Number(searchParams.get("slot") ?? "1");
  const initialLabel = searchParams.get("label");
  const hasScheduleContext =
    initialTypeParam === "SUBJECT" && Boolean(initialClassroomId) && Boolean(initialSubjectId);

  const [roster, setRoster] = useState<OfflineRosterStudent[]>([]);
  const [scans, setScans] = useState<OfflineAttendanceScan[]>([]);
  const [sessionId, setSessionId] = useState<string>("");
  const [sessionType, setSessionType] = useState<"DAILY_IN" | "DAILY_OUT" | "SUBJECT">(
    hasScheduleContext ? "SUBJECT" : "DAILY_IN",
  );
  const [sessionSlot, setSessionSlot] = useState<number>(
    Number.isFinite(initialSlotParam) && initialSlotParam >= 1 ? initialSlotParam : 1,
  );
  const [classroomId, setClassroomId] = useState<string | null>(
    hasScheduleContext ? initialClassroomId : null,
  );
  const [subjectId, setSubjectId] = useState<string | null>(
    hasScheduleContext ? initialSubjectId : null,
  );
  const [scheduleLabel, setScheduleLabel] = useState<string | null>(
    hasScheduleContext ? initialLabel : null,
  );
  const [scheduleOptions, setScheduleOptions] = useState<ScheduleOptions>({
    assignments: [],
    classrooms: [],
    subjects: [],
  });
  const [substituteMode, setSubstituteMode] = useState(false);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [filter, setFilter] = useState<"missing" | "done">("missing");
  const [flashState, setFlashState] = useState<"idle" | "ok" | "warn">("idle");
  const [gpsStatus, setGpsStatus] = useState<string>("Mengambil GPS...");
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingDraftsCount, setPendingDraftsCount] = useState<number>(0);
  const [syncing, setSyncing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusPickerStudent, setStatusPickerStudent] = useState<OfflineRosterStudent | null>(null);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/schedules/my-options")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ScheduleOptions | null) => {
        if (active && data) setScheduleOptions(data);
      })
      .catch(() => {
        // Offline mode: ignore options fetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  const loadLocalAndSyncRoster = useCallback(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const activeClassroomKey = sessionType === "SUBJECT" ? classroomId : null;
    const activeSubjectKey = sessionType === "SUBJECT" ? subjectId : null;

    // 1. Ensure active local draft session exists in IndexedDB (scoped by sessionType/classroom/subject)
    let draft = await offlineDb.sessionDrafts
      .where("sessionDate")
      .equals(today)
      .filter(
        (d) =>
          !d.synced &&
          d.sessionType === sessionType &&
          (d.classroomId ?? null) === activeClassroomKey &&
          (d.subjectId ?? null) === activeSubjectKey,
      )
      .first();

    if (!draft) {
      const gps = await captureCurrentGps();
      setGpsStatus(gps ? `GPS Aktif (±${Math.round(gps.accuracyMeters)}m)` : "GPS Nonaktif");
      draft = {
        clientSessionId: crypto.randomUUID(),
        sessionType,
        sessionDate: today,
        classroomId: activeClassroomKey ?? undefined,
        subjectId: activeSubjectKey ?? undefined,
        startedAtIso: new Date().toISOString(),
        startLat: gps?.lat,
        startLng: gps?.lng,
        startAccuracyM: gps?.accuracyMeters,
        synced: false,
      };
      await offlineDb.sessionDrafts.put(draft);
    } else {
      setGpsStatus(draft.startLat ? "GPS Sesi Tercatat" : "GPS Nonaktif");
    }

    setSessionId(draft.clientSessionId);

    // 2. Load local scans for this session
    const existingScans = await offlineDb.scanEntries
      .where("clientSessionId")
      .equals(draft.clientSessionId)
      .toArray();
    setScans(existingScans);

    const unsyncedCount = await offlineDb.sessionDrafts
      .filter((d) => !d.synced)
      .count();
    setPendingDraftsCount(unsyncedCount);

    // 3. Load cached roster immediately, then refresh from /api/v1/roster when online
    const cachedRoster = await offlineDb.roster.toArray();
    if (cachedRoster.length > 0) setRoster(cachedRoster);

    try {
      const res = await fetch("/api/v1/roster");
      if (res.status === 401) {
        await wipeOfflineDatabase();
        toast.error("Sesi berakhir. Cache lokal telah dibersihkan.");
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as { roster: OfflineRosterStudent[] };
        await offlineDb.roster.clear();
        await offlineDb.roster.bulkPut(json.roster);
        setRoster(json.roster);
      }
    } catch {
      // Offline mode: keep IndexedDB cached roster
    }
  }, [sessionType, classroomId, subjectId]);

  useEffect(() => {
    loadLocalAndSyncRoster();
  }, [loadLocalAndSyncRoster]);

  const effectiveRoster = useMemo(
    () =>
      classroomId
        ? roster.filter((s) => s.classroomId === classroomId)
        : roster,
    [roster, classroomId],
  );

  const scannedMap = useMemo(
    () => new Map(scans.map((s) => [s.studentId, s])),
    [scans],
  );

  const missingStudents = useMemo(
    () => effectiveRoster.filter((s) => !scannedMap.has(s.studentId)),
    [effectiveRoster, scannedMap],
  );
  const doneStudents = useMemo(
    () => effectiveRoster.filter((s) => scannedMap.has(s.studentId)),
    [effectiveRoster, scannedMap],
  );

  const triggerFlash = (state: "ok" | "warn") => {
    setFlashState(state);
    window.setTimeout(() => setFlashState("idle"), 450);
  };

  const recordStudentLocally = useCallback(
    async (
      student: OfflineRosterStudent,
      method: "QR_SCAN" | "MANUAL_FALLBACK",
      status: OfflineAttendanceScan["status"] = "PRESENT",
      notes?: string,
    ) => {
      if (!sessionId) return;

      if (scannedMap.has(student.studentId)) {
        triggerFlash("warn");
        playFeedbackBeep("warn");
        toast.warning(`${student.shortName} sudah tercatat pada sesi ini.`);
        return;
      }

      const newEntry: OfflineAttendanceScan = {
        clientScanId: crypto.randomUUID(),
        clientSessionId: sessionId,
        studentId: student.studentId,
        status,
        method,
        scannedAtIso: new Date().toISOString(),
        notes,
      };

      await offlineDb.scanEntries.put(newEntry);
      setScans((prev) => [newEntry, ...prev]);
      triggerFlash("ok");
      playFeedbackBeep("ok");
      toast.success(
        `${status === "PRESENT" ? (method === "MANUAL_FALLBACK" ? "Manual" : "Hadir") : status} — ${student.shortName} (${student.className})`,
      );
    },
    [scannedMap, sessionId],
  );

  const handleQrToken = useCallback(
    async (qrToken: string) => {
      const matched = effectiveRoster.find((s) => s.qrToken === qrToken);
      if (!matched) {
        triggerFlash("warn");
        playFeedbackBeep("warn");
        toast.error("QR tidak dikenali atau di luar kelas/otoritas Anda.");
        return;
      }
      await recordStudentLocally(matched, "QR_SCAN");
    },
    [effectiveRoster, recordStudentLocally],
  );

  const handleSimulateNextScan = async () => {
    const nextStudent = missingStudents[0];
    if (!nextStudent) {
      triggerFlash("warn");
      toast.info("Seluruh siswa pada roster sesi ini sudah tercatat.");
      return;
    }
    await handleQrToken(nextStudent.qrToken);
  };

  const handleBatchSync = async () => {
    if (!sessionId || scans.length === 0) {
      toast.warning("Belum ada absensi yang tercatat untuk disinkronkan.");
      return;
    }

    if (sessionType === "SUBJECT" && (!classroomId || !subjectId)) {
      toast.warning("Pilih Kelas dan Mata Pelajaran terlebih dahulu sebelum sinkronisasi sesi mapel.");
      return;
    }

    setSyncing(true);
    try {
      const draft = await offlineDb.sessionDrafts.get(sessionId);
      const syncGps = await captureCurrentGps();

      const res = await fetch("/api/v1/attendance/sessions/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSessionId: sessionId,
          sessionType,
          sessionDate: draft?.sessionDate ?? new Date().toISOString().slice(0, 10),
          sessionSlot,
          classroomId: sessionType === "SUBJECT" ? classroomId : null,
          subjectId: sessionType === "SUBJECT" ? subjectId : null,
          startedAtIso: draft?.startedAtIso ?? new Date().toISOString(),
          clientSubmittedAtIso: new Date().toISOString(),
          gps: syncGps,
          entries: scans,
        }),
      });

      if (res.status === 401) {
        await wipeOfflineDatabase();
        toast.error("Sesi berakhir. Cache lokal telah dibersihkan.");
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Gagal menyinkronkan sesi.");
        return;
      }

      await offlineDb.sessionDrafts.update(sessionId, { synced: true });
      const remaining = await offlineDb.sessionDrafts.filter((d) => !d.synced).count();
      setPendingDraftsCount(remaining);
      setSyncReport(data as SyncReport);
      setDrawerOpen(true);
      toast.success(`Batch sync selesai: ${data.syncedCount} siswa tersimpan.`);
    } catch {
      toast.error("Koneksi offline. Data tetap aman tersimpan di perangkat Anda.");
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const handleOnline = () => {
      setIsOnline(true);
      if (scans.length > 0) {
        toast.info(
          `Koneksi internet kembali aktif. Anda memiliki ${scans.length} scan lokal yang siap disinkronkan.`,
          {
            action: {
              label: "Sinkronkan",
              onClick: () => {
                void handleBatchSync();
              },
            },
          },
        );
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.warning("Mode offline aktif. Hasil scan tetap aman tersimpan di perangkat ini.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scans.length]);

  const progressPct =
    effectiveRoster.length > 0
      ? Math.round((doneStudents.length / effectiveRoster.length) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Top Status Strip */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-bold text-sm leading-tight">Scan Absensi QR (Offline)</h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              {sessionType === "SUBJECT" ? `Mapel Jam #${sessionSlot}` : sessionType === "DAILY_IN" ? "Masuk Harian" : "Pulang Harian"} • IndexedDB Lokal
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
              isOnline
                ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                : "bg-[var(--status-late-bg)] text-[var(--status-late)]"
            }`}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {isOnline ? "Online" : "Offline (Lokal)"}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)] text-[11px] font-semibold">
            <MapPin className="w-3 h-3" /> {gpsStatus}
          </span>
        </div>
      </header>

      {/* Offline Mode Info Strip */}
      {!isOnline ? (
        <div className="max-w-5xl w-full mx-auto px-4 pt-3">
          <div className="rounded-xl border border-[var(--status-late)]/30 bg-[var(--status-late-bg)] px-3.5 py-2 flex items-center gap-2 text-xs text-[var(--status-late)]">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Mode offline aktif — seluruh scan tersimpan aman di IndexedDB perangkat Anda
              {pendingDraftsCount > 0 ? ` (${pendingDraftsCount} draf menunggu sinkronisasi)` : ""}
              . Tekan <strong>Sinkronkan</strong> setelah kembali terhubung Wi-Fi.
            </span>
          </div>
        </div>
      ) : null}

      {/* Active Teaching Schedule Beacon Banner */}
      {hasScheduleContext ? (
        <div className="max-w-5xl w-full mx-auto px-4 pt-3">
          <div className="rounded-xl border border-[var(--status-present)]/30 bg-[var(--status-present-bg)] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[var(--status-present)]">
            <Radio className="w-4 h-4 shrink-0 animate-pulse" />
            <div className="min-w-0">
              <strong className="font-bold">
                Sedang Mengajar: {scheduleLabel ?? "Sesi Mata Pelajaran"} • Jam #{sessionSlot}
              </strong>
              <span className="ml-1.5 opacity-90">
                — Sinkronisasi absen ini otomatis menyalakan Live Beacon di Dashboard.
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Dynamic Session Context Selector */}
      <div className="max-w-5xl w-full mx-auto px-4 pt-3 space-y-2.5">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Pilih Jenis Sesi"
            value={sessionType}
            disabled={hasScheduleContext}
            onChange={(e) => {
              const nextType = e.target.value as typeof sessionType;
              setSessionType(nextType);
              if (nextType !== "SUBJECT") {
                setClassroomId(null);
                setSubjectId(null);
                setScheduleLabel(null);
                setSelectedAssignmentId("");
              }
            }}
            className="px-3 py-1.5 text-xs font-semibold rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] disabled:opacity-75"
          >
            <option value="DAILY_IN">Harian — Masuk Pagi</option>
            <option value="DAILY_OUT">Harian — Pulang</option>
            <option value="SUBJECT">Sesi Mata Pelajaran (Guru Mapel)</option>
          </select>
          {sessionType === "SUBJECT" ? (
            <select
              aria-label="Pilih Jam Pelajaran"
              value={sessionSlot}
              disabled={hasScheduleContext}
              onChange={(e) => setSessionSlot(Number(e.target.value))}
              className="px-3 py-1.5 text-xs font-semibold rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] disabled:opacity-75"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => (
                <option key={slot} value={slot}>
                  Jam Pelajaran #{slot}
                </option>
              ))}
            </select>
          ) : null}
        </div>

        {/* Manual SUBJECT Class & Subject Picker (including Substitute / Extra Class Mode) */}
        {sessionType === "SUBJECT" && !hasScheduleContext ? (
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                Pilih Kelas &amp; Mata Pelajaran (Menyalakan Live Beacon)
              </span>
              <button
                type="button"
                onClick={() => {
                  setSubstituteMode((prev) => !prev);
                  setSelectedAssignmentId("");
                }}
                className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                {substituteMode ? "Kembali ke Penugasan Saya" : "Mode Guru Pengganti / Kelas Lain"}
              </button>
            </div>

            {!substituteMode && scheduleOptions.assignments.length > 0 ? (
              <select
                aria-label="Pilih Penugasan Guru Mapel"
                value={selectedAssignmentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedAssignmentId(id);
                  const found = scheduleOptions.assignments.find((a) => a.id === id);
                  if (found) {
                    setClassroomId(found.classroomId);
                    setSubjectId(found.subjectId);
                    setScheduleLabel(`${found.subjectName} • Kelas ${found.className}`);
                  } else {
                    setClassroomId(null);
                    setSubjectId(null);
                    setScheduleLabel(null);
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
              >
                <option value="">-- Pilih Penugasan (Kelas &amp; Mapel) --</option>
                {scheduleOptions.assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    Kelas {a.className} • {a.subjectCode} ({a.subjectName})
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  aria-label="Pilih Kelas"
                  value={classroomId ?? ""}
                  onChange={(e) => {
                    const nextClsId = e.target.value || null;
                    setClassroomId(nextClsId);
                    const cls = scheduleOptions.classrooms.find((c) => c.id === nextClsId);
                    const sub = scheduleOptions.subjects.find((s) => s.id === subjectId);
                    setScheduleLabel(
                      cls && sub ? `${sub.name} • Kelas ${cls.name}` : null,
                    );
                  }}
                  className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {scheduleOptions.classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      Kelas {c.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Pilih Mata Pelajaran"
                  value={subjectId ?? ""}
                  onChange={(e) => {
                    const nextSubId = e.target.value || null;
                    setSubjectId(nextSubId);
                    const cls = scheduleOptions.classrooms.find((c) => c.id === classroomId);
                    const sub = scheduleOptions.subjects.find((s) => s.id === nextSubId);
                    setScheduleLabel(
                      cls && sub ? `${sub.name} • Kelas ${cls.name}` : null,
                    );
                  }}
                  className="px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)]"
                >
                  <option value="">-- Pilih Mata Pelajaran --</option>
                  {scheduleOptions.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scheduleLabel ? (
              <p className="text-[11px] text-[var(--status-present)] font-medium">
                Konteks aktif: {scheduleLabel} • Jam #{sessionSlot} (roster otomatis difilter ke kelas ini).
              </p>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                Wajib pilih Kelas dan Mapel agar sinkronisasi menyalakan Live Teaching Beacon di Dashboard.
              </p>
            )}
          </div>
        ) : null}
      </div>

      {/* Split View Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Left/Top 55%: Camera QR */}
        <section className="space-y-3">
          <QrCameraViewport onDetectToken={handleQrToken} flashState={flashState} />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSimulateNextScan}
              className="flex-1 py-2.5 px-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform min-h-[42px]"
            >
              Simulasi Scan QR Berikutnya
            </button>
            <button
              type="button"
              onClick={loadLocalAndSyncRoster}
              aria-label="Muat ulang roster lokal"
              className="px-3.5 py-2.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.97] min-h-[42px]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Roster
            </button>
          </div>
        </section>

        {/* Right/Bottom 45%: Operational Sheet */}
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <strong className="text-sm font-mono-tabular">
              {doneStudents.length} / {effectiveRoster.length} Siswa Tercatat
            </strong>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--status-late-bg)] text-[var(--status-late)] text-[11px] font-semibold">
              <AlertTriangle className="w-3 h-3" /> Draf Lokal
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--status-present)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Filter Pills */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFilter("missing")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 ${
                filter === "missing"
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                  : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
              }`}
            >
              Belum Absen ({missingStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("done")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer active:scale-95 ${
                filter === "done"
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                  : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
              }`}
            >
              Tercatat ({doneStudents.length})
            </button>
          </div>

          {/* Student List */}
          <div className="divide-y divide-[var(--border-default)] max-h-[290px] overflow-y-auto">
            {(filter === "missing" ? missingStudents : doneStudents).map((student) => {
              const entry = scannedMap.get(student.studentId);
              const initials = student.shortName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              return (
                <div key={student.studentId} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center font-bold text-xs shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{student.shortName}</div>
                      <div className="text-xs text-[var(--text-muted)] font-mono-tabular flex flex-wrap items-center gap-1.5">
                        <span>
                          {student.className}
                          {student.careGroupId ? ` • ${student.careGroupId}` : ""}
                        </span>
                        {sessionType === "SUBJECT" &&
                        student.todayDailyStatus &&
                        ["SICK", "EXCUSED", "ABSENT", "DISPENSATION"].includes(
                          student.todayDailyStatus,
                        ) ? (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-sans font-semibold ${
                              student.todayDailyStatus === "SICK"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : student.todayDailyStatus === "EXCUSED"
                                  ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                                  : student.todayDailyStatus === "DISPENSATION"
                                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                    : "bg-[var(--status-absent-bg)] text-[var(--status-absent)]"
                            }`}
                          >
                            Pagi:{" "}
                            {student.todayDailyStatus === "SICK"
                              ? "Sakit"
                              : student.todayDailyStatus === "EXCUSED"
                                ? "Izin"
                                : student.todayDailyStatus === "DISPENSATION"
                                  ? "Dispensasi"
                                  : "Alpha"}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  {!entry ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => recordStudentLocally(student, "MANUAL_FALLBACK")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-95"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> Lupa Kartu
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusPickerStudent(student)}
                        className="px-2.5 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold text-[var(--status-late)] hover:bg-[var(--status-late-bg)] cursor-pointer active:scale-95"
                      >
                        S/I/A/P
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        entry.status === "PRESENT"
                          ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                          : "bg-[var(--status-late-bg)] text-[var(--status-late)]"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {entry.status === "PRESENT"
                        ? entry.method === "MANUAL_FALLBACK"
                          ? "Manual"
                          : "Hadir"
                        : entry.status}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Primary Batch Sync CTA */}
          <button
            type="button"
            disabled={syncing || scans.length === 0}
            onClick={handleBatchSync}
            className="w-full mt-1 py-3 px-4 rounded-full bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.97] transition-transform min-h-[44px] disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4" />}
            <span>
              {syncing
                ? "Menyinkronkan Batch..."
                : `Selesaikan & Sinkronkan Sesi (${scans.length} Siswa)`}
            </span>
          </button>
        </section>
      </main>

      {/* Vaul Spring Bottom Sheet for Partial Success Report */}
      <Drawer.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 bg-black/55 z-30" />
          <Drawer.Content className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md rounded-t-3xl bg-[var(--bg-surface)] border-t border-[var(--border-default)] p-5 outline-none">
            <div className="w-10 h-1 rounded-full bg-[var(--border-default)] mx-auto mb-4" />
            <Drawer.Title className="font-bold text-base mb-1">
              Ringkasan Sinkronisasi Batch
            </Drawer.Title>
            <Drawer.Description className="text-xs text-[var(--text-muted)] mb-4">
              1 permintaan API batch telah diproses oleh server SIMPES SR 8.
            </Drawer.Description>

            {syncReport ? (
              <div className="space-y-2.5 mb-5 text-xs">
                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--status-present-bg)] text-[var(--status-present)] font-semibold">
                  <span>Tersimpan ke server</span>
                  <span className="font-mono-tabular">{syncReport.syncedCount} siswa</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium">
                  <span>Status Lokasi / Sesi</span>
                  <span className="font-mono-tabular">
                    {syncReport.locationStatus} • {syncReport.syncStatus}
                  </span>
                </div>
                {syncReport.rejectedItems.length > 0 ? (
                  <div className="px-3 py-2.5 rounded-xl bg-[var(--status-absent-bg)] text-[var(--status-absent)]">
                    <strong>{syncReport.rejectedItems.length} entri ditolak:</strong>
                    <ul className="mt-1 list-disc list-inside space-y-0.5">
                      {syncReport.rejectedItems.map((item) => (
                        <li key={item.clientScanId}>{item.reason}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="w-full py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[42px]"
            >
              Tutup
            </button>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* Animated Status Picker Modal (S/I/A/P/D/T) */}
      <StatusPickerModal
        student={statusPickerStudent}
        onClose={() => setStatusPickerStudent(null)}
        onConfirm={async (student, status, notes) => {
          await recordStudentLocally(student, "MANUAL_FALLBACK", status, notes);
          setStatusPickerStudent(null);
        }}
      />
    </div>
  );
}

export default function ScanAttendancePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
          Memuat Scanner QR Absensi...
        </div>
      }
    >
      <ScanAttendanceContent />
    </Suspense>
  );
}
