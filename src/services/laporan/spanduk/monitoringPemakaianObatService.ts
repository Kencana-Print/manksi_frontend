import api from "@/services/api";

// Satu kolom obat (dikirim server, urutan = urutan daftar obat LHK Pemakaian Obat)
export interface KolomObat {
  alias: string; // kunci nilai di baris, mis. O_S0013
  kode: string;
  nama: string;
  satuan: string;
}

interface MonitoringPemakaianObatBase {
  Hari: string | null;
  Tanggal: string | null;
  Nomor_LHK: string;
  Jenis: string; // Sampel/MAP | Massal
  Rujukan: string | null; // nomor LHK Proof atau LHK Cetak
  Kunci: string;
  Nomor: string; // nomor SPK/MAP
  Nama: string | null;
  Panjang: number | null;
  Lebar: number | null;
  Jumlah: number | null; // jumlah SPK atau jumlah sampel MAP
  Lainnya: string; // obat di luar daftar tetap, teks "KODE: jumlah"
  Pembuatan: number; // kg/ltr, diinput di form
  Air: number; // Pembuatan - jumlah obat (dihitung)
  Sisa: number; // kg/ltr, diinput di form
  Aktual: number; // Pembuatan - Sisa
  Biaya_Total: number; // rupiah: jumlah (harga x aktual pakai) semua obat + AIR
  Biaya_Per_M: number | null; // Biaya_Total / (Jumlah x Panjang), null bila meter 0
  Ket_Harga: string; // "" | Harga belum lengkap | Pakai harga bulan lalu
}

// Nilai per obat ada di kunci dinamis KolomObat.alias (angka)
export type MonitoringPemakaianObatRow = MonitoringPemakaianObatBase &
  Record<string, string | number | null>;

export interface MonitoringPemakaianObatData {
  Kolom: KolomObat[];
  Baris: MonitoringPemakaianObatRow[];
}

export interface MonitoringPemakaianObatParams {
  tglAwal: string;
  tglAkhir: string;
}

interface ApiResult<T> {
  success: boolean;
  data: T;
  message?: string;
}

const BASE = "/laporan/spanduk/monitoring-pemakaian-obat";

export const monitoringPemakaianObatService = {
  getBrowse: (params: MonitoringPemakaianObatParams) =>
    api.get<ApiResult<MonitoringPemakaianObatData>>(BASE, { params }),
};
