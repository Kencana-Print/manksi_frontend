import api from "@/services/api";

export interface LaporanQcRow {
  Nomor_SPK: string;
  Nama_SPK: string;
  No_Butir: number;
  Butir: string;
  Target: number | null;
  Komplain: boolean;
  Jumlah: number;
  Rata: number;
  Nilai_SPK: number;
  // H1..H31: nilai per tanggal, null bila tidak ada penilaian
  [hari: `H${number}`]: number | null;
}

export interface LaporanQcRingkasan {
  No_Butir: number;
  Butir: string;
  Target: number | null;
  Komplain: boolean;
  Rata: number;
  Jumlah_Sel: number;
}

export interface LaporanQcData {
  Periode: { TglAwal: string; TglAkhir: string; JumlahHari: number };
  Jumlah_SPK: number;
  Baris: LaporanQcRow[];
  Ringkasan: LaporanQcRingkasan[];
}

export interface LaporanQcParams {
  startDate: string;
  endDate: string;
}

interface ApiResult<T> {
  success: boolean;
  data: T;
  message?: string;
}

const BASE = "/laporan/spanduk/laporan-qc";

export const laporanQcService = {
  getLaporan: (params: LaporanQcParams) =>
    api.get<ApiResult<LaporanQcData>>(BASE, { params }),
};
