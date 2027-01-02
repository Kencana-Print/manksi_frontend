import api from "@/services/api";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/pengajuan-gaji-borongan";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type StatusPengajuan =
  | "DRAFT"
  | "MENUNGGU"
  | "DISETUJUI"
  | "DIKIRIM"
  | "BATAL";

export type DivisiPengajuan = "CETAK" | "JAHIT" | "LIPAT" | "QUIRING";

export interface PengajuanRow {
  Id: number;
  Nomor: string;
  Cabang: string;
  Tanggal: string;
  TglAwal: string;
  TglAkhir: string;
  Status: StatusPengajuan;
  TotalJumlah: number;
  TotalBpjs: number;
  TotalPembulatan: number;
  TotalKasBs: number;
  TotalTransfer: number;
  AdmProduksi: string;
  Manager: string;
  TglSetuju: string | null;
  TglKirim: string | null;
  Keterangan: string | null;
  UserCreate: string | null;
  DateCreate: string | null;
}

export interface PengajuanDetailRow {
  Nomor: string;
  Status: StatusPengajuan;
  Tanggal: string;
  Divisi: DivisiPengajuan;
  NomorPeriode: string;
  PeriodeAwal: string;
  PeriodeAkhir: string;
  Jumlah: number;
  Lain: number;
  Kantor: number;
  Bpjs: number;
  Diterima: number;
  Pembulatan: number;
  KasBs: number;
  Transfer: number;
  Keterangan: string;
}

export const getBrowse = async (
  startDate: string,
  endDate: string,
): Promise<PengajuanRow[]> => {
  const res = await api.get<ApiResponse<PengajuanRow[]>>(BASE, {
    params: { startDate, endDate },
  });
  return res.data.data;
};

export const getDetail = async (
  startDate: string,
  endDate: string,
): Promise<PengajuanDetailRow[]> => {
  const res = await api.get<ApiResponse<PengajuanDetailRow[]>>(
    `${BASE}/detail`,
    { params: { startDate, endDate } },
  );
  return res.data.data;
};

export const remove = async (id: number): Promise<void> => {
  await api.delete(`${BASE}/${id}`);
};
