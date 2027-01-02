<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import {
  IconArrowBackUp,
  IconCash,
  IconCopy,
  IconLock,
  IconLockOpen,
  IconPrinter,
  IconRefresh,
} from "@tabler/icons-vue";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import * as formSvc from "@/services/spanduk/upahBoronganFormService";
import {
  JENIS_POTONGAN,
  LABEL_JENIS,
  adalahJenisPotongan,
} from "@/services/spanduk/upahBoronganFormService";
import type {
  AksiResult,
  BarisQuiring,
  DetailPeriode,
  JenisPotongan,
  PotonganPayload,
} from "@/services/spanduk/upahBoronganFormService";
import type {
  DivisiUpah,
  StatusPeriode,
} from "@/services/spanduk/upahBoronganService";
import { formatTanggal } from "@/utils/dateFormat";
import UpahBoronganCetakModal from "@/components/UpahBoronganCetakModal.vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();
const tabsStore = useTabsStore();

// Sama dengan BAGIAN_SUPERADMIN di backend (lhkCommon.js)
const BAGIAN_SUPERADMIN = ["EDP", "DIREKSI", "AUDIT"];
const HARI_MS = 86400000;
const MAKS_HARI_PERIODE = 31;

const isEditMode = computed(() => !!route.params.kode);
const idPeriode = computed(() => Number(route.params.kode) || 0);
const isSuperadmin = computed(() =>
  BAGIAN_SUPERADMIN.includes(
    (authStore.user?.bagian || "").toUpperCase().trim(),
  ),
);

// ── Model data ──
type IsianJenis = Record<JenisPotongan, string>;

interface PotonganBaris {
  nik: string;
  nama: string;
  bruto: number;
  nominal: IsianJenis;
  ket: IsianJenis;
}

interface FormState {
  header: {
    nomor: string;
    cabang: string;
    tglAwal: string;
    tglAkhir: string;
    keterangan: string;
  };
  potongan: PotonganBaris[];
}

type TabAktif = "gaji" | "potongan" | "harian" | "lhk";

interface Konfirmasi {
  judul: string;
  isi: string;
  tombol: string;
  jalankan: () => Promise<void>;
}

const kosongJenis = (): IsianJenis => ({
  BPJS: "",
  SALAH_TRANSFER: "",
  CASH: "",
  KAS: "",
  KAS_BS: "",
  KOPERASI: "",
  TABUNGAN: "",
  LAINNYA: "",
});

const defaultData = (): FormState => ({
  header: {
    nomor: "",
    cabang: "",
    tglAwal: "",
    tglAkhir: "",
    keterangan: "",
  },
  potongan: [],
});

const angka = (v: string | number): number => {
  const n = Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const round0 = (n: number) => Math.round(n);

// Data referensi dari server (bukan isian user)
const detail = ref<DetailPeriode | null>(null);
// Divisi periode baru (mode tambah); mode ubah memakai divisi periodenya
const divisiBaru = ref<DivisiUpah>("CETAK");
const DIVISI_OPSI: DivisiUpah[] = ["CETAK", "QUIRING", "JAHIT", "LIPAT"];
// Tampilan mengikuti data yang ditampilkan, bukan pilihan, supaya tidak
// tercampur saat pratinjau divisi lain masih dimuat
const quiring = computed(() => detail.value?.Divisi === "QUIRING");
const jahit = computed(() => detail.value?.Divisi === "JAHIT");
const lipat = computed(() => detail.value?.Divisi === "LIPAT");
// Jahit dan Lipat: upah per orang per pcs, tanpa pool
const perPcs = computed(() => jahit.value || lipat.value);
const labelTotal = computed(() =>
  quiring.value
    ? "Total meter jemur"
    : perPcs.value
      ? "Total pcs"
      : "Total meter",
);
const jumlahBarisLhk = computed(() => {
  const d = detail.value;
  if (!d) return 0;
  if (d.Divisi === "QUIRING") return d.BarisQuiring.length;
  if (d.Divisi === "JAHIT") return d.BarisJahit.length;
  if (d.Divisi === "LIPAT") return d.BarisLipat.length;
  return d.Baris.length;
});
// Sumber LHK menurut divisi: pilihan saat tambah, divisi periode saat ubah.
// Cetak hanya menarik LHK yang sudah disetujui; LHK Quiring dan Koli tidak
// punya status approval.
const divisiAktif = computed<DivisiUpah>(
  () => detail.value?.Divisi ?? divisiBaru.value,
);
const namaLhk = computed(
  () =>
    ({
      CETAK: "LHK Cetak",
      QUIRING: "LHK Quiring dan LHK Koli",
      JAHIT: "LHK Jahit",
      LIPAT: "LHK Lipat",
    })[divisiAktif.value],
);
const sumberLhk = computed(
  () =>
    ({
      CETAK: "LHK Cetak yang sudah disetujui",
      QUIRING: "LHK Quiring dan LHK Koli",
      JAHIT: "LHK Jahit",
      LIPAT: "LHK Lipat",
    })[divisiAktif.value],
);
const peringatan = ref<string[]>([]);
const tabAktif = ref<TabAktif>("gaji");
const sedangAksi = ref(false);
const konfirmasi = ref<Konfirmasi | null>(null);
const showSelesai = ref(false);
const sedangPratinjau = ref(false);
const pesanPratinjau = ref("");
const idBaru = ref(0);
const nomorBaru = ref("");

// Bentuk baku isian untuk mendeteksi perubahan yang belum disimpan
const tersimpanHeader = ref("");
const tersimpanPotongan = ref("");

const status = computed<StatusPeriode | null>(
  () => detail.value?.Status ?? null,
);
const bolehEditHeader = computed(
  () => !isEditMode.value || status.value === "DRAFT",
);
// Potongan diinput pada status POTONGAN (LHK sudah terkunci)
const bolehEditPotongan = computed(
  () => isEditMode.value && status.value === "POTONGAN",
);

const bangunHeader = (h: FormState["header"]) => ({
  tglAwal: h.tglAwal,
  tglAkhir: h.tglAkhir,
  keterangan: h.keterangan.trim(),
});

const bangunPotongan = (rows: PotonganBaris[]): PotonganPayload[] =>
  rows.flatMap((r) =>
    JENIS_POTONGAN.flatMap((j): PotonganPayload[] => {
      const n = angka(r.nominal[j]);
      return n > 0
        ? [{ nik: r.nik, jenis: j, nominal: n, keterangan: r.ket[j].trim() }]
        : [];
    }),
  );

const jsonHeader = (h: FormState["header"]) => JSON.stringify(bangunHeader(h));
const jsonPotongan = (rows: PotonganBaris[]) =>
  JSON.stringify(bangunPotongan(rows));

const susunPotongan = (d: DetailPeriode): PotonganBaris[] => {
  const peta = new Map(d.Potongan.map((p) => [`${p.Nik}|${p.Jenis}`, p]));
  return d.Orang.map((o) => {
    const nominal = kosongJenis();
    const ket = kosongJenis();
    for (const j of JENIS_POTONGAN) {
      const p = peta.get(`${o.Nik}|${j}`);
      if (p && adalahJenisPotongan(p.Jenis)) {
        nominal[j] = p.Nominal > 0 ? String(p.Nominal) : "";
        ket[j] = p.Keterangan ?? "";
      }
    }
    return { nik: o.Nik, nama: o.Nama, bruto: o.TotalBruto, nominal, ket };
  });
};

const tambahHari = (tgl: string, n: number): string => {
  const [y, m, d] = tgl.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const jumlahHari = (awal: string, akhir: string): number => {
  const [y1, m1, d1] = awal.split("-").map(Number);
  const [y2, m2, d2] = akhir.split("-").map(Number);
  return (
    Math.round(
      (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / HARI_MS,
    ) + 1
  );
};

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  canSave,
  executeSave,
  executeCancel,
  executeClose,
  fetchData,
  goBack,
} = useForm({
  menuId: "2003",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await formSvc.getById(idPeriode.value);
    detail.value = d;
    const state: FormState = {
      header: {
        nomor: d.Nomor,
        cabang: d.Cabang,
        tglAwal: d.TglAwal,
        tglAkhir: d.TglAkhir,
        keterangan: d.Keterangan ?? "",
      },
      potongan: susunPotongan(d),
    };
    tersimpanHeader.value = jsonHeader(state.header);
    tersimpanPotongan.value = jsonPotongan(state.potongan);
    return state;
  },
  submitApi: async (data: FormState): Promise<AksiResult> => {
    if (!isEditMode.value) {
      return formSvc.create({
        divisi: divisiBaru.value,
        ...bangunHeader(data.header),
      });
    }
    // Header dulu: mengubah tanggal menghitung ulang seluruh periode
    let hasil: AksiResult = {
      Id: idPeriode.value,
      Nomor: data.header.nomor,
      Peringatan: [],
    };
    if (headerBerubah.value) {
      hasil = await formSvc.update(idPeriode.value, bangunHeader(data.header));
    }
    if (potonganBerubah.value) {
      await formSvc.simpanPotongan(
        idPeriode.value,
        bangunPotongan(data.potongan),
      );
    }
    return hasil;
  },
  onSuccess: async (response: unknown) => {
    const res = response as AksiResult;
    peringatan.value = res.Peringatan ?? [];
    if (!isEditMode.value) {
      idBaru.value = res.Id;
      nomorBaru.value = res.Nomor;
      formData.value.header.nomor = res.Nomor;
      showSelesai.value = true;
      return;
    }
    toast.success("Periode berhasil disimpan.");
    await fetchData();
  },
  onFormReset: () => {
    detail.value = null;
    peringatan.value = [];
  },
});

// ── Perubahan yang belum disimpan ──
const headerBerubah = computed(
  () =>
    isEditMode.value &&
    jsonHeader(formData.value.header) !== tersimpanHeader.value,
);
const potonganBerubah = computed(
  () =>
    isEditMode.value &&
    jsonPotongan(formData.value.potongan) !== tersimpanPotongan.value,
);
const adaPerubahan = computed(
  () => headerBerubah.value || potonganBerubah.value,
);

const disabledSave = computed(
  () =>
    !canSave.value ||
    sedangAksi.value ||
    sedangPratinjau.value ||
    (!isEditMode.value && !detail.value) ||
    status.value === "FINAL" ||
    (isEditMode.value && !adaPerubahan.value),
);

// ── Angka turunan ──
const fmtRp = (v: number | null | undefined): string =>
  v === null || v === undefined
    ? "-"
    : round0(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });

