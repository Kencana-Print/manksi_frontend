import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type { LaporanSpkMmtRow } from "@/services/laporan/mmt/laporanSpkMmtService";

// Export Laporan Monitoring SPK MMT. Tata letak disamakan dengan export sistem MMT lama:
// 31 kolom, header tiga baris dengan merge, baris TOTAL KESELURUHAN. Tanpa freeze pane.

const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const tglIndo = (s: string) => {
  const [y, m, d] = String(s).substring(0, 10).split("-");
  return `${Number(d)} ${BULAN[Number(m) - 1] ?? ""} ${y}`;
};

const tglDMY = (s?: string) => {
  if (!s) return "-";
  const p = String(s).substring(0, 10).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(s);
};

const HITAM = { argb: "FF000000" };
const BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: HITAM },
  bottom: { style: "thin", color: HITAM },
  left: { style: "thin", color: HITAM },
  right: { style: "thin", color: HITAM },
};
const FMT0 = "#,##0";
const FMT2 = "#,##0.00";

const angka = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

type Rata = "left" | "center" | "right";
interface Kol {
  key: string;
  fmt?: string;
  rata: Rata;
  tebal?: boolean;
  total?: boolean;
  teks?: (r: Record<string, unknown>) => string;
}

const teks = (k: string, fallback = "-") => (r: Record<string, unknown>) =>
  String(r[k] ?? "") || fallback;

// Urutan kolom persis seperti export MMT lama (indeks 0..30)
const KOLOM: Kol[] = [
  { key: "spk_nama", rata: "left", teks: teks("spk_nama") },
  { key: "NOMOR", rata: "center", teks: teks("NOMOR") },
  { key: "spk_tanggal", rata: "center", teks: (r) => tglDMY(r.spk_tanggal as string) },
  { key: "deadline", rata: "center", teks: (r) => tglDMY(r.deadline as string) },
  { key: "jo_nama", rata: "left", teks: teks("jo_nama") },
  { key: "status", rata: "center", teks: teks("status") },
  { key: "spk_gramasi", rata: "left", teks: teks("spk_gramasi") },
  { key: "PANJANG", fmt: FMT2, rata: "right" },
  { key: "LEBAR", fmt: FMT2, rata: "right" },
  { key: "KAIN", rata: "left", teks: teks("KAIN") },
  { key: "FINISHING", rata: "left", teks: teks("FINISHING") },
  { key: "spk_jumlah", fmt: FMT0, rata: "center", total: true },
  { key: "mt01", fmt: FMT0, rata: "right", total: true },
  { key: "mt02", fmt: FMT0, rata: "right", total: true },
  { key: "mt03", fmt: FMT0, rata: "right", total: true },
  { key: "mt04", fmt: FMT0, rata: "right", total: true },
  { key: "mt05", fmt: FMT0, rata: "right", total: true },
  { key: "JML_CETAK", fmt: FMT0, rata: "right", tebal: true, total: true },
  { key: "JML_seaming", fmt: FMT0, rata: "center", total: true },
  { key: "JML_mataayam", fmt: FMT0, rata: "center", total: true },
  { key: "JML_coly", fmt: FMT0, rata: "center", total: true },
  { key: "JML_JADI", fmt: FMT0, rata: "center", total: true },
  { key: "JML_KIRIM", fmt: FMT0, rata: "center", total: true },
  { key: "mt01_m", fmt: FMT2, rata: "right", total: true },
  { key: "mt02_m", fmt: FMT2, rata: "right", total: true },
  { key: "mt03_m", fmt: FMT2, rata: "right", total: true },
  { key: "mt04_m", fmt: FMT2, rata: "right", total: true },
  { key: "mt05_m", fmt: FMT2, rata: "right", total: true },
  { key: "M_CETAK", fmt: FMT2, rata: "right", tebal: true, total: true },
  { key: "m_seaming", fmt: FMT2, rata: "right", total: true },
  { key: "JML_meter_KIRIM", fmt: FMT2, rata: "right", total: true },
];

