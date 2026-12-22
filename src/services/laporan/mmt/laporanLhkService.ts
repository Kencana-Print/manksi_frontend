import api from "@/services/api";

export interface LhkRekapMesinRow {
  Mesin: string;
  Kategori: string;
  Jml_SPK: number;
  Total_Pcs: number;
  Total_Meter: number;
  Kapasitas: number;
}

export interface LhkRekapHarianRow {
  Tanggal: string;
  Mesin: string;
  Kategori: string;
  Total_Meter: number;
}

export interface LhkDetailSpkRow {
  No_SPK: string;
  Nama_Order: string;
  Total_Pcs: number;
  Total_Meter: number;
}

export interface LhkBySpkDetail {
  Kategori: string;
  Nomor_LHK: string;
  Tanggal: string;
  Shift: string;
  Operator: string;
  Gudang: string;
  Mesin: string;
  Qty_Cetak: number;
  Panjang: number;
  Lebar: number;
  Total_m2: number;
}

export interface LhkBySpkResponse {
  spk: string;
  nama: string;
  orderQty: number;
  totalCetak: number;
  kurangCetak: number;
  details: LhkBySpkDetail[];
}

export const laporanLhkService = {
  getRekap(params: { startDate: string; endDate: string }) {
    return api.get<{
      success: boolean;
      data: {
        rekapMesin: LhkRekapMesinRow[];
        rekapHarian: LhkRekapHarianRow[];
      };
    }>("/mmt/laporan-lhk/rekap", { params });
  },
  getDetailMesin(params: { startDate: string; endDate: string; mesin: string }) {
    return api.get<{
      success: boolean;
      data: LhkDetailSpkRow[];
    }>("/mmt/laporan-lhk/detail-mesin", { params });
  },
  getAllDataForExport(params: {
    startDate?: string;
    endDate?: string;
    mesin?: string;
    spkNomor?: string;
  }) {
    return api.get<{ success: boolean; data: any[] }>("/mmt/laporan-lhk/export", { params });
  },
  getLacakSpk(spkNomor: string, jenis: string) {
    return api.get<{ success: boolean; data: any }>("/mmt/laporan-lhk/lacak-spk", {
      params: { spkNomor, jenis },
    });
  },
  getLacakCetakMesin(spkNomor: string) {
    return api.get<{ success: boolean; data: any }>("/mmt/laporan-lhk/lacak-cetak-mesin", {
      params: { spkNomor },
    });
  },
  getLhkBySpk(spkNomor: string) {
    return api.get<{ success: boolean; data: LhkBySpkResponse }>("/mmt/laporan-lhk/by-spk", {
      params: { spkNomor },
    });
  },
};
