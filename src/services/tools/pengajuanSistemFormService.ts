import api from "@/services/api";
import type {
  JenisPengajuan,
  PengajuanSistemDetailItem,
  PengajuanSistemLog,
  RolePengajuan,
  StatusPengajuan,
} from "@/services/tools/pengajuanSistemService";

const BASE = "/tools/pengajuan-sistem-form";

export interface MenuLookupItem {
  id: number;
  nama: string;
  menu: string;
  keterangan: string;
  modul: number;
  webRoute: string | null;
}

export interface PicEdpItem {
  kode: string;
  nama: string;
  bagian: string;
  cabang: string;
}

export interface PengajuanSistemFormItem extends PengajuanSistemDetailItem {
  BisaEdit: boolean;
  BisaBatal: boolean;
  BisaAudit: boolean;
  BisaEdp: boolean;
  BisaUploadPengaju: boolean;
  BisaUploadEdp: boolean;
}

export interface PengajuanSistemFormData {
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
  items: PengajuanSistemFormItem[];
  logs: PengajuanSistemLog[];
  actor: {
    kode: string;
    nama: string;
    bagian: string;
    cabang: string;
    role: RolePengajuan;
    isAdmin: boolean;
    isAudit: boolean;
    isEdp: boolean;
  };
  permissions: {
    isOwner: boolean;
    bisaUbahJenis: boolean;
    bisaSimpanDraft: boolean;
    bisaSubmit: boolean;
    bisaAudit: boolean;
    bisaEdp: boolean;
    bisaDuplikasi: boolean;
  };
}

export interface DraftItemPayload {
  id?: number | null;
  judul: string;
  modul: string;
  isi: string;
  noRefTransaksi: string | null;
  harapanManfaat: string | null;
  waktuKejadian: string | null;
  targetTgl: string | null;
}

export interface DraftSavePayload {
  jenis: JenisPengajuan;
  keterangan: string | null;
  refNomor?: string | null;
  items: DraftItemPayload[];
}

export interface AuditDecisionPayload {
  dtlId: number;
  aksi: "DITINDAKLANJUTI" | "DITOLAK";
  catatanAudit?: string | null;
  alasanTolak?: string | null;
}

export interface EdpUpdatePayload {
  statusTujuan: "PROGRESS" | "SELESAI";
  picEdp?: string | null;
  progressPct?: number;
  tahapEdp?: string | null;
  catatanEdp?: string | null;
  estimasiSelesai?: string | null;
}

export interface FormActionResponse {
  message: string;
  nomor?: string;
  data: PengajuanSistemFormData;
}

export interface MenuLookupResponse {
  items: MenuLookupItem[];
  total: number;
}

export const getImageUrl = (relPath: string): string => {
  const clean = String(relPath || "").replace(/^\/+/, "");
  const rawBase = String(api.defaults.baseURL || "").trim();
  if (!rawBase) return `/${clean}`;
  const originBase = rawBase.replace(/\/api\/?$/i, "").replace(/\/+$/, "");
  return `${originBase}/${clean}`;
};

export const pengajuanSistemFormService = {
  searchMenus: (params: { q?: string; page?: number; limit?: number }) =>
    api.get<MenuLookupResponse>(`${BASE}/menus`, { params }),

  getPicEdpList: () => api.get<PicEdpItem[]>(`${BASE}/pic-edp`),

  getFormData: (nomor: string) =>
    api.get<PengajuanSistemFormData>(`${BASE}/${encodeURIComponent(nomor)}`),

  createDraft: (payload: DraftSavePayload) =>
    api.post<FormActionResponse>(BASE, payload),

  updateDraft: (nomor: string, payload: DraftSavePayload) =>
    api.put<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}`,
      payload,
    ),

  submitDraft: (nomor: string, dtlIds?: number[]) =>
    api.post<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/submit`,
      dtlIds?.length ? { dtlIds } : {},
    ),

  cancelItem: (nomor: string, dtlId: number, alasanBatal: string) =>
    api.post<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/items/${dtlId}/batal`,
      { alasanBatal },
    ),

  auditDecisions: (nomor: string, decisions: AuditDecisionPayload[]) =>
    api.post<FormActionResponse>(`${BASE}/${encodeURIComponent(nomor)}/audit`, {
      decisions,
    }),

  updateEdp: (nomor: string, dtlId: number, payload: EdpUpdatePayload) =>
    api.post<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/items/${dtlId}/edp`,
      payload,
    ),

  uploadLampiran: (
    nomor: string,
    dtlId: number,
    tipe: "PENGAJU" | "BUKTI_EDP",
    files: File[],
  ) => {
    const fd = new FormData();
    fd.append("tipe", tipe);
    files.forEach((f) => fd.append("files", f));
    return api.post<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/items/${dtlId}/lampiran`,
      fd,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
  },

  deleteLampiran: (nomor: string, lampiranId: number) =>
    api.delete<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/lampiran/${lampiranId}`,
    ),

  duplicateToDraft: (nomor: string) =>
    api.post<FormActionResponse>(
      `${BASE}/${encodeURIComponent(nomor)}/duplikasi`,
    ),
};
