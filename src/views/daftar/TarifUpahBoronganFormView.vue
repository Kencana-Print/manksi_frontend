<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useToast } from "vue-toastification";
import { IconCoin, IconPlus, IconTrash } from "@tabler/icons-vue";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import * as formSvc from "@/services/master/tarifUpahFormService";
import type {
  DivisiUpah,
  StatusKaryawanBaru,
  TarifUpahDetail,
  TarifUpahPayload,
} from "@/services/master/tarifUpahFormService";

const toast = useToast();

// Struktur tarif divisi lain belum ada (upah per pcs); saat ini hanya Cetak
const DIVISI: DivisiUpah = "CETAK";

// ── Model ──
// Semua isian berupa teks supaya koma desimal dan titik ribuan bisa diketik
// apa adanya; diubah ke angka saat simpan. Kunci k hanya untuk v-for.
interface BarisPlangkan {
  k: number;
  jumlah: string;
  lebar: string;
  tarif: string;
}
interface BarisBonus {
  k: number;
  dariM: string;
  tarif: string;
}
interface BarisBaru {
  k: number;
  status: StatusKaryawanBaru;
  bulan: string;
  tarif: string;
  subsidi: string;
}
interface BarisPremi {
  k: number;
  tahunMulai: string;
  premi: string;
}

type KunciParam =
  | "lemburPerJam"
  | "lemburPengaliLibur"
  | "uangMakan"
  | "minJamLemburMakan"
  | "minHadirPremi"
  | "targetM"
  | "faktorPendek"
  | "ambangPendekM"
  | "pengaliPoolLibur";

interface FormState {
  id: number | null;
  divisi: DivisiUpah;
  berlakuMulai: string;
  keterangan: string;
  lemburPerJam: string;
  lemburPengaliLibur: string;
  uangMakan: string;
  minJamLemburMakan: string;
  minHadirPremi: string;
  targetM: string;
  faktorPendek: string;
  ambangPendekM: string;
  pengaliPoolLibur: string;
  plangkan: BarisPlangkan[];
  bonus: BarisBonus[];
  baru: BarisBaru[];
  premi: BarisPremi[];
}

let urut = 0;
const kunciBaru = (): number => ++urut;

const defaultData = (): FormState => ({
  id: null,
  divisi: DIVISI,
  berlakuMulai: "",
  keterangan: "",
  lemburPerJam: "",
  lemburPengaliLibur: "",
  uangMakan: "",
  minJamLemburMakan: "",
  minHadirPremi: "",
  targetM: "",
  faktorPendek: "",
  ambangPendekM: "",
  pengaliPoolLibur: "",
  plangkan: [],
  bonus: [],
  baru: [],
  premi: [],
});

// ── Angka ──
interface OpsiAngka {
  /** titik = pemisah ribuan ("3.500" = 3500) */
  ribuan?: boolean;
  bulat?: boolean;
  min?: number;
  max?: number;
}

// NaN bila bukan angka tidak negatif. Koma = desimal.
const bacaAngka = (teks: string, o: OpsiAngka = {}): number => {
  let t = teks.trim();
  if (t === "") return NaN;
  if (o.bulat) return /^\d+$/.test(t) ? Number(t) : NaN;
  if (o.ribuan && /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) {
    t = t.replace(/\./g, "");
  }
  t = t.replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};

const angkaOk = (teks: string, o: OpsiAngka = {}): boolean => {
  const n = bacaAngka(teks, o);
  return !Number.isNaN(n) && n >= (o.min ?? 0) && n <= (o.max ?? 9999999999);
};

// Angka dari server ke teks isian (koma desimal)
const teks = (n: number | null, desimal?: number): string => {
  if (n === null) return "";
  const s = desimal === undefined ? String(n) : n.toFixed(desimal);
  return s.replace(".", ",");
};

// ── Parameter (kolom kiri) ──
interface DefParam {
  key: KunciParam;
  label: string;
  satuan: string;
  opsi: OpsiAngka;
}

