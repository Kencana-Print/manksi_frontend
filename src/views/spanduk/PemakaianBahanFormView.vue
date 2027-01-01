<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import LhkCetakSearchModal from "@/components/lookups/LhkCetakSearchModal.vue";
import BahanSearchModal from "@/components/lookups/BahanSearchModal.vue";
import { useForm } from "@/composables/useForm";
import {
  IconBoxMultiple,
  IconSearch,
  IconRefresh,
  IconPlus,
  IconArrowBackUp,
} from "@tabler/icons-vue";
import * as formSvc from "@/services/spanduk/pemakaianBahanFormService";
import type {
  FormLhkResponse,
  JatahSpk,
  LhkInfo,
  MintaLhk,
  PemakaianPayload,
  ReturInfo,
  SimpanResult,
  SpkLhk,
} from "@/services/spanduk/pemakaianBahanFormService";
import type { CetakOption } from "@/services/spanduk/lhk/lhkTintaFormService";
import { formatTanggal } from "@/utils/dateFormat";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEditMode = computed(() => !!route.params.nomor);

// ── Model data ──
// Satu baris = satu SPK/MAP + bahan (bukan per roll). Hanya baris yang terisi
// disimpan.
interface RowState {
  spk: string;
  bhnKode: string;
  pakai: number | string;
  waste: number | string;
  ket: string;
  // Baris tanpa Realisasi (bahan dipilih langsung); tetap tampil walau kosong
  manual?: boolean;
  namaBahan?: string;
}

interface BahanPilih {
  Kode: string;
  Nama: string;
}

interface FormState {
  header: {
    nomor: string;
    lhk: string;
    keterangan: string;
  };
  rows: RowState[];
}

const num = (v: unknown) => Number(v) || 0;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const TOLERANSI = 0.01;
// LHK Cetak sebelum tanggal ini (Realisasi Permintaan Bahan belum berjalan)
// boleh memilih bahan langsung tanpa Realisasi.
const BATAS_TANPA_REALISASI = "2026-12-22";

const defaultData = (): FormState => ({
  header: { nomor: "", lhk: "", keterangan: "" },
  rows: [],
});

// Data referensi dari server (bukan isian user)
const lhkInfo = ref<LhkInfo | null>(null);
const daftarSpk = ref<SpkLhk[]>([]);
const jatahList = ref<JatahSpk[]>([]);
const mintaList = ref<MintaLhk[]>([]);
const spkHilang = ref<string[]>([]);
const tanggalBerubah = ref(false);

// Retur sisa SPK: dokumen yang sudah punya RETL terkunci
const returInfo = ref<ReturInfo | null>(null);
const terkunci = computed(() => returInfo.value !== null);
const tersimpanJson = ref("");
const showRetur = ref(false);
const isBuatRetur = ref(false);

// Pilihan "kembalikan sisa" per SPK + bahan. Tidak ada = ikut tebakan otomatis.
const returPilihan = ref<Record<string, boolean>>({});

const isMuat = ref(false);
const showLhkModal = ref(false);
const showBahanModal = ref(false);
const spkTujuan = ref("");
const showSelesai = ref(false);
const nomorTerakhir = ref("");
const peringatanSimpan = ref<string[]>([]);

const kunciBaris = (r: { spk: string; bhnKode: string }) =>
  `${r.spk}|${r.bhnKode}`;

// ── Peta rujukan ──
const petaJatah = computed(
  () => new Map(jatahList.value.map((j) => [`${j.spk}|${j.bhn_kode}`, j])),
);
const petaSpk = computed(
  () => new Map(daftarSpk.value.map((s) => [s.nomor, s])),
);
const petaMinta = computed(
  () =>
    new Map(mintaList.value.map((m) => [`${m.spk}|${m.bhn_kode}`, m.jumlah])),
);

const jatahBaris = (r: RowState): JatahSpk | undefined =>
  petaJatah.value.get(kunciBaris(r));

const namaBahanBaris = (r: RowState): string =>
  jatahBaris(r)?.nama_bahan ?? r.namaBahan ?? "";

// SPK/MAP tujuan baris manual: pilihan user, bila tidak sah ikut SPK pertama
const spkTujuanEfektif = computed(() =>
  petaSpk.value.has(spkTujuan.value)
    ? spkTujuan.value
    : (daftarSpk.value[0]?.nomor ?? ""),
);

const bolehTanpaRealisasi = computed(
  () => !!lhkInfo.value && lhkInfo.value.tanggal < BATAS_TANPA_REALISASI,
);

const terisi = (r: RowState): number => round2(num(r.pakai) + num(r.waste));

// Sisa jatah setelah isian dokumen ini; boleh negatif (hanya peringatan)
const sisaBaris = (r: RowState): number =>
  round2((jatahBaris(r)?.saldo_yard ?? 0) - terisi(r));

const butuhBaris = (r: RowState): number | null => {
  const info = petaSpk.value.get(r.spk);
  return info && info.bahan_kode === r.bhnKode ? info.butuh_yard : null;
};

