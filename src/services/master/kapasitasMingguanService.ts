import api from "@/services/api";

const BASE = "/master/kapasitas-mingguan";

export interface KapasitasRow {
  Id: number;
  TglAwal: string;
  TglAkhir: string;
  Hari: number | string;
  Jam: number | string;
  Operator: number;
  KapasitasMenit: number | string;
  Keterangan: string;
  UserModified: string | null;
  DateModified: string | null;
  NomorKK: string | null;
  Line: string;
}

export interface KapasitasPayload {
  tglAwal: string;
  tglAkhir: string;
  hari: number;
  jam: number;
  operator: number;
  keterangan: string;
  line: string[];
}

export interface KapasitasOptions {
  line: { Bagian: string; Operator: number }[];
  periode: { Nomor: string; TglAwal: string; TglAkhir: string }[];
  lineDefault: string[];
}

export const pesanError = (e: unknown, fallback: string): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data
    ?.message ?? fallback;

export const getBrowse = async (
  startDate: string,
  endDate: string,
): Promise<KapasitasRow[]> =>
  (await api.get(BASE, { params: { startDate, endDate } })).data.data;

export const getDefault = async (): Promise<{
  hari: number;
  jam: number;
  operator: number;
}> => (await api.get(`${BASE}/default`)).data.data;

export const getOptions = async (): Promise<KapasitasOptions> =>
  (await api.get(`${BASE}/options`)).data.data;

export const createKapasitas = (payload: KapasitasPayload) =>
  api.post(BASE, payload);

export const updateKapasitas = (id: number, payload: KapasitasPayload) =>
  api.put(`${BASE}/${id}`, payload);

export const removeKapasitas = (id: number) => api.delete(`${BASE}/${id}`);