const KELOMPOK_PARAM: { judul: string; items: DefParam[] }[] = [
  {
    judul: "Lembur dan uang makan",
    items: [
      {
        key: "lemburPerJam",
        label: "Lembur / jam",
        satuan: "Rp",
        opsi: { ribuan: true, max: 9999999 },
      },
      {
        key: "lemburPengaliLibur",
        label: "Lembur libur",
        satuan: "x",
        opsi: { min: 1, max: 99.99 },
      },
      {
        key: "uangMakan",
        label: "Uang makan",
        satuan: "Rp/hari",
        opsi: { ribuan: true, max: 9999999 },
      },
      {
        key: "minJamLemburMakan",
        label: "Min. jam lembur",
        satuan: "jam",
        opsi: { bulat: true, max: 24 },
      },
    ],
  },
  {
    judul: "Premi",
    items: [
      {
        key: "minHadirPremi",
        label: "Min. hadir",
        satuan: "hari",
        opsi: { bulat: true, min: 1, max: 7 },
      },
    ],
  },
  {
    judul: "Bonus target",
    items: [
      {
        key: "targetM",
        label: "Target",
        satuan: "m/periode",
        opsi: { ribuan: true, min: 1 },
      },
    ],
  },
  {
    judul: "Order pendek dan hari libur",
    items: [
      {
        key: "faktorPendek",
        label: "Faktor pendek",
        satuan: "x",
        opsi: { min: 1, max: 99.99 },
      },
      {
        key: "ambangPendekM",
        label: "Batas pendek",
        satuan: "m",
        opsi: { ribuan: true },
      },
      {
        key: "pengaliPoolLibur",
        label: "Upah libur",
        satuan: "x",
        opsi: { min: 1, max: 99.99 },
      },
    ],
  },
];

const SEMUA_PARAM: DefParam[] = KELOMPOK_PARAM.flatMap((g) => g.items);

// ── Opsi angka per kolom tabel ──
const OPSI_PLANGKAN_JUMLAH: OpsiAngka = { bulat: true, min: 1, max: 99 };
const OPSI_PLANGKAN_LEBAR: OpsiAngka = { min: 0.01, max: 99.99 };
const OPSI_RUPIAH: OpsiAngka = { ribuan: true, max: 9999999 };
const OPSI_METER: OpsiAngka = { ribuan: true };
const OPSI_BULAN: OpsiAngka = { bulat: true, min: 1, max: 99 };
const OPSI_PECAHAN: OpsiAngka = { max: 1 };
const OPSI_TAHUN: OpsiAngka = { bulat: true, max: 99 };

// ── Server <-> form ──
const dariServer = (d: TarifUpahDetail): FormState => ({
  id: d.Id,
  divisi: d.Divisi,
  berlakuMulai: d.BerlakuMulai,
  keterangan: d.Keterangan,
  lemburPerJam: teks(d.LemburPerJam),
  lemburPengaliLibur: teks(d.LemburPengaliLibur),
  uangMakan: teks(d.UangMakan),
  minJamLemburMakan: teks(d.MinJamLemburMakan),
  minHadirPremi: teks(d.MinHadirPremi),
  targetM: teks(d.TargetM),
  faktorPendek: teks(d.FaktorPendek),
  ambangPendekM: teks(d.AmbangPendekM),
  pengaliPoolLibur: teks(d.PengaliPoolLibur),
  plangkan: d.Plangkan.map((r) => ({
    k: kunciBaru(),
    jumlah: teks(r.Jumlah),
    lebar: teks(r.Lebar, 2),
    tarif: teks(r.Tarif),
  })),
  bonus: d.Bonus.map((r) => ({
    k: kunciBaru(),
    dariM: teks(r.DariM),
    tarif: teks(r.Tarif),
  })),
  baru: d.Status.map((r) => ({
    k: kunciBaru(),
    status: r.Status,
    bulan: teks(r.Bulan),
    tarif: teks(r.Tarif, 2),
    subsidi: teks(r.Subsidi, 2),
  })),
  premi: d.Premi.map((r) => ({
    k: kunciBaru(),
    tahunMulai: teks(r.TahunMulai),
    premi: teks(r.Premi),
  })),
});