// ── Kembalikan sisa ──
// Boleh dicentang bila masih bersisa dan belum ditutup Retur dokumen lain
// (SPK yang tidak memakai sama sekali boleh mengembalikan seluruh jatahnya).
const bolehRetur = (r: RowState): boolean =>
  !jatahBaris(r)?.tertutup_oleh && sisaBaris(r) > TOLERANSI;

// Tebakan: dikembalikan bila SPK sudah memakai sedikitnya sebesar Butuh Yard
// (termasuk pemakaian dokumen lain). Tanpa Butuh Yard: tidak dicentang.
const tebakRetur = (r: RowState): boolean => {
  if (!bolehRetur(r) || terisi(r) <= 0) {
    return false;
  }
  const butuh = butuhBaris(r);
  if (butuh === null) {
    return false;
  }
  const sudah = (jatahBaris(r)?.terpakai_lain_yard ?? 0) + terisi(r);
  return sudah + TOLERANSI >= butuh;
};

const returEfektif = (r: RowState): boolean => {
  if (!bolehRetur(r)) {
    return false;
  }
  return returPilihan.value[kunciBaris(r)] ?? tebakRetur(r);
};

const onToggleRetur = (r: RowState, nilai: boolean) => {
  returPilihan.value[kunciBaris(r)] = nilai;
};

// ── Grid: satu baris per SPK/MAP + bahan yang punya Realisasi ──
const barisBaru = (j: JatahSpk): RowState => ({
  spk: j.spk,
  bhnKode: j.bhn_kode,
  pakai: "",
  waste: "",
  ket: "",
});

const urutkanBaris = (rows: RowState[]): RowState[] =>
  [...rows].sort((a, b) => {
    const ia = daftarSpk.value.findIndex((s) => s.nomor === a.spk);
    const ib = daftarSpk.value.findIndex((s) => s.nomor === b.spk);
    const oa = ia < 0 ? Number.MAX_SAFE_INTEGER : ia;
    const ob = ib < 0 ? Number.MAX_SAFE_INTEGER : ib;
    return (
      oa - ob ||
      a.spk.localeCompare(b.spk) ||
      a.bhnKode.localeCompare(b.bhnKode)
    );
  });

// Bangun ulang baris dari data server, mempertahankan isian yang sudah ada.
// Baris yang sudah tidak punya jatah (SPK keluar dari LHK atau Realisasi
// dibatalkan) dipertahankan hanya bila terisi, supaya user mengosongkannya.
const susunBaris = (lama: RowState[]): RowState[] => {
  const peta = new Map(lama.map((r) => [kunciBaris(r), r]));
  const hasil: RowState[] = [];
  const dipakai = new Set<string>();
  for (const j of jatahList.value) {
    const k = `${j.spk}|${j.bhn_kode}`;
    hasil.push(peta.get(k) ?? barisBaru(j));
    dipakai.add(k);
  }
  for (const r of lama) {
    if (
      !dipakai.has(kunciBaris(r)) &&
      (r.manual || num(r.pakai) > 0 || num(r.waste) > 0)
    ) {
      r.manual = true;
      hasil.push(r);
    }
  }
  return urutkanBaris(hasil);
};

const terapkanServer = (d: FormLhkResponse) => {
  lhkInfo.value = d.lhk;
  daftarSpk.value = d.spk;
  jatahList.value = d.jatah;
  mintaList.value = d.minta;
};

// ── Form ──
const kosongkanReferensi = () => {
  lhkInfo.value = null;
  daftarSpk.value = [];
  jatahList.value = [];
  mintaList.value = [];
  spkHilang.value = [];
  tanggalBerubah.value = false;
  returPilihan.value = {};
  returInfo.value = null;
  peringatanSimpan.value = [];
};

const bangunPayload = (data: FormState): PemakaianPayload => ({
  lhk: data.header.lhk,
  keterangan: data.header.keterangan.trim(),
  details: data.rows
    .filter((r) => num(r.pakai) > 0 || num(r.waste) > 0 || returEfektif(r))
    .map((r) => ({
      spk: r.spk,
      bhn_kode: r.bhnKode,
      pakai: num(r.pakai),
      waste: num(r.waste),
      retur: returEfektif(r),
      ket: r.ket.trim(),
    })),
});

