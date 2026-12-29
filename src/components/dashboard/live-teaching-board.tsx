"use client";

import { Clock, MapPin, QrCode, Radio } from "lucide-react";
import Link from "next/link";
import type {
  LiveTeachingItem,
  NextUpcomingSlot,
} from "@/modules/identity-access/domain/live-teaching-beacon";

interface LiveTeachingBoardProps {
  serverTimeWibLabel: string;
  isoDate: string;
  activeClasses: LiveTeachingItem[];
  nextUpcomingSlot: NextUpcomingSlot | null;
  currentUserId: string;
}

export const LiveTeachingBoard = ({
  serverTimeWibLabel,
  isoDate,
  activeClasses,
  nextUpcomingSlot,
  currentUserId,
}: LiveTeachingBoardProps) => {
  const confirmedCount = activeClasses.filter(
    (c) => c.beaconStatus === "ACTIVE_BEACON" || c.beaconStatus === "UNSCHEDULED_BEACON",
  ).length;

  return (
    <section className="rounded-2xl border border-[var(--accent)]/30 bg-[var(--bg-surface)] p-4 lg:p-5 shadow-sm space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-default)]">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            {activeClasses.length > 0 ? (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--status-present)] opacity-75" />
            ) : null}
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                activeClasses.length > 0
                  ? "bg-[var(--status-present)]"
                  : "bg-[var(--text-muted)]"
              }`}
            />
          </span>
          <h2 className="font-bold text-sm lg:text-base leading-tight">
            Guru Sedang Mengajar Saat Ini
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] text-[11px] font-mono-tabular text-[var(--text-muted)]">
            {serverTimeWibLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
            activeClasses.length > 0
              ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
              : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          {activeClasses.length > 0
            ? `${activeClasses.length} Kelas Aktif (${confirmedCount} Beacon)`
            : "Di Luar Jam KBM"}
        </span>
      </div>

      {/* Cards Grid or Empty State */}
      {activeClasses.length === 0 ? (
        <div className="rounded-xl bg-[var(--bg-canvas)] border border-dashed border-[var(--border-default)] px-4 py-5 text-center space-y-1.5">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Tidak ada guru yang sedang mengajar atau menyalakan beacon absensi saat ini.
          </p>
          {nextUpcomingSlot ? (
            <p className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5 flex-wrap justify-center">
              <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>
                Jadwal berikutnya: <strong>{nextUpcomingSlot.subjectCode}</strong> Kelas{" "}
                <strong>{nextUpcomingSlot.className}</strong> ({nextUpcomingSlot.startTime}–
                {nextUpcomingSlot.endTime}) • {nextUpcomingSlot.teacherName}
              </span>
            </p>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              Jadwal KBM akan muncul otomatis saat masuk jam pelajaran atau saat guru melakukan sinkronisasi absensi mapel.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeClasses.map((item) => {
            const isBeaconLive =
              item.beaconStatus === "ACTIVE_BEACON" ||
              item.beaconStatus === "UNSCHEDULED_BEACON";
            const isOwnPending = !isBeaconLive && item.teacherId === currentUserId;
            const scanHref = `/scan?type=SUBJECT&classroomId=${encodeURIComponent(
              item.classroomId,
            )}&subjectId=${encodeURIComponent(item.subjectId)}&slot=${
              item.slotNumber
            }&label=${encodeURIComponent(`${item.subjectName} • Kelas ${item.className}`)}`;

            return (
              <article
                key={item.key}
                className="relative overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 flex flex-col gap-2"
              >
                {/* Top Status Strip */}
                <div
                  className={`absolute top-0 left-0 right-0 h-1 ${
                    isBeaconLive ? "bg-[var(--status-present)]" : "bg-[var(--status-late)]"
                  }`}
                />

                <div className="pt-1 flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold tracking-wide uppercase">
                    {item.subjectCode} • KELAS {item.className}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      isBeaconLive
                        ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                        : "bg-[var(--status-late-bg)] text-[var(--status-late)]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isBeaconLive
                          ? "bg-[var(--status-present)]"
                          : "bg-[var(--status-late)]"
                      }`}
                    />
                    {isBeaconLive
                      ? item.beaconStatus === "UNSCHEDULED_BEACON"
                        ? "Sedang Mengajar (Beacon)"
                        : "Sedang Mengajar"
                      : "Terjadwal • Belum Absen"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[10px] font-mono-tabular text-[var(--text-primary)]">
                    {item.timeRangeLabel}
                  </span>
                </div>

                <div className="font-bold text-sm leading-snug text-[var(--text-primary)] truncate">
                  {item.teacherName}
                </div>

                <div className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 shrink-0 text-[var(--accent)]" />
                  <span className="truncate">
                    {item.roomName ?? `Ruang ${item.className}`} • {isoDate}
                  </span>
                </div>

                <div className="mt-auto pt-2 border-t border-[var(--border-default)] flex items-center justify-between gap-2 text-[11px]">
                  {isBeaconLive ? (
                    <span className="font-medium text-[var(--status-present)] truncate">
                      Beacon Absen • {item.beaconAtWib} • {item.presentStudentsCount}/
                      {item.recordedStudentsCount} hadir
                    </span>
                  ) : isOwnPending ? (
                    <Link
                      href={scanHref}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer active:scale-[0.97] transition-transform"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      Mulai Absen Mapel
                    </Link>
                  ) : (
                    <span className="text-[var(--text-muted)] truncate">
                      Jadwal Terjadwal • Menunggu Absen Mapel
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