const fmtDes = (v: number | null | undefined): string =>
  v === null || v === undefined
    ? "-"
    : v.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const fmtWaktu = (v: string | null | undefined): string =>
  v ? `${formatTanggal(v.slice(0, 10))} ${v.slice(11, 16)}` : "-";

const totalGaji = computed(() => {
  const o = detail.value?.Orang ?? [];
  const jumlah = (f: (x: (typeof o)[number]) => number) =>
    o.reduce((a, x) => a + f(x), 0);
  return {
    borong: jumlah((x) => x.UpahBorong + x.UpahSisa),
    subsidi: jumlah((x) => x.UpahSubsidi),
    bonus: jumlah((x) => x.Bonus),
    lembur: jumlah((x) => x.UpahLembur),
    makan: jumlah((x) => x.UangMakan),
    premi: jumlah((x) => x.Premi),
    bruto: jumlah((x) => x.TotalBruto),
    potongan: jumlah((x) => x.TotalPotongan),
    netto: jumlah((x) => x.Netto),
  };
});

const totalBaris = (r: PotonganBaris): number =>
  JENIS_POTONGAN.reduce((a, j) => a + angka(r.nominal[j]), 0);

const nettoBaris = (r: PotonganBaris): number => r.bruto - totalBaris(r);

const totalJenis = (j: JenisPotongan): number =>
  formData.value.potongan.reduce((a, r) => a + angka(r.nominal[j]), 0);

const totalSemuaPotongan = computed(() =>
  formData.value.potongan.reduce((a, r) => a + totalBaris(r), 0),
);

const barisNettoMinus = computed(() =>
  formData.value.potongan.filter((r) => nettoBaris(r) < 0),
);

const totalTotalMeterBaris = computed(
  () => detail.value?.Baris.reduce((a, b) => a + b.Meter, 0) ?? 0,
);
const totalNilaiBaris = computed(
  () => detail.value?.Baris.reduce((a, b) => a + b.Nilai, 0) ?? 0,
);

type KolomQuiring = "QtyOven" | "MJemuran" | "MPotong" | "QtyColly" | "Nilai";
const totalQuiring = (k: KolomQuiring): number =>
  detail.value?.BarisQuiring.reduce((a, b) => a + b[k], 0) ?? 0;

const totalJahit = (k: "Qty" | "Nilai"): number =>
  detail.value?.BarisJahit.reduce((a, b) => a + b[k], 0) ?? 0;

const totalLipat = (k: "Qty" | "Nilai"): number =>
  detail.value?.BarisLipat.reduce((a, b) => a + b[k], 0) ?? 0;

const rincianNilai = (b: BarisQuiring): string =>
  `Oven ${fmtRp(b.NilaiOven)} + jemuran ${fmtRp(b.NilaiJemuran)} + potong ` +
  `${fmtRp(b.NilaiPotong)} + colly ${fmtRp(b.NilaiColly)}`;

const adaPeringatanCatatan = computed(
  () => (detail.value?.Orang ?? []).filter((o) => o.Catatan).length,
);

// ── Pratinjau (mode tambah): LHK ditarik dan dihitung otomatis ──
let tundaPratinjau: ReturnType<typeof setTimeout> | null = null;
let urutanPratinjau = 0;

const kosongkanPratinjau = () => {
  detail.value = null;
  peringatan.value = [];
  formData.value.potongan = [];
};

const jalankanPratinjau = async () => {
  const urutan = ++urutanPratinjau;
  const h = formData.value.header;
  try {
    const res = await formSvc.pratinjau({
      divisi: divisiBaru.value,
      tglAwal: h.tglAwal,
      tglAkhir: h.tglAkhir,
    });
    if (urutan !== urutanPratinjau) {
      return;
    }
    pesanPratinjau.value = res.Pesan ?? "";
    peringatan.value = res.Peringatan;
    detail.value = res.Detail;
    formData.value.potongan = res.Detail ? susunPotongan(res.Detail) : [];
    if (res.Detail) {
      formData.value.header.cabang = res.Detail.Cabang;
    }
  } catch (e) {
    if (urutan !== urutanPratinjau) {
      return;
    }
    kosongkanPratinjau();
    console.error("Pratinjau upah borongan gagal:", e);
    pesanPratinjau.value = formSvc.pesanError(e, "Gagal menghitung pratinjau.");
  } finally {
    if (urutan === urutanPratinjau) {
      sedangPratinjau.value = false;
    }
  }
};

