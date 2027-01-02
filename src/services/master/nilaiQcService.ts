import api from "@/services/api";

const BASE = "/master/nilai-qc";
const BASE_FORM = "/master/nilai-qc-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface ErrorResponse {
  response?: { data?: { message?: string } };
}

export const pesanError = (e: unknown, fallback: string): string =>
  (e as ErrorResponse)?.response?.data?.message ?? fallback;

export interface NilaiQcRow {
  Kode: number;
  Nomor: number;
  Nama: string;
  NilaiStandar: number;
  Divisi: number;
  NamaDivisi: string;
  /** Jumlah baris penilaian QC yang memakai butir ini */
  JumlahPakai: number;
}

export interface NilaiQcPayload {
  nomor: number;
  nama: string;
  nilaiStandar: number;
}

export const getList = async (): Promise<NilaiQcRow[]> => {
  const res = await api.get<ApiResponse<NilaiQcRow[]>>(BASE);
  return res.data.data;
};

export const remove = async (id: number): Promise<void> => {
  await api.delete(`${BASE}/${id}`);
};

/** Nomor yang disarankan untuk butir baru (nomor terbesar + 1) */
export const getNomorBaru = async (): Promise<number> => {
  const res = await api.get<ApiResponse<{ Nomor: number }>>(
    `${BASE_FORM}/baru`,
  );
  return res.data.data.Nomor;
};

export const create = async (
  payload: NilaiQcPayload,
): Promise<{ Kode: number }> => {
  const res = await api.post<ApiResponse<{ Kode: number }>>(BASE_FORM, payload);
  return res.data.data;
};

export const update = async (
  id: number,
  payload: NilaiQcPayload,
): Promise<void> => {
  await api.put(`${BASE_FORM}/${id}`, payload);
};
