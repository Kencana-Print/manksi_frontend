import api from "@/services/api";

const BASE = "/master/tarif-upah";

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

export type DivisiUpah = "CETAK" | "QUIRING" | "JAHIT" | "LIPAT";

export interface TarifUpahRow {
  Id: number;
  Divisi: DivisiUpah;
  BerlakuMulai: string;
  Keterangan: string;
  /** "Berlaku" untuk versi yang dipakai hari ini, selain itu kosong */
  Status: string;
  TargetM: number | string | null;
  LemburPerJam: number | string;
  UangMakan: number | string;
  MinHadirPremi: number;
  JumlahPlangkan: number;
  UserCreate: string | null;
  DateCreate: string | null;
  UserModified: string | null;
  DateModified: string | null;
}

export const getList = async (divisi?: DivisiUpah): Promise<TarifUpahRow[]> => {
  const res = await api.get<ApiResponse<TarifUpahRow[]>>(BASE, {
    params: divisi ? { divisi } : undefined,
  });
  return res.data.data;
};

export const remove = async (id: number): Promise<void> => {
  await api.delete(`${BASE}/${id}`);
};