const bangunPayload = (f: FormState): TarifUpahPayload => ({
  divisi: f.divisi,
  berlakuMulai: f.berlakuMulai,
  keterangan: f.keterangan.trim(),
  lemburPerJam: bacaAngka(f.lemburPerJam, { ribuan: true }),
  lemburPengaliLibur: bacaAngka(f.lemburPengaliLibur),
  uangMakan: bacaAngka(f.uangMakan, { ribuan: true }),
  minJamLemburMakan: bacaAngka(f.minJamLemburMakan, { bulat: true }),
  minHadirPremi: bacaAngka(f.minHadirPremi, { bulat: true }),
  targetM: bacaAngka(f.targetM, { ribuan: true }),
  faktorPendek: bacaAngka(f.faktorPendek),
  ambangPendekM: bacaAngka(f.ambangPendekM, { ribuan: true }),
  pengaliPoolLibur: bacaAngka(f.pengaliPoolLibur),
  plangkan: f.plangkan.map((r) => ({
    jumlah: bacaAngka(r.jumlah, { bulat: true }),
    lebar: bacaAngka(r.lebar),
    tarif: bacaAngka(r.tarif, { ribuan: true }),
  })),
  bonus: f.bonus.map((r) => ({
    dariM: bacaAngka(r.dariM, { ribuan: true }),
    tarif: bacaAngka(r.tarif, { ribuan: true }),
  })),
  status: f.baru.map((r) => ({
    status: r.status,
    bulan: bacaAngka(r.bulan, { bulat: true }),
    tarif: bacaAngka(r.tarif),
    subsidi: bacaAngka(r.subsidi),
  })),
  premi: f.premi.map((r) => ({
    tahunMulai: bacaAngka(r.tahunMulai, { bulat: true }),
    premi: bacaAngka(r.premi, { ribuan: true }),
  })),
});

// ── Form ──
const tabAktif = ref("plangkan");

const {
  isEditMode,
  isLoading,
  isSaving,
  isDirty,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  executeSave,
  executeCancel,
  executeClose,
  params,
} = useForm<FormState>({
  menuId: "2002",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> =>
    dariServer(await formSvc.muat(Number(params.kode))),
  submitApi: async (data: FormState) => {
    const payload = bangunPayload(data);
    if (data.id === null) {
      await formSvc.create(payload);
    } else {
      await formSvc.update(data.id, payload);
    }
    toast.success("Tarif upah berhasil disimpan.");
  },
  onSuccessRoute: "/daftar/tarif-upah-borongan",
  onFormReset: () => {
    muatAwal();
  },
});

// Versi baru dimulai dari salinan versi terbaru; yang diubah hanya angka
// yang memang berubah.
const muatAwal = async () => {
  if (isEditMode.value) return;
  isLoading.value = true;
  try {
    const d = await formSvc.muatTerbaru(DIVISI);
    if (d) formData.value = dariServer(d);
  } catch (e: unknown) {
    toast.error(formSvc.pesanError(e, "Gagal memuat tarif terbaru."));
  } finally {
    await nextTick();
    isDirty.value = false;
    isLoading.value = false;
  }
};

onMounted(muatAwal);

// ── Baris tabel ──
const tambahPlangkan = () => {
  const list = formData.value.plangkan;
  const akhir = list.length > 0 ? list[list.length - 1] : null;
  const jumlah = akhir ? bacaAngka(akhir.jumlah, { bulat: true }) : NaN;
  list.push({
    k: kunciBaru(),
    lebar: akhir?.lebar ?? "",
    jumlah: Number.isNaN(jumlah) ? "1" : String(jumlah + 1),
    tarif: "",
  });
};

const tambahBonus = () => {
  formData.value.bonus.push({ k: kunciBaru(), dariM: "", tarif: "" });
};

const tambahBaru = () => {
  const list = formData.value.baru;
  const akhir = list.length > 0 ? list[list.length - 1] : null;
  const bulan = akhir ? bacaAngka(akhir.bulan, { bulat: true }) : NaN;
  list.push({
    k: kunciBaru(),
    status: akhir?.status ?? "BELUM",
    bulan: Number.isNaN(bulan) ? "1" : String(bulan + 1),
    tarif: "",
    subsidi: "",
  });
};

const tambahPremi = () => {
  formData.value.premi.push({ k: kunciBaru(), tahunMulai: "", premi: "" });
};

