"use client";

import { Check, Minus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface RoleItem {
  code: string;
  name: string;
}
interface PermissionItem {
  code: string;
  description: string | null;
}

export const PermissionMatrixPanel = () => {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [grants, setGrants] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMatrix = async () => {
      try {
        const res = await fetch("/api/v1/admin/permissions/matrix");
        if (res.ok) {
          const data = (await res.json()) as {
            roles: RoleItem[];
            permissions: PermissionItem[];
            grants: Record<string, string[]>;
          };
          setRoles(data.roles);
          setPermissions(data.permissions);
          setGrants(data.grants);
        }
      } finally {
        setLoading(false);
      }
    };
    loadMatrix();
  }, []);

  const handleToggle = async (roleCode: string, permissionCode: string) => {
    const current = grants[roleCode] ?? [];
    const nextGranted = !current.includes(permissionCode);

    const res = await fetch("/api/v1/admin/permissions/matrix", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleCode, permissionCode, granted: nextGranted }),
    });

    if (!res.ok) {
      toast.error("Gagal memperbarui matriks izin.");
      return;
    }

    setGrants((prev) => ({
      ...prev,
      [roleCode]: nextGranted
        ? [...(prev[roleCode] ?? []), permissionCode]
        : (prev[roleCode] ?? []).filter((p) => p !== permissionCode),
    }));
    toast.success(`${roleCode}: ${permissionCode} ${nextGranted ? "diaktifkan" : "dicabut"}.`);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-xs text-[var(--text-muted)]">
        Memuat matriks izin dinamis...
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
      <div>
        <h2 className="font-bold text-sm">Matriks Izin Dinamis (RBAC per Peran)</h2>
        <p className="text-xs text-[var(--text-muted)]">
          Ketuk sel untuk mengaktifkan atau mencabut izin spesifik peran tanpa mengubah kode aplikasi.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-left text-[var(--text-muted)]">
              <th className="py-2 pr-3 font-semibold">Izin / Modul</th>
              {roles.map((r) => (
                <th key={r.code} className="py-2 px-2 text-center font-semibold whitespace-nowrap">
                  {r.code.replace("WAKASEK_", "WK_")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {permissions.map((perm) => (
              <tr key={perm.code} className="hover:bg-[var(--bg-subtle)]">
                <td className="py-2 pr-3 font-mono-tabular font-medium whitespace-nowrap">
                  {perm.code}
                </td>
                {roles.map((role) => {
                  const has = (grants[role.code] ?? []).includes(perm.code);
                  return (
                    <td key={role.code} className="py-2 px-2 text-center">
                      <button
                        type="button"
                        aria-label={`Toggle ${perm.code} untuk ${role.code}`}
                        onClick={() => handleToggle(role.code, perm.code)}
                        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer active:scale-90 transition-transform ${
                          has
                            ? "bg-[var(--status-present-bg)] text-[var(--status-present)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                        }`}
                      >
                        {has ? <Check className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
