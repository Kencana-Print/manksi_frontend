import api from "@/services/api";

const BASE = "/garmen/bahan-baku/cetak-barcode-bahan/form";

export interface CetakBarcodeRow {
  kode: string;
  kodex: string;
  barcode: string;
  nama: string;
  satuan: string;
  jumlah: number; // jumlah stiker yang dicetak
  jmlTerima: number;
  stok: number; // stok berjalan, dicetak di stiker
  barNomor: string;
  bpb: string;
  po: string;
  supKode: string;
  tanggal: string;
}

export interface CetakBarcodeDefault {
  tanggal: string;
  cabang: string;
  cabangLocked: boolean;
}

export interface CetakBarcodeFormData {
  header: {
    nomor: string;
    tanggal: string;
    cabang: string;
    barNomor: string;
    tanggalBarcode: string | null;
  };
  rows: CetakBarcodeRow[];
}

export interface PembuatanLookupRow {
  nomor: string;
  tanggal: string;
  bpb: string;
  tglBpb: string | null;
  supplier: string;
}

export interface SumberPembuatan {
  existingNomor?: string;
  barNomor?: string;
  tanggalBarcode?: string;
  rows?: CetakBarcodeRow[];
}

export interface CetakBarcodePayload {
  tanggal: string;
  cabang: string;
  barNomor: string;
  rows: { barcode: string; jumlah: number }[];
}

export interface CetakBarcodeSimpanResult {
  nomor: string;
}

export interface BarcodeBahanPage {
  items: CetakBarcodeRow[];
  total: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const cetakBarcodeBahanFormService = {
  getDefault: () =>
    api.get<ApiResponse<CetakBarcodeDefault>>(`${BASE}/default`),

  getFormData: (nomor: string) =>
    api.get<ApiResponse<CetakBarcodeFormData>>(
      `${BASE}/${encodeURIComponent(nomor)}`,
    ),

  lookupPembuatan: (q: string) =>
    api.get<ApiResponse<PembuatanLookupRow[]>>(`${BASE}/lookup-pembuatan`, {
      params: { q },
    }),

  getSumber: (nomor: string) =>
    api.get<ApiResponse<SumberPembuatan>>(
      `${BASE}/sumber/${encodeURIComponent(nomor)}`,
    ),

  lookupBarcodeBahan: (
    kode: string,
    params: { q: string; page: number; limit: number },
  ) =>
    api.get<ApiResponse<BarcodeBahanPage>>(
      `${BASE}/barcode-bahan/${encodeURIComponent(kode)}`,
      { params },
    ),

  create: (payload: CetakBarcodePayload) =>
    api.post<ApiResponse<CetakBarcodeSimpanResult>>(BASE, payload),

  update: (nomor: string, payload: CetakBarcodePayload) =>
    api.put<ApiResponse<CetakBarcodeSimpanResult>>(
      `${BASE}/${encodeURIComponent(nomor)}`,
      payload,
    ),
};
