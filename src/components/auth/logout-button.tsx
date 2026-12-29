"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { wipeOfflineDatabase } from "@/modules/attendance/infrastructure/dexie-offline-store";

export const LogoutButton = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      // Security: Always wipe local IndexedDB roster & drafts on logout
      await wipeOfflineDatabase();
      await fetch("/api/v1/auth/logout", { method: "POST" });
      toast.success("Berhasil keluar. Cache lokal telah dibersihkan.");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Gagal keluar. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleLogout}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-absent)] cursor-pointer active:scale-[0.97] transition-transform min-h-[38px] disabled:opacity-50"
    >
      <LogOut className="w-3.5 h-3.5" />
      <span>{loading ? "Keluar..." : "Keluar"}</span>
    </button>
  );
};
