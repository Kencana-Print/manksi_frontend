import api from "@/services/api";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/pemakaian-bahan-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface SpkInfo {
  nomor: string;
  nama: string | null;
  jumlah: number | null;
  bahan_kode: string | null;
  kebutuhan_yard: number | null;
}

export interface RollOption {
  barcode: string;
  bhn_kode: string;
  nama_bahan: string | null;
  satuan: string | null;
  diterima_mtr: number;
  saldo_mtr: number;
  saldo_yard: number;
}

export interface Kumulatif {
  pakai_yard: number;
  waste_yard: number;
}

export interface FormSpkResponse {
  spk: SpkInfo;
  rolls: RollOption[];
  kumulatif: Kumulatif;
  bahan: BahanOption[];
  tanggal_wajib_roll: string;
}

export interface PemakaianHeader {
  pmb_nomor: string;
  pmb_tanggal: string;
  pmb_spk_nomor: string;
  pmb_keterangan: string;
}

export interface PemakaianDetailRow {
  barcode: string;
  bhn_kode: string;
  nama_bahan: string | null;
  pakai: number | string;
  waste: number | string;
  ket: string | null;
}

export interface BahanOption {
  kode: string;
  nama: string | null;
  satuan: string | null;
}

export interface PemakaianDetailResponse extends FormSpkResponse {
  header: PemakaianHeader;
  details: PemakaianDetailRow[];
}

export interface PemakaianBaris {
  barcode: string;
  bhn_kode: string;
  pakai: number;
  waste: number;
  ket: string;
}

export interface PemakaianPayload {
  tanggal: string;
  spk: string;
  keterangan: string;
  details: PemakaianBaris[];
}

export const getSpk = async (nomorSpk: string): Promise<FormSpkResponse> => {
  const res = await api.get<ApiResponse<FormSpkResponse>>(
    `${BASE}/spk/${encodeURIComponent(nomorSpk)}`,
  );
  return res.data.data;
};

export const getById = async (
  nomor: string,
): Promise<PemakaianDetailResponse> => {
  const res = await api.get<ApiResponse<PemakaianDetailResponse>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

export const create = async (
  payload: PemakaianPayload,
): Promise<{ nomor: string }> => {
  const res = await api.post<ApiResponse<{ nomor: string }>>(BASE, payload);
  return res.data.data;
};

export const update = async (
  nomor: string,
  payload: PemakaianPayload,
): Promise<{ nomor: string }> => {
  const res = await api.put<ApiResponse<{ nomor: string }>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
    payload,
  );
  return res.data.data;
};

export const remove = async (nomor: string): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(nomor)}`);
};
