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

// Divisi 4 = Garmen (Corporate), 3 = Retail Kaosan
export type DivisiSmv = 3 | 4;

export const getBrowse = async (divisi: DivisiSmv): Promise<SmvRow[]> => {
  const res = await api.get<ApiResponse<SmvRow[]>>(BASE, {
    params: { divisi },
  });
  return res.data.data;
};

export const getJenisOrderOptions = async (
  divisi: DivisiSmv,
): Promise<JenisOrderOption[]> => {
  const res = await api.get<ApiResponse<JenisOrderOption[]>>(
    `${BASE}/jenis-order`,
    { params: { divisi } },
  );
  return res.data.data;
};

export const createSmv = async (
  payload: SmvPayload,
  divisi: DivisiSmv,
): Promise<void> => {
  await api.post(BASE, payload, { params: { divisi } });
};

export const updateSmv = async (
  kode: string,
  payload: SmvPayload,
  divisi: DivisiSmv,
): Promise<void> => {
  await api.put(`${BASE}/${encodeURIComponent(kode)}`, payload, {
    params: { divisi },
  });
};

export const removeSmv = async (
  kode: string,
  divisi: DivisiSmv,
): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(kode)}`, {
    params: { divisi },
  });
};