const hapusBaris = <T extends { k: number }>(list: T[], baris: T) => {
  const i = list.findIndex((r) => r.k === baris.k);
  if (i >= 0) list.splice(i, 1);
};

// ── Validasi ──
// Hanya kelengkapan dan angka; aturan urutan (plangkan 1..N, bulan 1..N,
// baris pertama bonus/premi = 0) dijaga server dan pesannya ditampilkan.
const cariMasalah = (): string | null => {
  const f = formData.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.berlakuMulai)) {
    return "Tanggal berlaku belum diisi.";
  }
  const param = SEMUA_PARAM.find((d) => !angkaOk(f[d.key], d.opsi));
  if (param) return `${param.label} belum valid.`;

  const p = f.plangkan.findIndex(
    (r) =>
      !angkaOk(r.jumlah, OPSI_PLANGKAN_JUMLAH) ||
      !angkaOk(r.lebar, OPSI_PLANGKAN_LEBAR) ||
      !angkaOk(r.tarif, { ...OPSI_RUPIAH, min: 0.01 }),
  );
  if (f.plangkan.length === 0) return "Tarif plangkan belum diisi.";
  if (p >= 0) return `Plangkan baris ${p + 1} belum valid.`;

  const b = f.bonus.findIndex(
    (r) => !angkaOk(r.dariM, OPSI_METER) || !angkaOk(r.tarif, OPSI_RUPIAH),
  );
  if (f.bonus.length === 0) return "Tarif bonus belum diisi.";
  if (b >= 0) return `Bonus baris ${b + 1} belum valid.`;

  const s = f.baru.findIndex(
    (r) =>
      !angkaOk(r.bulan, OPSI_BULAN) ||
      !angkaOk(r.tarif, OPSI_PECAHAN) ||
      !angkaOk(r.subsidi, OPSI_PECAHAN),
  );
  if (s >= 0) return `Karyawan baru baris ${s + 1} belum valid.`;

  const m = f.premi.findIndex(
    (r) => !angkaOk(r.tahunMulai, OPSI_TAHUN) || !angkaOk(r.premi, OPSI_RUPIAH),
  );
  if (f.premi.length === 0) return "Tarif premi belum diisi.";
  if (m >= 0) return `Premi baris ${m + 1} belum valid.`;

  return null;
};

const validateSave = () => {
  const masalah = cariMasalah();
  if (masalah) {
    toast.warning(masalah);
    return;
  }
  showSaveDialog.value = true;
};

const judul = computed(() =>
  isEditMode.value ? "Ubah Tarif Upah Borongan" : "Tambah Tarif Upah Borongan",
);
</script>

