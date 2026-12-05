import api from "@/services/api";

const BASE = "/master/smv";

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

export interface SmvRow {
  Kode: string;
  Nama: string;
  RataMenit: number | string | null;
  Menit: number | string | null;
  Jam: number | string | null;
  Keterangan: string;
  UserModified: string | null;
  DateModified: string | null;
}

export interface JenisOrderOption {
  Kode: string;
  Nama: string;
}

export interface SmvPayload {
  kode?: string;
  rataMenit: string;
  menit: string;
  keterangan: string;
}

export const getBrowse = async (): Promise<SmvRow[]> => {
  const res = await api.get<ApiResponse<SmvRow[]>>(BASE);
  return res.data.data;
};

export const getJenisOrderOptions = async (): Promise<JenisOrderOption[]> => {
  const res = await api.get<ApiResponse<JenisOrderOption[]>>(
    `${BASE}/jenis-order`,
  );
  return res.data.data;
};

export const createSmv = async (payload: SmvPayload): Promise<void> => {
  await api.post(BASE, payload);
};

export const updateSmv = async (
  kode: string,
  payload: SmvPayload,
): Promise<void> => {
  await api.put(`${BASE}/${encodeURIComponent(kode)}`, payload);
};

export const removeSmv = async (kode: string): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(kode)}`);
};
