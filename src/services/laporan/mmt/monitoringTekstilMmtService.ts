import api from "@/services/api";

export interface MonitoringTekstilMmtRow {
  spk_perush_kode: string;
  spk_tanggal: string;
  spk_dateline: string;
  spk_nomor: string;
  spk_nama: string;
  spk_kain: string;
  Tanggal_LHK: string;
  spk_panjang: number;
  spk_lebar: number;
  spk_jumlah: number;
  order_meter: number;
  jmlcetak: number;
  jmlkurang: number;
  mx01: number;
  mx02: number;
  mx03: number;
  jmx01: number;
  jmx02: number;
  jmx03: number;
  cetak_meter: number;
}

const toRow = (r: any): MonitoringTekstilMmtRow => ({
  spk_perush_kode: r.spk_perush_kode || "-",
  spk_tanggal: r.spk_tanggal || "",
  spk_dateline: r.spk_dateline || "",
  spk_nomor: r.spk_nomor || "",
  spk_nama: r.spk_nama || "-",
  spk_kain: r.spk_kain || "-",
  Tanggal_LHK: r.Tanggal_LHK || "",
  spk_panjang: Number(r.spk_panjang || 0),
  spk_lebar: Number(r.spk_lebar || 0),
  spk_jumlah: Number(r.spk_jumlah || 0),
  order_meter: Number(r.order_meter || 0),
  jmlcetak: Number(r.jmlcetak || 0),
  jmlkurang: Number(r.jmlkurang || 0),
  mx01: Number(r.mx01 || 0),
  mx02: Number(r.mx02 || 0),
  mx03: Number(r.mx03 || 0),
  jmx01: Number(r.jmx01 || 0),
  jmx02: Number(r.jmx02 || 0),
  jmx03: Number(r.jmx03 || 0),
  cetak_meter: Number(r.cetak_meter || 0),
});

export const monitoringTekstilMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
  }): Promise<MonitoringTekstilMmtRow[]> {
    const res = await api.get("/mmt/laporan/monitoring-tekstil", { params });
    const data = Array.isArray(res.data) ? res.data : res.data?.data || [];
    return data.map(toRow);
  },
};