// Bentuk baku isian untuk mendeteksi perubahan yang belum disimpan
const jsonDetail = (details: PemakaianPayload["details"]): string =>
  JSON.stringify(
    details
      .map((d) => ({
        spk: d.spk,
        bhn_kode: d.bhn_kode,
        pakai: d.pakai,
        waste: d.waste,
        retur: d.retur,
        ket: d.ket,
      }))
      .sort((a, b) =>
        `${a.spk}|${a.bhn_kode}`.localeCompare(`${b.spk}|${b.bhn_kode}`),
      ),
  );

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  executeSave,
  executeCancel,
  executeClose,
  goBack,
} = useForm({
  menuId: "2001",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await formSvc.getById(String(route.params.nomor));
    terapkanServer({ ...d, nomor_pmb: d.header.pmb_nomor });
    spkHilang.value = d.spk_hilang;
    tanggalBerubah.value = d.tanggal_berubah;

    // Pilihan retur tersimpan dianggap pilihan user
    const pilihan: Record<string, boolean> = {};
    for (const x of d.details) {
      pilihan[`${x.spk}|${x.bhn_kode}`] = x.retur;
    }
    returPilihan.value = pilihan;
    returInfo.value = d.retur;
    tersimpanJson.value = jsonDetail(
      d.details.map((x) => ({
        spk: x.spk,
        bhn_kode: x.bhn_kode,
        pakai: x.pakai,
        waste: x.waste,
        retur: x.retur,
        ket: (x.ket ?? "").trim(),
      })),
    );

    const isian = d.details.map(
      (x): RowState => ({
        spk: x.spk,
        bhnKode: x.bhn_kode,
        pakai: x.pakai,
        waste: x.waste,
        ket: x.ket ?? "",
        namaBahan: x.nama_bahan ?? "",
      }),
    );
    return {
      header: {
        nomor: d.header.pmb_nomor,
        lhk: d.header.pmb_lhk_nomor,
        keterangan: d.header.pmb_keterangan ?? "",
      },
      rows: susunBaris(isian),
    };
  },
  submitApi: async (data: FormState): Promise<SimpanResult> => {
    const payload = bangunPayload(data);
    return isEditMode.value
      ? formSvc.update(String(route.params.nomor), payload)
      : formSvc.create(payload);
  },
  onSuccess: (response: unknown) => {
    const res = response as SimpanResult;
    nomorTerakhir.value = res.nomor ?? "";
    peringatanSimpan.value = res.peringatan ?? [];
    formData.value.header.nomor = res.nomor ?? "";
    showSelesai.value = true;
    tersimpanJson.value = jsonDetail(bangunPayload(formData.value).details);
  },
  onFormReset: () => {
    kosongkanReferensi();
  },
});

// ── Angka turunan ──
const totalPakai = computed(() =>
  round2(formData.value.rows.reduce((a, r) => a + num(r.pakai), 0)),
);
const totalWaste = computed(() =>
  round2(formData.value.rows.reduce((a, r) => a + num(r.waste), 0)),
);
const barisRetur = computed(() =>
  formData.value.rows.filter((r) => returEfektif(r)),
);
const jumlahSpkTerisi = computed(
  () => formData.value.rows.filter((r) => terisi(r) > 0).length,
);
const yardRetur = computed(() =>
  round2(barisRetur.value.reduce((a, r) => a + Math.max(sisaBaris(r), 0), 0)),
);
const jumlahMelebihi = computed(
  () =>
    formData.value.rows.filter(
      (r) => jatahBaris(r) && terisi(r) > 0 && sisaBaris(r) < -TOLERANSI,
    ).length,
);

const adaPerubahan = computed(
  () =>
    jsonDetail(bangunPayload(formData.value).details) !== tersimpanJson.value,
);

const fmt = (v: number | null | undefined): string =>
  v === null || v === undefined
    ? "-"
    : v.toLocaleString("id-ID", { maximumFractionDigits: 2 });

// ── Fokus dan Enter ──
const fieldRefs = ref<Record<string, HTMLInputElement>>({});

const simpanRef = (el: unknown, kunci: string) => {
  if (el instanceof HTMLInputElement) {
    fieldRefs.value[kunci] = el;
  }
};

const fokusKunci = async (kunci: string) => {
  await nextTick();
  const el = fieldRefs.value[kunci];
  if (el) {
    el.focus();
    el.select();
  }
};

// ── LHK Cetak ──
const muatLhk = async (nomorInput: string): Promise<boolean> => {
  const nomor = nomorInput.trim();
  if (!nomor) {
    return false;
  }
  isMuat.value = true;
  try {
    const d = await formSvc.getLhk(nomor);
    if (d.nomor_pmb) {
      toast.warning(
        `LHK Cetak ${d.lhk.nomor} sudah punya Pemakaian Bahan ${d.nomor_pmb}. Membuka dokumen itu.`,
      );
      router.replace({
        name: "SpandukPemakaianBahanEdit",
        params: { nomor: d.nomor_pmb },
      });
      return false;
    }
    terapkanServer(d);
    spkHilang.value = [];
    tanggalBerubah.value = false;
    returPilihan.value = {};
    formData.value.header.lhk = d.lhk.nomor;
    formData.value.rows = susunBaris([]);
    if (d.spk.length === 0) {
      toast.warning("LHK Cetak ini tidak punya SPK/MAP.");
    } else if (d.jatah.length === 0 && !bolehTanpaRealisasi.value) {
      toast.warning(
        "Belum ada Realisasi Permintaan Bahan untuk SPK/MAP di LHK ini.",
      );
    }
    return true;
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Gagal memuat LHK Cetak."));
    return false;
  } finally {
    isMuat.value = false;
  }
};

