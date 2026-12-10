import { ref } from "vue";

export interface KonfirmasiGrup {
  judul: string;
  baris: string[];
}

export interface KonfirmasiOpsi {
  judul?: string;
  pesan: string;
  grup?: KonfirmasiGrup[];
  pertanyaan?: string;
  labelYa?: string;
  labelTidak?: string;
}

export function useKonfirmasi() {
  const tampilKonfirmasi = ref(false);
  const opsiKonfirmasi = ref<KonfirmasiOpsi>({ pesan: "" });
  let resolver: ((ya: boolean) => void) | null = null;

  const tanyaKonfirmasi = (opsi: KonfirmasiOpsi): Promise<boolean> => {
    // Jika ada dialog lama yang belum dijawab, anggap batal.
    resolver?.(false);
    opsiKonfirmasi.value = opsi;
    tampilKonfirmasi.value = true;
    return new Promise<boolean>((resolve) => {
      resolver = resolve;
    });
  };

  const jawabKonfirmasi = (ya: boolean) => {
    tampilKonfirmasi.value = false;
    const r = resolver;
    resolver = null;
    r?.(ya);
  };

  return { tampilKonfirmasi, opsiKonfirmasi, tanyaKonfirmasi, jawabKonfirmasi };
}
