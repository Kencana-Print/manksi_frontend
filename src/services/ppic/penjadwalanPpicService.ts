import api from "@/services/api";

export interface PencapaianRow {
  Id?: number;
  kategori: string;
  keterangan: string;
  pcs: number;
}

export type KaosanTab = "RETAIL" | "DC";
export type KaosanSub =
  | "SEMUA"
  | "BELUM_PLANNING"
  | "PERLU_RESCHEDULE"
  | "MONITORING_PLANNING"
  | "MONITORING_KONSELING"
  | "SELESAI"
  | "SO_LAMA";
export type KaosanStatus =
  | "SELESAI"
  | "BELUM_PLANNING"
  | "BERJALAN"
  | "PERLU_RESCHEDULE"
  | "KONSELING"
  | "SO_LAMA"
  | "DI_RESCHEDULE";
export type KaosanProgres = "BELUM_MULAI" | "SEBAGIAN" | "SELESAI";
export type KaosanCounts = Record<KaosanSub, number>;

export interface KaosanItemDc {
  kode: string;
  ukuran: string;
  qtyOrder: number;
  warna: string;
  bahan: string;
  stok: number;
  beredar: number;
  riil: number;
  pareto: boolean;
}
export interface KaosanKonseling {
  TglMasuk: string;
  QtyJadiMasuk: number;
  UmurSoMasuk: number;
  UmurKonseling: number;
  Status: "OPEN" | "CLOSE" | "SELESAI";
  TglClose: string | null;
  JumlahCatatan: number;
  Snapshot: boolean;
}
export interface KaosanRow {
  PjwdId?: number;
  PjwNomor?: string;
  PjwTgl1?: string;
  PjwTgl2?: string;
  Nomor: string;
  Sumber: "SO" | "SPK";
  Nama: string;
  Tanggal: string | null;
  Dateline: string | null;
  QtyPesan: number;
  SpkRef: string | null;
  Rencana?: number | string | null;
  TglPlanning?: string | null;
  TglReschedule?: string | null;
  Lama: boolean;
  QtyJadi: number;
  SisaKurang: number;
  Closed: boolean;
  StatusProgres: KaosanProgres;
  Status: KaosanStatus;
  AdaKonseling?: boolean;
  Konseling?: KaosanKonseling;
  ItemDc?: KaosanItemDc[];
  StokRiilDc?: number;
  Pareto?: boolean;
  TglSpk?: string | null;
  TglClosedSpk?: string | null;
  QtyJadiAwal?: number;
  QtySelesaiMinggu?: number;
  PersenCapaian?: number;
  AlasanKonseling?: string | null;
  BisaAjukanClose?: boolean;
  AsalStoreKode?: string | null;
  AsalStoreNama?: string | null;
  RowKey: string;
  IsRescheduleKeluar?: boolean;
  HeaderTujuan?: string | null;
  PjwTgl1Tujuan?: string | null;
  PjwTgl2Tujuan?: string | null;
  AlasanReschedule?: string | null;
  StatusBahan?: string;
  EstimasiKedatangan?: string;
}
export interface KaosanPareto {
  kode: string;
  nama: string;
  qty: number;
}
export interface KaosanPlanningGroup {
  PjwNomor: string;
  PjwTgl1: string;
  PjwTgl2: string;
  JumlahItem: number;
  JumlahBerjalan: number;
  JumlahPerluReschedule: number;
  TotalPesan: number;
  TotalRencana: number;
  TotalQtyJadiAwal: number;
  TotalSelesaiMinggu: number;
  TotalQtyJadi: number;
  TotalSisa: number;
  PersenCapaian: number;
  JumlahSelesai: number;
  JumlahDiReschedule: number;
  KapasitasMenit?: number | null;
  BebanMenit?: number | null;
  KapasitasPersen?: number | null;
  KapasitasTanpaSmv?: number;
  Items: KaosanRow[];
}
export type KaosanCatatanJenis = "AUDITOR" | "PRODUKSI";
export interface KaosanCatatan {
  Id: number;
  Jenis: KaosanCatatanJenis;
  Catatan: string;
  User: string;
  Bagian: string;
  Waktu: string; // "YYYY-MM-DD HH:mm:ss"
}
export interface KaosanBrowseResult {
  Hari: string;
  Groups?: KaosanPlanningGroup[];
  TotalGroups?: number;
  Counts: KaosanCounts;
  Pareto: KaosanPareto[];
  Rows: KaosanRow[];
}
export type KaosanTanggalJenis =
  | "PLANNING"
  | "RESCHEDULE"
  | "UBAH_PLANNING"
  | "UBAH_RESCHEDULE";
