import api from "@/services/api";

// Rekap jadwal & kiriman per SPK (sama dengan Laporan Kiriman di MMT lama)
export interface MonitoringKirimanMmtRow {
  SPK: string;
  Nama_SPK?: string;
  Panjang: number;
  Lebar: number;
  Order_Pcs: number;
  Order_Meter: number;
  Dijadwalkan_Pcs: number;
  Dijadwalkan_Meter: number;
  Dijadwalkan_Koli: number;
  Dikirim_Pcs: number;
  Dikirim_Meter: number;
  Dikirim_Koli: number;
  Kurang_Pcs: number;
  Kurang_Meter: number;
  Kurang_Koli: number;
}

const KOLOM_ANGKA = [
  "Panjang", "Lebar", "Order_Pcs", "Order_Meter",
  "Dijadwalkan_Pcs", "Dijadwalkan_Meter", "Dijadwalkan_Koli",
  "Dikirim_Pcs", "Dikirim_Meter", "Dikirim_Koli",
  "Kurang_Pcs", "Kurang_Meter", "Kurang_Koli",
] as const;

export const monitoringKirimanMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
  }): Promise<MonitoringKirimanMmtRow[]> {
    const res = await api.get<{ data: MonitoringKirimanMmtRow[] }>(
      "/mmt/laporan/kirim",
      { params },
    );
    // DECIMAL dari MySQL datang sebagai string
    return (res.data?.data || []).map((r) => {
      const row = { ...r };
      for (const k of KOLOM_ANGKA) row[k] = Number(row[k]) || 0;
      return row;
    });
  },
};