// Ambil ulang daftar SPK/MAP dan jatah; isian yang sudah ada dipertahankan
const sinkronUlang = async () => {
  const lhk = formData.value.header.lhk;
  if (!lhk) {
    return;
  }
  isMuat.value = true;
  try {
    const d = await formSvc.getLhk(
      lhk,
      isEditMode.value ? String(route.params.nomor) : undefined,
    );
    terapkanServer(d);
    const adaDiLhk = new Set(d.spk.map((s) => s.nomor));
    formData.value.rows = susunBaris(formData.value.rows);
    spkHilang.value = [
      ...new Set(
        formData.value.rows.map((r) => r.spk).filter((s) => !adaDiLhk.has(s)),
      ),
    ];
    tanggalBerubah.value = false;
    toast.success("Data disinkronkan dari LHK Cetak.");
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Gagal sinkron ulang dari LHK Cetak."));
  } finally {
    isMuat.value = false;
  }
};

const openLookupLhk = () => {
  if (!isEditMode.value) {
    showLhkModal.value = true;
  }
};

const onLhkSelected = async (v: CetakOption) => {
  if (await muatLhk(String(v?.Nomor ?? ""))) {
    const pertama = formData.value.rows[0];
    if (pertama) {
      await fokusKunci(`${kunciBaris(pertama)}_pakai`);
    }
  }
};

const onEnterLhk = async (e: KeyboardEvent) => {
  if (isEditMode.value) {
    return;
  }
  const el = e.target as HTMLInputElement;
  if (!el.value.trim()) {
    return;
  }
  if (await muatLhk(el.value)) {
    const pertama = formData.value.rows[0];
    if (pertama) {
      await fokusKunci(`${kunciBaris(pertama)}_pakai`);
    }
  } else {
    el.value = formData.value.header.lhk;
    el.select();
  }
};

// Keluar dari field tanpa Enter: buang ketikan yang belum divalidasi
const onBlurLhk = (e: FocusEvent) => {
  (e.target as HTMLInputElement).value = formData.value.header.lhk;
};

// Baris dengan Realisasi hanya dikosongkan; baris manual dibuang dari grid.
const kosongkanBaris = (r: RowState) => {
  if (!jatahBaris(r)) {
    formData.value.rows = formData.value.rows.filter(
      (x) => kunciBaris(x) !== kunciBaris(r),
    );
  } else {
    r.pakai = "";
    r.waste = "";
  }
  delete returPilihan.value[kunciBaris(r)];
};

// Tambah baris bahan langsung (SPK/MAP + bahan tanpa Realisasi)
const tambahBahan = async (b: BahanPilih) => {
  const spk = spkTujuanEfektif.value;
  if (!spk) {
    toast.warning("Pilih LHK Cetak terlebih dahulu.");
    return;
  }
  if (!bolehTanpaRealisasi.value) {
    toast.warning(
      "Bahan tanpa Realisasi hanya untuk LHK Cetak sebelum 22 Des 2026.",
    );
    return;
  }
  const baru: RowState = {
    spk,
    bhnKode: String(b.Kode),
    pakai: "",
    waste: "",
    ket: "",
    manual: true,
    namaBahan: b.Nama ?? "",
  };
  const kunci = kunciBaris(baru);
  if (formData.value.rows.some((r) => kunciBaris(r) === kunci)) {
    toast.info(`Bahan ${baru.bhnKode} untuk ${spk} sudah ada di daftar.`);
  } else {
    formData.value.rows = urutkanBaris([...formData.value.rows, baru]);
  }
  await fokusKunci(`${kunci}_pakai`);
};

// Enter di Aktual (atau Waste) pindah ke Aktual baris berikutnya.
// Waste dan Keterangan dijangkau lewat Tab.
const pindahKeAktualBerikut = (r: RowState) => {
  const i = formData.value.rows.findIndex(
    (x) => kunciBaris(x) === kunciBaris(r),
  );
  const berikut = formData.value.rows[i + 1];
  return berikut ? fokusKunci(`${kunciBaris(berikut)}_pakai`) : undefined;
};
const onEnterPakai = pindahKeAktualBerikut;
const onEnterWaste = pindahKeAktualBerikut;

// ── Buat Retur dari SPK bertanda (RETL) ──
const jalankanRetur = async () => {
  isBuatRetur.value = true;
  try {
    const r = await formSvc.buatRetur(String(route.params.nomor));
    showRetur.value = false;
    returInfo.value = { retl: r.nomor, retp: null };
    toast.success(
      `Retur ${r.nomor} dibuat: ${r.jumlah_roll} SPK/MAP, ${fmt(r.jumlah_yard)} yd.`,
    );
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Gagal membuat Retur."));
  } finally {
    isBuatRetur.value = false;
  }
};

