import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type { LsBahanPenolongRow } from "@/services/laporan/mmt/lsBahanPenolongService";

// Export LS Bahan Penolong (MMT). Tata letak disamakan dengan export sistem MMT lama:
// judul, periode, gudang, header dua baris dan baris TOTAL KESELURUHAN. Tanpa freeze pane.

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

// Kolom angka setelah Spesifikasi: [key, format, rata]
const STOK = ["stok_awal", "terima", "keluar", "retur", "stok_akhir"] as const;
const GRUP = ["STOCK AWAL", "TERIMA", "KELUAR", "RETUR / SISA", "STOCK AKHIR"];

export const exportLsBahanPenolongMmt = async (
  rows: LsBahanPenolongRow[],
  awal: string,
  akhir: string,
  gudang = "GUDANG BAHAN PENOLONG MMT (WH-BP)",
) => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Stok Bahan Penolong");
  const JML_KOL = 17;

  ws.getCell("A1").value = "LAPORAN STOK BAHAN PENOLONG";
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

  // Baris header 1 & 2
  for (let c = 1; c <= JML_KOL; c++) {
    hdr(H1, c, "");
    hdr(H2, c, "");
  }
  ["KODE", "NAMA BAHAN", "JENIS", "STATUS"].forEach((t, i) => {
    hdr(H1, i + 1, t);
    ws.mergeCells(H1, i + 1, H2, i + 1);
  });
  hdr(H1, 5, "SPESIFIKASI");
  ws.mergeCells(H1, 5, H1, 7);
  ["LEBAR", "PANJANG", "M2"].forEach((t, i) => hdr(H2, 5 + i, t));
  GRUP.forEach((g, i) => {
    const c = 8 + i * 2;
    hdr(H1, c, g);
    ws.mergeCells(H1, c, H1, c + 1);
    hdr(H2, c, "ROLL");
    hdr(H2, c + 1, "M2");
  });

  // Data
  rows.forEach((row, i) => {
    const r = H2 + 1 + i;
    const r0 = row as unknown as Record<string, unknown>;
    const isi: (string | number)[] = [
      String(row.kode ?? ""),
      String(row.Nama ?? ""),
      String(row.jb_nama || "-"),
      String(row.status || "-"),
      angka(row.Lebar),
      angka(row.Panjang),
      angka(row.m2),
    ];
    STOK.forEach((k) => {
      isi.push(angka(r0[`${k}_q`]), angka(r0[`${k}_m`]));
    });
    isi.forEach((v, idx) => {
      const c = idx + 1;
      const cell = ws.getCell(r, c);
      cell.value = v;
      cell.font = { size: 9, color: { argb: "FF0F172A" } };
      cell.border = BORDER;
      if (typeof v === "number") {
        const isRoll = c >= 8 && c % 2 === 0;
        cell.numFmt = isRoll ? FMT0 : FMT2;
        cell.alignment = {
          vertical: "middle",
          horizontal: isRoll ? "center" : "right",
        };
      } else {
        cell.alignment = { vertical: "middle" };
      }
    });
  });

  // Total
  const awalData = H2 + 1;
  const akhirData = H2 + rows.length;
  const rt = akhirData + 1;
  for (let c = 1; c <= JML_KOL; c++) {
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
    if (c >= 8) {
      const huruf = ws.getColumn(c).letter;
      const isRoll = c % 2 === 0;
      const idx = Math.floor((c - 8) / 2);
      const key = `${STOK[idx]}_${isRoll ? "q" : "m"}`;
      const hasil = rows.reduce(
        (a, x) => a + angka((x as unknown as Record<string, unknown>)[key]),
        0,
      );
      cell.value = {
        formula: `SUM(${huruf}${awalData}:${huruf}${akhirData})`,
        result: hasil,
      };
      cell.numFmt = isRoll ? FMT0 : FMT2;
      cell.alignment = { horizontal: isRoll ? "center" : "right" };
    }
  }
  ws.getCell(rt, 1).value = "TOTAL KESELURUHAN";
  ws.getCell(rt, 1).alignment = { horizontal: "center" };
  ws.mergeCells(rt, 1, rt, 7);

  ws.columns.forEach((col, i) => {
    col.width = i === 1 ? 35 : 12;
  });

  const buf = await wb.xlsx.writeBuffer();
  saveAs(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `Laporan_Stok_Bahan_Penolong_${awal}_sd_${akhir}.xlsx`,
  );
};
