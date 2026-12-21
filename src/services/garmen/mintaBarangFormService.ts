import api from "@/services/api";

export const mintaBarangFormService = {
  getDetail(nomor: string, opts?: { print?: boolean }) {
    return api.get(
      `/garmen/barang/permintaan/form/${encodeURIComponent(nomor)}`,
      { params: opts?.print ? { print: 1 } : undefined },
    );
  },

  getGudangByKode: (kode: string, cabang: string) =>
    api.get(
      `/garmen/barang/permintaan/form/gudang/${encodeURIComponent(kode)}`,
      {
        params: { cabang },
      },
    ),

  getBarangByKode: (
    kode: string,
    jenis: string,
    cabang?: string,
    bagian?: string,
    filterByCabang?: boolean,
  ) =>
    api.get(
      `/garmen/barang/permintaan/form/barang/${encodeURIComponent(kode)}`,
      {
        params: {
          jenis,
          cabang,
          bagian,
          ...(filterByCabang ? { filterByCabang: 1 } : {}),
        },
      },
    ),

  uploadGambar(nomor: string, kode: string, formData: FormData) {
    return api.post(
      `/garmen/barang/permintaan/form/gambar/${encodeURIComponent(nomor)}/${encodeURIComponent(kode)}`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
  },

  hapusGambar(nomor: string, kode: string) {
    return api.delete(
      `/garmen/barang/permintaan/form/gambar/${encodeURIComponent(nomor)}/${encodeURIComponent(kode)}`,
    );
  },

  saveData(payload: any) {
    return api.post("/garmen/barang/permintaan/form", payload);
  },
};
