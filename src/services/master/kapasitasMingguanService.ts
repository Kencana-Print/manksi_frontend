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

// Divisi 4 = Garmen (Corporate), 3 = Retail Kaosan
export type DivisiKapasitas = 3 | 4;

export const pesanError = (e: unknown, fallback: string): string =>
  (e as { response?: { data?: { message?: string } } })?.response?.data
    ?.message ?? fallback;

export const getBrowse = async (
  startDate: string,
  endDate: string,
  divisi: DivisiKapasitas,
): Promise<KapasitasRow[]> =>
  (await api.get(BASE, { params: { startDate, endDate, divisi } })).data.data;

export const getDefault = async (): Promise<{
  hari: number;
  jam: number;
  operator: number;
}> => (await api.get(`${BASE}/default`)).data.data;

export const getOptions = async (
  divisi: DivisiKapasitas,
): Promise<KapasitasOptions> =>
  (await api.get(`${BASE}/options`, { params: { divisi } })).data.data;

export const createKapasitas = (
  payload: KapasitasPayload,
  divisi: DivisiKapasitas,
) => api.post(BASE, payload, { params: { divisi } });

export const updateKapasitas = (
  id: number,
  payload: KapasitasPayload,
  divisi: DivisiKapasitas,
) => api.put(`${BASE}/${id}`, payload, { params: { divisi } });

export const removeKapasitas = (id: number, divisi: DivisiKapasitas) =>
  api.delete(`${BASE}/${id}`, { params: { divisi } });
