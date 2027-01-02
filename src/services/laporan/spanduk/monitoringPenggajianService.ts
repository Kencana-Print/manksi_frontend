import api from "@/services/api";

export type DivisiPenggajian = "CETAK" | "JAHIT" | "LIPAT" | "QUIRING";

export interface PeriodeMinggu {
  Id: number;
  Nomor: string;
  Status: string;
  TglAwal: string;
  TglAkhir: string;
  Netto: number;
  Banyak: number;
}

export interface InsentifMinggu {
  Jumlah: number;
  Final: number;
  Terima: number;
  Daftar: {
    Nomor: string;
    Nama: string;
    Status: string;
    Terima: number;
  }[];
}

export interface PengajuanMinggu {
  Id: number;
  Nomor: string;
  Status: string;
  TglAwal: string;
  TglAkhir: string;
  Transfer: number;
  // null = pengajuan masih DRAFT (angka belum beku, tidak dibandingkan)
  Selisih: number | null;
  Banyak: number;
}

export interface MonitoringPenggajianRow {
  Minggu: string;
  MingguAkhir: string;
  Divisi: Record<DivisiPenggajian, PeriodeMinggu | null>;
  NettoFinal: number;
  Insentif: InsentifMinggu;
  Pengajuan: PengajuanMinggu | null;
  Kurang: string[];
  Selesai: boolean;
}

export interface MonitoringPenggajianParams {
  tglAwal: string;
  tglAkhir: string;
}

interface ApiResult<T> {
  success: boolean;
  data: T;
  message?: string;
}

const BASE = "/laporan/spanduk/monitoring-penggajian";

export const monitoringPenggajianService = {
  getBrowse: (params: MonitoringPenggajianParams) =>
    api.get<ApiResult<MonitoringPenggajianRow[]>>(BASE, { params }),
};
