import api from "@/services/api";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/upah-borongan";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type StatusPeriode = "DRAFT" | "POTONGAN" | "FINAL";
export type DivisiUpah = "CETAK" | "QUIRING" | "JAHIT" | "LIPAT";

export interface UpahBoronganRow {
  Id: number;
  Nomor: string;
  Divisi: DivisiUpah;
  Cabang: string;
  TglAwal: string;
  TglAkhir: string;
  Status: StatusPeriode;
  HariKerja: number | null;
  JmlOrang: number;
  JmlLhk: number;
  TotalMeter: number | null;
  TotalBruto: number;
  TotalPotongan: number;
  TotalNetto: number;
  Keterangan: string | null;
  UserCreate: string | null;
  DateCreate: string | null;
  DihitungDate: string | null;
  FinalDate: string | null;
  PerluHitungUlang: number;
}

export interface UpahBoronganDetailRow {
  Nomor: string;
  Divisi: DivisiUpah;
  TglAwal: string;
  TglAkhir: string;
  Status: StatusPeriode;
  Nik: string;
  Nama: string;
  StatusKaryawan: string;
  HariHadir: number;
  UpahBorong: number;
  UpahSisa: number;
  UpahSubsidi: number;
  Bonus: number;
  LemburJamBiasa: number;
  LemburJamLibur: number;
  UpahLembur: number;
  UangMakan: number;
  Premi: number;
  TotalBruto: number;
  TotalPotongan: number;
  Netto: number;
  Catatan: string | null;
}

export const getBrowse = async (
  startDate: string,
  endDate: string,
  divisi?: DivisiUpah,
): Promise<UpahBoronganRow[]> => {
  const res = await api.get<ApiResponse<UpahBoronganRow[]>>(BASE, {
    params: { startDate, endDate, divisi },
  });
  return res.data.data;
};

export const getDetail = async (
  startDate: string,
  endDate: string,
  divisi?: DivisiUpah,
): Promise<UpahBoronganDetailRow[]> => {
  const res = await api.get<ApiResponse<UpahBoronganDetailRow[]>>(
    `${BASE}/detail`,
    { params: { startDate, endDate, divisi } },
  );
  return res.data.data;
};

export const remove = async (id: number): Promise<void> => {
  await api.delete(`${BASE}/${id}`);
};
