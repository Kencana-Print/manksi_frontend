import api from "@/services/api";

export interface PdItem {
  ref: string;
  uraian: string;
  jenis: string;
  qty: number;
  harga: number;
  total: number;
  sumber: string;
  kas: number;
  atm: number;
}

export interface PdRow {
  nomor: string;
  tglSerah: string;
  laci: string;
  laciNama: string;
  pemilik: string;
  diserahkan: number;
  bkk: string;
  tglSelesai: string;
  items: PdItem[];
  kas: number;
  atm: number;
  terpakai: number;
  sisa: number;
}

export interface RingkasanPurchasing {
  pemilik: string;
  laci: string;
  laciNama: string;
  jumlah: number;
  diserahkan: number;
  kas: number;
  atm: number;
  terpakai: number;
  sisa: number;
}

export interface RingkasanSumber {
  jenis: string;
  jumlah: number;
  kas: number;
  atm: number;
  terpakai: number;
}

export interface LaporanPenyelesaian {
  rows: PdRow[];
  perPurchasing: RingkasanPurchasing[];
  perSumber: RingkasanSumber[];
  lihatSemua: boolean;
}

export interface PenyelesaianParams {
  dari: string;
  sampai: string;
  pemilik?: string;
}

export const penyelesaianDanaBelanjaService = {
  getLaporan(filter: PenyelesaianParams) {
    const params: Record<string, string> = {
      dari: filter.dari,
      sampai: filter.sampai,
    };
    if (filter.pemilik) params.pemilik = filter.pemilik;
    return api.get("/laporan/pembelian/penyelesaian-dana-belanja", { params });
  },
};
