import api from "@/services/api";

export interface ScanMuatRow {
  Approved: number;
  Nomor: string;
  Tanggal: string;
  Divisi: string;
  Customer: string;
  Kota: string;
  Alamat: string;
  Keterangan: string | null;
  KoliSj: number;
  KoliScan: number;
}

export interface ScanMuatSpk {
  spk: string;
  nama: string | null;
  pcs: number;
  koliSj: number;
  koliScan: number;
}

export interface ScanMuatKoli {
  KoliId: string;
  Spk: string;
  Urut: number;
  Total: number;
  User: string | null;
  Waktu: string | null;
}

export interface ScanMuatBaris {
  spk: string;
  ukuran: string;
  pcs: number;
  koli: number;
}

export interface RevisiScanMuatPayload {
  sjNomor: string;
  alasan: string;
  detail: { spk: string; ukuran: string; jumlah: number }[];
}

export interface ScanMuatResult {
  nomor: string;
  tanggal: string;
  approve: number;
  divisi: string;
  kodeCustomer: string;
  customer: string;
  alamat: string;
  kota: string;
  keterangan: string | null;
  spk: ScanMuatSpk[];
  baris: ScanMuatBaris[];
  scan: ScanMuatKoli[];
}

export interface ScanKoliResult {
  ok: boolean;
  pesan?: string;
}

const BASE = "/penjualan/approval-sj";

export const approvalSjService = {
  getBrowse: (tglAwal: string, tglAkhir: string, cabang = "", gudang = "") =>
    api.get(BASE, { params: { tglAwal, tglAkhir, cabang, gudang } }),

  getBrowseDetail: (
    tglAwal: string,
    tglAkhir: string,
    cabang = "",
    nomor = "",
    gudang = "",
  ) =>
    api.get(`${BASE}/detail`, {
      params: { tglAwal, tglAkhir, cabang, nomor, gudang },
    }),

  getAllNotApproved: (gudang = "") =>
    api.get(`${BASE}/all-not-approved`, { params: { gudang } }),

  approveSingle: (nomor: string) =>
    api.put(`${BASE}/approve/${encodeURIComponent(nomor)}`),

  setPending: (nomor: string) =>
    api.put(`${BASE}/pending/${encodeURIComponent(nomor)}`),

  batalSj: (nomor: string) =>
    api.put(`${BASE}/batal/${encodeURIComponent(nomor)}`),

  getBulkList: (divisi = "", cabang = "", gudang = "") =>
    api.get(`${BASE}/bulk-list`, { params: { divisi, cabang, gudang } }),

  approveBulk: (nomorList: string[]) =>
    api.post(`${BASE}/bulk-approve`, { nomorList }),

  getExportData: (
    tglAwal: string,
    tglAkhir: string,
    cabang = "",
    gudang = "",
  ) =>
    api.get(`${BASE}/export`, {
      params: { tglAwal, tglAkhir, cabang, gudang },
    }),

  getExportDetail: (
    tglAwal: string,
    tglAkhir: string,
    cabang = "",
    gudang = "",
  ) =>
    api.get(`${BASE}/export-detail`, {
      params: { tglAwal, tglAkhir, cabang, gudang },
    }),

  getBrowseScanMuat: (tglAwal: string, tglAkhir: string) =>
    api.get(`${BASE}/scan-muat`, { params: { tglAwal, tglAkhir } }),

  muatScanMuat: (nomor: string) =>
    api.get(`${BASE}/scan-muat/muat`, { params: { nomor } }),

  scanKoli: (sjNomor: string, koliId: string) =>
    api.post(`${BASE}/scan-muat/scan`, { sjNomor, koliId }),

  lepasKoli: (sjNomor: string, koliId: string) =>
    api.post(`${BASE}/scan-muat/lepas`, { sjNomor, koliId }),

  approveScanMuat: (nomor: string) =>
    api.post(`${BASE}/scan-muat/approve`, { nomor }),

  pendingScanMuat: (nomor: string) =>
    api.post(`${BASE}/scan-muat/pending`, { nomor }),

  revisiScanMuat: (payload: RevisiScanMuatPayload) =>
    api.post(`${BASE}/scan-muat/revisi`, payload),

  getDivisiList: () => api.get(`${BASE}/divisi`),
};
