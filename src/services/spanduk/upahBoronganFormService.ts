import api from "@/services/api";
import type {
  DivisiUpah,
  StatusPeriode,
} from "@/services/spanduk/upahBoronganService";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/upah-borongan-form";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// Sama dengan JENIS_POTONGAN di upahBoronganFormService.js (backend)
export const JENIS_POTONGAN = [
  "BPJS",
  "SALAH_TRANSFER",
  "CASH",
  "KAS",
  "KAS_BS",
  "KOPERASI",
  "TABUNGAN",
  "LAINNYA",
] as const;

export type JenisPotongan = (typeof JENIS_POTONGAN)[number];

export const LABEL_JENIS: Record<JenisPotongan, string> = {
  BPJS: "BPJS",
  SALAH_TRANSFER: "Salah Transfer",
  CASH: "Cash",
  KAS: "Kas",
  KAS_BS: "Kas BS",
  KOPERASI: "Koperasi",
  TABUNGAN: "Tabungan",
  LAINNYA: "Lainnya",
};

export const adalahJenisPotongan = (v: string): v is JenisPotongan =>
  (JENIS_POTONGAN as readonly string[]).includes(v);

export interface LhkPeriode {
  Nomor: string;
  Tanggal: string;
}

export interface OrangPeriode {
  Nik: string;
  Nama: string;
  Rekening: string | null;
  TglMasuk: string | null;
  StatusKaryawan: string;
  FaktorBorong: number;
  FaktorSubsidi: number;
  MasaKerjaBulan: number;
  HariHadir: number;
  PremiBerhak: number;
  UpahBorong: number;
  UpahSisa: number;
  UpahSubsidi: number;
  Bonus: number;
  LemburJamBiasa: number;
  LemburJamLibur: number;
  UpahLembur: number;
  HariUangMakan: number;
  UangMakan: number;
  PremiTarif: number;
  Premi: number;
  TotalBruto: number;
  TotalPotongan: number;
  Netto: number;
  Catatan: string | null;
}

export interface PotonganPeriode {
  Nik: string;
  Jenis: string;
  Nominal: number;
  Keterangan: string | null;
}

export interface HariPeriode {
  Tanggal: string;
  Libur: number;
  TotalMeter: number;
  Pengali: number;
  Pool: number;
  JmlHadir: number;
  PerOrang: number;
}

export interface BarisPeriode {
  Tanggal: string;
  Lhk: string;
  Spk: string;
  QtyCetak: number;
  Panjang: number;
  JmlOrder: number;
  Plangkan: number;
  Lebar: number;
  KelasLebar: number | null;
  Meter: number;
  TarifDasar: number | null;
  Pendek: number;
  Tarif: number | null;
  Nilai: number;
  Catatan: string | null;
}

/** Satu baris per tanggal dan SPK (LHK Quiring + LHK Koli) */
export interface BarisQuiring {
  Tanggal: string;
  Spk: string;
  LhkQuiring: string;
  LhkKoli: string;
  Panjang: number;
  QtyOven: number;
  MJemuran: number;
  MPotong: number;
  QtyColly: number;
  NilaiOven: number;
  NilaiJemuran: number;
  NilaiPotong: number;
  NilaiColly: number;
  Nilai: number;
  Catatan: string | null;
}

/** Satu baris per tanggal, SPK, dan orang (upah per pcs) */
export interface BarisJahit {
  Tanggal: string;
  Lhk: string;
  Spk: string;
  Nik: string;
  Nama: string;
  Qty: number;
  Panjang: number;
  Lebar: number;
  TambahM: number;
  TambahTali: number;
  TarifPokok: number;
  TarifTambah: number;
  TarifTali: number;
  Faktor: number;
  Tarif: number;
  Nilai: number;
  Catatan: string | null;
}

/** Satu baris per tanggal, SPK, dan orang (upah lipat + plong per pcs) */
export interface BarisLipat {
  Tanggal: string;
  Lhk: string;
  Spk: string;
  Nik: string;
  Nama: string;
  Qty: number;
  Panjang: number;
  Lebar: number;
  MataAyam: number;
  TarifLipat: number;
  TarifPlong: number;
  Faktor: number;
  Tarif: number;
  Nilai: number;
  Catatan: string | null;
}

export interface DetailPeriode {
  Id: number;
  Nomor: string;
  Divisi: DivisiUpah;
  Cabang: string;
  TglAwal: string;
  TglAkhir: string;
  Status: StatusPeriode;
  TarifId: number | null;
  HariKerja: number | null;
  TotalMeter: number;
  BonusPool: number;
  TotalBruto: number;
  TotalPotongan: number;
  TotalNetto: number;
  Keterangan: string | null;
  DihitungUser: string | null;
  DihitungDate: string | null;
  PotonganUser: string | null;
  PotonganDate: string | null;
  FinalUser: string | null;
  FinalDate: string | null;
  UserCreate: string | null;
  DateCreate: string | null;
  Lhk: LhkPeriode[];
  Orang: OrangPeriode[];
  Potongan: PotonganPeriode[];
  Hari: HariPeriode[];
  Baris: BarisPeriode[];
  /** Diisi untuk divisi Quiring (Baris kosong), sebaliknya untuk Cetak */
  BarisQuiring: BarisQuiring[];
  /** Diisi untuk divisi Jahit */
  BarisJahit: BarisJahit[];
  /** Diisi untuk divisi Lipat */
  BarisLipat: BarisLipat[];
}

export interface PeriodePayload {
  divisi: DivisiUpah;
  tglAwal: string;
  tglAkhir: string;
  keterangan: string;
}

export interface PratinjauPayload {
  divisi: DivisiUpah;
  tglAwal: string;
  tglAkhir: string;
}

export interface PratinjauResult {
  Pesan: string | null;
  Peringatan: string[];
  Detail: DetailPeriode | null;
}

export interface PotonganPayload {
  nik: string;
  jenis: JenisPotongan;
  nominal: number;
  keterangan: string;
}

export interface AksiResult {
  Id: number;
  Nomor: string;
  Peringatan: string[];
}

export interface SalinResult {
  Id: number;
  Nomor: string;
  Sumber: string;
  JumlahDisalin: number;
  JumlahDilewati: number;
}

export const getById = async (id: number): Promise<DetailPeriode> => {
  const res = await api.get<ApiResponse<DetailPeriode>>(`${BASE}/${id}`);
  return res.data.data;
};

export const pratinjau = async (
  body: PratinjauPayload,
): Promise<PratinjauResult> => {
  const res = await api.post<ApiResponse<PratinjauResult>>(
    `${BASE}/pratinjau`,
    body,
  );
  return res.data.data;
};

export const create = async (body: PeriodePayload): Promise<AksiResult> => {
  const res = await api.post<ApiResponse<AksiResult>>(BASE, body);
  return res.data.data;
};

export const update = async (
  id: number,
  body: Pick<PeriodePayload, "tglAwal" | "tglAkhir" | "keterangan">,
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
  status: StatusPeriode,
): Promise<void> => {
  await api.post(`${BASE}/${id}/status`, { status });
};

export const simpanPotongan = async (
  id: number,
  potongan: PotonganPayload[],
): Promise<void> => {
  await api.put(`${BASE}/${id}/potongan`, { potongan });
};

export const salinPotongan = async (id: number): Promise<SalinResult> => {
  const res = await api.post<ApiResponse<SalinResult>>(
    `${BASE}/${id}/salin-potongan`,
  );
  return res.data.data;
};