watch(
  () => [
    divisiBaru.value,
    formData.value.header.tglAwal,
    formData.value.header.tglAkhir,
  ],
  () => {
    if (isEditMode.value) {
      return;
    }
    if (tundaPratinjau) {
      clearTimeout(tundaPratinjau);
      tundaPratinjau = null;
    }
    urutanPratinjau++;
    kosongkanPratinjau();
    pesanPratinjau.value = "";
    sedangPratinjau.value = false;

    const { tglAwal, tglAkhir } = formData.value.header;
    if (!tglAwal || !tglAkhir) {
      return;
    }
    if (tglAwal > tglAkhir) {
      pesanPratinjau.value =
        "Tanggal awal tidak boleh lebih besar dari tanggal akhir.";
      return;
    }
    if (jumlahHari(tglAwal, tglAkhir) > MAKS_HARI_PERIODE) {
      pesanPratinjau.value = `Periode maksimal ${MAKS_HARI_PERIODE} hari.`;
      return;
    }
    sedangPratinjau.value = true;
    tundaPratinjau = setTimeout(() => {
      void jalankanPratinjau();
    }, 400);
  },
);

onBeforeUnmount(() => {
  if (tundaPratinjau) {
    clearTimeout(tundaPratinjau);
  }
  urutanPratinjau++;
});

// ── Input tanggal (mode tambah) ──
const onTglAwal = () => {
  const h = formData.value.header;
  if (h.tglAwal && !h.tglAkhir) {
    h.tglAkhir = tambahHari(h.tglAwal, 6);
  }
};

// ── Fokus dan Enter di grid potongan ──
const inputRefs = ref<Record<string, HTMLInputElement>>({});

const simpanRef = (el: unknown, kunci: string) => {
  if (el instanceof HTMLInputElement) {
    inputRefs.value[kunci] = el;
  }
};

const pindahBawah = async (i: number, j: JenisPotongan) => {
  await nextTick();
  const el = inputRefs.value[`${i + 1}|${j}`];
  if (el) {
    el.focus();
    el.select();
  }
};

// ── Validasi sebelum konfirmasi simpan ──
const validateSave = () => {
  const h = formData.value.header;
  if (!isEditMode.value || headerBerubah.value) {
    if (!h.tglAwal || !h.tglAkhir) {
      toast.warning("Tanggal awal dan akhir wajib diisi.");
      return;
    }
    if (h.tglAwal > h.tglAkhir) {
      toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
      return;
    }
    if (jumlahHari(h.tglAwal, h.tglAkhir) > MAKS_HARI_PERIODE) {
      toast.warning(`Periode maksimal ${MAKS_HARI_PERIODE} hari.`);
      return;
    }
  }
  if (!isEditMode.value && !detail.value) {
    toast.warning(
      pesanPratinjau.value || "Belum ada hasil hitung untuk disimpan.",
    );
    return;
  }
  if (isEditMode.value && !adaPerubahan.value) {
    toast.info("Tidak ada perubahan untuk disimpan.");
    return;
  }
  for (const r of formData.value.potongan) {
    for (const j of JENIS_POTONGAN) {
      if (angka(r.nominal[j]) < 0) {
        toast.warning(
          `${r.nama}: potongan ${LABEL_JENIS[j]} tidak boleh negatif.`,
        );
        return;
      }
    }
  }
  showSaveDialog.value = true;
};

// ── Aksi periode (hitung ulang, status, salin potongan) ──
const showKonfirmasi = computed({
  get: () => konfirmasi.value !== null,
  set: (v: boolean) => {
    if (!v) {
      konfirmasi.value = null;
    }
  },
});

const eksekusiKonfirmasi = async () => {
  const k = konfirmasi.value;
  if (!k || sedangAksi.value) {
    return;
  }
  sedangAksi.value = true;
  try {
    await k.jalankan();
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Aksi gagal dijalankan."));
  } finally {
    sedangAksi.value = false;
    konfirmasi.value = null;
  }
};

const tanyaHitungUlang = () => {
  konfirmasi.value = {
    judul: "Hitung ulang periode",
    isi:
      status.value === "DRAFT"
        ? `${namaLhk.value} ditarik ulang dan tarif disegarkan dari master. Orang yang tidak lagi terhitung ikut dilepas beserta potongannya.`
        : "Perhitungan diulang dari LHK dan tarif yang sudah terkunci. Potongan tidak berubah.",
    tombol: "Ya, Hitung Ulang",
    jalankan: async () => {
      const r = await formSvc.hitungUlang(idPeriode.value);
      peringatan.value = r.Peringatan ?? [];
      toast.success("Periode berhasil dihitung ulang.");
      await fetchData();
    },
  };
};

const ubahStatus = (tujuan: StatusPeriode) => async () => {
  await formSvc.ubahStatus(idPeriode.value, tujuan);
  peringatan.value = [];
  toast.success(`Status periode menjadi ${tujuan}.`);
  await fetchData();
};

const tanyaStatus = (
  tujuan: StatusPeriode,
  judul: string,
  isi: string,
  tombol: string,
) => {
  konfirmasi.value = { judul, isi, tombol, jalankan: ubahStatus(tujuan) };
};

const tanyaKePotongan = () =>
  tanyaStatus(
    "POTONGAN",
    "Lanjut ke Potongan",
    `Hasil hitung dicek ulang terhadap data sumber. ${namaLhk.value} dalam periode ini akan terkunci (tidak bisa diubah atau dihapus) sampai periode dikembalikan ke DRAFT.`,
    "Ya, Kunci LHK",
  );
const tanyaFinal = () =>
  tanyaStatus(
    "FINAL",
    "Finalisasi periode",
    "Periode dikunci penuh: hasil hitung dan potongan tidak bisa diubah lagi. Hasil dicek ulang terhadap data sumber sebelum dikunci.",
    "Ya, Finalkan",
  );
const tanyaKeDraft = () =>
  tanyaStatus(
    "DRAFT",
    "Kembalikan ke Draft",
    "Kunci LHK dibuka dan periode bisa dihitung ulang. Potongan yang sudah diinput tetap tersimpan.",
    "Ya, Kembalikan",
  );
const tanyaBukaFinal = () =>
  tanyaStatus(
    "POTONGAN",
    "Buka periode FINAL",
    "Periode kembali ke status POTONGAN. Hanya superadmin yang diizinkan.",
    "Ya, Buka",
  );

const tanyaSalin = () => {
  konfirmasi.value = {
    judul: "Salin potongan periode sebelumnya",
    isi: "Potongan dari periode sebelumnya (divisi dan cabang sama) disalin untuk orang yang ada di periode ini. Potongan yang sudah terisi tidak ditimpa.",
    tombol: "Ya, Salin",
    jalankan: async () => {
      const r = await formSvc.salinPotongan(idPeriode.value);
      toast.success(
        `${r.JumlahDisalin} potongan disalin dari ${r.Sumber}` +
          (r.JumlahDilewati > 0 ? `, ${r.JumlahDilewati} dilewati.` : "."),
      );
      await fetchData();
    },
  };
};

