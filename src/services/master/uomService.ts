import api from "@/services/api";

const BASE = "/master/uom";
const BASE_FORM = "/master/uom-form";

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

export interface UomRow {
  Kode: string;
  Nama: string;
  Dimensi: string;
  Pembilang: number | string;
  Penyebut: number | string;
  Faktor: number | string;
  SatuanDasar: string;
  Alias: string;
  Dasar: number;
  Desimal: number;
  Aktif: number;
  UserCreate: string | null;
  DateCreate: string | null;
  UserModified: string | null;
  DateModified: string | null;
}

export interface UomOpsi {
  Dimensi: string;
  SatuanDasar: string | null;
}

export interface UomDetail extends UomRow {
  Dipakai: boolean;
  DipakaiDi: string | null;
}

export interface UomPayload {
  kode?: string;
  nama: string;
  dimensi?: string;
  pembilang?: number;
  penyebut?: number;
  desimal: number;
  alias?: string;
  aktif?: boolean;
}

export const getBrowse = async (): Promise<UomRow[]> => {
  const res = await api.get<ApiResponse<UomRow[]>>(BASE);
  return res.data.data;
};

export const removeUom = async (kode: string): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(kode)}`);
};

export const getOpsi = async (): Promise<UomOpsi[]> => {
  const res = await api.get<ApiResponse<UomOpsi[]>>(`${BASE_FORM}/opsi`);
  return res.data.data;
};

export const muatUom = async (kode: string): Promise<UomDetail> => {
  const res = await api.get<ApiResponse<UomDetail>>(
    `${BASE_FORM}/${encodeURIComponent(kode)}`,
  );
  return res.data.data;
};

export const createUom = async (payload: UomPayload): Promise<void> => {
  await api.post(BASE_FORM, payload);
};

export const updateUom = async (
  kode: string,
  payload: UomPayload,
): Promise<void> => {
  await api.put(`${BASE_FORM}/${encodeURIComponent(kode)}`, payload);
};
