import api from "@/services/api";
import type { StatusInsentif } from "@/services/spanduk/insentifSpvService";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/insentif-spv";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface HariInsentif {
  Tanggal: string;
  Libur: number;
  Hadir: number;
  Kurang: number;
  Meter: number;
  Biaya: number;
}

export interface TierInsentif {
  min: number;
  persen: number;
}

export interface DetailInsentif {
  Id: number;
  Nomor: string;
  Cabang: string;
  Status: StatusInsentif;
  TglAwal: string;
  TglAkhir: string;
  Nik: string;
  Nama: string;
  Keterangan: string;
  TotalMeter: number;
  MeterKurang: number;
  OutputMeter: number;
  TotalBiaya: number;
  BiayaKurang: number;
  DasarBiaya: number;
  Persen: number;
  Pengali: number;
  Insentif: number;
  Pembulatan: number;
  PotKoperasi: number;
  Terima: number;
  AdmProduksi: string;
  UserCreate: string;
  DihitungDate: string | null;
  FinalDate: string | null;
  Hari: HariInsentif[];
  Tier: TierInsentif[];
  Peringatan: string[];
  PerluHitungUlang: number;
}

export interface SpvOpsi {
  Nik: string;
  Nama: string;
}

export interface InsentifPayload {
  nik: string;
  tglAwal: string;
  tglAkhir: string;
  keterangan: string;
  potKoperasi: number;
}

export interface AksiResult {
  Id: number;
  Nomor: string;
  Peringatan?: string[];
}

export const getById = async (id: number): Promise<DetailInsentif> => {
  const res = await api.get<ApiResponse<DetailInsentif>>(`${BASE}/${id}`);
  return res.data.data;
};

export const daftarSpv = async (tanggal: string): Promise<SpvOpsi[]> => {
  const res = await api.get<ApiResponse<SpvOpsi[]>>(`${BASE}/spv`, {
    params: { tanggal },
  });
  return res.data.data;
};

export const pratinjau = async (
  body: InsentifPayload,
): Promise<DetailInsentif> => {
  const res = await api.post<ApiResponse<DetailInsentif>>(
    `${BASE}/pratinjau`,
    body,
  );
  return res.data.data;
};

export const create = async (body: InsentifPayload): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(BASE, body);
  return res.data.data;
};

export const update = async (
  id: number,
  body: InsentifPayload,
): Promise<AksiResult> => {
  const res = await api.put<ApiResponse<AksiResult>>(`${BASE}/${id}`, body);
  return res.data.data;
};

export const hitungUlang = async (id: number): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/hitung`);
  return res.data.data;
};

export const ubahStatus = async (
  id: number,
  status: StatusInsentif,
): Promise<void> => {
  await api.post(`${BASE}/${id}/status`, { status });
};
