import api from "@/services/api";

export interface MonitoringFinishingMmtRow {
  spk_perush_kode: string;
  spk_tanggal: string;
  spk_dateline: string;
  spk_nomor: string;
  spk_nama: string;
  spk_panjang: number;
  spk_lebar: number;
  spk_kain: string;
  spk_jumlah: number;
  order_meter: number;
  jmlseaming: number;
  jmlmataayam: number;
  jmlcoly: number;
  k_seaming: number;
  k_mataayam: number;
  k_coly: number;
  cetak_luar: number;
}

const KOLOM_ANGKA = [
  "spk_panjang", "spk_lebar", "spk_jumlah", "order_meter",
  "jmlseaming", "jmlmataayam", "jmlcoly",
  "k_seaming", "k_mataayam", "k_coly", "cetak_luar",
] as const;

export const monitoringFinishingMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
  }): Promise<MonitoringFinishingMmtRow[]> {
    const res = await api.get("/mmt/laporan/monitoring-finishing", { params });
    const raw: MonitoringFinishingMmtRow[] = Array.isArray(res.data)
      ? res.data
      : res.data?.data || [];
    return (
      raw
        .map((r) => {
          const row = { ...r };
          // DECIMAL dari MySQL datang sebagai string
          for (const k of KOLOM_ANGKA) row[k] = Number(row[k]) || 0;
          return row;
        })
        // Urutan awal sama dengan sistem lama: per perusahaan
        .sort((a, b) =>
          String(a.spk_perush_kode || "").localeCompare(
            String(b.spk_perush_kode || ""),
          ),
        )
    );
  },
};