// ── Validasi sebelum konfirmasi simpan ──
const validateSave = () => {
  if (terkunci.value) {
    toast.warning(
      `Dokumen terkunci karena sudah punya Retur ${returInfo.value?.retl}.`,
    );
    return;
  }
  if (!formData.value.header.lhk) {
    toast.warning("LHK Cetak belum dipilih.");
    return;
  }
  const isi = formData.value.rows.filter(
    (r) => num(r.pakai) > 0 || num(r.waste) > 0 || returEfektif(r),
  );
  if (isi.length === 0) {
    toast.warning("Isi minimal satu baris (aktual atau waste).");
    return;
  }
  for (const r of formData.value.rows) {
    if (num(r.pakai) < 0 || num(r.waste) < 0) {
      toast.warning(`${r.spk}: nilai tidak boleh negatif.`);
      return;
    }
  }
  const hilang = isi.map((r) => r.spk).filter((s) => !petaSpk.value.has(s));
  if (hilang.length > 0) {
    toast.warning(
      `SPK/MAP ${[...new Set(hilang)].join(", ")} sudah tidak ada di LHK Cetak. Kosongkan isiannya.`,
    );
    return;
  }
  showSaveDialog.value = true;
};

// ── Setelah simpan: tutup, atau input baru ──
const resetBaru = () => {
  showSelesai.value = false;
  if (isEditMode.value) {
    router.replace({ name: "SpandukPemakaianBahanCreate" });
    return;
  }
  formData.value = defaultData();
  kosongkanReferensi();
  fokusKunci("lhk");
};

const tutupSetelahSimpan = () => {
  showSelesai.value = false;
  goBack();
};

