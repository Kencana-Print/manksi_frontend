import api from "@/services/api";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/pemakaian-bahan";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PemakaianBahanRow {
  Nomor: string;
  Tanggal: string;
  Nomor_LHK: string;
  Daftar_SPK: string;
  Jumlah_SPK: number;
  Jumlah_Roll: number;
  Jumlah_Retur: number;
  Yard_Retur: number;
  No_Retur: string;
  No_Approve: string;
  Total_Pakai: number;
  Total_Waste: number;
  Keterangan: string | null;
  User_Input: string | null;
  Tgl_Input: string | null;
}

export interface PemakaianBahanDetailRow {
  Nomor: string;
  Nomor_LHK: string;
  Nomor_SPK: string;
  Nama_SPK: string | null;
  Kode_Bahan: string;
  Nama_Bahan: string | null;
  Satuan: string | null;
  Kebutuhan_Yard: number | null;
  Minta: number;
  Diterima: number;
  Pakai: number;
  Waste: number;
  Sisa: number;
  Jumlah_Roll: number;
  Jumlah_Retur: number;
  Info_Retur: string | null;
  Keterangan: string | null;
}

export const getBrowse = async (
  startDate: string,
  endDate: string,
): Promise<PemakaianBahanRow[]> => {
  const res = await api.get<ApiResponse<PemakaianBahanRow[]>>(BASE, {
    params: { startDate, endDate },
  });
  return res.data.data;
};

export const getDetail = async (
  startDate: string,
  endDate: string,
): Promise<PemakaianBahanDetailRow[]> => {
  const res = await api.get<ApiResponse<PemakaianBahanDetailRow[]>>(
    `${BASE}/detail`,
    { params: { startDate, endDate } },
  );
  return res.data.data;
};
