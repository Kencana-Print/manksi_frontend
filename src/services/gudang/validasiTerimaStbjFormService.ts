import api from "@/services/api";

const BASE = "/gudang/validasi-terima-stbj-form";

export interface StbjMenungguParams {
  q?: string;
  page?: number;
  limit?: number;
}

export interface DokumenTfg {
  nomor: string;
  tanggal: string;
  status: "PROSES" | "SELESAI";
  cab: string;
  keterangan: string | null;
}

export interface StbjInfo {
  nomor: string;
  tanggal: string;
  gudang: string;
  gudangNama: string | null;
  keterangan: string | null;
}

export type StatusPcs = "BELUM_ISI" | "SESUAI" | "SELISIH" | "STBJ_BERUBAH";

export interface SpkRingkas {
  spk: string;
  koliAktif: number;
  koliDiterima: number;
  koliVoid: number;
  pcsStbj: number;
  pcsFisik: number | null;
  alasan: string | null;
  statusPcs: StatusPcs;
  bisaIsiPcs: boolean;
}

export interface KoliRow {
  koliId: string;
  spk: string;
  urut: number;
  status: "DIBUAT" | "DITERIMA_FG" | "DIMUAT" | "VOID";
  ktrNomor: string | null;
  userTerima: string | null;
  userTerimaNama: string | null;
  tglTerima: string | null;
}

export interface MuatResult {
  dokumen: DokumenTfg | null;
  stbj: StbjInfo;
  cbk: string;
  spk: SpkRingkas[];
  koli: KoliRow[];
}

export interface ScanResult {
  ok: boolean;
  pesan?: string;
  koli?: { koliId: string; spk: string; urut: number };
}

interface Envelope<T> {
  data: T;
}

export const validasiTerimaStbjFormService = {
  endpointStbjMenunggu: `${BASE}/stbj-menunggu`,

  async muat(params: { ktrNomor?: string; stbjNomor?: string }) {
    const res = await api.get<Envelope<MuatResult>>(`${BASE}/muat`, { params });
    return res.data.data;
  },

  async validasiScan(payload: { stbjNomor: string; koliId: string }) {
    const res = await api.post<Envelope<ScanResult>>(
      `${BASE}/validasi-scan`,
      payload,
    );
    return res.data.data;
  },

  async simpan(payload: {
    stbjNomor: string;
    koliIds: string[];
    keterangan?: string;
  }) {
    const res = await api.post<
      Envelope<{ ktrNomor: string; status: string; jumlah: number }>
    >(`${BASE}/simpan`, payload);
    return res.data.data;
  },

  async simpanPcsFisik(payload: {
    ktrNomor: string;
    spk: string;
    pcsFisik: number;
    alasan?: string;
  }) {
    const res = await api.post<
      Envelope<{ selisih: boolean; pcsStbj: number; status: string }>
    >(`${BASE}/pcs-fisik`, payload);
    return res.data.data;
  },

  async batalTerima(payload: {
    ktrNomor: string;
    koliIds: string[];
    alasan: string;
  }) {
    const res = await api.post<Envelope<{ status: string; jumlah: number }>>(
      `${BASE}/batal-terima`,
      payload,
    );
    return res.data.data;
  },

  async hapus(payload: { ktrNomor: string; alasan: string }) {
    const res = await api.post<Envelope<{ koliDilepas: number }>>(
      `${BASE}/hapus`,
      payload,
    );
    return res.data.data;
  },
};