onMounted(() => {
  if (!isEditMode.value) {
    fokusKunci("lhk");
  }
});
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah Pemakaian Bahan' : 'Tambah Pemakaian Bahan'"
    menu-id="2001"
    :icon="IconBoxMultiple"
    :is-loading="isLoading"
    :is-saving="isSaving"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <!-- ══ KOLOM KIRI ══ -->
    <template #left-column>
      <div class="pmb-left">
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
          <label class="lbl">Tanggal</label>
          <input
            :value="lhkInfo ? formatTanggal(lhkInfo.tanggal) : ''"
            readonly
            class="inp ro w-110"
            title="Mengikuti tanggal LHK Cetak"
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">LHK Cetak</label>
          <div class="grp">
            <input
              :value="formData.header.lhk"
              class="inp"
              :class="{ ro: isEditMode }"
              :readonly="isEditMode"
              placeholder="Ketik nomor + Enter / F1 cari"
              autocomplete="off"
              :ref="(el) => simpanRef(el, 'lhk')"
              @keydown.enter.prevent="onEnterLhk"
              @keydown.f1.prevent="openLookupLhk"
              @blur="onBlurLhk"
            />
            <button
              v-if="!isEditMode"
              type="button"
              class="ci-btn"
              title="Cari LHK Cetak"
              @click="openLookupLhk"
            >
              <IconSearch :size="11" />
            </button>
          </div>
        </div>

        <div class="fr">
          <label class="lbl">Lokasi / Sesi</label>
          <input
            :value="
              lhkInfo ? `${lhkInfo.pabrik ?? '-'} / ${lhkInfo.sesi ?? '-'}` : ''
            "
            readonly
            class="inp ro grow"
          />
        </div>

        <div class="fr">
          <label class="lbl">Keterangan</label>
          <input
            v-model="formData.header.keterangan"
            :disabled="terkunci"
            class="inp bg-yellow-light grow"
            maxlength="255"
          />
        </div>

        <div class="sep" />

        <button
          type="button"
          class="btn-sinkron"
          :disabled="!formData.header.lhk || isMuat || terkunci"
          title="Ambil ulang SPK/MAP dan jatah bahan dari LHK Cetak. Isian tidak hilang."
          @click="sinkronUlang"
        >
          <IconRefresh :size="12" />
          <span>Sinkron ulang dari LHK</span>
        </button>

        <div v-if="tanggalBerubah" class="warn">
          Tanggal LHK Cetak berubah sejak dokumen ini disimpan. Simpan ulang
          untuk menyamakan tanggal.
        </div>
        <div v-if="spkHilang.length > 0" class="warn">
          SPK/MAP berikut sudah tidak ada di LHK Cetak:
          {{ spkHilang.join(", ") }}. Kosongkan isiannya sebelum simpan.
        </div>

        <template v-if="isEditMode">
          <div class="sep" />
          <div class="grp-title">Retur sisa SPK</div>
          <div v-if="returInfo" class="retur-box">
            <div>
              RETL: <b>{{ returInfo.retl }}</b>
            </div>
            <div v-if="returInfo.retp">
              RETP: <b>{{ returInfo.retp }}</b> (sudah di-approve Gudang)
            </div>
            <div v-else>Menunggu approve Gudang.</div>
            <div class="retur-kunci">
              Dokumen terkunci. Untuk mengubahnya, hapus Retur lewat menu Retur
              Bahan (hanya bisa sebelum di-approve).
            </div>
          </div>
          <template v-else>
            <button
              type="button"
              class="btn-retur"
              :disabled="
                adaPerubahan || barisRetur.length === 0 || isMuat || isLoading
              "
              title="Buat Retur dari SPK/MAP yang bertanda Retur"
              @click="showRetur = true"
            >
              <IconArrowBackUp :size="12" />
              <span>Buat Retur ({{ barisRetur.length }} SPK)</span>
            </button>
            <div v-if="adaPerubahan" class="warn">
              Ada perubahan yang belum disimpan. Simpan dulu, lalu buat Retur.
            </div>
            <div v-else-if="barisRetur.length === 0" class="retur-info">
              Belum ada SPK bertanda Retur.
            </div>
          </template>
        </template>

        <div class="sep" />

        <div class="grp-title">Ringkasan dokumen ini</div>
        <div class="tri">
          <div class="tri-col">
            <div class="tri-h">Aktual (yd)</div>
            <div class="tri-v">{{ fmt(totalPakai) }}</div>
          </div>
          <div class="tri-col">
            <div class="tri-h">Waste (yd)</div>
            <div class="tri-v">{{ fmt(totalWaste) }}</div>
          </div>
          <div class="tri-col">
            <div class="tri-h">SPK diretur</div>
            <div class="tri-v">{{ barisRetur.length }}</div>
            <small class="tri-s">dari {{ jumlahSpkTerisi }} SPK terisi</small>
          </div>
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="pmb-right">
        <div class="tbl-header">
          <span class="tbl-title">
            SPK/MAP dan bahan ({{ daftarSpk.length }} SPK/MAP)
          </span>
          <span v-if="jumlahMelebihi > 0" class="txt-over-hdr">
            {{ jumlahMelebihi }} baris melebihi jatah Realisasi
          </span>
          <div class="tbh-tambah">
            <select
              class="tbh-sel"
              :value="spkTujuanEfektif"
              :disabled="
                terkunci || daftarSpk.length === 0 || !bolehTanpaRealisasi
              "
              title="SPK/MAP tujuan bahan yang ditambahkan"
              @change="spkTujuan = ($event.target as HTMLSelectElement).value"
            >
              <option v-for="s in daftarSpk" :key="s.nomor" :value="s.nomor">
                {{ s.nomor }}
              </option>
            </select>
            <button
              type="button"
              class="tbh-btn"
              :disabled="
                terkunci || daftarSpk.length === 0 || !bolehTanpaRealisasi
              "
              title="Cari bahan langsung (SPK/MAP tanpa Realisasi, data sebelum stok opname)"
              @click="showBahanModal = true"
            >
              <IconPlus :size="13" /> Tambah Bahan
            </button>
          </div>
        </div>

        <div class="tbl-wrap">
          <v-skeleton-loader v-if="isMuat" type="table-row@8" />
          <table v-else class="gt">
            <colgroup>
              <col class="c-spk" />
              <col class="c-num" />
              <col class="c-num" />
              <col class="c-num" />
              <col class="c-in" />
              <col class="c-in" />
              <col class="c-num" />
              <col class="c-chk" />
              <col class="c-ket" />
              <col class="c-del" />
            </colgroup>
            <thead>
              <tr>
                <th>SPK / MAP</th>
                <th class="tr" title="Kebutuhan bahan SPK (Butuh Yard)">
                  Butuh (Yd)
                </th>
                <th class="tr">Minta (Yd)</th>
                <th
                  class="tr"
                  title="Jatah Realisasi dikurangi pemakaian dokumen lain"
                >
                  Jatah (Yd)
                </th>
                <th class="tr bg-yellow">Aktual (Yd)</th>
                <th class="tr bg-yellow">Waste (Yd)</th>
                <th class="tr">Sisa (Yd)</th>
                <th class="tc" title="Kembalikan sisa SPK lewat Retur">
                  Retur
                </th>
                <th class="bg-yellow">Keterangan</th>
                <th class="tc"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in formData.rows" :key="kunciBaris(row)">
                <td
                  class="grp-label"
                  :class="{ 'txt-over': !petaSpk.get(row.spk) }"
                  :title="`${row.spk} ${petaSpk.get(row.spk)?.nama ?? ''} | ${row.bhnKode} ${jatahBaris(row)?.nama_bahan ?? ''}`"
                >
                  <div class="grp-l1">
                    {{ row.spk }}
                    <template v-if="petaSpk.get(row.spk)">
                      — {{ petaSpk.get(row.spk)?.nama }}
                    </template>
                    <template v-else>(tidak ada di LHK)</template>
                  </div>
                  <div class="grp-l2">
                    {{ row.bhnKode }} {{ namaBahanBaris(row) }}
                    <span
                      v-if="!jatahBaris(row)"
                      class="tag-manual"
                      title="Tidak ada Realisasi aktif: tanpa jatah dan tanpa roll, tidak bisa diretur"
                    >
                      tanpa Realisasi
                    </span>
                  </div>
                </td>
                <td class="tr gt-lbl">{{ fmt(butuhBaris(row)) }}</td>
                <td class="tr gt-lbl">
                  {{ fmt(petaMinta.get(kunciBaris(row)) ?? null) }}
                </td>
                <td class="tr gt-lbl">
                  {{ fmt(jatahBaris(row)?.saldo_yard) }}
                </td>
                <td class="p0">
                  <input
                    v-model.number="row.pakai"
                    type="number"
                    min="0"
                    step="0.01"
                    class="ci tr bg-yellow-light"
                    :disabled="terkunci"
                    :ref="(el) => simpanRef(el, `${kunciBaris(row)}_pakai`)"
                    @keydown.enter.prevent="onEnterPakai(row)"
                    v-select-on-focus
                  />
                </td>
                <td class="p0">
                  <input
                    v-model.number="row.waste"
                    type="number"
                    min="0"
                    step="0.01"
                    class="ci tr bg-yellow-light"
                    :disabled="terkunci"
                    :ref="(el) => simpanRef(el, `${kunciBaris(row)}_waste`)"
                    @keydown.enter.prevent="onEnterWaste(row)"
                    v-select-on-focus
                  />
                </td>
                <td
                  class="tr gt-lbl"
                  :class="{
                    'txt-over': jatahBaris(row) && sisaBaris(row) < -TOLERANSI,
                  }"
                  :title="
                    jatahBaris(row) && sisaBaris(row) < -TOLERANSI
                      ? 'Aktual + waste melebihi jatah Realisasi'
                      : ''
                  "
                >
                  {{ jatahBaris(row) ? fmt(sisaBaris(row)) : "-" }}
                </td>
                <td class="tc">
                  <input
                    type="checkbox"
                    :checked="returEfektif(row)"
                    :disabled="terkunci || !bolehRetur(row)"
                    :title="
                      jatahBaris(row)?.tertutup_oleh
                        ? `Sudah ditutup di ${jatahBaris(row)?.tertutup_oleh}`
                        : 'Kembalikan sisa SPK ini lewat Retur'
                    "
                    @change="
                      onToggleRetur(
                        row,
                        ($event.target as HTMLInputElement).checked,
                      )
                    "
                  />
                </td>
                <td class="p0">
                  <input
                    v-model="row.ket"
                    :disabled="terkunci"
                    class="ci bg-yellow-light"
                    maxlength="255"
                    :title="row.ket"
                  />
                </td>
                <td class="tc">
                  <button
                    type="button"
                    class="btn-del"
                    title="Kosongkan baris"
                    :disabled="terkunci"
                    @click="kosongkanBaris(row)"
                  >
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="formData.rows.length === 0">
                <td colspan="10" class="kosong">
                  {{
                    formData.header.lhk
                      ? bolehTanpaRealisasi
                        ? "SPK/MAP di LHK Cetak ini belum punya Realisasi. Pakai Tambah Bahan untuk memilih bahan langsung."
                        : "SPK/MAP di LHK Cetak ini belum punya Realisasi Permintaan Bahan."
                      : "Pilih LHK Cetak terlebih dahulu."
                  }}
                </td>
              </tr>
            </tbody>
            <tfoot v-if="formData.rows.length > 0">
              <tr>
                <td colspan="4" class="tr fw">Total</td>
                <td class="tr fw">{{ fmt(totalPakai) }}</td>
                <td class="tr fw">{{ fmt(totalWaste) }}</td>
                <td colspan="4"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </template>
  </BaseForm>

  <LhkCetakSearchModal
    v-model="showLhkModal"
    :fetcher="formSvc.getLookupLhk"
    @selected="onLhkSelected"
  />

  <BahanSearchModal
    v-model="showBahanModal"
    tipe="SPANDUK"
    @selected="tambahBahan"
  />

  <!-- Konfirmasi Buat Retur -->
  <v-dialog v-model="showRetur" max-width="420" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconArrowBackUp class="mr-2" :size="20" />
        <span>Buat Retur</span>
      </v-card-title>
      <v-card-text class="pa-4">
        <div class="text-body-1 mb-2">
          Buat Retur untuk <b>{{ barisRetur.length }}</b> SPK/MAP,
          <b>{{ fmt(yardRetur) }}</b> yd? Tiap SPK/MAP menjadi satu barcode
          baru.
        </div>
        <div class="text-body-2 text-grey-darken-1">
          Setelah Retur dibuat, Pemakaian Bahan ini terkunci dan SPK/MAP yang
          diretur tidak bisa dipakai lagi di dokumen lain. Stok gudang bahan
          baru bertambah setelah Gudang meng-approve Retur.
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn
          variant="text"
          :disabled="isBuatRetur"
          @click="showRetur = false"
        >
          Batal
        </v-btn>
        <v-spacer />
        <v-btn
          color="primary"
          variant="elevated"
          :loading="isBuatRetur"
          @click="jalankanRetur"
        >
          Ya, Buat Retur
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Setelah simpan: pengganti Save & New / Save & Close -->
  <v-dialog v-model="showSelesai" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconBoxMultiple class="mr-2" :size="20" />
        <span>Simpan Berhasil</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-2">
          Pemakaian Bahan <b>{{ nomorTerakhir }}</b> telah disimpan.
        </div>
        <div
          v-if="peringatanSimpan.length > 0"
          class="text-body-2 text-error text-left mb-2"
        >
          <div v-for="p in peringatanSimpan" :key="p">• {{ p }}</div>
        </div>
        <div class="text-body-2 text-grey-darken-1">
          Mau input Pemakaian Bahan baru?
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" @click="tutupSetelahSimpan">Tidak, Tutup</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="elevated" @click="resetBaru">
          Ya, Input Baru
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.pmb-left {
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
.pmb-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  min-height: 0;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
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
  width: 80px;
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
.w-110 {
  width: 110px;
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
.inp:disabled {
  background: #dde8f0;
  color: #444;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.inp.bg-yellow-light {
  background: #fffde7;
}

.grp {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}
.grp .inp {
  flex: 1;
}
.ci-btn {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  background: #eeeeee;
  border: 1px solid #a0a0a0;
  border-left: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ci-btn:hover {
  background: #e0e0e0;
}

.btn-sinkron {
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
.btn-sinkron:hover:not(:disabled) {
  background: #e3f2fd;
}
.btn-sinkron:disabled {
  border-color: #bdbdbd;
  color: #9e9e9e;
  cursor: default;
}
.btn-retur {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 26px;
  border: 1px solid #ef6c00;
  background: white;
  color: #ef6c00;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}
.btn-retur:hover:not(:disabled) {
  background: #fff3e0;
}
.btn-retur:disabled {
  border-color: #bdbdbd;
  color: #9e9e9e;
  cursor: default;
}
.retur-box {
  border: 1px solid #ffcc80;
  background: #fff8e1;
  color: #5d4037;
  padding: 4px 6px;
  font-size: 10.5px;
  line-height: 1.5;
}
.retur-kunci,
.retur-info {
  color: #757575;
  font-size: 10px;
}
.warn {
  border: 1px solid #ef9a9a;
  background: #ffebee;
  color: #c62828;
  padding: 4px 6px;
  font-size: 10.5px;
}

.grp-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin: 2px 0;
}
.tri {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  width: 100%;
}
.tri-col {
  border: 1px solid #bdbdbd;
  background: #f5f7fa;
  padding: 4px 6px;
  text-align: center;
  min-width: 0;
}
.tri-h {
  font-size: 10px;
  font-weight: 700;
  color: #546e7a;
}
.tri-v {
  font-size: 13px;
  font-weight: 700;
  color: #212121;
}
.txt-over {
  color: #d32f2f;
  font-weight: 700;
}
.tri-s {
  display: block;
  font-size: 9.5px;
  color: #757575;
}

.tbl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #1565c0;
  color: white;
  padding: 5px 10px;
  border-radius: 3px 3px 0 0;
  flex-shrink: 0;
}
.tbh-tambah {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.tbh-sel {
  height: 22px;
  font-size: 11px;
  font-family: inherit;
  border: 1px solid #90caf9;
  border-radius: 3px;
  background: white;
  color: #212121;
  max-width: 190px;
}
.tbh-btn {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  font-size: 11px;
  font-family: inherit;
  font-weight: 600;
  border: 1px solid white;
  border-radius: 3px;
  background: transparent;
  color: white;
  cursor: pointer;
}
.tbh-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.18);
}
.tbh-btn:disabled,
.tbh-sel:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.txt-over-hdr {
  margin-left: 10px;
  color: #ffcdd2;
  font-size: 11px;
  font-weight: 700;
}
.tag-manual {
  margin-left: 4px;
  padding: 0 4px;
  font-size: 9.5px;
  font-weight: 600;
  color: #e65100;
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 3px;
}

.tbl-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.tbl-wrap {
  flex: 1;
  min-height: 200px;
  overflow: auto;
  border: 1px solid #bdbdbd;
  background: white;
  border-radius: 0 0 3px 3px;
}
.gt {
  width: 100%;
  min-width: 1040px;
  border-collapse: collapse;
  table-layout: fixed;
}
.c-spk {
  width: 260px;
}
.c-num {
  width: 82px;
}
.c-in {
  width: 88px;
}
.c-chk {
  width: 46px;
}
.c-ket {
  width: 190px;
}
.c-del {
  width: 32px;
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
.gt thead th.bg-yellow {
  background: #fff9c4;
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
  background: #e3f2fd !important;
}
.grp-row td {
  height: 38px;
  background: #e8eef5 !important;
  font-weight: 700;
  color: #263238;
  cursor: pointer;
}
.grp-label {
  font-size: 11px;
}
.grp-l1,
.grp-l2 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.grp-l2 {
  font-weight: 400;
  color: #546e7a;
  padding-left: 12px;
}
.gt tfoot td {
  background: #eceff1;
  border: 1px solid #bdbdbd;
  height: 26px;
  padding: 0 6px;
  font-size: 11px;
}
.p0 {
  padding: 0 !important;
}
.gt-lbl {
  background: #f5f5f5 !important;
  color: #555;
  font-size: 10px;
}
.kosong {
  padding: 14px 10px !important;
  color: #757575;
  font-style: italic;
  text-align: center;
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

.btn-del {
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  padding: 3px 5px;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
}
.btn-del:hover {
  background: #ffebee;
  border-radius: 2px;
}
</style>