<template>
  <BaseForm
    :title="judul"
    menu-id="2002"
    :icon="IconCoin"
    :is-loading="isLoading"
    :is-saving="isSaving"
    item-name="Tarif Upah Borongan"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #dialog-warning>
      <div class="dlg-warn">
        Tarif ini dipakai untuk periode gaji yang mulai pada atau setelah
        Tanggal Berlaku.
      </div>
    </template>

    <!-- ══ KOLOM KIRI: parameter ══ -->
    <template #left-column>
      <div class="tu-left">
        <div class="fr">
          <label class="lbl">Berlaku mulai <span class="req">*</span></label>
          <input v-model="formData.berlakuMulai" type="date" class="inp grow" />
        </div>
        <div class="fr">
          <label class="lbl">Divisi</label>
          <input :value="formData.divisi" readonly class="inp ro grow" />
        </div>
        <div class="fr">
          <label class="lbl">Keterangan</label>
          <input
            v-model="formData.keterangan"
            class="inp grow"
            maxlength="200"
          />
        </div>

        <template v-for="g in KELOMPOK_PARAM" :key="g.judul">
          <div class="sep" />
          <div class="grp-title">{{ g.judul }}</div>
          <div v-for="d in g.items" :key="d.key" class="fr">
            <label class="lbl">{{ d.label }}</label>
            <input
              v-model="formData[d.key]"
              v-select-on-focus
              type="text"
              inputmode="decimal"
              class="inp tr grow"
              :class="{ bad: !angkaOk(formData[d.key], d.opsi) }"
            />
            <span class="sat">{{ d.satuan }}</span>
          </div>
        </template>

        <div class="sep" />
        <div class="hint">
          Koma = desimal. Titik = pemisah ribuan pada kolom rupiah dan meter
          (3.500 = 3500).
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN: daftar tarif ══ -->
    <template #right-column>
      <div class="rc-wrap">
        <v-tabs v-model="tabAktif" density="compact" class="tab-header">
          <v-tab value="plangkan" class="tab-item">
            Plangkan
            <v-chip
              size="x-small"
              color="blue-grey"
              variant="flat"
              class="ml-1"
              >{{ formData.plangkan.length }}</v-chip
            >
          </v-tab>
          <v-tab value="bonus" class="tab-item">
            Bonus
            <v-chip
              size="x-small"
              color="blue-grey"
              variant="flat"
              class="ml-1"
              >{{ formData.bonus.length }}</v-chip
            >
          </v-tab>
          <v-tab value="baru" class="tab-item">
            Karyawan Baru
            <v-chip
              size="x-small"
              color="blue-grey"
              variant="flat"
              class="ml-1"
              >{{ formData.baru.length }}</v-chip
            >
          </v-tab>
          <v-tab value="premi" class="tab-item">
            Premi
            <v-chip
              size="x-small"
              color="blue-grey"
              variant="flat"
              class="ml-1"
              >{{ formData.premi.length }}</v-chip
            >
          </v-tab>
        </v-tabs>

        <v-tabs-window v-model="tabAktif" class="tab-content">
          <!-- ── Plangkan ── -->
          <v-tabs-window-item value="plangkan" class="tab-pane">
            <div class="tbl-hdr">
              <span
                >Tarif per meter menurut lebar kain dan jumlah plangkan</span
              >
              <button type="button" class="btn-add" @click="tambahPlangkan">
                <IconPlus :size="12" /> Tambah Baris
              </button>
            </div>
            <div class="tab-info">
              Untuk lebar baru: tambah baris, ubah lebar, lalu isi jumlah
              plangkan mulai 1. Jumlah plangkan tiap lebar harus berurutan tanpa
              lompat.
            </div>
            <div class="tbl-wrap">
              <table class="gt">
                <thead>
                  <tr>
                    <th class="w-40">#</th>
                    <th class="w-120">Lebar Kain (m)</th>
                    <th class="w-120">Jumlah Plangkan</th>
                    <th class="w-140">Tarif (Rp/m)</th>
                    <th class="w-40" />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in formData.plangkan" :key="r.k">
                    <td class="tc">{{ i + 1 }}</td>
                    <td>
                      <input
                        v-model="r.lebar"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.lebar, OPSI_PLANGKAN_LEBAR) }"
                      />
                    </td>
                    <td>
                      <input
                        v-model="r.jumlah"
                        v-select-on-focus
                        inputmode="numeric"
                        class="cell tr"
                        :class="{
                          bad: !angkaOk(r.jumlah, OPSI_PLANGKAN_JUMLAH),
                        }"
                      />
                    </td>
                    <td>
                      <input
                        v-model="r.tarif"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{
                          bad: !angkaOk(r.tarif, { ...OPSI_RUPIAH, min: 0.01 }),
                        }"
                      />
                    </td>
                    <td class="tc">
                      <button
                        type="button"
                        class="btn-del"
                        title="Hapus baris"
                        @click="hapusBaris(formData.plangkan, r)"
                      >
                        <IconTrash :size="13" />
                      </button>
                    </td>
                  </tr>
                  <tr v-if="formData.plangkan.length === 0">
                    <td colspan="5" class="kosong">
                      Belum ada tarif plangkan.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </v-tabs-window-item>

          <!-- ── Bonus ── -->
          <v-tabs-window-item value="bonus" class="tab-pane">
            <div class="tbl-hdr">
              <span>Tarif bonus di atas target meter</span>
              <button type="button" class="btn-add" @click="tambahBonus">
                <IconPlus :size="12" /> Tambah Baris
              </button>
            </div>
            <div class="tab-info">
              Bertingkat: tarif tiap baris hanya berlaku untuk meter di atas
              target mulai batas barisnya sampai batas baris berikutnya, bukan
              untuk seluruh meter. Baris pertama harus mulai dari 0.
            </div>
            <div class="tbl-wrap">
              <table class="gt">
                <thead>
                  <tr>
                    <th class="w-40">#</th>
                    <th class="w-160">Mulai dari (m di atas target)</th>
                    <th class="w-140">Tarif (Rp/m)</th>
                    <th class="w-40" />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in formData.bonus" :key="r.k">
                    <td class="tc">{{ i + 1 }}</td>
                    <td>
                      <input
                        v-model="r.dariM"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.dariM, OPSI_METER) }"
                      />
                    </td>
                    <td>
                      <input
                        v-model="r.tarif"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.tarif, OPSI_RUPIAH) }"
                      />
                    </td>
                    <td class="tc">
                      <button
                        type="button"
                        class="btn-del"
                        title="Hapus baris"
                        @click="hapusBaris(formData.bonus, r)"
                      >
                        <IconTrash :size="13" />
                      </button>
                    </td>
                  </tr>
                  <tr v-if="formData.bonus.length === 0">
                    <td colspan="4" class="kosong">Belum ada tarif bonus.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </v-tabs-window-item>

          <!-- ── Karyawan baru ── -->
          <v-tabs-window-item value="baru" class="tab-pane">
            <div class="tbl-hdr">
              <span>Persentase upah karyawan baru</span>
              <button type="button" class="btn-add" @click="tambahBaru">
                <IconPlus :size="12" /> Tambah Baris
              </button>
            </div>
            <div class="tab-info">
              Isi pecahan 0 sampai 1 (0,40 = 40%). Bulan tiap status harus
              berurutan dari 1. Setelah bulan terakhir, karyawan otomatis
              dibayar 100%. Boleh dikosongkan.
            </div>
            <div class="tbl-wrap">
              <table class="gt">
                <thead>
                  <tr>
                    <th class="w-40">#</th>
                    <th class="w-120">Status</th>
                    <th class="w-100">Bulan Ke</th>
                    <th class="w-120">Tarif</th>
                    <th class="w-120">Subsidi</th>
                    <th class="w-40" />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in formData.baru" :key="r.k">
                    <td class="tc">{{ i + 1 }}</td>
                    <td>
                      <select v-model="r.status" class="cell">
                        <option value="BELUM">BELUM</option>
                        <option value="SUDAH">SUDAH</option>
                      </select>
                    </td>
                    <td>
                      <input
                        v-model="r.bulan"
                        v-select-on-focus
                        inputmode="numeric"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.bulan, OPSI_BULAN) }"
                      />
                    </td>
                    <td>
                      <input
                        v-model="r.tarif"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.tarif, OPSI_PECAHAN) }"
                      />
                    </td>
                    <td>
                      <input
                        v-model="r.subsidi"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.subsidi, OPSI_PECAHAN) }"
                      />
                    </td>
                    <td class="tc">
                      <button
                        type="button"
                        class="btn-del"
                        title="Hapus baris"
                        @click="hapusBaris(formData.baru, r)"
                      >
                        <IconTrash :size="13" />
                      </button>
                    </td>
                  </tr>
                  <tr v-if="formData.baru.length === 0">
                    <td colspan="6" class="kosong">
                      Belum ada aturan karyawan baru.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </v-tabs-window-item>

          <!-- ── Premi ── -->
          <v-tabs-window-item value="premi" class="tab-pane">
            <div class="tbl-hdr">
              <span>Premi per periode menurut masa kerja</span>
              <button type="button" class="btn-add" @click="tambahPremi">
                <IconPlus :size="12" /> Tambah Baris
              </button>
            </div>
            <div class="tab-info">
              Masa kerja dihitung dari tanggal masuk di HRD. Baris pertama harus
              mulai dari tahun 0.
            </div>
            <div class="tbl-wrap">
              <table class="gt">
                <thead>
                  <tr>
                    <th class="w-40">#</th>
                    <th class="w-140">Mulai Tahun Ke</th>
                    <th class="w-140">Premi (Rp/periode)</th>
                    <th class="w-40" />
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in formData.premi" :key="r.k">
                    <td class="tc">{{ i + 1 }}</td>
                    <td>
                      <input
                        v-model="r.tahunMulai"
                        v-select-on-focus
                        inputmode="numeric"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.tahunMulai, OPSI_TAHUN) }"
                      />
                    </td>
                    <td>
                      <input
                        v-model="r.premi"
                        v-select-on-focus
                        inputmode="decimal"
                        class="cell tr"
                        :class="{ bad: !angkaOk(r.premi, OPSI_RUPIAH) }"
                      />
                    </td>
                    <td class="tc">
                      <button
                        type="button"
                        class="btn-del"
                        title="Hapus baris"
                        @click="hapusBaris(formData.premi, r)"
                      >
                        <IconTrash :size="13" />
                      </button>
                    </td>
                  </tr>
                  <tr v-if="formData.premi.length === 0">
                    <td colspan="4" class="kosong">Belum ada tarif premi.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </v-tabs-window-item>
        </v-tabs-window>
      </div>
    </template>
  </BaseForm>
