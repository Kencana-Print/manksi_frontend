import api from "@/services/api";

export interface BsTusirRow {
  Nomor: string;
  Gudang: string | null;
  Tanggal: string | null;
  Nama_Order: string | null;
  Panjang: number;
  Lebar: number;
  No_SPK: string;
  Pcs_Order: number;
  Pcs_Sisa: number;
  Pcs_Kantor: number;
  Pcs_Cetak: number;
  Pcs_Tusir: number;
  Pcs_Cuci: number;
  Kode_Kain: string | null;
  Meter_Order: number;
  Meter_Sisa: number;
  Meter_Kantor: number;
  Meter_Cetak: number;
  Meter_Tusir: number;
  Meter_Cuci: number;
  Harga_Meter: number;
  Tagihan: number;
}

export interface BsTusirParams {
  tglAwal: string;
  tglAkhir: string;
  gudang?: string;
}

interface ApiResult<T> {
  success: boolean;
  data: T;
  message?: string;
}

const BASE = "/laporan/spanduk/bs-tusir";

export const bsTusirService = {
  getBrowse: (params: BsTusirParams) =>
    api.get<ApiResult<BsTusirRow[]>>(BASE, { params }),
};
