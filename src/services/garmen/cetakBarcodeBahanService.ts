import api from "@/services/api";

const BASE = "/garmen/bahan-baku/cetak-barcode-bahan";

export interface CetakBarcodeBahanRow {
  nomor: string;
  tanggal: string;
  cab: string | null;
  noBarcode: string | null;
  usr: string | null;
}

export interface CetakBarcodeBahanDetailRow {
  nomor: string;
  kode: string;
  barcode: string;
  nama: string | null;
  satuan: string | null;
  jumlah: number | string | null;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const cetakBarcodeBahanService = {
  getBrowse: (params: { startDate: string; endDate: string }) =>
    api.get<ApiResponse<CetakBarcodeBahanRow[]>>(BASE, { params }),

  getDetail: (nomor: string) =>
    api.get<ApiResponse<CetakBarcodeBahanDetailRow[]>>(
      `${BASE}/detail/${encodeURIComponent(nomor)}`,
    ),

  delete: (nomor: string) =>
    api.delete<ApiResponse<{ nomor: string }>>(
      `${BASE}/delete/${encodeURIComponent(nomor)}`,
    ),
};
