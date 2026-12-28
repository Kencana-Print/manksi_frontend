import api from "@/services/api";

export interface MonitoringSublimMmtRow {
  PERUSH: string;
  NO_SPK: string;
  NAMA_ORDER: string;
  TGL_SPK: string;
  DEADLINE: string;
  NO_LHK: string;
  TANGGAL_LHK: string;
  PANJANG: number;
  LEBAR: number;
  ORDER_SPK_PCS: number;
  ORDER_METER: number;
  SUBLIM_PCS: number;
  CETAK_LUAR: number;
  TOTAL_QTY: number;
  SUBLIM_METER: number;
  KURANG: number;
}

const toRow = (r: any): MonitoringSublimMmtRow => ({
  PERUSH: r.PERUSH || "-",
  NO_SPK: r.NO_SPK || "",
  NAMA_ORDER: r.NAMA_ORDER || "-",
  TGL_SPK: r.TGL_SPK || "",
  DEADLINE: r.DEADLINE || "",
  NO_LHK: r.NO_LHK || "-",
  TANGGAL_LHK: r.TANGGAL_LHK === "-" ? "" : r.TANGGAL_LHK || "",
  PANJANG: Number(r.PANJANG || 0),
  LEBAR: Number(r.LEBAR || 0),
  ORDER_SPK_PCS: Number(r.ORDER_SPK_PCS || 0),
  ORDER_METER: Number(r.ORDER_SPK_METER || 0),
  SUBLIM_PCS: Number(r.JUMLAH_PCS || 0),
  CETAK_LUAR: Number(r.CETAK_LUAR || 0),
  TOTAL_QTY: Number(r.JUMLAH_PCS || 0) + Number(r.CETAK_LUAR || 0),
  SUBLIM_METER: Number(r.JUMLAH_METER || 0),
  KURANG: Number(r.KURANG_VARIANT || 0),
});

export const monitoringSublimMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
  }): Promise<MonitoringSublimMmtRow[]> {
    const res = await api.get("/mmt/laporan/monitoring-sublim/sublim-monitoring", {
      params,
    });
    const data = Array.isArray(res.data) ? res.data : res.data?.data || [];
    return data.map(toRow);
  },
};