export interface KaosanTanggalPayload {
  pjwdId?: number;
  nomor?: string;
  tanggal: string;
  alasan?: string;
}
export interface KaosanTanggalResult {
  pjwd_id: number;
  nomor: string;
  nomorAsal: string | null;
  moved: boolean;
  baru: boolean;
  jenis: KaosanTanggalJenis;
  rencana: number | null;
}
export interface KaosanRiwayat {
  Id: number;
  Jenis: KaosanTanggalJenis;
  HeaderAsal: string | null;
  HeaderTujuan: string | null;
  TglLama: string | null;
  TglBaru: string;
  Alasan: string | null;
  User: string;
  Bagian: string | null;
  Waktu: string;
}
export type KapasitasStatus =
  | "TIDAK_BERLAKU"
  | "PERIODE_TIDAK_ADA"
  | "KAPASITAS_BELUM_ADA"
  | "AMAN"
  | "HAMPIR_PENUH"
  | "MELEBIHI";
export interface KapasitasTanggalResult {
  status: KapasitasStatus;
  periode?: { nomor: string; tgl1: string; tgl2: string };
  kapasitasMenit?: number;
  bebanMenit?: number;
  bebanSendiriMenit?: number;
  sisaMenit?: number;
  persenSebelum?: number;
  persenSesudah?: number;
  smvKosong?: boolean;
}

