import api from "@/services/api";
import type { AxiosResponse } from "axios";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/lhk/lhk-tinta-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// PROOF = sampel/MAP (merujuk LHK Proof), CETAK = produksi massal (merujuk LHK Cetak)
export type JenisRujukan = "PROOF" | "CETAK";

// SPK/MAP di dalam rujukan (read-only di form Tinta)
export interface LhkTintaSpk {
  Nomor_SPK: string;
  Nama_SPK: string | null;
  Jumlah_Order: number | null;
  Panjang: number | null;
  Lebar: number | null;
}

export interface LhkTintaBahan {
  Nomor_SPK: string;
  Kode_Bahan: string;
  Nama_Bahan: string | null;
  Satuan: string | null;
  Qty: number; // total dalam satuan master
  Persen: number; // pecahan 0..1 dari Pembuatan SPK/MAP (hasil server)
  Sisa_Obat: number;
  Aktual: number;
}

// Baris AIR = Pembuatan - jumlah obat; dihitung server, tidak disimpan
export interface LhkTintaAir {
  Qty: number;
  Persen: number;
  Sisa_Obat: number;
  Aktual: number;
}

// Pembuatan dan Sisa per SPK/MAP (kg/ltr) + total footer
export interface LhkTintaRingkasan {
  Nomor_SPK: string;
  Pembuatan: number;
  Sisa: number;
  Aktual: number;
  Jumlah_Obat: number;
  Air: LhkTintaAir;
}

// Baris resep tanpa isi (form baru)
export interface ResepBarisKosong {
  Kode: string;
  Nama: string;
  Satuan: string;
}

export interface ResepBaris extends ResepBarisKosong {
  Qty: number[]; // gram per kolom warna
}

export interface ResepMatriks {
  Kolom: string[]; // nama warna (salinan dari LHK Proof)
  Baris: ResepBaris[];
  Terkunci: boolean; // sudah ada isi: tidak bisa diubah lagi
}

export interface LhkTintaForm {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Nama_Pabrik: string | null;
  Jenis: JenisRujukan;
  Nomor_Cetak: string | null;
  Tanggal_Cetak: string | null;
  Nomor_Proof: string | null;
  Tanggal_Proof: string | null;
  Detail: LhkTintaSpk[];
  Bahan: LhkTintaBahan[];
  Ringkasan: LhkTintaRingkasan[];
  Resep_Matriks: ResepMatriks | null; // hanya mode PROOF
}

export interface LhkTintaPayloadBahan {
  Nomor_SPK: string;
  Kode_Bahan: string;
  Kg: string;
  Ons: string;
  Gram: string;
}

export interface LhkTintaPayloadRingkasan {
  Nomor_SPK: string;
  Pembuatan: string;
  Sisa: string;
}

export interface LhkTintaPayloadResepBaris {
  Kode: string;
  Qty: string[];
}

// Tepat satu dari Nomor_Proof / Nomor_Cetak
export interface LhkTintaPayload {
  Tanggal: string;
  Kode_Pabrik: string;
  Nomor_Proof?: string;
  Nomor_Cetak?: string;
  Bahan: LhkTintaPayloadBahan[];
  Ringkasan: LhkTintaPayloadRingkasan[];
  Resep_Matriks?: { Baris: LhkTintaPayloadResepBaris[] };
}

export interface CetakInfo {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Nama_Pabrik: string | null;
  Apv_Status: string | null;
  Lewat_Batas: number; // 1 = hari ini sudah lewat h+7 dari tanggal LHK Cetak
  Detail: LhkTintaSpk[];
}

export interface CetakOption {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Jml_SPK: number;
  Daftar_SPK: string | null;
  Nomor_PMB?: string | null; // hanya diisi lookup Pemakaian Bahan
}

export interface CetakPage {
  items: CetakOption[];
  total: number;
}

export interface ProofInfo {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Nama_Pabrik: string | null;
  Nomor_Tinta: string | null; // terisi = Proof ini sudah dipakai LHK Tinta lain
  Detail: LhkTintaSpk[];
  Kolom_Warna: string[]; // warna unik Proof = kolom matriks resep
  Resep_Baris: ResepBarisKosong[];
}

export interface ProofOption {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Jml_SPK: number;
  Daftar_SPK: string | null;
}

export interface ProofPage {
  items: ProofOption[];
  total: number;
}

// Stok per lokasi; null bila lokasi belum dipilih
export interface BahanOption {
  Kode: string;
  Nama: string;
  Satuan: string;
  Stok: number | null;
}

export type SaveResponse = AxiosResponse<ApiResponse<{ Nomor: string }>>;

// Harga obat yang berlaku untuk satu bulan LHK (obat tanpa harga tidak ada)
export interface HargaObatBulan {
  Kode: string;
  Harga: number; // rupiah per satuan master (KG/LITER)
  Periode: string; // periode harga yang dipakai (bisa lebih lama dari bulan LHK)
}

export interface HargaBulan {
  Bulan: string;
  Harga: HargaObatBulan[];
}

export const getHargaBulan = async (bulan: string): Promise<HargaBulan> => {
  const res = await api.get<ApiResponse<HargaBulan>>(`${BASE}/harga/${bulan}`);
  return res.data.data;
};

export const getById = async (nomor: string): Promise<LhkTintaForm> => {
  const res = await api.get<ApiResponse<LhkTintaForm>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

export const getInfoCetak = async (nomor: string): Promise<CetakInfo> => {
  const res = await api.get<ApiResponse<CetakInfo>>(
    `${BASE}/cetak/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

export const getLookupCetak = async (
  q: string,
  page: number,
  limit: number,
): Promise<CetakPage> => {
  const res = await api.get<ApiResponse<CetakPage>>(`${BASE}/lookups/cetak`, {
    params: { q, page, limit },
  });
  return res.data.data;
};

export const getInfoProof = async (nomor: string): Promise<ProofInfo> => {
  const res = await api.get<ApiResponse<ProofInfo>>(
    `${BASE}/proof/${encodeURIComponent(nomor)}`,
  );
  return res.data.data;
};

// Hanya LHK Proof yang belum dipakai LHK Tinta
export const getLookupProof = async (
  q: string,
  page: number,
  limit: number,
): Promise<ProofPage> => {
  const res = await api.get<ApiResponse<ProofPage>>(`${BASE}/lookups/proof`, {
    params: { q, page, limit },
  });
  return res.data.data;
};

// Daftar obat (baris default form) + stok per lokasi
export const getLookupBahan = async (
  pabrik: string,
  nomor: string,
): Promise<BahanOption[]> => {
  const res = await api.get<ApiResponse<BahanOption[]>>(
    `${BASE}/lookups/bahan`,
    { params: { pabrik, nomor } },
  );
  return res.data.data ?? [];
};

export const create = (payload: LhkTintaPayload): Promise<SaveResponse> =>
  api.post<ApiResponse<{ Nomor: string }>>(BASE, payload);

export const update = (
  nomor: string,
  payload: LhkTintaPayload,
): Promise<SaveResponse> =>
  api.put<ApiResponse<{ Nomor: string }>>(
    `${BASE}/${encodeURIComponent(nomor)}`,
    payload,
  );
