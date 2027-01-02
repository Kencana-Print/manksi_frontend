import api from "@/services/api";

export { pesanError } from "@/services/master/nilaiQcService";

const BASE = "/spanduk/input-qc";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface InputQcRow {
  Nomor: string;
  Tanggal: string;
  Nomor_SPK: string;
  Nama_SPK: string;
  Cabang: string;
  Jumlah_Butir: number;
  Jumlah_Dinilai: number;
  /** "Y" bila ada penilaian lain untuk SPK + tanggal + cabang yang sama */
  Ganda: "Y" | "N";
  User_Input: string | null;
  Tgl_Input: string | null;
  User_Ubah: string | null;
  Tgl_Ubah: string | null;
}

export interface InputQcDetailRow {
  Nomor: string;
  Tanggal: string;
  Nomor_SPK: string;
  Nama_SPK: string;
  Cabang: string;
  No_Butir: number;
  Butir: string;
  Nilai: number;
}

export const getBrowse = async (
  startDate: string,
  endDate: string,
): Promise<InputQcRow[]> => {
  const res = await api.get<ApiResponse<InputQcRow[]>>(BASE, {
    params: { startDate, endDate },
  });
  return res.data.data;
};

export const getDetail = async (
  startDate: string,
  endDate: string,
): Promise<InputQcDetailRow[]> => {
  const res = await api.get<ApiResponse<InputQcDetailRow[]>>(`${BASE}/detail`, {
    params: { startDate, endDate },
  });
  return res.data.data;
};
