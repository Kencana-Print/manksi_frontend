import api from "@/services/api";
import type { AxiosResponse } from "axios";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/lhk/lhk-cetak-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface LhkCetakDetail {
  Nomor_SPK: string;
  Nama_SPK: string | null;
  Jumlah_Order: number | null;
  Panjang: number | null;
  Lebar: number | null;
  Qty_Cetak: number;
  Jml_Plangkan: number;
  Plangkan_Otomatis: boolean;
}

export interface LhkCetakKaryawan {
  Nik: string;
  Nama: string;
  Absensi: number; // legacy (LHK lama)
  Lembur: number; // legacy (LHK lama)
  Menit_Kerja: number;
  Menit_Lembur: number;
  Jam_Kerja: string;
  Jam_Lembur: string;
}

export interface LhkCetakKain {
  // '' = kain lama (tersimpan sebelum kain per SPK)
  Nomor_SPK: string;
  Kode_Bahan: string;
  Nama_Bahan: string | null;
  Lebar: string | null;
  Qty_Meter: number;
}

export interface LhkCetakForm {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Nama_Pabrik: string | null;
  Kar_Borongan: number;
  Kar_Harian: number;
  Sesi: string;
  Jam_Input: string | null;
  Apv_Status: string; // '' tidak perlu, W menunggu, Y disetujui, N ditolak
  Apv_User: string | null;
  Apv_Tgl: string | null;
  Apv_Alasan: string | null;
  Detail: LhkCetakDetail[];
  Karyawan: LhkCetakKaryawan[];
  Kain: LhkCetakKain[];
}

export interface LhkCetakPayload {
  Tanggal: string;
  Kode_Pabrik: string;
  Sesi: string;
  Kar_Borongan: number;
  Kar_Harian: number;
  Detail: { Nomor_SPK: string; Qty_Cetak: number; Jml_Plangkan: number }[];
  Karyawan: { Nik: string }[];
  Kain: { Nomor_SPK: string; Kode_Bahan: string; Qty_Meter: number }[];
}

export interface InfoSpk {
  Nomor_SPK: string;
  Nama_SPK: string | null;
  Jumlah_Order: number | null;
  Panjang: number | null;
  Lebar: number | null;
  Kode_Bahan: string;
  Is_Spk: boolean;
  Plangkan_Otomatis: boolean;
  Plangkan: number;
  Plangkan_Total: number;
  Plangkan_Terpakai: number;
}

export interface PabrikOption {
  Kode: string;
  Nama: string;
}

export interface KainOption {
  Kode: string;
  Nama: string;
  Konstruksi: string | null;
  Lebar: string | null;
}

export interface KaryawanOption {
  Nik: string;
  Nama: string;
  Jam_Masuk: string;
  Jam_Pulang: string;
  Menit_Kerja: number;
  Menit_Lembur: number;
  Jam_Kerja: string;
  Jam_Lembur: string;
}

export type SaveResponse = AxiosResponse<
  ApiResponse<{ Nomor: string; Menunggu_Approval: boolean }>
>;

export const getById = async (nomor: string): Promise<LhkCetakForm> => {
  const res = await api.get<ApiResponse<LhkCetakForm>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

export const getInfoSpk = async (nomor: string): Promise<InfoSpk> => {
  const res = await api.get<ApiResponse<InfoSpk>>(
    `${BASE}/spk/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

export const getLookupPabrik = async (): Promise<PabrikOption[]> => {
  const res = await api.get<ApiResponse<PabrikOption[]>>(
    `${BASE}/lookups/pabrik`,
  );
  return res.data.data ?? [];
};

export const getLookupKain = async (): Promise<KainOption[]> => {
  const res = await api.get<ApiResponse<KainOption[]>>(`${BASE}/lookups/kain`);
  return res.data.data ?? [];
};

export const getLookupKaryawan = async (
  pabrik: string,
  sesi: string,
  tanggal: string,
): Promise<KaryawanOption[]> => {
  const res = await api.get<ApiResponse<KaryawanOption[]>>(
    `${BASE}/lookups/karyawan`,
    { params: { pabrik, sesi, tanggal } },
  );
  return res.data.data ?? [];
};

export const create = (payload: LhkCetakPayload): Promise<SaveResponse> =>
  api.post<ApiResponse<{ Nomor: string; Menunggu_Approval: boolean }>>(
    BASE,
    payload,
  );

export const update = (
  nomor: string,
  payload: LhkCetakPayload,
): Promise<SaveResponse> =>
  api.put<ApiResponse<{ Nomor: string; Menunggu_Approval: boolean }>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
    payload,
  );
