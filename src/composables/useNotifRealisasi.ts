import { ref } from "vue";
import type { Socket } from "socket.io-client";
import api from "@/services/api";
import { useAuthStore } from "@/stores/authStore";
import { getAppSocket } from "@/composables/useAppSocket";

const MENU_REALISASI_BAHAN = 108;
const MENU_REALISASI_BARANG = 62;

const URL_BAHAN = "/garmen/bahan-baku/realisasi-minta/jumlah-belum-realisasi";
const URL_BARANG = "/garmen/barang/realisasi/jumlah-belum-realisasi";

interface RespJumlah {
  data?: { jumlah?: number };
}

const jumlahBahan = ref(0);
const jumlahBarang = ref(0);
let started = false;
let boundSocket: Socket | null = null;
let terakhir = 0;

const ambilJumlah = async (url: string): Promise<number | null> => {
  if (!url) return null;
  try {
    const res = await api.get<RespJumlah>(url);
    return Number(res.data.data?.jumlah ?? 0);
  } catch {
    return null; // gagal: pertahankan angka terakhir
  }
};

const refreshNotifRealisasi = async (): Promise<void> => {
  const auth = useAuthStore();
  const bisaBahan = auth.can(String(MENU_REALISASI_BAHAN), "view");
  const bisaBarang = auth.can(String(MENU_REALISASI_BARANG), "view");
  const [b, g] = await Promise.all([
    bisaBahan ? ambilJumlah(URL_BAHAN) : Promise.resolve(0),
    bisaBarang ? ambilJumlah(URL_BARANG) : Promise.resolve(0),
  ]);
  if (b !== null) jumlahBahan.value = b;
  if (g !== null) jumlahBarang.value = g;
  terakhir = Date.now();
};

let timer: ReturnType<typeof setTimeout> | null = null;

const saatBerubah = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void refreshNotifRealisasi(), 400);
};

// Pengaman bila ada siaran yang terlewat: segarkan saat tab kembali terlihat.
const saatTampil = () => {
  if (document.visibilityState === "visible" && Date.now() - terakhir > 30000) {
    void refreshNotifRealisasi();
  }
};

const jumlahMenuRealisasi = (menuId?: number): number => {
  if (menuId === MENU_REALISASI_BAHAN) return jumlahBahan.value;
  if (menuId === MENU_REALISASI_BARANG) return jumlahBarang.value;
  return 0;
};

export function useNotifRealisasi() {
  // Dipanggil sekali dari Navbar setelah login
  const initNotifRealisasi = async () => {
    if (started) return;
    started = true;
    await refreshNotifRealisasi();
    const s = getAppSocket();
    if (boundSocket !== s) {
      boundSocket?.off("notif:realisasi", saatBerubah);
      boundSocket?.off("connect", saatBerubah);
      boundSocket = s;
      s.on("notif:realisasi", saatBerubah);
      s.on("connect", saatBerubah);
    }
    document.addEventListener("visibilitychange", saatTampil);
  };

  const resetNotifRealisasi = () => {
    if (timer) clearTimeout(timer);
    started = false;
    boundSocket?.off("notif:realisasi", saatBerubah);
    boundSocket?.off("connect", saatBerubah);
    boundSocket = null;
    document.removeEventListener("visibilitychange", saatTampil);
    jumlahBahan.value = 0;
    jumlahBarang.value = 0;
  };

  return {
    jumlahMenuRealisasi,
    refreshNotifRealisasi,
    initNotifRealisasi,
    resetNotifRealisasi,
  };
}
