import { computed, onBeforeUnmount, ref, watch } from "vue";
import {
  penjadwalanPpicService,
  type KapasitasTanggalResult,
} from "@/services/ppic/penjadwalanPpicService";

export interface KapasitasParams {
  aktif: boolean;
  divisi: string;
  tanggal: string;
  qty: number;
  joKode: string;
  proNomor: string;
  soNomor?: string;
  mapNomor?: string;
  cab?: string;
}

export interface KapasitasAlertView {
  cls: string;
  text: string;
  catatan: string;
}

const jamText = (menit: number) =>
  `${Math.abs(Math.round(menit / 60)).toLocaleString("id-ID")} jam`;

export function useKapasitasTanggal(getParams: () => KapasitasParams) {
  const info = ref<KapasitasTanggalResult | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let seq = 0;

  const cek = () => {
    clearTimeout(timer);
    const mySeq = ++seq;
    const p = getParams();
    if (!p.aktif || p.divisi !== "4" || !p.tanggal) {
      info.value = null;
      return;
    }
    timer = setTimeout(async () => {
      try {
        const res = await penjadwalanPpicService.cekKapasitasTanggal({
          divisi: p.divisi,
          tanggal: p.tanggal,
          qty: p.qty,
          joKode: p.joKode,
          proNomor: p.proNomor,
          soNomor: p.soNomor,
          mapNomor: p.mapNomor,
          cab: p.cab,
        });
        if (mySeq === seq) info.value = res.data.data ?? null;
      } catch {
        // peringatan tidak boleh mengganggu pengisian form
        if (mySeq === seq) info.value = null;
      }
    }, 400);
  };

  watch(() => {
    const p = getParams();
    return [
      p.aktif,
      p.divisi,
      p.tanggal,
      p.qty,
      p.joKode,
      p.proNomor,
      p.soNomor,
      p.mapNomor,
      p.cab,
    ];
  }, cek);

  onBeforeUnmount(() => clearTimeout(timer));

  const alert = computed<KapasitasAlertView | null>(() => {
    const k = info.value;
    if (!k || k.status === "TIDAK_BERLAKU") return null;
    const per = k.periode?.nomor ?? "";
    const catatan =
      k.smvKosong && getParams().qty > 0
        ? "SMV jenis order ini belum ada atau jenis order belum dipilih, beban order ini belum terhitung."
        : "";
    switch (k.status) {
      case "PERIODE_TIDAK_ADA":
        return {
          cls: "kap-info",
          text: "Belum ada periode Komitmen Kirim yang Open untuk tanggal ini, kapasitas belum bisa dicek.",
          catatan: "",
        };
      case "KAPASITAS_BELUM_ADA":
        return {
          cls: "kap-info",
          text: `Kapasitas periode ${per} belum tersedia (master kapasitas belum diisi).`,
          catatan: "",
        };
      case "MELEBIHI":
        return {
          cls: "kap-err",
          text: `Kapasitas periode ${per} terlampaui: ${k.persenSesudah}% setelah order ini (sebelumnya ${k.persenSebelum}%), lewat ${jamText(k.sisaMenit ?? 0)}.`,
          catatan,
        };
      case "HAMPIR_PENUH":
        return {
          cls: "kap-warn",
          text: `Kapasitas periode ${per} hampir penuh: ${k.persenSesudah}% setelah order ini, sisa ${jamText(k.sisaMenit ?? 0)}.`,
          catatan,
        };
      default:
        return {
          cls: "kap-ok",
          text: `Kapasitas periode ${per} masih cukup: ${k.persenSesudah}% setelah order ini, sisa ${jamText(k.sisaMenit ?? 0)}.`,
          catatan,
        };
    }
  });

  return { info, alert };
}
