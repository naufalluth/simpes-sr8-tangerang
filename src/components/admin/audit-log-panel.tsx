"use client";

import { RefreshCw, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface AuditLogEntry {
  id: string;
  actorType: string;
  action: string;
  entityType: string;
  metadata: Record<string, unknown> | null;
  createdAtIso: string;
}

export const AuditLogPanel = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/audit-logs");
      if (res.ok) {
        const data = (await res.json()) as { logs: AuditLogEntry[] };
        setLogs(data.logs);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-sm">Audit Log Aktivitas Kritis (Append-Only)</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Mencatat perubahan hak akses, revoke QR, void sesi, dan akses API satelit.
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-default)] text-xs font-semibold hover:bg-[var(--bg-subtle)] cursor-pointer active:scale-95"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
        </button>
      </div>

      <div className="divide-y divide-[var(--border-default)]">
        {loading ? (
          <div className="py-6 text-center text-xs text-[var(--text-muted)]">Memuat log...</div>
        ) : logs.length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--text-muted)]">
            Belum ada catatan audit.
          </div>
        ) : (
          logs.map((log) => {
            const isDenied = log.action.includes("DENIED") || log.action.includes("VOID");
            return (
              <div key={log.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-mono-tabular ${
                        isDenied
                          ? "bg-[var(--status-absent-bg)] text-[var(--status-absent)]"
                          : "bg-[var(--accent-soft)] text-[var(--accent)]"
                      }`}
                    >
                      {isDenied ? <ShieldAlert className="w-3 h-3" /> : null}
                      {log.action}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{log.actorType}</span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                    {log.createdAtIso.slice(0, 16).replace("T", " ")} UTC
                  </span>
                </div>
                {log.metadata ? (
                  <div className="text-[11px] font-mono-tabular text-[var(--text-muted)] bg-[var(--bg-subtle)] rounded-lg px-2.5 py-1.5 overflow-x-auto">
                    {JSON.stringify(log.metadata)}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
