"use client";

import { Award, BookOpen, CalendarCheck2, FileText, Moon, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { useAppTheme } from "@/components/providers/app-providers";
import type { ParentSafeStudentProfile } from "@/modules/student-profile/domain/parent-profile-projection";

interface LinkedChild {
  id: string;
  studentUniqueId: string;
  fullName: string;
  className: string;
}

type ParentTab = "absensi" | "prestasi" | "rapor" | "catatan";

export default function ParentPortalPage() {
  const { theme, toggleTheme } = useAppTheme();
  const [childrenList, setChildrenList] = useState<LinkedChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [profile, setProfile] = useState<ParentSafeStudentProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ParentTab>("absensi");

  useEffect(() => {
    const loadChildren = async () => {
      const res = await fetch("/api/v1/parent/children");
      if (res.ok) {
        const data = (await res.json()) as { children: LinkedChild[] };
        setChildrenList(data.children);
        if (data.children[0]) setSelectedChildId(data.children[0].id);
      }
    };
    loadChildren();
  }, []);

  useEffect(() => {
    if (!selectedChildId) return;
    const loadChildProfile = async () => {
      const res = await fetch(`/api/v1/parent/children/${selectedChildId}`);
      if (res.ok) {
        const data = (await res.json()) as { profile: ParentSafeStudentProfile };
        setProfile(data.profile);
      }
    };
    loadChildProfile();
  }, [selectedChildId]);

  const TABS: Array<{ id: ParentTab; label: string; icon: typeof CalendarCheck2 }> = [
    { id: "absensi", label: "Absensi", icon: CalendarCheck2 },
    { id: "prestasi", label: "Prestasi", icon: Award },
    { id: "rapor", label: "Rapor Final", icon: BookOpen },
    { id: "catatan", label: "Catatan Publik", icon: FileText },
  ];

  const initials = profile
    ? profile.fullName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "SR";

  const circumference = 2 * Math.PI * 28;
  const dashOffset = profile ? circumference * (1 - profile.attendanceRatePct / 100) : 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-12">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-[var(--accent-fg)]"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            SR8
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">Portal Orang Tua SR 8</h1>
            <p className="text-[11px] text-[var(--text-muted)]">Akses Read-Only Profil Anak</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti tema"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center cursor-pointer active:scale-95"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <LogoutButton />
        </div>
      </header>

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {childrenList.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {childrenList.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => setSelectedChildId(child.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                  selectedChildId === child.id
                    ? "bg-[var(--accent)] text-[var(--accent-fg)] border-transparent"
                    : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
                }`}
              >
                {child.fullName} ({child.className})
              </button>
            ))}
          </div>
        ) : null}

        {!profile ? (
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
            {childrenList.length === 0
              ? "Belum ada peserta didik yang tertaut ke akun Anda. Hubungi Admin SR 8."
              : "Memuat profil anak..."}
          </div>
        ) : (
          <>
            <section
              className="rounded-2xl p-5 text-white"
              style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
            >
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 shrink-0">
                  <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                    <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="4" />
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="4"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-2 rounded-full bg-white/20 flex items-center justify-center font-bold text-lg">
                    {initials}
                  </div>
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-lg leading-tight">{profile.fullName}</h2>
                  <p className="text-xs opacity-90 font-mono-tabular mt-1">
                    {profile.studentUniqueId} • Kelas {profile.className}
                    {profile.careGroupCode ? ` • Asuh ${profile.careGroupCode}` : ""}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/20 text-center">
                <div>
                  <div className="text-[11px] opacity-80">Kehadiran</div>
                  <div className="font-bold font-mono-tabular text-base">{profile.attendanceRatePct}%</div>
                </div>
                <div>
                  <div className="text-[11px] opacity-80">Prestasi</div>
                  <div className="font-bold font-mono-tabular text-base">{profile.achievements.length}</div>
                </div>
                <div>
                  <div className="text-[11px] opacity-80">Rapor Final</div>
                  <div className="font-bold font-mono-tabular text-base">
                    {profile.reportCard?.averageScore ?? "-"}
                  </div>
                </div>
              </div>
            </section>

            <nav className="flex gap-1.5 overflow-x-auto pb-1">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer active:scale-95 ${
                      active
                        ? "bg-[var(--text-primary)] text-[var(--bg-surface)] border-transparent"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-default)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {tab.label}
                  </button>
                );
              })}
            </nav>

            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
              {activeTab === "absensi" ? (
                <div className="divide-y divide-[var(--border-default)]">
                  {profile.attendanceLogs.map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-sm">{log.date} • {log.sessionType}</div>
                        <div className="text-xs font-mono-tabular text-[var(--text-muted)]">{log.scannedAt}</div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-present-bg)] text-[var(--status-present)] text-[11px] font-semibold">
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeTab === "prestasi" ? (
                <div className="divide-y divide-[var(--border-default)]">
                  {profile.achievements.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{a.title}</div>
                        <div className="text-xs text-[var(--text-muted)]">{a.category} • {a.achievedDate}</div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-info-bg)] text-[var(--status-info)] text-[11px] font-semibold">
                        {a.level}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeTab === "rapor" ? (
                !profile.reportCard ? (
                  <p className="text-xs text-[var(--text-muted)]">Rapor semester ini belum difinalisasi oleh sekolah.</p>
                ) : (
                  <div className="space-y-3">
                    {profile.reportCard.homeroomNotes ? (
                      <p className="text-xs bg-[var(--bg-subtle)] p-3 rounded-xl text-[var(--text-primary)]">
                        <strong>Catatan Wali Kelas:</strong> {profile.reportCard.homeroomNotes}
                      </p>
                    ) : null}
                    <div className="divide-y divide-[var(--border-default)]">
                      {profile.reportCard.scores.map((s) => (
                        <div key={s.subject} className="py-2.5 flex items-center justify-between">
                          <div>
                            <div className="font-semibold text-sm">{s.subject}</div>
                            <div className="text-xs text-[var(--text-muted)]">{s.description}</div>
                          </div>
                          <strong className="font-mono-tabular">{s.score}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              ) : null}

              {activeTab === "catatan" ? (
                profile.publicNotes.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">Belum ada catatan perkembangan publik.</p>
                ) : (
                  <div className="divide-y divide-[var(--border-default)]">
                    {profile.publicNotes.map((n) => (
                      <div key={n.id} className="py-2.5 space-y-1">
                        <div className="font-semibold text-sm">{n.title}</div>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">{n.content}</p>
                      </div>
                    ))}
                  </div>
                )
              ) : null}
            </section>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] px-1">
              <ShieldCheck className="w-4 h-4 text-[var(--status-present)] shrink-0" />
              <span>Halaman ini bersifat Read-Only dan hanya menampilkan informasi milik anak Anda.</span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
