import api from "@/services/api";
import { SLOT_BAHAN_HP } from "@/services/spanduk/lhk/lhkAfdrukBahan";

export { pesanError } from "@/services/spanduk/daftar/masterBahanService";

const BASE = "/spanduk/lhk/lhk-hapus-plankan";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// Bentuk mentah dari server: bahan satu string "KODE:qty|KODE:qty"
interface LhkHapusPlankanRowServer {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Nama_Pabrik: string | null;
  Bahan_Raw: string | null;
}

export interface LhkHapusPlankanRow {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string | null;
  Nama_Pabrik: string | null;
  Rinso: number;
  Porstek: number;
  M46: number;
  Kaporit: number;
  Caustik: number;
  Teepol: number;
}

const uraiBahan = (raw: string | null): Map<string, number> => {
  const peta = new Map<string, number>();
  for (const bagian of (raw ?? "").split("|")) {
    const [kode, qty] = bagian.split(":");
    if (kode) {
      peta.set(kode.toUpperCase(), Number(qty) || 0);
    }
  }
  return peta;
};

const qtyDi = (peta: Map<string, number>, key: string): number => {
  const kode = SLOT_BAHAN_HP.find((s) => s.key === key)?.kode;
  return kode ? (peta.get(kode.toUpperCase()) ?? 0) : 0;
};

// Qty bahan satu baris browse menurut key slot (SlotBahan.key)
export const qtyBahanRow = (r: LhkHapusPlankanRow, key: string): number => {
  switch (key) {
    case "rinso":
      return r.Rinso;
    case "porstek":
      return r.Porstek;
    case "m46":
      return r.M46;
    case "kaporit":
      return r.Kaporit;
    case "caustik":
      return r.Caustik;
    case "teepol":
      return r.Teepol;
    default:
      return 0;
  }
};

export interface LhkHapusPlankanDetailRow {
  Nomor: string;
  Nomor_SPK: string;
  Nama_SPK: string | null;
  Jumlah_Order: number | null;
  Panjang: number | null;
  Lebar: number | null;
  J_Plangkan: number | null;
  J_Meter: number | null;
  Keterangan: string | null;
}

export const getBrowse = async (
  tglAwal: string,
  tglAkhir: string,
): Promise<LhkHapusPlankanRow[]> => {
  const res = await api.get<ApiResponse<LhkHapusPlankanRowServer[]>>(BASE, {
    params: { tglAwal, tglAkhir },
  });
  return res.data.data.map(({ Bahan_Raw, ...r }) => {
    const peta = uraiBahan(Bahan_Raw);
    return {
      ...r,
      Rinso: qtyDi(peta, "rinso"),
      Porstek: qtyDi(peta, "porstek"),
      M46: qtyDi(peta, "m46"),
      Kaporit: qtyDi(peta, "kaporit"),
      Caustik: qtyDi(peta, "caustik"),
      Teepol: qtyDi(peta, "teepol"),
    };
  });
};

export const getDetail = async (
  tglAwal: string,
  tglAkhir: string,
): Promise<LhkHapusPlankanDetailRow[]> => {
  const res = await api.get<ApiResponse<LhkHapusPlankanDetailRow[]>>(
    `${BASE}/detail`,
    { params: { tglAwal, tglAkhir } },
  );
  return res.data.data;
};

export const remove = async (nomor: string): Promise<void> => {
  await api.delete(`${BASE}/${encodeURIComponent(nomor)}`);
};
