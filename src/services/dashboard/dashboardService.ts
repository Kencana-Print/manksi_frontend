import api from "@/services/api";

export interface StatusBeliInfo {
  label: string;
  color: string;
  bg: string;
}

export const STATUS_BELI_LABEL: Record<string, StatusBeliInfo> = {
  PENDING: { label: "Pending", color: "#e65100", bg: "#fff3e0" },
  PARTIAL: { label: "Partial", color: "#00695c", bg: "#e0f2f1" },
  CANCEL: { label: "Cancel", color: "#616161", bg: "#eeeeee" },
  CLOSE: { label: "Close", color: "#37474f", bg: "#eceff1" },
  MENUNGGU_PEMBELIAN: {
    label: "Menunggu Pembelian",
    color: "#1565c0",
    bg: "#e3f2fd",
  },
  SUDAH_DIPENUHI: { label: "Sudah Dipenuhi", color: "#2e7d32", bg: "#e8f5e9" },
  BELUM_DIPENUHI: { label: "Belum Dipenuhi", color: "#c62828", bg: "#ffebee" },
  BULAN_DEPAN: { label: "Bulan Depan", color: "#7b1fa2", bg: "#f3e5f5" },
  OTORISASI: { label: "Otorisasi", color: "#c2185b", bg: "#fce4ec" },
};

export const STATUS_BELI_PILIHAN: readonly string[] = [
  "PENDING",
  "PARTIAL",
  "CANCEL",
  "CLOSE",
];

export interface PotensiPeriode {
  bulan: number;
  tahun: number;
}

export type UmurKategori = "" | "BAHAN" | "KOMPONEN";
export type UmurGrup = "UMUR" | "OUTSTANDING";

