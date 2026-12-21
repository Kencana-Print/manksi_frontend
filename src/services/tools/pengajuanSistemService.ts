import api from "@/services/api";

const BASE = "/tools/pengajuan-sistem";

export type JenisPengajuan = "KOMPLAIN" | "UPDATE";
export type StatusPengajuan =
  | "DRAFT"
  | "DIAJUKAN"
  | "DITINDAKLANJUTI"
  | "PROGRESS"
  | "SELESAI"
  | "BATAL"
  | "DITOLAK";
export type StatusFilter = StatusPengajuan | "SEMUA" | "ANTREAN_EDP";
export type RolePengajuan = "ADMIN" | "AUDIT" | "EDP" | "PENGAJU";

export interface PengajuanSistemMeta {
  user: {
    kode: string;
    nama: string;
    bagian: string;
    cabang: string;
    role: RolePengajuan;
    isAdmin: boolean;
    isAudit: boolean;
    isEdp: boolean;
  };
  defaultStatus: StatusFilter;
  countBasis: "ITEM";
  bagianOptions: string[];
  enums: {
    jenis: JenisPengajuan[];
    status: StatusPengajuan[];
    tahapEdp: string[];
  };
}

export interface PengajuanSistemLampiran {
  Id: number;
  DtlId: number;
  Tipe: "PENGAJU" | "BUKTI_EDP";
  NamaAsli: string;
  Path: string;
  Mime: string;
  SizeByte: number;
  UserUpload: string;
  DateUpload: string;
}

export interface PengajuanSistemDetailItem {
  Id: number;
  Nomor: string;
  Urut: number;
  Judul: string;
  Modul: string;
  Isi: string;
  NoRefTransaksi: string | null;
  HarapanManfaat: string | null;
  WaktuKejadian: string | null;
  TargetTgl: string | null;
  StatusItem: StatusPengajuan;
  SesuaiStatusTab?: boolean;
  AlasanBatal: string | null;
  UserBatal: string | null;
  TglBatal: string | null;
  CatatanAudit: string | null;
  AlasanTolak: string | null;
  UserAudit: string | null;
  TglAudit: string | null;
  PicEdp: string | null;
  PicEdpNama: string | null;
  ProgressPct: number;
  TahapEdp: string | null;
  CatatanEdp: string | null;
  EstimasiSelesai: string | null;
  TglMulai: string | null;
  TglSelesai: string | null;
  JmlLampiranPengaju?: number;
  JmlLampiranEdp?: number;
  JmlLampiran?: number;
  Lampiran?: PengajuanSistemLampiran[];
}

export interface PengajuanSistemBrowseItem {
  Nomor: string;
  Tanggal: string;
  Jenis: JenisPengajuan;
  Status: StatusPengajuan;
  StatusHeaderDb: StatusPengajuan;
  UserKode: string;
  UserNama: string;
  Bagian: string;
  Cabang: string;
  Keterangan: string | null;
  RefNomor: string | null;
  DateCreate: string;
  DateSubmit: string | null;
  RingkasanJudul: string;
  JmlItem: number;
  JmlDraft: number;
  JmlDiajukan: number;
  JmlDitindaklanjuti: number;
  JmlProgress: number;
  JmlSelesai: number;
  JmlBatal: number;
  JmlDitolak: number;
  JmlLampiran: number;
  AvgProgressPct: number;
  PicEdpList: string;
  UmurHari: number;
  Items: PengajuanSistemDetailItem[];
}

export interface PengajuanSistemBrowseResponse {
  items: PengajuanSistemBrowseItem[];
  total: number;
  page: number;
  itemsPerPage: number;
  counts: Record<StatusFilter, number>;
  countBasis: "ITEM";
  role: RolePengajuan;
}

export interface PengajuanSistemLog {
  Id: number;
  Nomor: string;
  DtlId: number | null;
  Aksi: string;
  StatusDari: string | null;
  StatusKe: string | null;
  Catatan: string | null;
  UserKode: string;
  UserNama: string;
  CreatedAt: string;
}

export interface PengajuanSistemDetailResponse {
  header: {
    Nomor: string;
    Tanggal: string;
    Jenis: JenisPengajuan;
    Status: StatusPengajuan;
    StatusHeaderDb: StatusPengajuan;
    UserKode: string;
    UserNama: string;
    Bagian: string;
    Cabang: string;
    Keterangan: string | null;
    RefNomor: string | null;
    DateCreate: string;
    DateSubmit: string | null;
  };
  items: PengajuanSistemDetailItem[];
  logs: PengajuanSistemLog[];
}

export interface PengajuanSistemExportRow {
  Nomor: string;
  Tanggal: string;
  Jenis: JenisPengajuan;
  UserKode: string;
  UserNama: string;
  Bagian: string;
  Cabang: string;
  KeteranganHeader: string | null;
  DateSubmit: string | null;
  Urut: number;
  Judul: string;
  Modul: string;
  Isi: string;
  NoRefTransaksi: string | null;
  HarapanManfaat: string | null;
  WaktuKejadian: string | null;
  TargetTgl: string | null;
  StatusItem: StatusPengajuan;
  CatatanAudit: string | null;
  AlasanTolak: string | null;
  UserAudit: string | null;
  TglAudit: string | null;
  AlasanBatal: string | null;
  UserBatal: string | null;
  TglBatal: string | null;
  PicEdpNama: string | null;
  ProgressPct: number;
  TahapEdp: string | null;
  CatatanEdp: string | null;
  EstimasiSelesai: string | null;
  TglMulai: string | null;
  TglSelesai: string | null;
  JmlLampiran: number;
}

export interface PengajuanSistemFilterParams {
  startDate?: string;
  endDate?: string;
  jenis?: string;
  status?: string;
  bagian?: string;
  search?: string;
  page?: number;
  itemsPerPage?: number;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

export const pesanError = (e: unknown, fallback: string): string => {
  const msg = (e as { response?: { data?: { message?: string } } })?.response
    ?.data?.message;
  return msg || fallback;
};

export const pengajuanSistemService = {
  getMeta: () => api.get<PengajuanSistemMeta>(`${BASE}/meta`),

  getBrowse: (params: PengajuanSistemFilterParams) =>
    api.get<PengajuanSistemBrowseResponse>(BASE, { params }),

  getDetail: (nomor: string) =>
    api.get<PengajuanSistemDetailResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/detail`,
    ),

  getExportDetail: (params: PengajuanSistemFilterParams) =>
    api.get<PengajuanSistemExportRow[]>(`${BASE}/export-detail`, { params }),
};
