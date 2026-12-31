import api from "@/services/api";

const BASE = "/laporan/marketing/achievement-po";

export interface ApSales {
  kode: string;
  nama: string;
  tipe: string;
  target: number;
}

export interface ApRow {
  tanggal: string;
  tgl: number;
  hari: string;
  isMinggu: boolean;
  libur: string | null;
  targetHarian: number;
  po: number;
  jmlPo: number;
  achv: number | null;
}

export interface ApEntry {
  id: number;
  tanggal: string;
  poNomor: string;
  nominal: number;
  userCreate: string;
}

export interface ApBrowse {
  sales: { kode: string; nama: string; tipe: string };
  periode: {
    tahun: number;
    bulan: number;
    namaBulan: string;
    startDate: string;
    endDate: string;
    akhirTampil: string | null;
  };
  target: {
    ada: boolean;
    bulanan: number;
    hariKerja: number;
    gabungDari: string[];
    hariLibur: number;
    kalenderLiburAda: boolean;
    perHari: number;
  };
  rows: ApRow[];
  total: { target: number; po: number; achv: number | null };
  entries: ApEntry[];
}

export interface ApPayload {
  salKode?: string;
  tanggal: string;
  poNomor: string;
  nominal: number;
}

export const achievementPoService = {
  getSales: (tahun: number, bulan: number) =>
    api.get(`${BASE}/sales`, { params: { tahun, bulan } }),

  getBrowse: (startDate: string, endDate: string, salKode: string) =>
    api.get(BASE, { params: { startDate, endDate, salKode } }),

  tambahPo: (payload: ApPayload) => api.post(`${BASE}/po`, payload),

  ubahPo: (id: number, payload: ApPayload) =>
    api.put(`${BASE}/po/${id}`, payload),

  hapusPo: (id: number) => api.delete(`${BASE}/po/${id}`),
};
