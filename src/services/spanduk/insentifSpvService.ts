import api from "@/services/api";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/insentif-spv";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type StatusInsentif = "DRAFT" | "FINAL";

export interface InsentifSpvRow {
  Id: number;
  Nomor: string;
  Cabang: string;
  TglAwal: string;
  TglAkhir: string;
  Nik: string;
  Nama: string;
  Status: StatusInsentif;
  OutputMeter: number;
  DasarBiaya: number;
  Persen: number;
  Insentif: number;
  PotKoperasi: number;
  Terima: number;
  AdmProduksi: string;
  Keterangan: string | null;
  UserCreate: string | null;
  DateCreate: string | null;
  FinalDate: string | null;
}

export interface InsentifSpvHariRow {
  Nomor: string;
  Nama: string;
  Status: StatusInsentif;
  Tanggal: string;
  Libur: number;
  Hadir: number;
  Kurang: number;
  Meter: number;
  Biaya: number;
}

export const getBrowse = async (
  startDate: string,
  endDate: string,
): Promise<InsentifSpvRow[]> => {
  const res = await api.get<ApiResponse<InsentifSpvRow[]>>(BASE, {
    params: { startDate, endDate },
  });
  return res.data.data;
};

export const getDetail = async (
  startDate: string,
  endDate: string,
): Promise<InsentifSpvHariRow[]> => {
  const res = await api.get<ApiResponse<InsentifSpvHariRow[]>>(
    `${BASE}/detail`,
    { params: { startDate, endDate } },
  );
  return res.data.data;
};

export const remove = async (id: number): Promise<void> => {
  await api.delete(`${BASE}/${id}`);
};
