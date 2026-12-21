import api from "@/services/api";

const BASE = "/garmen/makloon/sj-hasil-makloon";

export const sjHasilMakloonService = {
  getOutstanding: (params: {
    startDate?: string;
    endDate?: string;
    cab?: string;
    semuaCabang?: boolean;
    keyword?: string;
  }) => api.get(`${BASE}/outstanding`, { params }),

  getAvailableMaklon: (params?: { cab?: string; semuaCabang?: boolean }) =>
    api.get(`${BASE}/available-maklon`, { params }),

  getHistory: (params: {
    startDate?: string;
    endDate?: string;
    cab?: string;
    semuaCabang?: boolean;
    keyword?: string;
  }) => api.get(`${BASE}/history`, { params }),

  getHistoryDetail: (nomor: string) =>
    api.get(`${BASE}/history/${encodeURIComponent(nomor)}/detail`),

  // Original: kirim semua IDs sekaligus (backend aggregate GROUP BY KodeHasil)
  getCreateData: (ids: (string | number)[] = [], mklNomor?: string) =>
    api.get(`${BASE}/create-data`, {
      params: {
        ids: ids && ids.length ? ids.join(",") : undefined,
        mklNomor: mklNomor || undefined,
      },
    }),

  // Workaround: fetch per ID lalu gabungkan → hindari aggregate backend
  getCreateDataPerItem: async (ids: (string | number)[] = [], mklNomor?: string) => {
    if (!ids.length && !mklNomor) return { data: { header: null, items: [] } };

    // Kalau hanya mklNomor (tanpa IDs), pakai original
    if (!ids.length && mklNomor) {
      return sjHasilMakloonService.getCreateData([], mklNomor);
    }

    // Fetch tiap ID individual
    const allItems: any[] = [];
    let header: any = null;

    for (const id of ids) {
      try {
        const res = await api.get(`${BASE}/create-data`, {
          params: { ids: String(id), mklNomor: mklNomor || undefined },
        });
        const { header: h, items } = res.data?.data ?? res.data;
        if (h && !header) header = h;
        if (items?.length) allItems.push(...items);
      } catch (err) {
        console.warn(`Gagal fetch create-data untuk ID ${id}:`, err);
      }
    }

    return { data: { header, items: allItems } };
  },

  create: (payload: {
    tanggal: string;
    mklNomor?: string;
    mkl_nomor?: string;
    ids?: (string | number)[];
    items?: any[];
  }) => api.post(`${BASE}/save`, payload),

  getPrintData: (nomor: string) =>
    api.get(`${BASE}/print/${encodeURIComponent(nomor)}`),
};

export default sjHasilMakloonService;