export const penjadwalanPpicService = {
  getBrowse(params: { startDate: string; endDate: string; cabang?: string }) {
    return api.get("/ppic/penjadwalan/browse", { params });
  },
  getKaosanBrowse(params: {
    tab: KaosanTab;
    sub: KaosanSub;
    startDate: string;
    endDate: string;
    page?: number;
    limit?: number;
  }) {
    return api.get<{ data: KaosanBrowseResult }>("/ppic/penjadwalan/kaosan", {
      params,
    });
  },
  getDetail(nomor: string) {
    return api.get(`/ppic/penjadwalan/${nomor}/detail`);
  },
  toggleClose(nomor: string, isClose: boolean) {
    return api.put(`/ppic/penjadwalan/${nomor}/close`, { isClose });
  },
  deleteData(nomor: string) {
    return api.delete(`/ppic/penjadwalan/${nomor}`);
  },
  getPencapaian: (nomor: string) =>
    api.get(`/ppic/penjadwalan/${encodeURIComponent(nomor)}/pencapaian`),
  getUnnotifiedMap: () => api.get("/ppic/penjadwalan/notif-map"),
  markMapNotified: (pjwdIds: number[]) =>
    api.post("/ppic/penjadwalan/notif-map/mark-read", { pjwdIds }),
  getUnnotifiedSo: () => api.get("/ppic/penjadwalan/notif-so"),
  markSoNotified: (pjwdIds: number[]) =>
    api.post("/ppic/penjadwalan/notif-so/mark-read", { pjwdIds }),

  savePencapaian: (
    nomor: string,
    payload: {
      tidakTercapai: PencapaianRow[];
      tambahan: PencapaianRow[];
      group?: string;
    },
  ) =>
    api.put(
      `/ppic/penjadwalan/${encodeURIComponent(nomor)}/pencapaian`,
      payload,
    ),

  // ── Form ──
  getCabang() {
    return api.get("/ppic/penjadwalan-form/cabang");
  },
  getDivisi() {
    return api.get("/ppic/penjadwalan-form/divisi");
  },
  searchKandidatSo(
    startDate: string,
    endDate: string,
    divisi = "0",
    excludeNomor = "",
  ) {
    return api.get("/ppic/penjadwalan-form/kandidat-so", {
      params: { startDate, endDate, divisi, excludeNomor },
    });
  },
  searchKandidatPraOrder(
    startDate: string,
    endDate: string,
    divisi = "0",
    excludeNomor = "",
  ) {
    return api.get("/ppic/penjadwalan-form/kandidat-pra-order", {
      params: { startDate, endDate, divisi, excludeNomor },
    });
  },
  searchKandidatMap(
    startDate: string,
    endDate: string,
    divisi = "0",
    excludeNomor = "",
  ) {
    return api.get("/ppic/penjadwalan-form/kandidat-map", {
      params: { startDate, endDate, divisi, excludeNomor },
    });
  },
  getSoInfo(soNomor: string, divisi = "", excludeNomor = "") {
    return api.get(`/ppic/penjadwalan-form/so-info/${soNomor}`, {
      params: { divisi, excludeNomor },
    });
  },
  getMapInfo(
    mapNomor: string,
    divisi = "",
    excludeNomor = "",
    tgl1 = "",
    tgl2 = "",
  ) {
    return api.get(`/ppic/penjadwalan-form/map-info/${mapNomor}`, {
      params: { divisi, excludeNomor, tgl1, tgl2 },
    });
  },
  getPraOrderInfo(proNomor: string, divisi = "") {
    return api.get(`/ppic/penjadwalan-form/pra-order-info/${proNomor}`, {
      params: { divisi },
    });
  },
  cekKapasitasTanggal(params: {
    divisi: string;
    tanggal: string;
    qty: number;
    joKode: string;
    proNomor: string;
    soNomor?: string;
    mapNomor?: string;
    cab?: string;
  }) {
    return api.get<{ data: KapasitasTanggalResult }>(
      "/ppic/penjadwalan-form/kapasitas-tanggal",
      { params },
    );
  },
  getMhInfo(mhNomor: string, divisi = "", excludeNomor = "") {
    return api.get(`/ppic/penjadwalan-form/mh-info/${mhNomor}`, {
      params: { divisi, excludeNomor },
    });
  },
  getPenawaranDetailList(penNomor: string) {
    return api.get(
      `/ppic/penjadwalan-form/penawaran-detail/${encodeURIComponent(penNomor)}`,
    );
  },
  getPenawaranItemInfo(
    penNomor: string,
    pendId: string,
    divisi = "",
    excludeNomor = "",
  ) {
    return api.get(
      `/ppic/penjadwalan-form/penawaran-item/${encodeURIComponent(penNomor)}/${encodeURIComponent(pendId)}`,
      { params: { divisi, excludeNomor } },
    );
  },
  getFormDetail(nomor: string) {
    return api.get(`/ppic/penjadwalan-form/${nomor}`);
  },
  save(payload: any) {
    return api.post("/ppic/penjadwalan-form/save", payload);
  },
  createHeader(payload: any) {
    return api.post("/ppic/penjadwalan-form/create", payload);
  },
  updateHeaderField(nomor: string, field: string, value: any) {
    return api.patch(`/ppic/penjadwalan-form/${nomor}/header`, {
      field,
      value,
    });
  },
  addDetailRow(pjwNomor: string, row: any) {
    return api.post("/ppic/penjadwalan-form/row", { pjwNomor, row });
  },
  updateDetailField(
    pjwNomor: string,
    pjwdId: number,
    field: string,
    value: any,
  ) {
    return api.patch(`/ppic/penjadwalan-form/row/${pjwdId}`, {
      pjwNomor,
      field,
      value,
    });
  },
  deleteDetailRow(pjwNomor: string, pjwdId: number) {
    return api.delete(`/ppic/penjadwalan-form/row/${pjwdId}`, {
      data: { pjwNomor },
    });
  },
  checkTargetPeriod(pjwdId: number, tanggalBaru: string) {
    return api.get(`/ppic/penjadwalan-form/row/${pjwdId}/check-target`, {
      params: { tanggalBaru },
    });
  },

  moveDetailRow(pjwNomor: string, pjwdId: number, tanggalBaru: string) {
    return api.post(`/ppic/penjadwalan-form/row/${pjwdId}/move`, {
      pjwNomor,
      tanggalBaru,
    });
  },

  getRiwayatKirim: (spk: string) =>
    api.get("/ppic/penjadwalan/riwayat-kirim", { params: { spk } }),

  saveKesepakatan: (
    pjwNomor: string,
    pjwdId: number,
    items: { Tanggal: string; Qty: number }[],
  ) =>
    api.put(`/ppic/penjadwalan-form/row/${pjwdId}/kesepakatan`, {
      pjwNomor,
      items,
    }),
  setKaosanPlanning: (payload: KaosanTanggalPayload) =>
    api.post<{ data: KaosanTanggalResult }>(
      "/ppic/penjadwalan-form/kaosan/planning",
      payload,
    ),
  setKaosanReschedule: (payload: KaosanTanggalPayload) =>
    api.post<{ data: KaosanTanggalResult }>(
      "/ppic/penjadwalan-form/kaosan/reschedule",
      payload,
    ),
  getKaosanRiwayat: (nomor: string) =>
    api.get<{ data: KaosanRiwayat[] }>(
      `/ppic/penjadwalan-form/kaosan/riwayat/${encodeURIComponent(nomor)}`,
    ),
  getKaosanCatatanKonseling: (nomor: string) =>
    api.get<{ data: KaosanCatatan[] }>(
      `/ppic/penjadwalan-form/kaosan/konseling/catatan/${encodeURIComponent(nomor)}`,
    ),
  tambahKaosanCatatanKonseling: (payload: {
    nomor: string;
    jenis: KaosanCatatanJenis;
    catatan: string;
  }) =>
    api.post<{
      data: { id: number; nomor: string; jenis: KaosanCatatanJenis };
    }>("/ppic/penjadwalan-form/kaosan/konseling/catatan", payload),
  closeKaosanSpkLama: (payload: { nomor: string; alasan?: string }) =>
    api.post<{
      data: { nomor: string; tglClosed: string; sisa: number; user: string };
    }>("/ppic/penjadwalan-form/kaosan/close-spk-lama", payload),
};
