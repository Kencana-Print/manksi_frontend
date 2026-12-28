export type LaporanTipe =
  | "text"
  | "number"
  | "currency"
  | "date"
  | "dateSingkat"
  | "datetime";
export type LaporanAlign = "left" | "center" | "right";

export interface LaporanKolom {
  key: string;
  title: string;
  // Kolom dengan nama group yang sama membentuk satu band di header
  group?: string;
  // Lebar awal dalam px
  width: number;
  align?: LaporanAlign;
  // number: rata kanan, diformat id-ID; date: dd/mm/yyyy; dateSingkat: 12 Sep 26;
  // datetime: dd/mm/yyyy hh:mm
  tipe?: LaporanTipe;
  // Dijumlahkan di footer dan baris TOTAL Excel
  total?: boolean;
  // Angka negatif berwarna merah
  negativeRed?: boolean;
  // Nilai > 0 diberi latar pink dan teks merah (layar dan Excel)
  sorotPositif?: boolean;
  // Latar dan warna teks sendiri untuk nilai > 0 (layar dan Excel), hex "#RRGGBB"
  warnaPositif?: { latar: string; teks: string };
  // Warna teks (tebal) per nilai, kunci huruf besar, mis. { OPEN: "#e53935" }
  warna?: Record<string, string>;
  // Warna teks (tebal) tetap untuk seluruh isi kolom
  warnaTetap?: string;
  // Isi kolom tampil seperti tautan (biru, garis bawah); klik memicu event cell-click
  link?: boolean;
  // Lebar kolom Excel; default = width / 7
  excelWidth?: number;
  /** Format angka Excel, mis. "#,##0" atau "#,##0.00". Kosong = default komponen. */
  numFmt?: string;
  // Kolom beku di kiri saat scroll horizontal
  sticky?: "left" | "right" | boolean;
}

// Baris footer tambahan di bawah TOTAL (layar dan Excel)
export interface LaporanFooterTambahan {
  // Kolom tempat label ditulis
  labelKey: string;
  label: string;
  // Kolom tempat nilai ditulis
  nilaiKey: string;
  nilai: number;
  // Jumlah desimal tampilan layar, default 2
  desimal?: number;
}

export interface LaporanExportOpsi {
  // Tanpa ekstensi
  fileName: string;
  sheetName: string;
  judul: string;
  periode: string;
}

// API yang dibuka LaporanTable ke view lewat ref
export interface LaporanTableApi<T> {
  getFilteredItems: () => T[];
  getPagedItems?: () => T[];
  exportToExcel: (opsi: LaporanExportOpsi) => Promise<void>;
  clearSelection: () => void;
}
