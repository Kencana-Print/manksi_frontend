import api from "@/services/api";

export interface MonitoringProofMmtRow {
  mspk_nomor: string;
  mspk_tanggal: string;
  mspk_dateline: string;
  nama_order: string;
  mspk_panjang: number;
  mspk_lebar: number;
  // null pada baris kedua dst. dari memo yang sama, agar total tidak ganda
  jml_order: number | null;
  rencana_order: number | null;
  lprd_jproof: number;
  lama_proof: number | null;
  lpr_tanggal: string | null;
  lokasi_proof: string;
  mesin_proof: string;
  jenis: string;
  jenis_bahan: string;
  gramasi: string | null;
  keterangan: string;
  statusmemo: string;
  spktanggal: string | null;
  nomorspk: string | null;
  // Satu memo bisa punya beberapa baris LHK proof
  _id: number;
}

const KOLOM_ANGKA = [
  "mspk_panjang", "mspk_lebar", "jml_order", "rencana_order", "lprd_jproof",
] as const;

export const monitoringProofMmtService = {
  async getReport(params: {
    startDate: string;
    endDate: string;
  }): Promise<MonitoringProofMmtRow[]> {
    const res = await api.get("/mmt/laporan/monitoring-proof/monitoring", {
      params,
    });
    const raw: MonitoringProofMmtRow[] = Array.isArray(res.data)
      ? res.data
      : res.data?.data || [];
    const sudah = new Set<string>();
    return raw.map((r, i) => {
      const row = { ...r, _id: i };
      // DECIMAL dari MySQL datang sebagai string
      for (const k of KOLOM_ANGKA) row[k] = Number(row[k]) || 0;
      if (sudah.has(row.mspk_nomor)) {
        row.jml_order = null;
        row.rencana_order = null;
      }
      sudah.add(row.mspk_nomor);
      return row;
    });
  },
};
