import api from "@/services/api";
import type { DivisiUpah } from "@/services/master/tarifUpahService";

export { pesanError } from "@/services/master/tarifUpahService";
export type { DivisiUpah } from "@/services/master/tarifUpahService";

const BASE = "/master/tarif-upah-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type StatusKaryawanBaru = "BELUM" | "SUDAH";

export interface TarifPlangkan {
  Jumlah: number;
  Lebar: number;
  Tarif: number;
}

export interface TarifBonus {
  DariM: number;
  Tarif: number;
}

export interface TarifStatus {
  Status: StatusKaryawanBaru;
  Bulan: number;
  Tarif: number;
  Subsidi: number;
}

export interface TarifPremi {
  TahunMulai: number;
  Premi: number;
}

/** Jenis hasil kerja yang bertarif: Quiring (empat pertama) dan Jahit (tiga terakhir). */
export type JenisHasil =
  | "OVEN"
  | "JEMURAN"
  | "POTONG_TAMBAHAN"
  | "COLLY"
  | "TALI"
  | "PANJANG_KURANG_1"
  | "HARIAN_BARU";

/** Baris tabel tarif Jahit: mulai dari meter tertentu */
export interface TarifJahit {
  Dari: number;
  Tarif: number;
}

export interface TarifHasil {
  Jenis: JenisHasil;
  Tarif: number;
}

/** Satu versi tarif lengkap, apa adanya dari server. */
export interface TarifUpahDetail {
  /** null pada bahan awal "versi baru" */
  Id: number | null;
  Divisi: DivisiUpah;
  BerlakuMulai: string;
  Keterangan: string;
  LemburPerJam: number;
  LemburPengaliLibur: number;
  UangMakan: number;
  MinJamLemburMakan: number;
  MinHadirPremi: number;
  TargetM: number | null;
  FaktorPendek: number | null;
  AmbangPendekM: number | null;
  PengaliPoolLibur: number | null;
  Plangkan: TarifPlangkan[];
  Bonus: TarifBonus[];
  Status: TarifStatus[];
  Premi: TarifPremi[];
  /** Quiring dan Jahit; kosong untuk Cetak */
  Hasil: TarifHasil[];
  /** Hanya Jahit: tarif pokok menurut panjang SPK */
  Pokok: TarifJahit[];
  /** Hanya Jahit: tarif jahit tambahan menurut meter */
  Tambahan: TarifJahit[];
}

export interface TarifUpahPayload {
  divisi: DivisiUpah;
  berlakuMulai: string;
  keterangan: string;
  lemburPerJam: number;
  lemburPengaliLibur: number;
  uangMakan: number;
  minJamLemburMakan: number;
  minHadirPremi: number;
  targetM: number;
  faktorPendek: number;
  ambangPendekM: number;
  pengaliPoolLibur: number;
  plangkan: { jumlah: number; lebar: number; tarif: number }[];
  bonus: { dariM: number; tarif: number }[];
  status: {
    status: StatusKaryawanBaru;
    bulan: number;
    tarif: number;
    subsidi: number;
  }[];
  premi: { tahunMulai: number; premi: number }[];
  hasil: { jenis: JenisHasil; tarif: number }[];
  pokok: { dari: number; tarif: number }[];
  tambahan: { dari: number; tarif: number }[];
}

export const muat = async (id: number): Promise<TarifUpahDetail> => {
  const res = await api.get<ApiResponse<TarifUpahDetail>>(`${BASE}/${id}`);
  return res.data.data;
};

/** Isi versi terbaru tanpa Id, tanggal, dan keterangan. null bila belum ada versi. */
export const muatTerbaru = async (
  divisi: DivisiUpah,
): Promise<TarifUpahDetail | null> => {
  const res = await api.get<ApiResponse<TarifUpahDetail | null>>(
    `${BASE}/terbaru`,
    { params: { divisi } },
  );
  return res.data.data;
};

export const create = async (
  payload: TarifUpahPayload,
): Promise<{ Id: number }> => {
  const res = await api.post<ApiResponse<{ Id: number }>>(BASE, payload);
  return res.data.data;
};

export const update = async (
  id: number,
  payload: TarifUpahPayload,
): Promise<void> => {
  await api.put(`${BASE}/${id}`, payload);
};
