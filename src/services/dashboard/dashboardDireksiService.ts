import api from "@/services/api";

export type StatusKartu = "baik" | "perhatian" | "kritis" | "tanpaData";

export interface RingkasItem {
  label: string;
  nilai: number | null;
  satuan: string;
}

export interface SebaranLevel {
  kritis: number;
  perhatian: number;
  baik: number;
}

export interface KartuDireksi {
  kode: string;
  judul: string;
  rumus: string;
  aturanStatus: string;
  status: StatusKartu;
  jumlah: number | null;
  satuan: string;
  umurTertua: number | null;
  sebaran?: SebaranLevel;
  ringkas: RingkasItem[];
}

export interface KartuDireksiGagal {
  kode: string;
  judul: string;
  error: string;
}

export type KartuItem = KartuDireksi | KartuDireksiGagal;

export interface RingkasanDireksi {
  diperbarui: string;
  kartu: KartuItem[];
}

export interface KolomDaftar {
  key: string;
  label: string;
  tipe?: "tanggal" | "angka";
}

export type NilaiSel = string | number | null;

export interface DaftarDireksi {
  kode: string;
  judul: string;
  kolom: KolomDaftar[];
  baris: Record<string, NilaiSel>[];
}

export const isKartuGagal = (k: KartuItem): k is KartuDireksiGagal =>
  "error" in k;

export const dashboardDireksiService = {
  getRingkasan: () =>
    api
      .get<{ data: RingkasanDireksi }>("/dashboard-direksi/ringkasan")
      .then((res) => res.data.data),
  getDaftar: (kode: string) =>
    api
      .get<{
        data: DaftarDireksi;
      }>(`/dashboard-direksi/daftar/${encodeURIComponent(kode)}`)
      .then((res) => res.data.data),
};
