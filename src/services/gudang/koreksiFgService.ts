import api from "@/services/api";

export type JenisKoreksiFilter = "SEMUA" | "KOLI" | "OPNAME";
export type StatusKoreksiFilter = "SEMUA" | "DRAFT" | "DISETUJUI" | "BATAL";

export interface KoreksiFgRow {
  Nomor: string;
  Tanggal: string;
  Jenis: "KOLI" | "OPNAME";
  Status: "DRAFT" | "DISETUJUI" | "BATAL";
  Keterangan: string | null;
  UserNama: string | null;
  UserSetuju: string | null;
  TglSetuju: string | null;
  UserBatal: string | null;
  TglBatal: string | null;
  AlasanBatal: string | null;
  JumlahKoli: number;
  JumlahSpk: number;
  JumlahBaris: number;
  PcsMasuk: number;
  PcsKeluar: number;
  Nilai: number;
}

export interface KoreksiFgBarisRow {
  SpkNomor: string;
  Size: string;
  StokSebelum: number | null;
  Pcs: number;
  Hpp: number;
  Nilai: number;
  Alasan: string | null;
}

export interface KoreksiFgKoliRow {
  KoliId: string;
  SpkNomor: string;
  StatusLama: string;
  StatusBaru: string;
}

export interface KoreksiFgDetail {
  baris: KoreksiFgBarisRow[];
  koli: KoreksiFgKoliRow[];
}

export interface KoreksiFgBrowseParams {
  tglAwal: string;
  tglAkhir: string;
  jenis?: JenisKoreksiFilter;
  status?: StatusKoreksiFilter;
}

const BASE = "/gudang/koreksi-fg";

export const koreksiFgService = {
  getBrowse(p: KoreksiFgBrowseParams) {
    const params: Record<string, string> = {
      tglAwal: p.tglAwal,
      tglAkhir: p.tglAkhir,
    };
    if (p.jenis) params.jenis = p.jenis;
    if (p.status) params.status = p.status;
    return api.get(BASE, { params });
  },
  getDetail(nomor: string) {
    return api.get(`${BASE}/${encodeURIComponent(nomor)}/detail`);
  },
};
