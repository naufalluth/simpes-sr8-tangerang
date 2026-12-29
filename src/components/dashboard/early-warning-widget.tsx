"use client";

import { AlertTriangle, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface EarlyWarningItem {
  studentId: string;
  studentUniqueId: string;
  fullName: string;
  className: string;
  absentCount: number;
  lateCount: number;
  level: "HIGH" | "MEDIUM";
  reason: string;
}

export const EarlyWarningWidget = () => {
  const [alerts, setAlerts] = useState<EarlyWarningItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAlerts = async () => {
      try {
        const res = await fetch("/api/v1/attendance/early-warning");
        if (res.ok) {
          const data = (await res.json()) as { alerts: EarlyWarningItem[] };
          setAlerts(data.alerts);
        }
      } finally {
        setLoading(false);
      }
    };
    loadAlerts();
  }, []);

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--status-late)]" />
          <h2 className="font-bold text-sm">Deteksi Dini Ketidakhadiran (14 Hari Terakhir)</h2>
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">Sinkron ke Watchlist MSGC BK</span>
      </div>

      {loading ? (
        <div className="text-xs text-[var(--text-muted)] py-3">Menganalisis tren kehadiran...</div>
      ) : alerts.length === 0 ? (
        <div className="text-xs text-[var(--status-present)] py-2 font-medium">
          Seluruh siswa dalam scope berada pada batas kehadiran normal.
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-default)]">
          {alerts.map((item) => (
            <Link
              key={item.studentId}
              href={`/students/${item.studentId}`}
              className="py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] -mx-2 px-2 rounded-xl transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <strong className="text-sm">{item.fullName}</strong>
                  <span className="text-xs font-mono-tabular text-[var(--text-muted)]">
                    {item.className}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                      item.level === "HIGH"
                        ? "bg-[var(--status-absent-bg)] text-[var(--status-absent)]"
                        : "bg-[var(--status-late-bg)] text-[var(--status-late)]"
                    }`}
                  >
                    {item.level === "HIGH" ? "Prioritas Tinggi" : "Pantau"}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.reason}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
};
