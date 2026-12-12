import api from "@/services/api";

const BASE = "/master/bs";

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

export interface MasterBsRow {
  Kode: string;
  Nama: string;
  Lebar: number | string;
  Harga: number | string;
  UserModified: string | null;
  DateModified: string | null;
}

export interface MasterBsPayload {
  kode?: string;
  nama: string;
  lebar: string;
  harga: string;
}

export const getBrowse = async (): Promise<MasterBsRow[]> => {
  const res = await api.get<ApiResponse<MasterBsRow[]>>(BASE);
  return res.data.data;
};

export const createBs = async (payload: MasterBsPayload): Promise<void> => {
  await api.post(BASE, payload);
};

export const updateBs = async (
  kode: string,
  payload: MasterBsPayload,
): Promise<void> => {
  await api.put(`${BASE}/${encodeURIComponent(kode)}`, payload);
};

export const removeBs = async (kode: string): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(kode)}`);
};