</template>

<style scoped>
.dlg-warn {
  font-size: 11px;
  color: #757575;
}

/* ── Kolom kiri ── */
.tu-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  background: white;
}
.fr {
  display: flex;
  align-items: center;
  min-height: 24px;
  gap: 4px;
  width: 100%;
}
.lbl {
  width: 92px;
  flex-shrink: 0;
  font-weight: 600;
  color: #333;
  font-size: 11px;
}
.req {
  color: #e53935;
}
.sat {
  width: 52px;
  flex-shrink: 0;
  color: #757575;
  font-size: 10px;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
  width: 100%;
}
.grp-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin: 2px 0;
}
.hint {
  font-size: 10px;
  color: #757575;
  line-height: 1.4;
}
.grow {
  flex: 1;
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
.bad {
  border-color: #e53935 !important;
  background: #ffebee !important;
}

/* ── Kolom kanan ── */
.rc-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: white;
}
.tab-header {
  flex-shrink: 0;
  border-bottom: 2px solid #e0e0e0;
}
.tab-item {
  font-size: 11px !important;
  font-weight: 600 !important;
  text-transform: none !important;
  min-width: 110px !important;
}
.tab-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.tab-pane {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 0 !important;
}
.tbl-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 10px;
  font-size: 11px;
  font-weight: 700;
  background: #1565c0;
  color: white;
  flex-shrink: 0;
}
.btn-add {
  display: flex;
  align-items: center;
  gap: 3px;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.5);
  color: white;
  padding: 2px 8px;
  border-radius: 3px;
  cursor: pointer;
  font-size: 11px;
}
.btn-add:hover {
  background: rgba(255, 255, 255, 0.35);
}
.tab-info {
  font-size: 10px;
  color: #555;
  padding: 4px 10px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
  flex-shrink: 0;
  line-height: 1.4;
}
.tbl-wrap {
  flex: 1;
  overflow: auto;
  min-height: 0;
  border: 1px solid #bdbdbd;
  border-top: none;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.gt thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #455a64;
  color: white;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
  border-bottom: 2px solid #37474f;
  font-weight: 700;
  font-size: 10px;
  text-transform: uppercase;
  padding: 4px 6px;
  text-align: left;
}
.gt tbody td {
  padding: 2px 4px;
  border-bottom: 1px solid #eee;
}
.gt tbody tr:hover {
  background: #e3f2fd;
}
.cell {
  width: 100%;
  height: 24px;
  border: 1px solid #bdbdbd;
  padding: 0 5px;
  font-size: 11px;
  font-family: inherit;
  background: white;
  outline: none;
  box-sizing: border-box;
  color: #212121;
}
.cell:focus {
  border-color: #1565c0;
}
.kosong {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 16px 0;
}
.btn-del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: #c62828;
  cursor: pointer;
  border-radius: 3px;
}
.btn-del:hover {
  background: #ffebee;
}
.w-40 {
  width: 40px;
}
.w-100 {
  width: 100px;
}
.w-120 {
  width: 120px;
}
.w-140 {
  width: 140px;
}
.w-160 {
  width: 160px;
}
</style>