export const exportLaporanSpkMmt = async (
  rows: LaporanSpkMmtRow[],
  awal: string,
  akhir: string,
) => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Laporan SPK MMT");
  const N = KOLOM.length;

  ws.getCell("A1").value = "LAPORAN MONITORING SPK MMT";
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.getCell("A2").value = `Periode : ${tglIndo(awal)} s/d ${tglIndo(akhir)}`;

  const H1 = 4;
  const H3 = 6;
  const hdr = (r: number, c: number, v = "") => {
    const cell = ws.getCell(r, c);
    cell.value = v;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = BORDER;
  };
  for (let r = H1; r <= H3; r++) for (let c = 1; c <= N; c++) hdr(r, c);

  // Kolom tunggal: digabung vertikal tiga baris
  const tunggal: Record<number, string> = {
    1: "NAMA ORDER",
    2: "NOMOR SPK",
    3: "TGL SPK",
    4: "DEADLINE",
    5: "JENIS",
    6: "STATUS",
    7: "GRAMASI",
    8: "P",
    9: "L",
    10: "KAIN",
    11: "FINISHING",
    12: "ORDER",
    19: "JML SEAMING",
    20: "JML MATA AYAM",
    21: "JML COLY",
    22: "JML JADI",
    23: "JML KIRIM",
    30: "SEAMING (M)",
    31: "KIRIM (M)",
  };
  Object.entries(tunggal).forEach(([c, t]) => {
    hdr(H1, Number(c), t);
    ws.mergeCells(H1, Number(c), H3, Number(c));
  });

  // Grup JUMLAH CETAK (kolom 13-18) dan MESIN CETAK (METER) (kolom 24-29)
  const grup = (c0: number, judul: string, sub: string) => {
    hdr(H1, c0, judul);
    ws.mergeCells(H1, c0, H1, c0 + 5);
    hdr(H1 + 1, c0, sub);
    ws.mergeCells(H1 + 1, c0, H1 + 1, c0 + 4);
    ["MT01", "MT02", "MT03", "MT04", "MT05"].forEach((t, i) =>
      hdr(H3, c0 + i, t),
    );
    hdr(H1 + 1, c0 + 5, "TOTAL");
    ws.mergeCells(H1 + 1, c0 + 5, H3, c0 + 5);
  };
  grup(13, "JUMLAH CETAK", "PCS");
  grup(24, "MESIN CETAK (METER)", "METER");

  // Data
  rows.forEach((row, i) => {
    const r = H3 + 1 + i;
    const rec = row as unknown as Record<string, unknown>;
    KOLOM.forEach((k, idx) => {
      const cell = ws.getCell(r, idx + 1);
      cell.border = BORDER;
      cell.font = { size: 9, color: { argb: "FF0F172A" }, bold: !!k.tebal };
      if (k.fmt) {
        cell.value = angka(rec[k.key]);
        cell.numFmt = k.fmt;
        cell.alignment = { vertical: "middle", horizontal: k.rata };
      } else {
        cell.value = k.teks ? k.teks(rec) : "";
        cell.alignment = {
          vertical: "middle",
          horizontal: k.rata === "left" ? undefined : k.rata,
        };
      }
    });
  });

  // Total
  const a = H3 + 1;
  const b = H3 + rows.length;
  const rt = b + 1;
  KOLOM.forEach((k, idx) => {
    const c = idx + 1;
    const cell = ws.getCell(rt, c);
    cell.font = { bold: true, size: 10 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFEF3C7" },
    };
    cell.border = {
      top: { style: "double", color: HITAM },
      bottom: { style: "thick", color: HITAM },
      left: { style: "thin", color: HITAM },
      right: { style: "thin", color: HITAM },
    };
    if (k.total) {
      const huruf = ws.getColumn(c).letter;
      cell.value = {
        formula: `SUM(${huruf}${a}:${huruf}${b})`,
        result: rows.reduce(
          (s, x) => s + angka((x as unknown as Record<string, unknown>)[k.key]),
          0,
        ),
      };
      cell.numFmt = k.fmt;
      cell.alignment = { horizontal: k.rata };
    }
  });
  ws.getCell(rt, 1).value = "TOTAL KESELURUHAN";
  ws.getCell(rt, 1).alignment = { horizontal: "center" };
  ws.mergeCells(rt, 1, rt, 11);

  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 40 : i === 9 || i === 10 ? 20 : 12;
  });

  const buf = await wb.xlsx.writeBuffer();
  saveAs(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `Laporan_SPK_MMT_${awal}_to_${akhir}.xlsx`,
  );
};
