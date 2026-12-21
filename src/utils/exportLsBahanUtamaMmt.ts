import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type { LsBahanUtamaRow } from "@/services/laporan/mmt/lsBahanUtamaService";

// Export LS Bahan Utama (MMT). Tata letak disamakan dengan export sistem MMT lama:
// judul, periode, gudang, header dua baris, baris TOTAL. Tanpa kolom Nominal (tidak ada
// di sistem MMT lama). Tanpa freeze pane.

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

const HITAM = { argb: "FF000000" };
const BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: HITAM },
  bottom: { style: "thin", color: HITAM },
  left: { style: "thin", color: HITAM },
  right: { style: "thin", color: HITAM },
};
const FMT2 = "#,##0.00";
const FMT0 = "#,##0";

const angka = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

type Kol = {
  key: string;
  judul: string;
  fmt: string;
  rata: "center" | "right";
  total?: boolean;
};

const roll = (key: string): Kol => ({
  key,
  judul: "ROLL",
  fmt: FMT0,
  rata: "center",
  total: true,
});
const m2 = (key: string): Kol => ({
  key,
  judul: "M2",
  fmt: FMT2,
  rata: "right",
  total: true,
});
export const exportLsBahanUtamaMmt = async (
  rows: LsBahanUtamaRow[],
  awal: string,
  akhir: string,
  gudang: string,
) => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Stok Bahan Utama");

  // Kelompok kolom angka: [judul grup, kolom]
  const grup = (nama: string, p: string) => ({
    nama,
    kol: [
      roll(`${p}_q`),
      m2(`${p}_m`),
    ],
  });
  const kelompok = [
    {
      nama: "SPESIFIKASI",
      kol: [
        { key: "Panjang", judul: "PANJANG", fmt: FMT2, rata: "right" } as Kol,
        { key: "Lebar", judul: "LEBAR", fmt: FMT2, rata: "right" } as Kol,
        { key: "m2", judul: "M2/ROLL", fmt: FMT2, rata: "right" } as Kol,
      ],
    },
    grup("STOCK AWAL", "stok_awal"),
    grup("TERIMA", "terima"),
    grup("KELUAR", "keluar"),
    grup("RETUR", "retur", false),
    grup("STOCK AKHIR", "stok_akhir"),
  ];

  const kolAngka = kelompok.flatMap((g) => g.kol);
  const JML_TEKS = 5; // KODE, NAMA BAHAN, JENIS, TYPE, STATUS
  const KOL_KET = JML_TEKS + kolAngka.length + 1;

  ws.getCell("A1").value = "LAPORAN STOK BAHAN UTAMA";
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.getCell("A2").value = `Periode : ${tglIndo(awal)} s/d ${tglIndo(akhir)}`;
  ws.getCell("A3").value = `Gudang  : ${gudang}`;

  const H1 = 5;
  const H2 = 6;
  const hdr = (r: number, c: number, v: string) => {
    const cell = ws.getCell(r, c);
    cell.value = v;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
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
  };

  for (let c = 1; c <= KOL_KET; c++) {
    hdr(H1, c, "");
    hdr(H2, c, "");
  }
  ["KODE", "NAMA BAHAN", "JENIS", "TYPE", "STATUS"].forEach((t, i) => {
    hdr(H1, i + 1, t);
    ws.mergeCells(H1, i + 1, H2, i + 1);
  });
  let c = JML_TEKS + 1;
  kelompok.forEach((g) => {
    hdr(H1, c, g.nama);
    if (g.kol.length > 1) ws.mergeCells(H1, c, H1, c + g.kol.length - 1);
    g.kol.forEach((k, i) => hdr(H2, c + i, k.judul));
    c += g.kol.length;
  });
  hdr(H1, KOL_KET, "KETERANGAN");
  ws.mergeCells(H1, KOL_KET, H2, KOL_KET);

  // Data
  rows.forEach((row, i) => {
    const r = H2 + 1 + i;
    const r0 = row as unknown as Record<string, unknown>;
    const teks = [
      String(row.kode ?? ""),
      String(row.Nama ?? ""),
      String(row.jb_nama || ""),
      String(row.type_barang || "-"),
      String(row.status_barang || "-"),
    ];
    teks.forEach((v, idx) => {
      const cell = ws.getCell(r, idx + 1);
      cell.value = v;
      cell.font = { size: 9, color: { argb: "FF0F172A" } };
      cell.border = BORDER;
      cell.alignment = { vertical: "middle" };
    });
    kolAngka.forEach((k, idx) => {
      const cell = ws.getCell(r, JML_TEKS + 1 + idx);
      cell.value = angka(r0[k.key]);
      cell.numFmt = k.fmt;
      cell.font = { size: 9, color: { argb: "FF0F172A" } };
      cell.border = BORDER;
      cell.alignment = { vertical: "middle", horizontal: k.rata };
    });
    const ket = ws.getCell(r, KOL_KET);
    ket.value = String(r0.keterangan ?? "");
    ket.font = { size: 9, color: { argb: "FF0F172A" } };
    ket.border = BORDER;
    ket.alignment = { vertical: "middle" };
  });

  // Total
  const awalData = H2 + 1;
  const akhirData = H2 + rows.length;
  const rt = akhirData + 1;
  for (let col = 1; col <= KOL_KET; col++) {
    const cell = ws.getCell(rt, col);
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
    const k = kolAngka[col - JML_TEKS - 1];
    if (k?.total) {
      const huruf = ws.getColumn(col).letter;
      const hasil = rows.reduce(
        (a, x) => a + angka((x as unknown as Record<string, unknown>)[k.key]),
        0,
      );
      cell.value = {
        formula: `SUM(${huruf}${awalData}:${huruf}${akhirData})`,
        result: hasil,
      };
      cell.numFmt = k.fmt;
      cell.alignment = { horizontal: k.rata };
    }
  }
  // Spesifikasi (3 kolom pertama setelah teks) tidak dijumlahkan
  for (let col = JML_TEKS + 1; col <= JML_TEKS + 3; col++) {
    ws.getCell(rt, col).value = null;
  }
  ws.getCell(rt, 1).value = "TOTAL";
  ws.getCell(rt, 1).alignment = { horizontal: "center" };
  ws.mergeCells(rt, 1, rt, JML_TEKS + 3);

  ws.columns.forEach((col, i) => {
    col.width = i === 1 ? 35 : 12;
  });

  const buf = await wb.xlsx.writeBuffer();
  saveAs(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `Laporan_Stok_Bahan_Utama_${awal}_sd_${akhir}.xlsx`,
  );
};
