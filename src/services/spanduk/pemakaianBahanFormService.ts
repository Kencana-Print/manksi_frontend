import api from "@/services/api";
import type { CetakPage } from "@/services/spanduk/lhk/lhkTintaFormService";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/pemakaian-bahan-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface LhkInfo {
  nomor: string;
  tanggal: string;
  pabrik: string | null;
  sesi: string | null;
  apv_status: string | null;
}

/** SPK atau MAP di LHK Cetak. rolls = barcode roll dari Realisasi yang dialokasikan ke SPK/MAP ini. */
export interface SpkLhk {
  nomor: string;
  nama: string | null;
  jumlah: number | null;
  jenis: "SPK" | "MAP" | "";
  ada: boolean;
  bahan_kode: string;
  butuh_yard: number | null;
  qty_cetak: number;
  rolls: string[];
}

export interface RollLhk {
  barcode: string;
  bhn_kode: string;
  nama_bahan: string;
  satuan: string;
  promin: string;
  diterima_yard: number;
  saldo_yard: number;
  tertutup_oleh: string | null;
}

export interface MintaLhk {
  spk: string;
  bhn_kode: string;
  jumlah: number;
}

export interface AlokasiSpk {
  spk: string;
  jumlah: number;
  terpakai_lain: number;
}

export interface RealisasiAlokasi {
  nomor: string;
  alokasi: AlokasiSpk[];
}

export interface FormLhkResponse {
  lhk: LhkInfo;
  spk: SpkLhk[];
  rolls: RollLhk[];
  minta: MintaLhk[];
  realisasi: RealisasiAlokasi[];
  nomor_pmb: string | null;
}

export interface PemakaianHeader {
  pmb_nomor: string;
  pmb_tanggal: string;
  pmb_lhk_nomor: string;
  pmb_keterangan: string | null;
}

export interface PemakaianDetailRow {
  spk: string;
  barcode: string;
  bhn_kode: string;
  pakai: number;
  waste: number;
  retur: boolean;
  ket: string | null;
}

export interface ReturInfo {
  retl: string;
  retp: string | null;
}

export interface BuatReturResult {
  nomor: string;
  jumlah_roll: number;
  jumlah_yard: number;
  roll_tanpa_sisa: string[];
}

export interface PemakaianDetailResponse extends Omit<
  FormLhkResponse,
  "nomor_pmb"
> {
  header: PemakaianHeader;
  details: PemakaianDetailRow[];
  spk_hilang: string[];
  tanggal_berubah: boolean;
  retur: ReturInfo | null;
}

export interface PemakaianBaris {
  spk: string;
  barcode: string;
  pakai: number;
  waste: number;
  retur: boolean;
  ket: string;
}

export interface PemakaianPayload {
  lhk: string;
  keterangan: string;
  details: PemakaianBaris[];
}

/** Data grid untuk satu LHK Cetak. pmb = dokumen yang sedang diedit (sinkron ulang). */
export const getLhk = async (
  lhk: string,
  pmb?: string,
): Promise<FormLhkResponse> => {
  const res = await api.get<ApiResponse<FormLhkResponse>>(`${BASE}/lhk`, {
    params: { lhk, pmb },
  });
  return res.data.data;
};

export const getLookupLhk = async (
  q: string,
  page: number,
  limit: number,
): Promise<CetakPage> => {
  const res = await api.get<ApiResponse<CetakPage>>(`${BASE}/lookups/lhk`, {
    params: { q, page, limit },
  });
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

/** Buat RETL dari roll bertanda Retur di dokumen yang sudah tersimpan. */
export const buatRetur = async (nomor: string): Promise<BuatReturResult> => {
  const res = await api.post<ApiResponse<BuatReturResult>>(
    `${BASE}/${encodeURIComponent(nomor)}/retur`,
  );
  return res.data.data;
};