export const dashboardService = {
  getSpkUrgent: () => api.get("/dashboard/spk-urgent"),
  getSaldoKas: () => api.get("/dashboard/saldo-kas"),
  getSaldoLaci: () => api.get("/dashboard/saldo-laci"),
  getPenawaranSummary: () => api.get("/dashboard/penawaran-summary"),
  getPenawaranBelumSpk: (limit = 20, offset = 0) =>
    api.get("/dashboard/penawaran-belum-spk", { params: { limit, offset } }),
  getSpkSummary: () => api.get("/dashboard/spk-summary"),
  getSoSummary: () => api.get("/dashboard/so-summary"),
  getSoAktifTrend: () => api.get("/dashboard/so-aktif-trend"),
  getRealisasiSummary: () =>
    api.get("/laporan/penjualan/realisasi-penawaran/dashboard-summary"),
  getPoBahanSisa: () => api.get("/dashboard/po-bahan-sisa"),
  getPoBahanBpbSummary: () => api.get("/dashboard/po-bahan-bpb-summary"),
  getPenawaranBelumMap: (limit = 20, offset = 0) =>
    api.get("/dashboard/penawaran-belum-map", { params: { limit, offset } }),
  getPenawaranMapSummary: () => api.get("/dashboard/penawaran-map-summary"),
  getPenawaranBatalSummary: () => api.get("/dashboard/penawaran-batal-summary"),
  getPenawaranBatalList: (limit = 20, offset = 0) =>
    api.get("/dashboard/penawaran-batal-list", { params: { limit, offset } }),
  getKunjunganSalesSummary: () => api.get("/dashboard/kunjungan-sales-summary"),
  getEffectiveCallingDetail: (namaSales: string) =>
    api.get("/dashboard/effective-calling-detail", { params: { namaSales } }),
  getTargetCollectionSales(bulan?: number, tahun?: number) {
    return api.get("/dashboard/target-collection-sales", {
      params: { bulan, tahun },
    });
  },
  getTargetCollectionDetail: (params: {
    salKode?: string | null;
    bulan?: number;
    tahun?: number;
  }) => api.get("/dashboard/target-collection/detail", { params }),
  getPotensiSourceOptions: (
    namaCustomer = "",
    sumber?: "PENAWARAN" | "MAP",
    limit = 20,
    offset = 0,
  ) =>
    api.get("/dashboard/potensi-source-options", {
      params: { namaCustomer, sumber, limit, offset },
    }),
  setPotensi: (payload: {
    sumber: "PENAWARAN" | "MAP";
    nomorSumber: string;
    namaItem: string;
    harga: number;
  }) => api.post("/dashboard/potensi", payload),
  setPotensiBulk: (
    items: {
      sumber: "PENAWARAN" | "MAP";
      nomorSumber: string;
      namaItem: string;
      harga: number;
    }[],
  ) => api.post("/dashboard/potensi-bulk", { items }),
  batalPotensi: (nomor: string, alasan: string) =>
    api.patch(`/dashboard/potensi/${encodeURIComponent(nomor)}/batal`, {
      alasan,
    }),
  getPotensiSummary: (periode?: PotensiPeriode) =>
    api.get("/dashboard/potensi-summary", { params: periode }),
  getPotensiList: (limit = 20, offset = 0, periode?: PotensiPeriode) =>
    api.get("/dashboard/potensi-list", {
      params: { limit, offset, ...periode },
    }),
  getPotensiBatalList: (limit = 20, offset = 0, periode?: PotensiPeriode) =>
    api.get("/dashboard/potensi-batal-list", {
      params: { limit, offset, ...periode },
    }),
  getPiutangDashboard: () => api.get("/dashboard/piutang-dashboard"),
  getPiutangOverdue: (limit = 20, offset = 0) =>
    api.get("/dashboard/piutang-overdue", { params: { limit, offset } }),
  getPenerimaanSummary: () => api.get("/dashboard/penerimaan-summary"),
  getRekapInvoiceBulanan: (bulan?: number, tahun?: number) =>
    api.get("/dashboard/rekap-invoice-bulanan", {
      params: { bulan, tahun },
    }),
  getRekapSpkBelumInvoice: (bulan?: number, tahun?: number) =>
    api.get("/dashboard/rekap-spk-belum-invoice", {
      params: { bulan, tahun },
    }),
  getTotalInvoiceKeseluruhan: (tahun?: number) =>
    api.get("/dashboard/total-invoice-keseluruhan", {
      params: { tahun },
    }),
  getGudangBahanDashboard: () => api.get("/dashboard/gudang-bahan-dashboard"),
  getGudangBahanBuffer: (limit = 20, offset = 0) =>
    api.get("/dashboard/gudang-bahan-buffer", { params: { limit, offset } }),
  getGudangBahanBarcode: (limit = 20, offset = 0) =>
    api.get("/dashboard/gudang-bahan-barcode", { params: { limit, offset } }),
  getRealisasiPenawaranDashboard: () =>
    api.get("/dashboard/realisasi-penawaran"),
  getRealisasiPenawaranToMap: () =>
    api.get("/dashboard/realisasi-penawaran-to-map"),
  getRealisasiMapToSo: () => api.get("/dashboard/realisasi-map-to-so"),
  getRealisasiPenawaranToMapDetail: (limit: number, offset: number) =>
    api.get("/dashboard/realisasi-penawaran-to-map-detail", {
      params: { limit, offset },
    }),
  getRealisasiMapToSoDetail: (limit: number, offset: number) =>
    api.get("/dashboard/realisasi-map-to-so-detail", {
      params: { limit, offset },
    }),
  getRealisasiPenawaranDetail: (limit = 20, offset = 0) =>
    api.get("/dashboard/realisasi-penawaran-detail", {
      params: { limit, offset },
    }),
  getMapVsSpkDashboard: (startDate?: string, endDate?: string) =>
    api.get("/dashboard/map-vs-spk-dashboard", {
      params: { startDate, endDate },
    }),
  getMapBelumSpk: (
    limit: number,
    offset: number,
    startDate?: string,
    endDate?: string,
  ) =>
    api.get("/dashboard/map-belum-spk", {
      params: { limit, offset, startDate, endDate },
    }),
  getMapVsSjDashboard: (startDate?: string, endDate?: string) =>
    api.get("/dashboard/map-vs-sj-dashboard", {
      params: { startDate, endDate },
    }),
  getMapBelumKirim: (
    limit: number,
    offset: number,
    startDate?: string,
    endDate?: string,
  ) =>
    api.get("/dashboard/map-belum-kirim", {
      params: { limit, offset, startDate, endDate },
    }),
  getStatusPengirimanMapBulanan: (tahun?: number) =>
    api.get("/dashboard/status-pengiriman-map-bulanan", { params: { tahun } }),
  getStokSlowDeadStockBahan: () =>
    api.get("/dashboard/stok-slow-dead-stock-bahan"),
  getKonversiBabaranAktual: () => api.get("/dashboard/konversi-babaran-aktual"),
  getSpkBelumMkbCount: () => api.get("/dashboard/spk-belum-mkb-count"),
  getSpkDeadlineKritis: () => api.get("/dashboard/spk-deadline-kritis"),
  getAktivitasHariIni: (limit = 20, offset = 0) =>
    api.get("/dashboard/aktivitas-hari-ini", { params: { limit, offset } }),
  getTrendSpk7Hari: () => api.get("/dashboard/trend-spk-7hari"),
  getApprovalPendingCount: () => api.get("/dashboard/approval-pending-count"),
  getPipelineSpkProduksi: (startDate: string, endDate: string) =>
    api.get("/dashboard/pipeline-spk-produksi", {
      params: { startDate, endDate },
    }),
  getBahanKurangCount: () => api.get("/dashboard/bahan-kurang-count"),
  getBahanKurangList: (limit = 20, offset = 0) =>
    api.get("/dashboard/bahan-kurang-list", { params: { limit, offset } }),
  getSpkBelumMkbListPaged: (limit = 20, offset = 0) =>
    api.get("/dashboard/spk-belum-mkb-list-paged", {
      params: { limit, offset },
    }),
  getPoJasaVsBpjSummary: () => api.get("/dashboard/po-jasa-vs-bpj-summary"),
  getOutstandingPoMitraSummary: () =>
    api.get("/dashboard/outstanding-po-mitra-summary"),
  getOutstandingPoMitraList: (limit = 20, offset = 0) =>
    api.get("/dashboard/outstanding-po-mitra-list", {
      params: { limit, offset },
    }),
  getEfisiensiBabaranSummary: () =>
    api.get("/dashboard/efisiensi-babaran-summary"),
  getEfisiensiBabaranList: (limit = 20, offset = 0) =>
    api.get("/dashboard/efisiensi-babaran-list", { params: { limit, offset } }),
  getStokAccVsMkaCount: () => api.get("/dashboard/stok-acc-vs-mka-count"),
  getStokAccVsMkaList: (limit = 20, offset = 0) =>
    api.get("/dashboard/stok-acc-vs-mka-list", { params: { limit, offset } }),
  getBarangJadiMetric: () => api.get("/dashboard/barang-jadi-metric"),
  getStokBarangJadiList: (limit = 20, offset = 0, gudang = "") =>
    api.get("/dashboard/stok-barang-jadi-list", {
      params: { limit, offset, gudang },
    }),
  getMutasiBarangJadiList: (limit = 20, offset = 0) =>
    api.get("/dashboard/mutasi-barang-jadi-list", {
      params: { limit, offset },
    }),
  getPipelinePenyelesaianSpk: (startDate: string, endDate: string) =>
    api.get("/dashboard/pipeline-penyelesaian-spk", {
      params: { startDate, endDate },
    }),
  getPipelinePerCabang: (startDate: string, endDate: string) =>
    api.get("/dashboard/pipeline-per-cabang", {
      params: { startDate, endDate },
    }),
  getSpkVsStbjSummary: (startDate: string, endDate: string) =>
    api.get("/dashboard/spk-vs-stbj-summary", {
      params: { startDate, endDate },
    }),

  getSpkVsStbjList: (
    limit: number,
    offset: number,
    startDate: string,
    endDate: string,
  ) =>
    api.get("/dashboard/spk-vs-stbj-list", {
      params: { limit, offset, startDate, endDate },
    }),

  getSpkVsSjSummary: (startDate: string, endDate: string) =>
    api.get("/dashboard/spk-vs-sj-summary", { params: { startDate, endDate } }),

  getSpkVsSjList: (
    limit: number,
    offset: number,
    startDate: string,
    endDate: string,
  ) =>
    api.get("/dashboard/spk-vs-sj-list", {
      params: { limit, offset, startDate, endDate },
    }),

  getSpkTerkirimBelumTagihSummary: (startDate: string, endDate: string) =>
    api.get("/dashboard/spk-terkirim-belum-tagih-summary", {
      params: { startDate, endDate },
    }),

  getSpkTerkirimBelumTagihList: (
    limit: number,
    offset: number,
    startDate: string,
    endDate: string,
  ) =>
    api.get("/dashboard/spk-terkirim-belum-tagih-list", {
      params: { limit, offset, startDate, endDate },
    }),

  getAchievementSummary: (
    tahun?: number,
    bulanAwal?: number,
    bulanAkhir?: number,
  ) =>
    api.get("/dashboard/achievement-summary", {
      params: { tahun, bulanAwal, bulanAkhir },
    }),

  getGrowthYoy: (tahun?: number) =>
    api.get("/dashboard/growth-yoy", { params: { tahun } }),

  getAchievementMonthly: (tahun?: number) =>
    api.get("/dashboard/achievement-monthly", { params: { tahun } }),

  getPenawaranFunnel: (bulan?: number, tahun?: number) =>
    api.get("/dashboard/penawaran-funnel", { params: { bulan, tahun } }),

  getRealisasiPenawaranBulanan: () =>
    api.get("/dashboard/realisasi-penawaran-bulanan"),

  getMapFunnel: (bulan?: number, tahun?: number) =>
    api.get("/dashboard/map-funnel", { params: { bulan, tahun } }),

  getProyeksiVsRealisasiSummary: (
    startDate: string,
    endDate: string,
    limit: number,
    page: number,
  ) =>
    api.get("/dashboard/proyeksi-vs-realisasi-summary", {
      params: { startDate, endDate, limit, page },
    }),

  getPipelineMenggantung: (
    startDate: string,
    endDate: string,
    limit: number,
    page: number,
  ) =>
    api.get("/dashboard/pipeline-menggantung", {
      params: { startDate, endDate, limit, page },
    }),

  getCompanyPulseSummary: () => api.get("/dashboard/company-pulse"),

  getMapSpkBelumPermintaanSummary: () =>
    api.get("/dashboard/map-spk-belum-permintaan-summary"),
  getMapSpkBelumPermintaanList: (limit = 20, offset = 0) =>
    api.get("/dashboard/map-spk-belum-permintaan-list", {
      params: { limit, offset },
    }),
  getPermintaanBelumRealisasiSummary: () =>
    api.get("/dashboard/permintaan-belum-realisasi-summary"),
  getPermintaanBelumRealisasiList: (limit = 20, offset = 0) =>
    api.get("/dashboard/permintaan-belum-realisasi-list", {
      params: { limit, offset },
    }),
  getPoBahanBelumDatangSummary: () =>
    api.get("/dashboard/po-bahan-belum-datang-summary"),
  getPoBahanBelumDatangList: (limit = 20, offset = 0) =>
    api.get("/dashboard/po-bahan-belum-datang-list", {
      params: { limit, offset },
    }),
  getStokBebasSummary: () => api.get("/dashboard/stok-bebas-summary"),
  getStokBebasList: (limit = 20, offset = 0) =>
    api.get("/dashboard/stok-bebas-list", { params: { limit, offset } }),
  getBufferKaosanSummary: () => api.get("/dashboard/buffer-kaosan-summary"),
  getBufferKaosanList: (limit = 20, offset = 0) =>
    api.get("/dashboard/buffer-kaosan-list", { params: { limit, offset } }),
  getOutstandingBeliSummary: () =>
    api.get("/dashboard/outstanding-beli-summary"),
  getOutstandingBeliList: (tab: string, limit = 20, offset = 0) =>
    api.get("/dashboard/outstanding-beli-list", {
      params: { tab, limit, offset },
    }),
  getPoKomitmenKirimSummary: (hari?: number) =>
    api.get("/dashboard/po-komitmen-kirim-summary", { params: { hari } }),
  getPoKomitmenKirimList: (limit = 20, offset = 0, hari?: number) =>
    api.get("/dashboard/po-komitmen-kirim-list", {
      params: { limit, offset, hari },
    }),
  setCatatanOutstandingBeli: (payload: {
    tab: string;
    nomor: string;
    nourut: number;
    catatan: string;
  }) => api.post("/dashboard/outstanding-beli/catatan", payload),
  setEstimasiOutstandingBeli: (payload: {
    tab: string;
    nomor: string;
    nourut: number;
    estimasi: string;
  }) => api.post("/dashboard/outstanding-beli/estimasi", payload),
  setStatusOutstandingBeli: (payload: {
    tab: string;
    nomor: string;
    nourut: number;
    status: string;
    alasan?: string;
  }) => api.post("/dashboard/outstanding-beli/status", payload),
  setProgressOutstandingBeli: (payload: {
    tab: string;
    nomor: string;
    nourut: number;
    progress: string;
  }) => api.post("/dashboard/outstanding-beli/progress", payload),
  getPpicOutstandingSpk: (jenis: "CORPORATE" | "KAOSAN") =>
    api.get("/dashboard/ppic-outstanding-spk", { params: { jenis } }),
  getUmurStokLiniSummary: (
    jenis: "CORPORATE" | "KAOSAN",
    kategori: UmurKategori = "",
    grup: UmurGrup = "UMUR",
  ) =>
    api.get("/dashboard/umur-stok-lini-summary", {
      params: { jenis, kategori, grup },
    }),
  getUmurStokLiniList: (
    jenis: "CORPORATE" | "KAOSAN",
    lini = "",
    limit = 50,
    offset = 0,
    kategori: UmurKategori = "",
    grup: UmurGrup = "UMUR",
  ) =>
    api.get("/dashboard/umur-stok-lini-list", {
      params: { jenis, lini, limit, offset, kategori, grup },
    }),
  getUmurStokLiniDetail: (
    jenis: "CORPORATE" | "KAOSAN",
    lini: string,
    spk: string,
  ) =>
    api.get("/dashboard/umur-stok-lini-detail", {
      params: { jenis, lini, spk },
    }),
  getInkasoDashboard: () => api.get("/dashboard/inkaso-dashboard"),
  getInkasoSourceOptions: (
    namaCustomer = "",
    limit = 20,
    offset = 0,
    salKode?: string,
  ) =>
    api.get("/dashboard/inkaso-source-options", {
      params: { namaCustomer, limit, offset, salKode },
    }),
  setInkasoBulk: (
    items: { nota: string; tglTarget?: string; catatan?: string }[],
  ) => api.post("/dashboard/inkaso-bulk", { items }),
  batalInkaso: (nomor: string, alasan: string) =>
    api.patch(`/dashboard/inkaso/${encodeURIComponent(nomor)}/batal`, {
      alasan,
    }),
  getInkasoBatalList: (limit = 20, offset = 0) =>
    api.get("/dashboard/inkaso-batal-list", { params: { limit, offset } }),
};
