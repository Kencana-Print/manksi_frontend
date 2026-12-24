import api from "@/services/api";

const BASE = "/laporan/gudang-garmen/stok-fg";

export interface StokFgRow {
  Kode: string;
  Tanggal: string | null;
  Nama: string;
  Ukuran: string;
  Kain: string;
  Finishing: string;
  Stok: number;
  Koli: number;
  Gudang: string;
  Kodecus: string;
  Customer: string;
  Alamat: string;
}

export const stokFgService = {
  getBrowse: (tampilkanKosong = false) =>
    api.get(BASE, { params: { tampilkanKosong } }),

  getExportData: (tampilkanKosong = false) =>
    api.get(`${BASE}/export`, { params: { tampilkanKosong } }),
};
