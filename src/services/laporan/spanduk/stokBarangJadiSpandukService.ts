// services/laporan/spanduk/stokBarangJadiSpandukService.ts
import api from "@/services/api";

export interface StokBarangJadiSpandukRow {
  Nomor_SPK: string;
  Tanggal: string;
  Deadline: string | null;
  Divisi: string | null;
  Kode_Customer: string | null;
  Nama_Customer: string;
  Nama_Produk: string | null;
  Kode_Jenis_Order: string | null;
  Nama_Jenis_Order: string | null;
  Status: "Open" | "Closed";
  Ukuran: string | null;
  Kain: string | null;
  Finishing: string | null;
  Jml_Order: number;
  Tanggal_Masuk: string | null;
  P1: number;
  P2: number;
  MMT: number;
  Jml_Jadi: number;
  Jml_Kirim: number;
  Jml_Stok: number;
  Last_Kirim: string | null;
}

export interface StokBarangJadiSpandukResponse {
  success: boolean;
  data: StokBarangJadiSpandukRow[];
  canLihatCus: boolean;
}

const BASE = "/laporan/spanduk/stok-barang-jadi";

export const stokBarangJadiSpandukService = {
  getBrowse: (params: { tglAwal: string; tglAkhir: string }) =>
    api.get<StokBarangJadiSpandukResponse>(BASE, { params }),
};
