import api from "@/services/api";

export interface KursTagihanPayload {
  kurs: number;
  noInvoice: string;
  tglInvoice: string;
  totalTagihan: number | null;
  konfirmasiSelisih: boolean;
}

export const poNonBahanFormService = {
  getDetail: (nomor: string) =>
    // Tambahkan /barang sebelum /po-nonbahan-form
    api.get(
      `/garmen/barang/po-nonbahan-form/detail/${encodeURIComponent(nomor)}`,
    ),

  getPermintaanDetail: (mbNomor: string, poNomor: string = "") =>
    // Tambahkan /barang sebelum /po-nonbahan-form
    api.get(
      `/garmen/barang/po-nonbahan-form/permintaan/${encodeURIComponent(mbNomor)}`,
      {
        params: { poNomor },
      },
    ),

  getSupplierByKode: (kode: string) =>
    api.get(`/garmen/barang/po-nonbahan/supplier/${encodeURIComponent(kode)}`),

  getSatuanExt: () => api.get("/garmen/barang/po-nonbahan-form/satuan"),

  saveData: (payload: any) =>
    // Tambahkan /barang sebelum /po-nonbahan-form
    api.post("/garmen/barang/po-nonbahan-form/save", payload),

  sesuaikanKursTagihan: (nomor: string, payload: KursTagihanPayload) =>
    api.post(
      `/garmen/barang/po-nonbahan-form/kurs-tagihan/${encodeURIComponent(nomor)}`,
      payload,
    ),
};
