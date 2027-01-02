import api from "@/services/api";
import type {
  DivisiPengajuan,
  StatusPengajuan,
} from "@/services/spanduk/pengajuanGajiBoronganService";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/pengajuan-gaji-borongan";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface TotalPengajuan {
  Jumlah: number;
  Lain: number;
  Kantor: number;
  Bpjs: number;
  Diterima: number;
  Pembulatan: number;
  KasBs: number;
  Transfer: number;
}

export interface BarisPengajuan extends TotalPengajuan {
  Divisi: DivisiPengajuan;
  Label: string;
  UprId: number;
  UprNomor: string;
  TglAwal: string;
  TglAkhir: string;
  Keterangan: string;
}

export interface HakAksiPengajuan {
  Ubah: boolean;
  Ajukan: boolean;
  Tarik: boolean;
  Setujui: boolean;
  Kirim: boolean;
  Batal: boolean;
}

// Pratinjau tidak membawa data riwayat/hak aksi, jadi field itu opsional
export interface DetailPengajuan {
  Id: number;
  Nomor: string;
  Cabang: string;
  Tanggal: string;
  TglAwal: string;
  TglAkhir: string;
  Status: StatusPengajuan;
  Keterangan: string;
  Total: TotalPengajuan;
  Baris: BarisPengajuan[];
  Peringatan: string[];
  AdmProduksi?: string;
  DiajukanDate?: string | null;
  Manager?: string;
  TglSetuju?: string | null;
  TolakAlasan?: string;
  TglKirim?: string | null;
  BatalAlasan?: string;
  TglBatal?: string | null;
  Boleh?: HakAksiPengajuan;
}

export interface PeriodeFinalOpsi {
  Id: number;
  Nomor: string;
  Divisi: DivisiPengajuan;
  TglAwal: string;
  TglAkhir: string;
  TerpakaiOleh: string | null;
}

export interface PengajuanPayload {
  id?: number; // hanya untuk pratinjau mode ubah (mengecualikan pengajuan ini dari cek periode terpakai)
  tanggal: string;
  keterangan: string;
  periode: Partial<Record<DivisiPengajuan, number>>;
}

export interface AksiResult {
  Id: number;
  Nomor: string;
  Status?: StatusPengajuan;
  Peringatan?: string[];
}

export const getById = async (id: number): Promise<DetailPengajuan> => {
  const res = await api.get<ApiResponse<DetailPengajuan>>(`${BASE}/${id}`);
  return res.data.data;
};

export const periodeFinal = async (
  exceptId: number,
): Promise<PeriodeFinalOpsi[]> => {
  const res = await api.get<ApiResponse<PeriodeFinalOpsi[]>>(
    `${BASE}/periode-final`,
    { params: { exceptId } },
  );
  return res.data.data;
};

export const pratinjau = async (
  body: PengajuanPayload,
): Promise<DetailPengajuan> => {
  const res = await api.post<ApiResponse<DetailPengajuan>>(
    `${BASE}/pratinjau`,
    body,
  );
  return res.data.data;
};

export const create = async (body: PengajuanPayload): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(BASE, body);
  return res.data.data;
};

export const update = async (
  id: number,
  body: PengajuanPayload,
): Promise<AksiResult> => {
  const res = await api.put<ApiResponse<AksiResult>>(`${BASE}/${id}`, body);
  return res.data.data;
};

export const ajukan = async (id: number): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/ajukan`);
  return res.data.data;
};

export const tarik = async (id: number): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/tarik`);
  return res.data.data;
};

export const setujui = async (id: number): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/setujui`);
  return res.data.data;
};

export const tolak = async (
  id: number,
  alasan: string,
): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/tolak`, {
    alasan,
  });
  return res.data.data;
};

export const kirim = async (id: number): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/kirim`);
  return res.data.data;
};

export const batal = async (
  id: number,
  alasan: string,
): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(`${BASE}/${id}/batal`, {
    alasan,
  });
  return res.data.data;
};
