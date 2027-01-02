import api from "@/services/api";

export { pesanError } from "@/services/master/nilaiQcService";

const BASE = "/spanduk/input-qc-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ButirQc {
  No: number;
  Nama: string;
  NilaiStandar: number;
  /** Butir ber-Nilai Standar 0 (Komplain) boleh diisi 0 */
  BolehNol: boolean;
  /** Null = belum ada nilai (butir master baru di penilaian lama) */
  Nilai: number | null;
}

export interface SkalaQc {
  Min: number;
  Maks: number;
  Langkah: number;
}

export interface InputQcForm {
  Nomor: string;
  Tanggal: string | null;
  Nomor_SPK: string;
  Nama_SPK: string;
  Cabang: string;
  Skala: SkalaQc;
  Butir: ButirQc[];
}

export interface InputQcPayload {
  tanggal: string;
  nomorSpk?: string;
  butir: { no: number; nilai: number }[];
}

export interface SimpanResult {
  Nomor: string;
}

export const getBaru = async (): Promise<InputQcForm> => {
  const res = await api.get<ApiResponse<InputQcForm>>(`${BASE}/baru`);
  return res.data.data;
};

export const getById = async (nomor: string): Promise<InputQcForm> => {
  const res = await api.get<ApiResponse<InputQcForm>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

export const create = async (
  payload: InputQcPayload,
): Promise<SimpanResult> => {
  const res = await api.post<ApiResponse<SimpanResult>>(BASE, payload);
  return res.data.data;
};

export const update = async (
  nomor: string,
  payload: InputQcPayload,
): Promise<SimpanResult> => {
  const res = await api.put<ApiResponse<SimpanResult>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
    payload,
  );
  return res.data.data;
};

export const remove = async (nomor: string): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(nomor)}`);
};
