import api from "@/services/api";

export interface MonitoringBsMmtRow {
  Jenis_LHK?: string;
  Nomor_LHK?: string;
  Tanggal?: string;
  Gdg_Kode?: string;
  Mesin?: string;
  Brg_Kode?: string;
  Brg_Nama?: string;
  Barcode?: string;
  Panjang_BS?: number;
  Lebar_BS?: number;
  Jumlah_BS?: number;
  Luas_BS_M2?: number;
  [key: string]: any;
}

export const monitoringBsMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
    type?: string;
    gdgKode?: string;
    search?: string;
  }) {
    const res = await api.get<{
      success: boolean;
      data: MonitoringBsMmtRow[];
    }>("/mmt/laporan/monitoring-bs", { params });
    return {
      data: res.data.data || [],
    };
  },
};
