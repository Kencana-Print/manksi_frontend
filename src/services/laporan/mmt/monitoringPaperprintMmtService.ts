import api from "@/services/api";

export interface MonitoringPaperprintMmtRow {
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
  PCS_SB01: number;
  PCS_SB02: number;
  PCS_SB03: number;
  PCS_SB04: number;
  PCS_SB05: number;
  TOTAL_QTY: number;
  METER_SB01: number;
  METER_SB02: number;
  METER_SB03: number;
  METER_SB04: number;
  METER_SB05: number;
  TOTAL_METER: number;
  CETAK_LUAR: number;
  KURANG: number;
}

const toRow = (r: any): MonitoringPaperprintMmtRow => ({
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
  PCS_SB01: Number(r.PCS_SB01 || 0),
  PCS_SB02: Number(r.PCS_SB02 || 0),
  PCS_SB03: Number(r.PCS_SB03 || 0),
  PCS_SB04: Number(r.PCS_SB04 || 0),
  PCS_SB05: Number(r.PCS_SB05 || 0),
  TOTAL_QTY: Number(r.JUMLAH_PCS || 0),
  METER_SB01: Number(r.METER_SB01 || 0),
  METER_SB02: Number(r.METER_SB02 || 0),
  METER_SB03: Number(r.METER_SB03 || 0),
  METER_SB04: Number(r.METER_SB04 || 0),
  METER_SB05: Number(r.METER_SB05 || 0),
  TOTAL_METER: Number(r.JUMLAH_METER || 0),
  CETAK_LUAR: Number(r.CETAK_LUAR || 0),
  KURANG: Number(r.KURANG_VARIANT || 0),
});

export const monitoringPaperprintMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
  }): Promise<MonitoringPaperprintMmtRow[]> {
    const res = await api.get("/mmt/laporan/monitoring-paperprint/monitoring", {
      params,
    });
    const data = Array.isArray(res.data) ? res.data : res.data?.data || [];
    return data.map(toRow);
  },
};
