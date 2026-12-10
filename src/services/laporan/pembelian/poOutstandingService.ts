import api from "@/services/api";

export type PoOutstandingJenisFilter = "ALL" | "BAHAN" | "NON_BAHAN";

// Satu baris = satu PO (header)
export interface PoOutstandingRow {
  id: number;
  Tipe: "BAHAN" | "NON_BAHAN";
  Jenis: string;
  Nomor: string;
  Tanggal: string;
  Umur: number;
  KodeSupplier: string;
  Supplier: string;
  QtyPo: number;
  QtyTerima: number;
  Sisa: number;
  Cabang: string;
  TglJanji: string | null;
  Telat: boolean;
}

// Rincian per barang dan BPB (bentuknya sama dengan detail PO Bahan vs BPB)
export interface PoOutstandingDetailRow {
  Nomor: string;
  Kode: string;
  Nama: string;
  Satuan: string;
  Supplier: string;
  SPK: string;
  NamaSPK: string;
  Awal: boolean;
  QtyPO: number;
  Sisa: number;
  TglCommit: string | null;
  QtyCommit: number;
  NoBPB: string;
  TglBPB: string | null;
  QtyBPB: number;
  NoRetur: string;
  TglRetur: string | null;
  QtyRetur: number;
}

export interface PoOutstandingParams {
  startDate?: string;
  endDate?: string;
  jenis?: PoOutstandingJenisFilter;
}

export const poOutstandingService = {
  getPoOutstanding(filter: PoOutstandingParams) {
    const params: Record<string, string> = {};
    if (filter.startDate) params.startDate = filter.startDate;
    if (filter.endDate) params.endDate = filter.endDate;
    if (filter.jenis) params.jenis = filter.jenis;
    return api.get("/laporan/pembelian/po-outstanding", { params });
  },

  getDetail(tipe: PoOutstandingRow["Tipe"], nomor: string) {
    return api.get("/laporan/pembelian/po-outstanding/detail", {
      params: { tipe, nomor },
    });
  },
};
