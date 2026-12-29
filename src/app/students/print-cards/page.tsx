"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { StudentDirectoryItem } from "@/modules/student-registry/domain/demo-students";

interface PrintableCard extends StudentDirectoryItem {
  qrSvg: string;
}

export default function PrintQrCardsPage() {
  const [cards, setCards] = useState<PrintableCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const buildCards = async () => {
      try {
        const res = await fetch("/api/v1/students");
        if (!res.ok) return;
        const data = (await res.json()) as { students: StudentDirectoryItem[] };

        // Client-side vector QR generation (zero serverless compute / zero timeout)
        const rendered = await Promise.all(
          data.students.map(async (student) => {
            const qrSvg = await QRCode.toString(student.qrToken || student.studentUniqueId, {
              type: "svg",
              margin: 1,
              width: 120,
              errorCorrectionLevel: "M",
            });
            return { ...student, qrSvg };
          }),
        );
        setCards(rendered);
      } finally {
        setLoading(false);
      }
    };
    buildCards();
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Non-printable Action Bar */}
      <header className="print:hidden sticky top-0 z-10 flex items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <Link
            href="/students"
            aria-label="Kembali ke Direktori Siswa"
            className="w-9 h-9 rounded-full border border-[var(--border-default)] flex items-center justify-center active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-bold text-sm lg:text-base">
              Cetak Kartu QR Massal (Client-Side Vector)
            </h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              {loading ? "Menyiapkan QR vektor..." : `${cards.length} kartu siap cetak (PDF / Printer)`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer active:scale-[0.97] min-h-[40px] disabled:opacity-50"
        >
          <Printer className="w-4 h-4" />
          <span>Cetak / Simpan PDF</span>
        </button>
      </header>

      {/* Printable A4 Card Grid */}
      <main className="max-w-5xl mx-auto p-4 lg:p-6 print:p-0 print:max-w-none">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 gap-4 print:gap-3">
          {cards.map((card) => (
            <article
              key={card.id}
              className="rounded-2xl border border-[var(--border-default)] bg-white text-[#111827] p-4 flex items-center gap-3.5 break-inside-avoid"
            >
              <div
                className="w-24 h-24 shrink-0 rounded-xl border border-[#E5E7EB] p-1 bg-white flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: card.qrSvg }}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                  Sekolah Rakyat 8 Kab. Tangerang
                </div>
                <div className="font-bold text-sm mt-0.5 truncate">{card.fullName}</div>
                <div className="font-mono-tabular text-xs text-[#475569] mt-1">
                  {card.studentUniqueId}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10.5px] font-semibold">
                  <span className="px-2 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A]">
                    Kelas {card.className}
                  </span>
                  {card.careGroupCode ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569]">
                      Asuh {card.careGroupCode}
                    </span>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
