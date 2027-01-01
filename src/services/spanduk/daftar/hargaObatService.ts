import api from "@/services/api";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/daftar/harga-obat";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface HargaObatRow {
  Periode: string; // YYYY-MM
  Jumlah_Harga: number; // obat yang sudah berharga (> 0)
  Jumlah_Baris: number;
  Terakhir_Update: string | null;
}

export interface HargaObatBaris {
  Kode: string;
  Nama: string;
  Satuan: string;
  Harga: number;
}

export interface HargaObatSebelumnya {
  Periode: string;
  Harga: Record<string, number>; // kode obat -> harga
}

export interface HargaObatDetail {
  Periode: string;
  Ada: boolean; // false = periode baru (tabel kosong)
  Baris: HargaObatBaris[];
  Sebelumnya: HargaObatSebelumnya | null;
}

export interface HargaObatPayload {
  Periode: string;
  Baris: { Kode: string; Harga: string }[];
}

export const getBrowse = async (): Promise<HargaObatRow[]> => {
  const res = await api.get<ApiResponse<HargaObatRow[]>>(BASE);
  return res.data.data;
};

export const getByPeriode = async (
  periode: string,
): Promise<HargaObatDetail> => {
  const res = await api.get<ApiResponse<HargaObatDetail>>(`${BASE}/${periode}`);
  return res.data.data;
};

export const create = async (payload: HargaObatPayload): Promise<string> => {
  const res = await api.post<ApiResponse<{ Periode: string }>>(BASE, payload);
  return res.data.data.Periode;
};

export const update = async (
  periode: string,
  payload: HargaObatPayload,
): Promise<void> => {
  await api.put(`${BASE}/${periode}`, payload);
};

export const remove = async (periode: string): Promise<void> => {
  await api.delete(`${BASE}/${periode}`);
};
