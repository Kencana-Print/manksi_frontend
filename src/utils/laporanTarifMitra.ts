// Export "Laporan Tarif Mitra Finishing" (PO Jasa MMT): satu sheet per mitra,
// tata letak mengikuti lembar Excel yang dipakai bagian upah borong.
import type ExcelJS from "exceljs";

export interface BarisTarif {
  Nomor: string;
  Tanggal: string; // YYYY-MM-DD
  KdSup: string;
  Supplier: string;
  SPK: string;
  NamaSPK: string;
  Panjang: number;
  Lebar: number;
  Item: string;
  Satuan: string;
  Basis: number;
  Tarif: number;
  Output: number;
}

export interface RekeningMitra {
  Rekening: string;
  AtasNama: string;
}

const HIJAU = "FFE2EFDA";
const KUNING = "FFFFFF00";
const RP = '_([$Rp-421]* #,##0_);_([$Rp-421]* (#,##0);_([$Rp-421]* "-"??_);_(@_)';
const ANGKA = '_(* #,##0_);_(* (#,##0);_(* "-"_);_(@_)';
const DESIMAL = '_(* #,##0.0#_);_(* (#,##0.0#);_(* "-"_);_(@_)';
const TIPIS: Partial<ExcelJS.Border> = { style: "thin" };
const TEBAL: Partial<ExcelJS.Border> = { style: "medium" };
const LEBAR = [4.4, 4.7, 13, 20, 56.9, 11.7, 13.6, 6.3, 9.3, 14.6, 8.6, 9.4, 8.9, 12.6];
const KOL_AWAL = 2; // B
const KOL_AKHIR = 14; // N

const tanggalExcel = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
};

const namaSheet = (nama: string, dipakai: Set<string>) => {
  const dasar = nama.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 28) || "MITRA";
  let hasil = dasar;
  for (let i = 2; dipakai.has(hasil.toUpperCase()); i++) hasil = `${dasar} ${i}`;
  dipakai.add(hasil.toUpperCase());
  return hasil;
};

const isiHeader = (ws: ExcelJS.Worksheet) => {
  const atas = ["NO", "TANGGAL", "NO SPK", "NAMA SPK", "UKURAN", "", "", "", "ITEM", "TARIF /SATUAN", "", "OUTPUT", "UPAH"];
  const bawah = ["", "", "", "", "P", "L", "LUAS/JML", "SATUAN", "KERJA", "@", "LUAS X @", "LEMBAR", "RP"];
  [atas, bawah].forEach((isi, r) => {
    isi.forEach((teks, i) => {
      const c = ws.getCell(6 + r, KOL_AWAL + i);
      c.value = teks || null;
      c.font = { bold: r === 0 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HIJAU } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      c.border = {
        left: i === 0 ? TEBAL : TIPIS,
        right: i === atas.length - 1 ? TEBAL : TIPIS,
        top: r === 0 ? TEBAL : TIPIS,
        bottom: r === 1 ? TEBAL : TIPIS,
      };
    });
  });
  ws.mergeCells("F6:I6");
  ws.mergeCells("K6:L6");
  ws.getRow(7).height = 30.75;
};

