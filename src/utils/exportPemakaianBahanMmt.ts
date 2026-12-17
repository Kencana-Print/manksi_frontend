import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type { PemakaianBahanMmtRow } from "@/services/laporan/mmt/pemakaianBahanMmtService";

// Export Laporan Pemakaian Bahan & Konsumsi Tinta (MMT).
// Tata letak disamakan dengan export sistem MMT lama: 52 kolom, header dua baris,
// baris GRAND TOTAL berumus (SUM / rasio terhadap Luas Order).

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
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};

const tglDMY = (s?: string) => {
  if (!s || s === "-") return "-";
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
const FMT2 = "#,##0.00";
const FMT0 = "#,##0";
const FMTPCT = "0.00%";

type Sel = { v: string | number; fmt?: string; tengah?: boolean };

// NaN / Infinity (pembagian dengan nol di backend) dianggap 0 supaya SUM tidak rusak
const angka = (val: unknown): number => {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
};
const num = (val: unknown, fmt = FMT2): Sel => ({ v: angka(val), fmt });
// Persen disimpan sebagai pecahan supaya tampil 0,00% di Excel
const pct = (val: unknown): Sel => ({ v: angka(val) / 100, fmt: FMTPCT });
const txt = (val: unknown, tengah = false): Sel => ({
  v: String(val ?? ""),
  tengah,
});

const INK = ["MT02", "MT03", "MT04", "MT05"] as const;
const WARNA = ["C", "M", "Y", "K"] as const;

// [judul grup, sub-judul]; judul grup "" = digabung vertikal dengan sub-baris
const HEADER: [string, string][] = [
  ["TGL", ""],
  ["SHIFT", ""],
  ["TIPE LHK", ""],
  ["TOLERANSI BAHAN", "S 1,2"],
  ["TOLERANSI BAHAN", "S 3,4"],
  ["TOLERANSI BAHAN", "% TOLERANSI"],
  ["TOLERANSI BAHAN", "TOLERANSI (M2)"],
  ["TOLERANSI BAHAN", "TOLERANSI (%)"],
  ["NAMA ORDER SPK", ""],
  ["NO. SPK", ""],
  ["UKURAN", "P"],
  ["UKURAN", "L"],
  ["JENIS BAHAN", "GSM"],
  ["JENIS BAHAN", "LEBAR"],
  ["JENIS BAHAN", "PANJANG ROLL"],
  ["JUMLAH ORDER SPK", "JUMLAH"],
  ["JUMLAH ORDER SPK", "LUAS"],
  ["HASIL CETAK", "PANJANG ROLL"],
  ["HASIL CETAK", "JUMLAH"],
  ["HASIL CETAK", "LUAS"],
  ["AMBIL BAHAN", "PANJANG"],
  ["AMBIL BAHAN", "LEBAR"],
  ["AMBIL BAHAN", "LUAS"],
  ["KEMBALIAN BAHAN BISA PAKAI", "PANJANG"],
  ["KEMBALIAN BAHAN BISA PAKAI", "LEBAR"],
  ["KEMBALIAN BAHAN BISA PAKAI", "LUAS"],
  ["KEMBALIAN BAHAN TIDAK BISA PAKAI", "PANJANG"],
  ["KEMBALIAN BAHAN TIDAK BISA PAKAI", "LEBAR"],
  ["KEMBALIAN BAHAN TIDAK BISA PAKAI", "LUAS"],
  ["AKTUAL LUAS PAKAI", "M2"],
  ["TOTAL WASTE", "WASTE (M2)"],
  ["TOTAL WASTE", "WASTE (%)"],
  ["TOTAL WASTE", "LOST (M2)"],
  ["TOTAL WASTE", "LOST (%)"],
  ["TOTAL WASTE", "TOTAL (M2)"],
  ["TOTAL WASTE", "TOTAL (%)"],
  ...INK.flatMap((m): [string, string][] =>
    WARNA.map((w) => [`PENGGUNAAN TINTA ${m.replace("MT", "MT ")}`, w]),
  ),
];

const bacaBaris = (r: PemakaianBahanMmtRow): Sel[] => {
  const anak = Boolean(r.isGabunganChild);
  const lo = Boolean(r.isLO);
  const ink = (k: string) => num((r as Record<string, unknown>)[k]);
  return [
    txt(tglDMY(r.tgl), true),
    { v: r.shift ?? "", tengah: true },
    txt(r.tipeLhk || "MMT", true),
    num(r.s12),
    num(r.s34),
    pct(r.persenToleransi),
    num(r.toleransiM2),
    pct(r.toleransiPersen),
    txt(r.namaOrder),
    txt(r.noSpk, true),
    num(r.p),
    num(r.l),
    txt(r.gsm, true),
    num(r.lebarBahan),
    num(r.pRoll),
    num(anak ? 0 : r.orderPcs, FMT0),
    num(anak ? 0 : r.orderLuas),
    num(lo ? 0 : r.hasilPRoll),
    num(lo ? 0 : r.hasilQty, FMT0),
    num(lo ? 0 : r.hasilLuas),
    num(r.ambilP),
    num(r.ambilL),
    num(r.ambilLuas),
    num(r.sisaBisaPakaiP),
    num(r.sisaBisaPakaiL),
    num(r.sisaBisaPakaiLuas),
    num(r.sisaRongsokP),
    num(r.sisaRongsokL),
    num(r.sisaRongsokLuas),
    num(r.aktualLuasPakai),
    num(r.wasteM2),
    pct(r.wastePersen),
    num(r.lostM2),
    pct(r.lostPersen),
    num(r.totalWasteM2),
    pct(r.totalWastePersen),
    ...INK.flatMap((m) => WARNA.map((w) => ink(`ink${w}_${m}`))),
  ];
};

// Kolom (0-based) yang dijumlahkan di GRAND TOTAL beserta format angkanya
const KOLOM_SUM: Record<number, string> = {
  3: FMT2,
  4: FMT2,
  6: FMT2,
  15: FMT0,
  16: FMT2,
  17: FMT2,
  18: FMT0,
  19: FMT2,
  20: FMT2,
  22: FMT2,
  23: FMT2,
  25: FMT2,
  26: FMT2,
  28: FMT2,
  29: FMT2,
  30: FMT2,
  32: FMT2,
  34: FMT2,
};
for (let i = 36; i < 52; i++) KOLOM_SUM[i] = FMT2;

// Kolom persen di GRAND TOTAL = jumlah kolom pembilang / total Luas Order (kolom 16)
const KOLOM_RASIO: Record<number, number> = { 7: 6, 31: 30, 33: 32, 35: 34 };

export const exportPemakaianBahanMmt = async (
  rows: PemakaianBahanMmtRow[],
  awal: string,
  akhir: string,
): Promise<void> => {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MANKSI ERP";
  const ws = wb.addWorksheet("Pemakaian Bahan");
  const jml = HEADER.length;

  ws.addRow(["LAPORAN PEMAKAIAN BAHAN & KONSUMSI TINTA"]).getCell(1).font = {
    bold: true,
    size: 14,
  };
  ws.addRow([`Periode : ${tglIndo(awal)} s/d ${tglIndo(akhir)}`]).getCell(
    1,
  ).font = { bold: true, size: 11 };
  ws.addRow([]);

  const barisH1 = 4;
  const barisH2 = 5;
  ws.addRow(HEADER.map(([g]) => g));
  ws.addRow(HEADER.map(([, s]) => s));
  for (const br of [barisH1, barisH2]) {
    const row = ws.getRow(br);
    row.height = 20;
    for (let c = 1; c <= jml; c++) {
      const cell = row.getCell(c);
      cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A8A" },
      };
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
      cell.border = BORDER;
    }
  }
  // Kolom tanpa sub-judul digabung vertikal, grup berurutan digabung horizontal
  let i = 0;
  while (i < jml) {
    const [g, s] = HEADER[i];
    if (s === "") {
      ws.mergeCells(barisH1, i + 1, barisH2, i + 1);
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < jml && HEADER[j + 1][1] !== "" && HEADER[j + 1][0] === g)
      j++;
    if (j > i) ws.mergeCells(barisH1, i + 1, barisH1, j + 1);
    i = j + 1;
  }

  const awalData = barisH2 + 1;
  const dataSel = rows.map(bacaBaris);
  for (const sel of dataSel) {
    const row = ws.addRow(sel.map((x) => x.v));
    sel.forEach((x, k) => {
      const cell = row.getCell(k + 1);
      cell.font = { size: 9, color: { argb: "FF0F172A" } };
      cell.border = BORDER;
      cell.alignment = {
        vertical: "middle",
        horizontal: x.tengah
          ? "center"
          : typeof x.v === "number"
            ? "right"
            : "left",
      };
      if (x.fmt) cell.numFmt = x.fmt;
    });
  }
  const akhirData = awalData + rows.length - 1;

  // ── GRAND TOTAL (rumus, nilai hasil ikut disimpan agar tampil di pratinjau) ──
  const barisTotal = ws.rowCount + 1;
  const huruf = (c: number) => ws.getColumn(c + 1).letter;
  const jumlah = (c: number) =>
    dataSel.reduce((t, sel) => t + angka(sel[c].v), 0);
  const total = ws.addRow(new Array(jml).fill(""));
  for (let c = 0; c < jml; c++) {
    const cell = total.getCell(c + 1);
    cell.font = { bold: true, size: 9, color: { argb: "FF0F172A" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFCBD5E1" },
    };
    cell.border = BORDER;
    cell.alignment = { vertical: "middle", horizontal: "right" };
    if (c in KOLOM_SUM) {
      cell.value = {
        formula: `SUM(${huruf(c)}${awalData}:${huruf(c)}${akhirData})`,
        result: jumlah(c),
      };
      cell.numFmt = KOLOM_SUM[c];
    } else if (c in KOLOM_RASIO) {
      const pb = KOLOM_RASIO[c];
      const den = jumlah(16);
      cell.value = {
        formula: `IF(${huruf(16)}${barisTotal}>0, ${huruf(pb)}${barisTotal}/${huruf(16)}${barisTotal}, 0)`,
        result: den > 0 ? jumlah(pb) / den : 0,
      };
      cell.numFmt = FMTPCT;
    } else {
      cell.value = c === 0 ? "GRAND TOTAL" : "-";
      cell.alignment = { vertical: "middle", horizontal: "center" };
    }
  }
  ws.mergeCells(barisTotal, 1, barisTotal, 3);
  ws.mergeCells(barisTotal, 9, barisTotal, 10);

  // Lebar kolom. Tanpa freeze panes, sama seperti export sistem MMT lama.
  ws.columns.forEach((col, k) => {
    col.width = k === 8 ? 34 : k === 9 ? 19 : k <= 2 ? 11 : 12;
  });

  const buf = await wb.xlsx.writeBuffer();
  saveAs(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `Laporan_Pemakaian_Bahan_${awal}_sd_${akhir}.xlsx`,
  );
};
