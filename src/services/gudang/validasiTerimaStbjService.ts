import api from "@/services/api";

export type StatusTerimaFilter = "SEMUA" | "PROSES" | "SELESAI";
export type StatusSpk = "BELUM" | "SEBAGIAN" | "LENGKAP" | "VOID";
export type StatusPcs = "BELUM_ISI" | "SESUAI" | "SELISIH" | "STBJ_BERUBAH";

export interface TerimaFgRow {
  Nomor: string;
  Tanggal: string;
  StbjNomor: string;
  CbkNomor: string;
  Cab: string;
  Status: string;
  Keterangan: string | null;
  UserNama: string | null;
  TglSelesai: string | null;
  KoliAktif: number;
  KoliDiterima: number;
  JumlahSpk: number;
  SpkPcsDiisi: number;
  SpkPcsSelisih: number;
}

export interface TerimaFgDetailRow {
  SpkNomor: string;
  SpkNama: string;
  KoliAktif: number;
  KoliDiterima: number;
  KoliVoid: number;
  StatusSpk: StatusSpk;
  PcsStbj: number | null;
  PcsSnapshot: number | null;
  PcsFisik: number | null;
  StatusPcs: StatusPcs;
  Alasan: string | null;
}

export interface TerimaFgBrowseParams {
  tglAwal: string;
  tglAkhir: string;
  status?: StatusTerimaFilter;
  cab?: string;
}

const BASE = "/gudang/validasi-terima-stbj";

export const validasiTerimaStbjService = {
  getBrowse(p: TerimaFgBrowseParams) {
    const params: Record<string, string> = {
      tglAwal: p.tglAwal,
      tglAkhir: p.tglAkhir,
    };
    if (p.status) params.status = p.status;
    if (p.cab) params.cab = p.cab;
    return api.get(BASE, { params });
  },
  getDetail(nomor: string) {
    return api.get(`${BASE}/${encodeURIComponent(nomor)}/detail`);
  },
};
