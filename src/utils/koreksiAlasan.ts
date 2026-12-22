// Server meminta alasan (409 ALASAN_KOREKSI) saat LHK Mesin yang sudah masuk approval berubah,
// atau saat qty LHK Approval dibuat berbeda dari LHK Mesin. Tampilkan dialog alasan lalu kirim ulang.
import { mintaAlasanKoreksi } from "@/composables/useAlasanKoreksi";

export async function kirimDenganAlasan<T>(
  kirim: (alasan?: string) => Promise<T>,
): Promise<T> {
  try {
    return await kirim();
  } catch (e: any) {
    const d = e?.response?.data;
    if (e?.response?.status === 409 && d?.code === "ALASAN_KOREKSI") {
      const alasan = await mintaAlasanKoreksi(d.message, d.perubahan || []);
      if (alasan) return await kirim(alasan);
    }
    throw e;
  }
}