// Aksi hanya boleh saat tidak ada isian yang belum disimpan
const aksiTerkunci = computed(
  () => adaPerubahan.value || sedangAksi.value || isSaving.value,
);

// ── Cetak (laporan, rekap, slip) ──
const showCetak = ref(false);

// ── Setelah tambah periode ──
const bukaPeriode = async () => {
  const pathSekarang = route.path;
  showSelesai.value = false;
  await router.push({
    name: "UpahBoronganEdit",
    params: { kode: String(idBaru.value) },
  });
  tabsStore.closeTab(pathSekarang);
};

const tutupSetelahTambah = () => {
  showSelesai.value = false;
  goBack();
};
</script>

<template>
  <BaseForm
    :title="
      isEditMode
        ? `Upah Borongan ${formData.header.nomor}`
        : 'Tambah Upah Borongan'
    "
    menu-id="2003"
    :icon="IconCash"
    :is-loading="isLoading"
    :is-saving="isSaving"
    :disabled-save="disabledSave"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #dialog-warning>
      <div v-if="headerBerubah" class="warn">
        Tanggal atau keterangan berubah: seluruh periode dihitung ulang dari
        LHK.
      </div>
      <div v-if="barisNettoMinus.length > 0" class="warn">
        Netto minus (potongan lebih besar dari upah):
        {{ barisNettoMinus.map((r) => r.nama).join(", ") }}.
      </div>
    </template>

    <!-- ══ KOLOM KIRI ══ -->
    <template #left-column>
      <div class="ub-left">
        <div class="fr">
          <label class="lbl">Nomor</label>
          <input
            :value="formData.header.nomor"
            readonly
            class="inp ro grow"
            placeholder="Otomatis"
          />
        </div>

        <div class="fr">
          <label class="lbl">Divisi</label>
          <select v-if="!isEditMode" v-model="divisiBaru" class="inp grow">
            <option v-for="d in DIVISI_OPSI" :key="d" :value="d">
              {{ d }}
            </option>
          </select>
          <input
            v-else
            :value="detail?.Divisi ?? ''"
            readonly
            class="inp ro grow"
          />
        </div>

        <div class="fr">
          <label class="lbl">Cabang</label>
          <input
            :value="formData.header.cabang"
            readonly
            class="inp ro grow"
            placeholder="Otomatis"
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">Tgl. Awal</label>
          <input
            v-model="formData.header.tglAwal"
            type="date"
            :readonly="!bolehEditHeader"
            class="inp w-130"
            :class="{ ro: !bolehEditHeader }"
            @change="onTglAwal"
          />
        </div>

        <div class="fr">
          <label class="lbl">Tgl. Akhir</label>
          <input
            v-model="formData.header.tglAkhir"
            type="date"
            :readonly="!bolehEditHeader"
            class="inp w-130"
            :class="{ ro: !bolehEditHeader }"
          />
        </div>

        <div class="fr">
          <label class="lbl">Keterangan</label>
          <input
            v-model="formData.header.keterangan"
            :readonly="!bolehEditHeader"
            class="inp grow"
            :class="bolehEditHeader ? 'bg-yellow-light' : 'ro'"
            maxlength="200"
          />
        </div>

        <div v-if="!isEditMode" class="info">
          Setelah tanggal awal dan akhir terisi, {{ sumberLhk }} ditarik dan
          upah dihitung otomatis dengan tarif berlaku pada tanggal awal.
          Hasilnya adalah pratinjau; periode baru dibuat setelah Simpan.
        </div>

        <template v-if="detail">
          <div class="sep" />
          <div v-if="isEditMode" class="fr">
            <label class="lbl">Status</label>
            <span class="badge" :class="`st-${detail.Status.toLowerCase()}`">
              {{ detail.Status }}
            </span>
          </div>

          <div class="kpi">
            <div class="kpi-col">
              <div class="kpi-h">Orang</div>
              <div class="kpi-v">{{ detail.Orang.length }}</div>
            </div>
            <div class="kpi-col">
              <div class="kpi-h">LHK</div>
              <div class="kpi-v">{{ detail.Lhk.length }}</div>
            </div>
            <div class="kpi-col">
              <div class="kpi-h">Hari</div>
              <div class="kpi-v">{{ detail.HariKerja ?? "-" }}</div>
            </div>
          </div>

          <div class="ringkas">
            <div class="rg">
              <span>{{ labelTotal }}</span
              ><b>{{ fmtDes(detail.TotalMeter) }}</b>
            </div>
            <div v-if="!quiring && !perPcs" class="rg">
              <span>Pool bonus</span><b>{{ fmtRp(detail.BonusPool) }}</b>
            </div>
            <div class="rg">
              <span>Total bruto</span><b>{{ fmtRp(detail.TotalBruto) }}</b>
            </div>
            <div class="rg">
              <span>Total potongan</span
              ><b>{{ fmtRp(detail.TotalPotongan) }}</b>
            </div>
            <div class="rg rg-netto">
              <span>Total netto</span><b>{{ fmtRp(detail.TotalNetto) }}</b>
            </div>
          </div>
        </template>

        <template v-if="isEditMode && detail">
          <div class="sep" />
          <div class="grp-title">Aksi periode</div>

          <div v-if="adaPerubahan" class="info">
            Ada isian yang belum disimpan. Simpan dulu sebelum menjalankan aksi.
          </div>

          <button
            v-if="detail.Status !== 'FINAL'"
            type="button"
            class="btn-aksi"
            :disabled="aksiTerkunci"
            title="Hitung ulang dari data sumber"
            @click="tanyaHitungUlang"
          >
            <IconRefresh :size="12" />
            <span>Hitung ulang</span>
          </button>

          <button
            v-if="detail.Status === 'DRAFT'"
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="tanyaKePotongan"
          >
            <IconLock :size="12" />
            <span>Lanjut ke Potongan (kunci LHK)</span>
          </button>

          <template v-if="detail.Status === 'POTONGAN'">
            <button
              type="button"
              class="btn-aksi"
              :disabled="aksiTerkunci"
              @click="tanyaSalin"
            >
              <IconCopy :size="12" />
              <span>Salin potongan periode lalu</span>
            </button>
            <button
              type="button"
              class="btn-aksi btn-utama"
              :disabled="aksiTerkunci"
              @click="tanyaFinal"
            >
              <IconLock :size="12" />
              <span>Finalisasi</span>
            </button>
            <button
              type="button"
              class="btn-aksi btn-peringatan"
              :disabled="aksiTerkunci"
              @click="tanyaKeDraft"
            >
              <IconArrowBackUp :size="12" />
              <span>Kembalikan ke Draft</span>
            </button>
          </template>

          <button
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="showCetak = true"
          >
            <IconPrinter :size="12" />
            <span>Cetak</span>
          </button>

          <button
            v-if="detail.Status === 'FINAL' && isSuperadmin"
            type="button"
            class="btn-aksi btn-peringatan"
            :disabled="aksiTerkunci"
            @click="tanyaBukaFinal"
          >
            <IconLockOpen :size="12" />
            <span>Buka FINAL (superadmin)</span>
          </button>
          <div v-if="detail.Status === 'FINAL' && !isSuperadmin" class="info">
            Periode FINAL terkunci. Membukanya hanya bisa oleh superadmin.
          </div>

          <div class="sep" />
          <div class="grp-title">Riwayat</div>
          <div class="riwayat">
            <div>
              Dibuat: {{ detail.UserCreate ?? "-" }}
              {{ fmtWaktu(detail.DateCreate) }}
            </div>
            <div>
              Dihitung: {{ detail.DihitungUser ?? "-" }}
              {{ fmtWaktu(detail.DihitungDate) }}
            </div>
            <div v-if="detail.PotonganDate">
              Potongan: {{ detail.PotonganUser }}
              {{ fmtWaktu(detail.PotonganDate) }}
            </div>
            <div v-if="detail.FinalDate">
              Final: {{ detail.FinalUser }} {{ fmtWaktu(detail.FinalDate) }}
            </div>
          </div>
        </template>

        <template v-if="detail">
          <template v-if="peringatan.length > 0">
            <div class="sep" />
            <div class="grp-title">
              Peringatan hitung ({{ peringatan.length }})
            </div>
            <div class="warn-list">
              <div v-for="(p, i) in peringatan" :key="i" class="warn-item">
                {{ p }}
              </div>
            </div>
          </template>
          <div v-else-if="isEditMode && adaPeringatanCatatan > 0" class="info">
            {{ adaPeringatanCatatan }} orang punya catatan (lihat kolom
            Catatan). Peringatan lengkap muncul setiap kali periode dihitung
            ulang.
          </div>
        </template>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="ub-right">
        <v-skeleton-loader v-if="sedangPratinjau" type="table" />
        <div v-else-if="!detail" class="kosong-besar">
          {{
            pesanPratinjau ||
            `Isi tanggal awal dan akhir periode. ${namaLhk} ditarik dan upah dihitung otomatis di sini sebelum disimpan.`
          }}
        </div>

        <template v-else>
          <div class="tabs">
            <button
              type="button"
              class="tab"
              :class="{ aktif: tabAktif === 'gaji' }"
              @click="tabAktif = 'gaji'"
            >
              Upah per orang ({{ detail.Orang.length }})
            </button>
            <button
              type="button"
              class="tab"
              :class="{ aktif: tabAktif === 'potongan' }"
              @click="tabAktif = 'potongan'"
            >
              Potongan
              <span
                v-if="potonganBerubah"
                class="tab-dot"
                title="Belum disimpan"
                >*</span
              >
            </button>
            <button
              type="button"
              class="tab"
              :class="{ aktif: tabAktif === 'harian' }"
              @click="tabAktif = 'harian'"
            >
              Hitungan harian
            </button>
            <button
              type="button"
              class="tab"
              :class="{ aktif: tabAktif === 'lhk' }"
              @click="tabAktif = 'lhk'"
            >
              Rincian LHK ({{ jumlahBarisLhk }})
            </button>
          </div>

          <!-- Upah per orang -->
          <div v-show="tabAktif === 'gaji'" class="tbl-wrap">
            <table class="gt gt-gaji">
              <thead>
                <tr>
                  <th class="c-nama">Nama</th>
                  <th class="c-sm">Status</th>
                  <th class="c-sm">Hadir</th>
                  <th class="c-num">Upah borong</th>
                  <th class="c-num">Subsidi</th>
                  <th class="c-num">Bonus</th>
                  <th class="c-num">Lembur</th>
                  <th class="c-num">U. makan</th>
                  <th class="c-num">Premi</th>
                  <th class="c-num">Bruto</th>
                  <th class="c-num">Potongan</th>
                  <th class="c-num">Netto</th>
                  <th class="c-cat">Catatan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detail.Orang.length === 0">
                  <td colspan="13" class="kosong">
                    Belum ada orang terhitung.
                  </td>
                </tr>
                <tr v-for="o in detail.Orang" :key="o.Nik">
                  <td class="c-nama" :title="`${o.Nama} (${o.Nik})`">
                    {{ o.Nama }} <span class="nik">{{ o.Nik }}</span>
                  </td>
                  <td class="tc">
                    <span v-if="o.StatusKaryawan !== 'LAMA'" class="tag-baru">
                      {{ o.StatusKaryawan }}
                      {{ Math.round(o.FaktorBorong * 100) }}%
                    </span>
                    <span v-else>LAMA</span>
                  </td>
                  <td class="tc">{{ o.HariHadir }}</td>
                  <td class="tr">{{ fmtRp(o.UpahBorong + o.UpahSisa) }}</td>
                  <td class="tr">{{ fmtRp(o.UpahSubsidi) }}</td>
                  <td class="tr">{{ fmtRp(o.Bonus) }}</td>
                  <td
                    class="tr"
                    :title="`${o.LemburJamBiasa} jam biasa, ${o.LemburJamLibur} jam libur`"
                  >
                    {{ fmtRp(o.UpahLembur) }}
                  </td>
                  <td class="tr" :title="`${o.HariUangMakan} hari`">
                    {{ fmtRp(o.UangMakan) }}
                  </td>
                  <td class="tr" :class="{ redup: !o.PremiBerhak }">
                    {{ fmtRp(o.Premi) }}
                  </td>
                  <td class="tr fw">{{ fmtRp(o.TotalBruto) }}</td>
                  <td class="tr">{{ fmtRp(o.TotalPotongan) }}</td>
                  <td class="tr fw" :class="{ neg: o.Netto < 0 }">
                    {{ fmtRp(o.Netto) }}
                  </td>
                  <td class="c-cat" :title="o.Catatan ?? ''">
                    {{ o.Catatan }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="detail.Orang.length > 0">
                <tr>
                  <td colspan="3" class="fw">Total</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.borong) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.subsidi) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.bonus) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.lembur) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.makan) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.premi) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.bruto) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.potongan) }}</td>
                  <td class="tr fw">{{ fmtRp(totalGaji.netto) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Potongan -->
          <div v-show="tabAktif === 'potongan'" class="tbl-wrap">
            <div v-if="!bolehEditPotongan" class="info info-atas">
              <template v-if="detail.Status === 'DRAFT'">
                Potongan diinput setelah periode dikunci ke status POTONGAN.
              </template>
              <template v-else> Periode FINAL: potongan terkunci. </template>
            </div>
            <table class="gt gt-pot">
              <thead>
                <tr>
                  <th class="c-nama">Nama</th>
                  <th class="c-num">Bruto</th>
                  <th v-for="j in JENIS_POTONGAN" :key="j" class="c-in">
                    {{ LABEL_JENIS[j] }}
                  </th>
                  <th class="c-ket">Ket. Lainnya</th>
                  <th class="c-num">Total potongan</th>
                  <th class="c-num">Netto</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="formData.potongan.length === 0">
                  <td :colspan="JENIS_POTONGAN.length + 5" class="kosong">
                    Belum ada orang terhitung.
                  </td>
                </tr>
                <tr v-for="(r, i) in formData.potongan" :key="r.nik">
                  <td class="c-nama" :title="`${r.nama} (${r.nik})`">
                    {{ r.nama }} <span class="nik">{{ r.nik }}</span>
                  </td>
                  <td class="tr">{{ fmtRp(r.bruto) }}</td>
                  <td v-for="j in JENIS_POTONGAN" :key="j" class="p0">
                    <input
                      v-model="r.nominal[j]"
                      class="ci tr"
                      :class="{ 'bg-yellow-light': bolehEditPotongan }"
                      inputmode="numeric"
                      autocomplete="off"
                      :readonly="!bolehEditPotongan"
                      :ref="(el) => simpanRef(el, `${i}|${j}`)"
                      @keydown.enter.prevent="pindahBawah(i, j)"
                      @focus="($event.target as HTMLInputElement).select()"
                    />
                  </td>
                  <td class="p0">
                    <input
                      v-model="r.ket.LAINNYA"
                      class="ci"
                      :class="{ 'bg-yellow-light': bolehEditPotongan }"
                      maxlength="100"
                      autocomplete="off"
                      :readonly="!bolehEditPotongan"
                    />
                  </td>
                  <td class="tr fw">{{ fmtRp(totalBaris(r)) }}</td>
                  <td class="tr fw" :class="{ neg: nettoBaris(r) < 0 }">
                    {{ fmtRp(nettoBaris(r)) }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="formData.potongan.length > 0">
                <tr>
                  <td class="fw">Total</td>
                  <td></td>
                  <td v-for="j in JENIS_POTONGAN" :key="j" class="tr fw">
                    {{ fmtRp(totalJenis(j)) }}
                  </td>
                  <td></td>
                  <td class="tr fw">{{ fmtRp(totalSemuaPotongan) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Hitungan harian -->
          <div v-show="tabAktif === 'harian'" class="tbl-wrap">
            <table class="gt gt-hari">
              <thead>
                <tr>
                  <th class="c-sm">Tanggal</th>
                  <th class="c-sm">Libur</th>
                  <th class="c-num">
                    {{ quiring ? "Meter jemur" : perPcs ? "Pcs" : "Meter" }}
                  </th>
                  <th class="c-sm">Pengali</th>
                  <th class="c-num">{{ perPcs ? "Total upah" : "Pool" }}</th>
                  <th class="c-sm">Hadir</th>
                  <th class="c-num">Per orang</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detail.Hari.length === 0">
                  <td colspan="7" class="kosong">Belum ada hitungan harian.</td>
                </tr>
                <tr v-for="h in detail.Hari" :key="h.Tanggal">
                  <td class="tc">{{ formatTanggal(h.Tanggal) }}</td>
                  <td class="tc">{{ h.Libur ? "Ya" : "" }}</td>
                  <td class="tr">{{ fmtDes(h.TotalMeter) }}</td>
                  <td class="tc">{{ h.Pengali }}</td>
                  <td class="tr">{{ fmtRp(h.Pool) }}</td>
                  <td
                    class="tc"
                    :class="{ neg: h.Pool > 0 && h.JmlHadir === 0 }"
                  >
                    {{ h.JmlHadir }}
                  </td>
                  <td class="tr">{{ fmtRp(h.PerOrang) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Rincian LHK -->
          <div
            v-if="!quiring && !perPcs"
            v-show="tabAktif === 'lhk'"
            class="tbl-wrap"
          >
            <table class="gt gt-lhk">
              <thead>
                <tr>
                  <th class="c-sm">Tanggal</th>
                  <th class="c-lhk">LHK</th>
                  <th class="c-lhk">SPK / MAP</th>
                  <th class="c-num">Qty cetak</th>
                  <th class="c-num">Panjang</th>
                  <th class="c-sm">Lebar</th>
                  <th class="c-sm">Plangkan</th>
                  <th class="c-num">Meter</th>
                  <th class="c-num">Tarif</th>
                  <th class="c-sm">Pendek</th>
                  <th class="c-num">Nilai</th>
                  <th class="c-cat">Catatan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detail.Baris.length === 0">
                  <td colspan="12" class="kosong">Belum ada rincian LHK.</td>
                </tr>
                <tr
                  v-for="(b, i) in detail.Baris"
                  :key="`${b.Lhk}|${b.Spk}|${i}`"
                  :class="{ 'baris-masalah': b.Catatan }"
                >
                  <td class="tc">{{ formatTanggal(b.Tanggal) }}</td>
                  <td>{{ b.Lhk }}</td>
                  <td>{{ b.Spk }}</td>
                  <td class="tr">{{ fmtDes(b.QtyCetak) }}</td>
                  <td class="tr">{{ fmtDes(b.Panjang) }}</td>
                  <td class="tc" :title="`kelas tarif ${b.KelasLebar ?? '-'}`">
                    {{ fmtDes(b.Lebar) }}
                  </td>
                  <td class="tc">{{ b.Plangkan }}</td>
                  <td class="tr">{{ fmtDes(b.Meter) }}</td>
                  <td class="tr" :title="`tarif dasar ${fmtRp(b.TarifDasar)}`">
                    {{ fmtDes(b.Tarif) }}
                  </td>
                  <td class="tc">{{ b.Pendek ? "x1,25" : "" }}</td>
                  <td class="tr">{{ fmtRp(b.Nilai) }}</td>
                  <td class="c-cat" :title="b.Catatan ?? ''">
                    {{ b.Catatan }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="detail.Baris.length > 0">
                <tr>
                  <td colspan="7" class="fw">Total</td>
                  <td class="tr fw">{{ fmtDes(totalTotalMeterBaris) }}</td>
                  <td colspan="2"></td>
                  <td class="tr fw">{{ fmtRp(totalNilaiBaris) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Rincian LHK Quiring -->
          <div v-else-if="quiring" v-show="tabAktif === 'lhk'" class="tbl-wrap">
            <table class="gt gt-lhk">
              <thead>
                <tr>
                  <th class="c-sm">Tanggal</th>
                  <th class="c-lhk">SPK</th>
                  <th class="c-lhk">LHK Quiring</th>
                  <th class="c-lhk">LHK Koli</th>
                  <th class="c-num">Oven (pcs)</th>
                  <th class="c-num">Jemuran (m)</th>
                  <th class="c-num">Potong (m)</th>
                  <th class="c-num">Colly (pcs)</th>
                  <th class="c-num">Nilai</th>
                  <th class="c-cat">Catatan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detail.BarisQuiring.length === 0">
                  <td colspan="10" class="kosong">Belum ada rincian LHK.</td>
                </tr>
                <tr
                  v-for="(b, i) in detail.BarisQuiring"
                  :key="`${b.Tanggal}|${b.Spk}|${i}`"
                  :class="{ 'baris-masalah': b.Catatan }"
                >
                  <td class="tc">{{ formatTanggal(b.Tanggal) }}</td>
                  <td>{{ b.Spk }}</td>
                  <td>{{ b.LhkQuiring }}</td>
                  <td>{{ b.LhkKoli }}</td>
                  <td class="tr">{{ fmtDes(b.QtyOven) }}</td>
                  <td class="tr">{{ fmtDes(b.MJemuran) }}</td>
                  <td class="tr">{{ fmtDes(b.MPotong) }}</td>
                  <td class="tr">{{ fmtDes(b.QtyColly) }}</td>
                  <td class="tr" :title="rincianNilai(b)">
                    {{ fmtRp(b.Nilai) }}
                  </td>
                  <td class="c-cat" :title="b.Catatan ?? ''">
                    {{ b.Catatan }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="detail.BarisQuiring.length > 0">
                <tr>
                  <td colspan="4" class="fw">Total</td>
                  <td class="tr fw">{{ fmtDes(totalQuiring("QtyOven")) }}</td>
                  <td class="tr fw">{{ fmtDes(totalQuiring("MJemuran")) }}</td>
                  <td class="tr fw">{{ fmtDes(totalQuiring("MPotong")) }}</td>
                  <td class="tr fw">{{ fmtDes(totalQuiring("QtyColly")) }}</td>
                  <td class="tr fw">{{ fmtRp(totalQuiring("Nilai")) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Rincian LHK Jahit -->
          <div v-else-if="jahit" v-show="tabAktif === 'lhk'" class="tbl-wrap">
            <table class="gt gt-lhk">
              <thead>
                <tr>
                  <th class="c-sm">Tanggal</th>
                  <th class="c-nama">Nama</th>
                  <th class="c-lhk">SPK</th>
                  <th class="c-num">Pcs</th>
                  <th class="c-num">Panjang (m)</th>
                  <th class="c-num">Tambah (m)</th>
                  <th class="c-num">Tali</th>
                  <th class="c-num">Pokok</th>
                  <th class="c-num">Tambahan</th>
                  <th class="c-num">Tali (Rp)</th>
                  <th class="c-sm">Faktor</th>
                  <th class="c-num">Tarif/pcs</th>
                  <th class="c-num">Nilai</th>
                  <th class="c-cat">Catatan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detail.BarisJahit.length === 0">
                  <td colspan="14" class="kosong">Belum ada rincian LHK.</td>
                </tr>
                <tr
                  v-for="(b, i) in detail.BarisJahit"
                  :key="`${b.Tanggal}|${b.Spk}|${b.Nik}|${i}`"
                  :class="{ 'baris-masalah': b.Catatan }"
                >
                  <td class="tc">{{ formatTanggal(b.Tanggal) }}</td>
                  <td>{{ b.Nama }}</td>
                  <td>{{ b.Spk }}</td>
                  <td class="tr">{{ fmtDes(b.Qty) }}</td>
                  <td class="tr">{{ fmtDes(b.Panjang) }}</td>
                  <td class="tr">{{ fmtDes(b.TambahM) }}</td>
                  <td class="tr">{{ fmtDes(b.TambahTali) }}</td>
                  <td class="tr">{{ fmtDes(b.TarifPokok) }}</td>
                  <td class="tr">{{ fmtDes(b.TarifTambah) }}</td>
                  <td class="tr">{{ fmtDes(b.TarifTali) }}</td>
                  <td class="tc">{{ b.Faktor }}</td>
                  <td class="tr">{{ fmtDes(b.Tarif) }}</td>
                  <td class="tr">{{ fmtRp(b.Nilai) }}</td>
                  <td class="c-cat" :title="b.Catatan ?? ''">
                    {{ b.Catatan }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="detail.BarisJahit.length > 0">
                <tr>
                  <td colspan="3" class="fw">Total</td>
                  <td class="tr fw">{{ fmtDes(totalJahit("Qty")) }}</td>
                  <td colspan="8"></td>
                  <td class="tr fw">{{ fmtRp(totalJahit("Nilai")) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Rincian LHK Lipat -->
          <div v-else v-show="tabAktif === 'lhk'" class="tbl-wrap">
            <table class="gt gt-lhk">
              <thead>
                <tr>
                  <th class="c-sm">Tanggal</th>
                  <th class="c-nama">Nama</th>
                  <th class="c-lhk">SPK / MAP</th>
                  <th class="c-num">Pcs</th>
                  <th class="c-num">Panjang (m)</th>
                  <th class="c-num">Mata ayam</th>
                  <th class="c-num">Tarif lipat</th>
                  <th class="c-num">Tarif plong</th>
                  <th class="c-sm">Faktor</th>
                  <th class="c-num">Tarif/pcs</th>
                  <th class="c-num">Nilai</th>
                  <th class="c-cat">Catatan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="detail.BarisLipat.length === 0">
                  <td colspan="12" class="kosong">Belum ada rincian LHK.</td>
                </tr>
                <tr
                  v-for="(b, i) in detail.BarisLipat"
                  :key="`${b.Tanggal}|${b.Spk}|${b.Nik}|${i}`"
                  :class="{ 'baris-masalah': b.Catatan }"
                >
                  <td class="tc">{{ formatTanggal(b.Tanggal) }}</td>
                  <td>{{ b.Nama }}</td>
                  <td>{{ b.Spk }}</td>
                  <td class="tr">{{ fmtDes(b.Qty) }}</td>
                  <td class="tr">{{ fmtDes(b.Panjang) }}</td>
                  <td class="tr">{{ fmtDes(b.MataAyam) }}</td>
                  <td class="tr">{{ fmtDes(b.TarifLipat) }}</td>
                  <td class="tr">{{ fmtDes(b.TarifPlong) }}</td>
                  <td class="tc">{{ b.Faktor }}</td>
                  <td class="tr">{{ fmtDes(b.Tarif) }}</td>
                  <td class="tr">{{ fmtRp(b.Nilai) }}</td>
                  <td class="c-cat" :title="b.Catatan ?? ''">
                    {{ b.Catatan }}
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="detail.BarisLipat.length > 0">
                <tr>
                  <td colspan="3" class="fw">Total</td>
                  <td class="tr fw">{{ fmtDes(totalLipat("Qty")) }}</td>
                  <td colspan="6"></td>
                  <td class="tr fw">{{ fmtRp(totalLipat("Nilai")) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </template>
      </div>

      <!-- Konfirmasi aksi -->
      <v-dialog v-model="showKonfirmasi" max-width="440px" persistent>
        <v-card v-if="konfirmasi" class="rounded-lg">
          <v-card-title class="text-h6 pa-4">{{
            konfirmasi.judul
          }}</v-card-title>
          <v-card-text class="pa-4 pt-0">{{ konfirmasi.isi }}</v-card-text>
          <v-card-actions class="pa-4">
            <v-spacer></v-spacer>
            <v-btn
              variant="text"
              :disabled="sedangAksi"
              @click="showKonfirmasi = false"
              >Batal</v-btn
            >
            <v-btn
              color="primary"
              variant="elevated"
              :loading="sedangAksi"
              :disabled="sedangAksi"
              @click="eksekusiKonfirmasi"
              >{{ konfirmasi.tombol }}</v-btn
            >
          </v-card-actions>
        </v-card>
      </v-dialog>

      <!-- Setelah tambah periode -->
      <v-dialog v-model="showSelesai" max-width="520px" persistent>
        <v-card class="rounded-lg">
          <v-card-title class="text-h6 pa-4">Periode dibuat</v-card-title>
          <v-card-text class="pa-4 pt-0">
            <div class="mb-2">
              Nomor <b>{{ nomorBaru }}</b> dibuat dan sudah dihitung.
            </div>
            <div v-if="peringatan.length > 0" class="warn-list">
              <div class="grp-title">
                Peringatan hitung ({{ peringatan.length }})
              </div>
              <div v-for="(p, i) in peringatan" :key="i" class="warn-item">
                {{ p }}
              </div>
            </div>
          </v-card-text>
          <v-card-actions class="pa-4">
            <v-spacer></v-spacer>
            <v-btn variant="text" @click="tutupSetelahTambah">Tutup</v-btn>
            <v-btn color="primary" variant="elevated" @click="bukaPeriode"
              >Buka Periode</v-btn
            >
          </v-card-actions>
        </v-card>
      </v-dialog>

      <UpahBoronganCetakModal
        v-if="detail"
        v-model="showCetak"
        :id-periode="idPeriode"
        :nomor="detail.Nomor"
        :status="detail.Status"
        :divisi="detail.Divisi"
      />
    </template>
  </BaseForm>
</template>

<style scoped>
.ub-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  overflow: hidden;
  min-width: 0;
  width: 100%;
}
.ub-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  gap: 6px;
}

.fr {
  display: flex;
  align-items: center;
  min-height: 24px;
  gap: 4px;
  width: 100%;
}
.lbl {
  width: 72px;
  flex-shrink: 0;
  font-weight: 600;
  color: #333;
  font-size: 11px;
  white-space: nowrap;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
  width: 100%;
}
.grow {
  flex: 1;
}
.w-130 {
  width: 130px;
}
.fw {
  font-weight: 700;
}
.tr {
  text-align: right;
}
.tc {
  text-align: center;
}

.inp {
  height: 24px;
  border: 1px solid #a0a0a0;
  padding: 0 5px;
  font-size: 11px;
  background: white;
  outline: none;
  box-sizing: border-box;
  font-family: inherit;
  color: #212121;
  min-width: 0;
}
.inp:focus {
  border-color: #1565c0;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.inp.bg-yellow-light {
  background: #fffde7;
}

.grp-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin: 2px 0;
}
.info {
  border: 1px solid #90caf9;
  background: #e3f2fd;
  color: #0d47a1;
  padding: 4px 6px;
  font-size: 10.5px;
  line-height: 1.45;
}
.info-atas {
  margin: 6px;
}
.warn {
  border: 1px solid #ef9a9a;
  background: #ffebee;
  color: #c62828;
  padding: 4px 6px;
  font-size: 10.5px;
  margin-top: 4px;
}
.warn-list {
  max-height: 220px;
  overflow-y: auto;
  border: 1px solid #ffcc80;
  background: #fff8e1;
  padding: 4px 6px;
}
.warn-item {
  color: #5d4037;
  font-size: 10.5px;
  line-height: 1.45;
  padding: 2px 0;
  border-bottom: 1px dotted #ffe0b2;
}
.warn-item:last-child {
  border-bottom: none;
}

.badge {
  display: inline-block;
  padding: 1px 8px;
  font-size: 10.5px;
  font-weight: 700;
  border-radius: 3px;
  border: 1px solid transparent;
}
.st-draft {
  color: #e65100;
  background: #fff3e0;
  border-color: #ffb74d;
}
.st-potongan {
  color: #1565c0;
  background: #e3f2fd;
  border-color: #90caf9;
}
.st-final {
  color: #2e7d32;
  background: #e8f5e9;
  border-color: #a5d6a7;
}

.kpi {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  width: 100%;
}
.kpi-col {
  border: 1px solid #bdbdbd;
  background: #f5f7fa;
  padding: 4px 6px;
  text-align: center;
  min-width: 0;
}
.kpi-h {
  font-size: 10px;
  font-weight: 700;
  color: #546e7a;
}
.kpi-v {
  font-size: 13px;
  font-weight: 700;
  color: #212121;
}
.ringkas {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rg {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 4px;
  border-bottom: 1px dotted #e0e0e0;
}
.rg-netto {
  background: #e8f5e9;
  border-bottom: none;
}
.riwayat {
  color: #546e7a;
  font-size: 10.5px;
  line-height: 1.55;
}

.btn-aksi {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 26px;
  border: 1px solid #1565c0;
  background: white;
  color: #1565c0;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}
.btn-aksi:hover:not(:disabled) {
  background: #e3f2fd;
}
.btn-aksi:disabled {
  border-color: #bdbdbd;
  color: #9e9e9e;
  cursor: default;
}
.btn-utama {
  background: #1565c0;
  color: white;
}
.btn-utama:hover:not(:disabled) {
  background: #0d47a1;
}
.btn-utama:disabled {
  background: #eeeeee;
}
.btn-peringatan {
  border-color: #ef6c00;
  color: #ef6c00;
}
.btn-peringatan:hover:not(:disabled) {
  background: #fff3e0;
}

.kosong-besar {
  padding: 24px 12px;
  color: #757575;
  font-style: italic;
  text-align: center;
  background: white;
  border: 1px solid #bdbdbd;
}

.tabs {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
  border-bottom: 2px solid #1565c0;
}
.tab {
  height: 26px;
  padding: 0 12px;
  border: 1px solid #bdbdbd;
  border-bottom: none;
  background: #f0f4f8;
  color: #37474f;
  font-size: 11px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  border-radius: 3px 3px 0 0;
}
.tab:hover {
  background: #e3f2fd;
}
.tab.aktif {
  background: #1565c0;
  border-color: #1565c0;
  color: white;
}
.tab-dot {
  color: #ffeb3b;
  font-weight: 700;
}

.tbl-wrap {
  flex: 1;
  min-height: 200px;
  overflow: auto;
  border: 1px solid #bdbdbd;
  background: white;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.gt-gaji {
  min-width: 1230px;
}
.gt-pot {
  min-width: 1020px;
}
.gt-hari {
  min-width: 520px;
}
.gt-lhk {
  min-width: 1080px;
}
.c-nama {
  width: 200px;
}
.c-num {
  width: 84px;
}
.c-sm {
  width: 64px;
}
.c-in {
  width: 78px;
}
.c-ket {
  width: 140px;
}
.c-lhk {
  width: 120px;
}
.c-cat {
  width: 220px;
}
.gt thead th {
  background: #f0f4f8;
  border: 1px solid #bdbdbd;
  padding: 4px 5px;
  font-size: 10px;
  font-weight: 700;
  color: #37474f;
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
}
.gt tbody td {
  border: 1px solid #e8e8e8;
  height: 26px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 4px;
}
.gt tbody tr:hover td {
  background: #e3f2fd;
}
.gt tfoot td {
  background: #eceff1;
  border: 1px solid #bdbdbd;
  height: 26px;
  padding: 0 6px;
  font-size: 11px;
  position: sticky;
  bottom: 0;
}
.p0 {
  padding: 0 !important;
}
.nik {
  color: #757575;
  font-size: 10px;
  margin-left: 4px;
}
.kosong {
  padding: 14px 10px !important;
  color: #757575;
  font-style: italic;
  text-align: center;
}
.neg {
  color: #d32f2f;
  font-weight: 700;
}
.redup {
  color: #9e9e9e;
}
.baris-masalah td {
  background: #fff8e1;
}
.tag-baru {
  padding: 0 4px;
  font-size: 9.5px;
  font-weight: 600;
  color: #e65100;
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 3px;
}

.ci {
  width: 100%;
  height: 25px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 11px;
  padding: 0 5px;
  font-family: inherit;
  color: #212121;
  box-sizing: border-box;
}
.ci.bg-yellow-light {
  background: #fffde7 !important;
}
.ci:focus {
  background: #e3f2fd !important;
  outline: 1px solid #1976d2;
  outline-offset: -1px;
}
.ci.tr {
  text-align: right;
}
</style>
