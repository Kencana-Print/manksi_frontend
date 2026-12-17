import api from "@/services/api";

const BASE = "/gudang/koreksi-fg-form";

export type JenisKoreksi = "KOLI" | "OPNAME";
export type StatusKoreksi = "DRAFT" | "DISETUJUI" | "BATAL";
export type StatusKoliBaru = "HILANG" | "RUSAK";

export interface DokumenKfg {
  nomor: string;
  tanggal: string;
  jenis: JenisKoreksi;
  status: StatusKoreksi;
  keterangan: string;
  userCreate: string | null;
  userSetuju: string | null;
  tglSetuju: string | null;
  userBatal: string | null;
  tglBatal: string | null;
  alasanBatal: string | null;
}

export interface DetailKfg {
  spk: string;
  nama: string | null;
  size: string;
  stokSebelum: number | null;
  pcs: number; // bertanda: + masuk, - keluar
  hpp: number;
  alasan: string;
}

export interface KoliKfg {
  koliId: string;
  spk: string;
  urut: number | null;
  statusLama: string;
  statusBaru: StatusKoliBaru;
  statusSekarang: string | null;
}

export interface LiveKfg {
  spk: string;
  size: string;
  stok: number | null;
  dipesanSj: number;
}

export interface MuatKfg {
  dokumen: DokumenKfg;
  detail: DetailKfg[];
  koli: KoliKfg[];
  live: LiveKfg[];
}

export interface SpkFgItem {
  spk: string;
  nama: string | null;
  stok: number;
}

export interface StokSpk {
  spk: string;
  nama: string | null;
  hpp: number;
  size: { size: string; stok: number; dipesanSj: number }[];
}

export interface KoliTersedia {
  koliId: string;
  spk: string;
  urut: number;
  stbj: string;
  ktrNomor: string;
}

export interface SimpanPayload {
  nomor?: string;
  jenis: JenisKoreksi;
  keterangan: string;
  detail: { spk: string; size: string; pcs: number; alasan: string }[];
  koli: { koliId: string; status: StatusKoliBaru }[];
}

interface Envelope<T> {
  data: T;
}

export const koreksiFgFormService = {
  endpointSpk: `${BASE}/spk`,

  async muat(nomor: string) {
    const res = await api.get<Envelope<MuatKfg>>(`${BASE}/muat`, {
      params: { nomor },
    });
    return res.data.data;
  },

  async stokSpk(spk: string) {
    const res = await api.get<Envelope<StokSpk>>(`${BASE}/stok-spk`, {
      params: { spk },
    });
    return res.data.data;
  },

  async koliTersedia(params: { spk?: string; q?: string; kfgNomor?: string }) {
    const res = await api.get<Envelope<KoliTersedia[]>>(`${BASE}/koli`, {
      params,
    });
    return res.data.data;
  },

  async simpan(payload: SimpanPayload) {
    const res = await api.post<Envelope<{ nomor: string; status: string }>>(
      `${BASE}/simpan`,
      payload,
    );
    return res.data.data;
  },

  async setujui(nomor: string) {
    const res = await api.post<
      Envelope<{ nomor: string; baris: number; koli: number }>
    >(`${BASE}/setujui`, { nomor });
    return res.data.data;
  },

  async batal(payload: { nomor: string; alasan: string }) {
    const res = await api.post<Envelope<{ nomor: string; dariStatus: string }>>(
      `${BASE}/batal`,
      payload,
    );
    return res.data.data;
  },
};
