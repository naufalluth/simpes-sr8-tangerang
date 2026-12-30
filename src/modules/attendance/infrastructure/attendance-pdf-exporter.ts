"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { SheetDayCode } from "@/modules/attendance/domain/monthly-sheet-mapper";

export interface MonthlySheetStudent {
  no: number;
  nis: string;
  studentUniqueId: string;
  fullName: string;
  gender: string;
  days: Record<number, SheetDayCode>;
  sickCount: number;
  excusedCount: number;
  absentCount: number;
  totalNonPresent: number;
}

export interface MonthlySheetClassroom {
  classroomId: string;
  className: string;
  gradeLevel: number;
  homeroomTeacherName: string | null;
  homeroomTeacherNip: string | null;
  maleCount: number;
  femaleCount: number;
  students: MonthlySheetStudent[];
}

export interface MonthlySheetPayload {
  schoolName: string;
  academicYearName: string;
  semester: string;
  month: string;
  monthLabel: string;
  principalName: string;
  principalNip: string;
  sheets: MonthlySheetClassroom[];
}

export const exportMonthlyAttendancePdf = (payload: MonthlySheetPayload): void => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  payload.sheets.forEach((sheet, sheetIndex) => {
    if (sheetIndex > 0) {
      doc.addPage("a4", "landscape");
    }

    // Centered Title Block (matching SR 8 Excel header)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("DAFTAR KEHADIRAN PESERTA DIDIK", pageWidth / 2, 12, {
      align: "center",
    });
    doc.setFontSize(9.5);
    doc.text(payload.schoolName.toUpperCase(), pageWidth / 2, 17, {
      align: "center",
    });
    doc.setFontSize(9);
    doc.text(`TAHUN AJARAN ${payload.academicYearName}`, pageWidth / 2, 21.5, {
      align: "center",
    });

    // Metadata Row (Left: Semester/Bulan, Right: Wali Kelas/Kelas)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Semester   : ${payload.semester}`, 10, 28);
    doc.text(`Bulan         : ${payload.monthLabel}`, 10, 32.5);
    doc.text(
      `Wali Kelas : ${sheet.homeroomTeacherName ?? "_______________________"}`,
      pageWidth - 95,
      28,
    );
    doc.text(`Kelas        : ${sheet.className}`, pageWidth - 95, 32.5);

    const headRow1 = [
      { content: "NO", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      { content: "NIS", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      {
        content: "NAMA SISWA",
        rowSpan: 2,
        styles: { halign: "center" as const, valign: "middle" as const },
      },
      { content: "JK", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
      {
        content: "PERTEMUAN / TANGGAL",
        colSpan: 31,
        styles: { halign: "center" as const },
      },
      { content: "JUMLAH", colSpan: 3, styles: { halign: "center" as const } },
      { content: "JML", rowSpan: 2, styles: { halign: "center" as const, valign: "middle" as const } },
    ];

    const headRow2 = [
      ...Array.from({ length: 31 }, (_, i) => ({
        content: String(i + 1),
        styles: { halign: "center" as const },
      })),
      { content: "S", styles: { halign: "center" as const } },
      { content: "I", styles: { halign: "center" as const } },
      { content: "A", styles: { halign: "center" as const } },
    ];

    const bodyRows = sheet.students.map((stu) => [
      String(stu.no),
      stu.nis,
      stu.fullName,
      stu.gender,
      ...Array.from({ length: 31 }, (_, i) => stu.days[i + 1] ?? ""),
      stu.sickCount > 0 ? String(stu.sickCount) : "",
      stu.excusedCount > 0 ? String(stu.excusedCount) : "",
      stu.absentCount > 0 ? String(stu.absentCount) : "",
      stu.totalNonPresent > 0 ? String(stu.totalNonPresent) : "",
    ]);

    // Summary L / P rows matching Excel rows 37-38
    bodyRows.push([
      "",
      "",
      "Laki-laki (L)",
      "=",
      String(sheet.maleCount),
      ...Array.from({ length: 34 }, () => ""),
    ]);
    bodyRows.push([
      "",
      "",
      "Perempuan (P)",
      "=",
      String(sheet.femaleCount),
      ...Array.from({ length: 34 }, () => ""),
    ]);

    const columnStyles: Record<number, { cellWidth?: number; halign?: "center" | "left" | "right" }> = {
      0: { cellWidth: 7, halign: "center" },
      1: { cellWidth: 16, halign: "center" },
      2: { cellWidth: 52, halign: "left" },
      3: { cellWidth: 7, halign: "center" },
    };
    for (let c = 4; c <= 34; c++) {
      columnStyles[c] = { cellWidth: 5.4, halign: "center" };
    }
    columnStyles[35] = { cellWidth: 6.5, halign: "center" };
    columnStyles[36] = { cellWidth: 6.5, halign: "center" };
    columnStyles[37] = { cellWidth: 6.5, halign: "center" };
    columnStyles[38] = { cellWidth: 8, halign: "center" };

    autoTable(doc, {
      startY: 36,
      margin: { left: 10, right: 10 },
      head: [headRow1, headRow2],
      body: bodyRows,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 6.2,
        cellPadding: 0.9,
        lineColor: [120, 120, 120],
        lineWidth: 0.15,
        textColor: [25, 25, 25],
      },
      headStyles: {
        fillColor: [232, 238, 248],
        textColor: [20, 35, 75],
        fontStyle: "bold",
        fontSize: 6,
      },
      columnStyles,
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 155;
    const sigY = Math.min(finalY + 8, 178);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("Kepala Sekolah,", 18, sigY);
    doc.text("Wali Kelas,", pageWidth - 85, sigY);

    doc.setFont("helvetica", "bold");
    doc.text(payload.principalName, 18, sigY + 18);
    doc.text(sheet.homeroomTeacherName ?? "_______________________", pageWidth - 85, sigY + 18);

    doc.setFont("helvetica", "normal");
    doc.text(`NIP. ${payload.principalNip}`, 18, sigY + 22);
    doc.text(
      `NIP. ${sheet.homeroomTeacherNip ?? ""}`,
      pageWidth - 85,
      sigY + 22,
    );

    // Legend footer
    doc.setFontSize(6);
    doc.setTextColor(100);
    doc.text(
      "Keterangan: H = Hadir  |  T = Terlambat  |  S = Sakit  |  I = Izin  |  D = Dispensasi  |  A = Alpha",
      10,
      doc.internal.pageSize.getHeight() - 5,
    );
    doc.setTextColor(0);
  });

  // Append Recap page when exporting multiple classes (mirroring Excel Recap sheet)
  if (payload.sheets.length > 1) {
    doc.addPage("a4", "landscape");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("REKAPITULASI PESERTA DIDIK & KETIDAKHADIRAN", pageWidth / 2, 16, {
      align: "center",
    });
    doc.setFontSize(9.5);
    doc.text(
      `${payload.schoolName} • ${payload.monthLabel} (${payload.academicYearName} ${payload.semester})`,
      pageWidth / 2,
      22,
      { align: "center" },
    );

    let totalL = 0;
    let totalP = 0;
    let totalS = 0;
    let totalI = 0;
    let totalA = 0;

    const recapBody = payload.sheets.map((sheet) => {
      const s = sheet.students.reduce((sum, st) => sum + st.sickCount, 0);
      const i = sheet.students.reduce((sum, st) => sum + st.excusedCount, 0);
      const a = sheet.students.reduce((sum, st) => sum + st.absentCount, 0);
      totalL += sheet.maleCount;
      totalP += sheet.femaleCount;
      totalS += s;
      totalI += i;
      totalA += a;
      return [
        sheet.className,
        sheet.homeroomTeacherName ?? "-",
        String(sheet.maleCount),
        String(sheet.femaleCount),
        String(sheet.maleCount + sheet.femaleCount),
        String(s),
        String(i),
        String(a),
        String(s + i + a),
      ];
    });

    recapBody.push([
      "TOTAL",
      "",
      String(totalL),
      String(totalP),
      String(totalL + totalP),
      String(totalS),
      String(totalI),
      String(totalA),
      String(totalS + totalI + totalA),
    ]);

    autoTable(doc, {
      startY: 30,
      margin: { left: 20, right: 20 },
      head: [["Kelas", "Wali Kelas", "Laki-laki", "Perempuan", "Jumlah", "S", "I", "A", "Total S/I/A"]],
      body: recapBody,
      theme: "grid",
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      styles: { fontSize: 9, cellPadding: 2.5 },
    });
  }

  const label =
    payload.sheets.length === 1
      ? `Kelas-${payload.sheets[0].className.replace(/\s+/g, "-")}`
      : "Semua-Kelas";
  doc.save(`Daftar-Hadir-${label}-${payload.month}.pdf`);
};