export const susunLaporanTarifMitra = (
  wb: ExcelJS.Workbook,
  baris: BarisTarif[],
  opsi: {
    periode: string; // YYYY-MM-DD
    rekening: Record<string, RekeningMitra | undefined>;
    rekeningTerkunci: boolean;
  },
) => {
  const perMitra = new Map<string, BarisTarif[]>();
  for (const b of baris) {
    perMitra.set(b.KdSup, [...(perMitra.get(b.KdSup) || []), b]);
  }

  const namaDipakai = new Set<string>();
  const daftar = [...perMitra.entries()].sort((a, b) =>
    a[1][0]!.Supplier.localeCompare(b[1][0]!.Supplier),
  );

  for (const [kdSup, isi] of daftar) {
    const nama = isi[0]!.Supplier;
    const ws = wb.addWorksheet(namaSheet(nama, namaDipakai));
    LEBAR.forEach((w, i) => (ws.getColumn(i + 1).width = w));

    const rek = opsi.rekening[kdSup];
    const judul: [string, ExcelJS.CellValue][] = [
      ["B2", "LAPORAN TARIF MITRA FINISHING DIGITAL PRINT"],
      ["B3", "PERIODE:"],
      ["D3", tanggalExcel(opsi.periode)],
      ["B4", "NAMA MITRA :"],
      ["D4", nama],
      ["E4", rek ? "TRANSFER" : null],
      ["F3", "Rek:"],
      ["G3", opsi.rekeningTerkunci ? "(disembunyikan)" : rek?.Rekening || null],
      ["F4", "A/n:"],
      ["G4", opsi.rekeningTerkunci ? "(disembunyikan)" : rek?.AtasNama || null],
    ];
    for (const [alamat, nilai] of judul) {
      const c = ws.getCell(alamat);
      c.value = nilai;
      c.font = { bold: true };
    }
    ws.getCell("D3").numFmt = "dd-mmm-yy";
    ws.getCell("D3").alignment = { horizontal: "left" };
    isiHeader(ws);

    // Satu blok per PO: tiap item kerja satu baris, identitas PO di baris pertama
    const perPo = new Map<string, BarisTarif[]>();
    for (const b of isi) perPo.set(b.Nomor, [...(perPo.get(b.Nomor) || []), b]);
    const urutPo = [...perPo.values()].sort(
      (a, b) => a[0]!.Tanggal.localeCompare(b[0]!.Tanggal) || a[0]!.Nomor.localeCompare(b[0]!.Nomor),
    );

    let r = 8;
    urutPo.forEach((items, noPo) => {
      items.forEach((b, i) => {
        const pertama = i === 0;
        const terakhir = i === items.length - 1;
        const output = Number(b.Output) || 0;
        const basis = Number(b.Basis) || 0;
        const p = Number(b.Panjang) || 0;
        const l = Number(b.Lebar) || 0;
        const pakaiUkuran = b.Satuan !== "TITIK" && output > 0;

        if (pertama) {
          ws.getCell(r, 2).value = noPo + 1;
          ws.getCell(r, 3).value = tanggalExcel(b.Tanggal);
          ws.getCell(r, 4).value = b.SPK;
          ws.getCell(r, 5).value = b.NamaSPK;
        }
        if (pakaiUkuran) {
          ws.getCell(r, 6).value = p || null;
          ws.getCell(r, 7).value = l || null;
        }
        // Luas ditulis sebagai rumus P x L hanya bila sama dengan basis yang tersimpan,
        // supaya angka upah di Excel tidak pernah berbeda dari PO.
        if (pakaiUkuran && b.Satuan === "M2" && Math.abs(p * l - basis) < 0.0001) {
          ws.getCell(r, 8).value = { formula: `F${r}*G${r}`, result: basis };
        } else {
          ws.getCell(r, 8).value = basis || null;
        }
        ws.getCell(r, 9).value = b.Satuan === "M2" ? "/M²" : `/${b.Satuan}`;
        ws.getCell(r, 10).value = b.Item;
        ws.getCell(r, 11).value = Number(b.Tarif) || 0;
        const nilaiSatuan = basis * (Number(b.Tarif) || 0);
        ws.getCell(r, 12).value = {
          formula: `IF(N(H${r})=0," ",K${r}*H${r})`,
          result: basis ? nilaiSatuan : " ",
        };
        ws.getCell(r, 13).value = output || null;
        ws.getCell(r, 14).value = {
          formula: `IF(OR(N(M${r})=0,N(H${r})=0)," ",M${r}*L${r})`,
          result: output && basis ? output * nilaiSatuan : " ",
        };

        for (let k = KOL_AWAL; k <= KOL_AKHIR; k++) {
          const c = ws.getCell(r, k);
          c.border = {
            left: k === KOL_AWAL ? TEBAL : TIPIS,
            right: k === KOL_AKHIR ? TEBAL : TIPIS,
            top: pertama ? TEBAL : TIPIS,
            bottom: terakhir ? TEBAL : TIPIS,
          };
          if ([8, 11, 12, 14].includes(k)) {
            const argb = k === 8 && b.Satuan === "TITIK" ? KUNING : HIJAU;
            c.fill = { type: "pattern", pattern: "solid", fgColor: { argb } };
          }
          if ([2, 3, 4, 6, 7, 8].includes(k)) c.alignment = { horizontal: "center" };
        }
        ws.getCell(r, 3).numFmt = "dd-mm-yy";
        [6, 7, 8].forEach((k) => (ws.getCell(r, k).numFmt = DESIMAL));
        ws.getCell(r, 11).numFmt = '"Rp"#,##0';
        ws.getCell(r, 12).numFmt = RP;
        ws.getCell(r, 13).numFmt = ANGKA;
        ws.getCell(r, 14).numFmt = RP;
        r++;
      });
    });

    const barisAkhir = r - 1;
    const total = isi.reduce(
      (t, b) => t + (Number(b.Output) || 0) * (Number(b.Basis) || 0) * (Number(b.Tarif) || 0),
      0,
    );
    ws.getCell(r, 2).value = "TOTAL PEMBAYARAN";
    ws.getCell(r, 14).value = { formula: `SUM(N8:N${barisAkhir})`, result: total };
    ws.getCell(r + 2, 11).value = "PEMBULATAN";
    ws.getCell(r + 2, 14).value = {
      formula: `ROUNDUP(N${r},-2)`,
      result: Math.ceil(Math.round(total * 100) / 10000) * 100,
    };
    [ws.getCell(r, 2), ws.getCell(r, 14), ws.getCell(r + 2, 11), ws.getCell(r + 2, 14)].forEach(
      (c) => (c.font = { bold: true }),
    );
    ws.getCell(r, 14).numFmt = RP;
    ws.getCell(r + 2, 14).numFmt = RP;

    const ttd = r + 5;
    [
      [4, "Mengetahui", "(                                        )"],
      [8, "Mengetahui", "(                                        )"],
      [13, "Tertanda", "(                              )"],
    ].forEach(([kol, atas, bawah]) => {
      ws.getCell(ttd, kol as number).value = atas as string;
      ws.getCell(ttd + 4, kol as number).value = bawah as string;
    });

    ws.pageSetup = {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printArea: `A1:O${ttd + 5}`,
      printTitlesRow: "6:7",
      margins: { left: 0.12, right: 0.12, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 },
    };
  }
  return wb;
};
