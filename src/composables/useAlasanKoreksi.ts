import { ref } from "vue";

export interface PerubahanKoreksi {
  spk: string;
  qtyLama: number;
  qtyBaru: number;
  approval?: string;
}

// State dipakai bersama: satu dialog global (AlasanKoreksiDialog) di App.vue melayani semua layar.
export const tampilAlasan = ref(false);
export const pesanAlasan = ref("");
export const perubahanAlasan = ref<PerubahanKoreksi[]>([]);
let resolver: ((alasan: string | null) => void) | null = null;

/** Menampilkan dialog dan mengembalikan alasan, atau null bila dibatalkan. */
export const mintaAlasanKoreksi = (
  pesan: string,
  perubahan: PerubahanKoreksi[],
): Promise<string | null> => {
  resolver?.(null);
  pesanAlasan.value = pesan;
  perubahanAlasan.value = perubahan;
  tampilAlasan.value = true;
  return new Promise((resolve) => {
    resolver = resolve;
  });
};

export const jawabAlasan = (alasan: string | null) => {
  tampilAlasan.value = false;
  const r = resolver;
  resolver = null;
  r?.(alasan);
};
