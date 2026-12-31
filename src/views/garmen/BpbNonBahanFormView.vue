<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { bpbNonBahanFormService } from "@/services/garmen/bpbNonBahanFormService";
import { IconPackage, IconSearch, IconPrinter } from "@tabler/icons-vue";

// Lookups
import PermintaanBeliSearchModal from "@/components/lookups/PermintaanBeliSearchModal.vue";
import PermintaanBarangSearchModal from "@/components/lookups/PermintaanBarangSearchModal.vue";
import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";
import PoNonBahanSearchModal from "@/components/lookups/PoNonBahanSearchModal.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";

const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const tabsStore = useTabsStore();

const isEditMode = computed(() => !!route.params.nomor);
const formJenis = ref(
  typeof route.params.jenis === "string" ? route.params.jenis : "ACCESORIES",
);

// ── Tanggal lokal (hindari UTC shift) ──
const toLocalDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
};
const todayLocal = toLocalDate(new Date());

const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${day}-${month}-${year}`;
};

// --- STATE MODAL & FLAGS ---
const showMintaModal = ref(false);
const showMintaBarangModal = ref(false);
const minDipilih = ref(false);
const showPoModal = ref(false);
const showSupModal = ref(false);
const activeSpkIndex = ref(-1);
const showSpkModal = ref(false);

// Initial Data Structure (Sesuai BaseForm)
const defaultData = {
  header: {
    bpb_nomor: "",
    bpb_jenis: formJenis.value,
    bpb_tanggal: todayLocal,
    bpb_mb_nomor: "",
    bpb_min_nomor: "",
    mb_daftar: "",
    bpb_po_nomor: "",
    bpb_sup_kode: "",
    sup_nama: "",
    sup_alamat: "",
    sup_kota: "",
    bpb_ket: "",
    ketpo: "",
    tglminta: "",
    tglpo: "",
    po_mb_daftar: "",
    tujuanTurun: "",
    isTutupBuku: false,
    hasVoucher: false,
    pin_status: "",
  },
  detail: [] as any[],
};

// Hak Akses Flags
const canSeeSup = computed(() => !!authStore.user?.flags?.lihatSup);
const canSeeBeli = computed(() => !!authStore.user?.flags?.lihatBeli);
const isDetailRinci = computed(() =>
  ["SPAREPART", "ATK/RTK", "ASET"].includes(String(formJenis.value)),
);
// Aset selalu masuk P04; samakan dengan KECAB_ASET di backend
const KECAB_ASET = "P04";
const cabangTujuan = computed(() =>
  formJenis.value === "ASET" ? KECAB_ASET : authStore.user?.cabang || "",
);
const TUJUAN_TURUN_LABEL: Record<string, string> = {
  P02: "P02 - KALIOSO",
  P04: "P04 - JERON",
};
const tujuanTurunLabel = computed(() => {
  const kode = String(formData.value.header.tujuanTurun || "");
  return TUJUAN_TURUN_LABEL[kode] ?? kode;
});
const isSupLocked = computed(
  () =>
    !!formData.value.header.bpb_po_nomor ||
    !!formData.value.header.bpb_mb_nomor ||
    !!formData.value.header.bpb_min_nomor ||
    formData.value.header.hasVoucher,
);
// Sumber BPB: salah satu dari No. Minta Beli / No. Minta Barang / No. PO.
// Begitu salah satu terisi, dua lainnya terkunci.
const isSumberLocked = computed(
  () =>
    isEditMode.value ||
    minDipilih.value ||
    formData.value.header.bpb_mb_nomor !== "",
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
} = useForm({
  menuId: "67",
  initialData: JSON.parse(JSON.stringify(defaultData)),
  onFormReset: () => {
    formJenis.value =
      typeof route.params.jenis === "string"
        ? route.params.jenis
        : "ACCESORIES";
    formData.value.header = {
      bpb_nomor: "",
      bpb_jenis: formJenis.value,
      bpb_tanggal: todayLocal,
      bpb_mb_nomor: "",
      bpb_min_nomor: "",
      mb_daftar: "",
      bpb_po_nomor: "",
      bpb_sup_kode: "",
      sup_nama: "",
      sup_alamat: "",
      sup_kota: "",
      bpb_ket: "",
      ketpo: "",
      tglminta: "",
      tglpo: "",
      po_mb_daftar: "",
      tujuanTurun: "",
      isTutupBuku: false,
      hasVoucher: false,
      pin_status: "",
    };
    formData.value.detail = [];
    minDipilih.value = false;
    showMintaBarangModal.value = false;
    showMintaModal.value = false;
    showPoModal.value = false;
    showSupModal.value = false;
    activeSpkIndex.value = -1;
    showSpkModal.value = false;
  },
  fetchApi: async () => {
    const res = await bpbNonBahanFormService.getDetail(
      route.params.nomor as string,
    );
    const d = res.data.data;
    formJenis.value = d.header.bpb_jenis;
    return {
      header: {
        ...d.header,
        mb_daftar: d.header.bpb_min_nomor ? d.header.bpb_mb_nomor : "",
        bpb_tanggal: d.header.bpb_tanggal_fmt || todayLocal,
      },
      detail: d.detail || [],
    };
  },
  submitApi: async (data: any) => {
    return await bpbNonBahanFormService.saveData({
      isEdit: isEditMode.value,
      bpb_nomor: data.header.bpb_nomor,
      bpb_jenis: formJenis.value,
      bpb_tanggal: data.header.bpb_tanggal,
      bpb_mb_nomor: data.header.bpb_mb_nomor,
      bpb_min_nomor: data.header.bpb_min_nomor,
      bpb_po_nomor: data.header.bpb_po_nomor,
      bpb_sup_kode: data.header.bpb_sup_kode,
      bpb_ket: data.header.bpb_ket,
      detail: data.detail,
    });
  },
  onSuccess: (res: any) => {
    const nomor = res?.data?.data?.bpb_nomor;
    toast.success(
      nomor ? `BPB ${nomor} berhasil disimpan!` : "BPB Berhasil disimpan!",
    );
    const currentPath = route.path; // snapshot SEBELUM push
    router
      .push({ name: "BpbNonBahanGarmenBrowse" })
      .catch(() => {})
      .then(() => {
        tabsStore.closeTab(currentPath);
      });
  },
});

// --- LOOKUP CALLBACKS (Logic Kunci 1:1 Delphi) ---
const setPermintaan = async (v: any) => {
  formData.value.header.bpb_mb_nomor = v.Nomor;
  // Jika isi permintaan, kosongkan & lock input PO + Supplier
  formData.value.header.bpb_po_nomor = "";
  formData.value.header.tglpo = "";
  formData.value.header.ketpo = "";
  formData.value.header.po_mb_daftar = "";
  formData.value.header.bpb_sup_kode = "";
  formData.value.header.sup_nama = "";
  formData.value.header.sup_alamat = "";
  formData.value.header.sup_kota = "";

  try {
    isLoading.value = true;
    const res = await bpbNonBahanFormService.getPermintaanDetail(
      v.Nomor,
      formData.value.header.bpb_nomor,
    );
    formData.value.header.tglminta = res.data.data.header.tglminta;
    formData.value.header.tujuanTurun = res.data.data.header.tujuanTurun || "";
    formData.value.detail = res.data.data.detail;
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Gagal memuat rincian permintaan.",
    );
  } finally {
    isLoading.value = false;
  }
};

const setPermintaanBarang = async (v: { Nomor: string }) => {
  const h = formData.value.header;
  // Pilih Minta Barang: kosongkan PO + Supplier (terkunci)
  h.bpb_po_nomor = "";
  h.tglpo = "";
  h.ketpo = "";
  h.po_mb_daftar = "";
  h.bpb_sup_kode = "";
  h.sup_nama = "";
  h.sup_alamat = "";
  h.sup_kota = "";

  try {
    isLoading.value = true;
    const res = await bpbNonBahanFormService.getPermintaanBarangDetail(
      v.Nomor,
      formJenis.value,
    );
    const d = res.data.data;
    h.bpb_min_nomor = d.header.min_nomor;
    h.bpb_mb_nomor = ""; // diisi backend per baris (MB)
    h.mb_daftar = d.header.mb_daftar || "";
    h.tglminta = d.header.tglminta;
    h.tujuanTurun = d.header.tujuanTurun || "";
    formData.value.detail = d.detail;
    minDipilih.value = true;
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Gagal memuat rincian Permintaan Barang.",
    );
    h.bpb_min_nomor = "";
    minDipilih.value = false;
  } finally {
    isLoading.value = false;
  }
};

const setPo = async (v: any) => {
  formData.value.header.bpb_po_nomor = v.Nomor;

  try {
    isLoading.value = true;
    const res = await bpbNonBahanFormService.getPoDetail(
      v.Nomor,
      formData.value.header.bpb_nomor,
    );
    const hdr = res.data.data.header;

    // Autofill Permintaan, Tgl, Ket PO, & Supplier dari PO (lock Permintaan)
    formData.value.header.bpb_mb_nomor = hdr.po_mb_nomor;
    formData.value.header.tglminta = hdr.tglminta;
    formData.value.header.tglpo = hdr.tglpo;
    formData.value.header.ketpo = hdr.ketpo;
    formData.value.header.tujuanTurun = hdr.tujuanTurun || "";
    formData.value.header.po_mb_daftar = hdr.po_mb_daftar || "";
    formData.value.header.bpb_sup_kode = hdr.po_sup_kode;
    formData.value.header.sup_nama = hdr.sup_nama;
    formData.value.header.sup_alamat = hdr.sup_alamat;
    formData.value.header.sup_kota = hdr.sup_kota;

    formData.value.detail = res.data.data.detail;
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat rincian PO.");
  } finally {
    isLoading.value = false;
  }
};

const setSupplier = (v: any) => {
  formData.value.header.bpb_sup_kode = v.Kode;
  formData.value.header.sup_nama = v.Nama;
  formData.value.header.sup_alamat = v.Alamat;
  formData.value.header.sup_kota = v.Kota;
};

const openSpkModal = (idx: number) => {
  activeSpkIndex.value = idx;
  showSpkModal.value = true;
};

const setSpk = (v: any) => {
  const i = activeSpkIndex.value;
  if (i < 0) return;
  formData.value.detail[i].spk = v.Nomor;
  formData.value.detail[i].namaspk = v.Nama;
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: NO. PERMINTAAN
// ─────────────────────────────────────────────

const onMintaKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (!isSumberLocked.value) showMintaModal.value = true;
  }
};

const onMintaBarangKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (!isSumberLocked.value) showMintaBarangModal.value = true;
  }
};

const onMintaBarangEnter = async () => {
  const nomor = (formData.value.header.bpb_min_nomor || "")
    .trim()
    .toUpperCase();
  if (!nomor || isSumberLocked.value) return;
  await setPermintaanBarang({ Nomor: nomor });
};

const onMintaEnter = async () => {
  const nomor = (formData.value.header.bpb_mb_nomor || "").trim().toUpperCase();
  if (!nomor || isEditMode.value) return;

  try {
    isLoading.value = true;
    await setPermintaan({ Nomor: nomor });
  } catch (e: any) {
    toast.error(e.response?.data?.message || "No. Permintaan tidak ditemukan.");
    formData.value.header.bpb_mb_nomor = "";
  } finally {
    isLoading.value = false;
  }
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: NO. PO
// ─────────────────────────────────────────────

const onPoKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (!isSumberLocked.value) showPoModal.value = true;
  }
};

const onPoEnter = async () => {
  const nomor = (formData.value.header.bpb_po_nomor || "").trim().toUpperCase();
  if (!nomor || isEditMode.value) return;

  try {
    isLoading.value = true;
    await setPo({ Nomor: nomor });
  } catch (e: any) {
    toast.error(e.response?.data?.message || "No. PO tidak ditemukan.");
    formData.value.header.bpb_po_nomor = "";
  } finally {
    isLoading.value = false;
  }
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: SUPPLIER
// ─────────────────────────────────────────────

const onSupKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (!isSupLocked.value) showSupModal.value = true;
  }
};

const onSupEnter = async () => {
  const kode = (formData.value.header.bpb_sup_kode || "").trim().toUpperCase();
  if (!kode || isSupLocked.value) return;

  try {
    isLoading.value = true;
    const res = await bpbNonBahanFormService.getSupplierByKode(
      kode,
      formJenis.value,
    );
    setSupplier(res.data.data);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Kode supplier tidak ditemukan.");
    formData.value.header.bpb_sup_kode = "";
    formData.value.header.sup_nama = "";
    formData.value.header.sup_alamat = "";
    formData.value.header.sup_kota = "";
  } finally {
    isLoading.value = false;
  }
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: SPK DI GRID
// ─────────────────────────────────────────────

const onSpkKeydown = (e: KeyboardEvent, idx: number) => {
  if (e.key === "F1") {
    e.preventDefault();
    openSpkModal(idx);
  }
};

const onSpkEnter = async (idx: number) => {
  const nomor = (formData.value.detail[idx]?.spk || "").trim().toUpperCase();
  if (!nomor) {
    openSpkModal(idx);
    return;
  }

  try {
    isLoading.value = true;
    const res = await bpbNonBahanFormService.getSpkByNomor(nomor);
    const spk = res.data.data;
    formData.value.detail[idx].spk = spk.Nomor;
    formData.value.detail[idx].namaspk = spk.Nama;
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Nomor SPK tidak ditemukan.");
    formData.value.detail[idx].spk = "";
    formData.value.detail[idx].namaspk = "";
  } finally {
    isLoading.value = false;
  }
};

// --- VALIDATION BEFORE SAVE ---
const validateSave = () => {
  // 0. Tanpa PO, wajib salah satu: No. Minta Beli atau No. Minta Barang
  if (
    !isEditMode.value &&
    !formData.value.header.bpb_po_nomor &&
    !formData.value.header.bpb_mb_nomor &&
    !minDipilih.value
  )
    return toast.warning(
      "Isi No. Minta Beli atau No. Minta Barang (atau pilih No. PO).",
    );

  // 1. PIN status
  const pin = formData.value.header.pin_status;
  if (["MINTA", "WAIT", "TOLAK"].includes(pin))
    return toast.error(
      "Transaksi tsb sudah diclose.\nSilahkan minta approve untuk bisa menyimpan perubahan data.",
    );

  // 2. Tutup buku (sudah di backend, tapi beri warning awal di frontend)
  if (formData.value.header.isTutupBuku && pin !== "ACC")
    return toast.error(
      "Anda tidak boleh input di tanggal periode yg sudah diclose.",
    );

  // 3. Detail kosong
  const hasDetail = formData.value.detail.some(
    (d: any) => d.Nama && d.Nama !== "",
  );
  if (!hasDetail) return toast.warning("Detail harus diisi.");

  // 4. Total qty = 0
  const totalQty = formData.value.detail.reduce(
    (s: number, d: any) => s + Number(d.jumlah || 0),
    0,
  );
  if (totalQty === 0)
    return toast.warning("Jumlah kosong semua, belum bisa disimpan.");

  // 5. Voucher — paling akhir sebelum konfirmasi
  if (formData.value.header.hasVoucher)
    return toast.error(
      "BPB tsb sudah dibuatkan Voucher Pembelian.\nTidak bisa disimpan.",
    );

  // 6. Bersihkan baris kosong lalu konfirmasi
  formData.value.detail = formData.value.detail.filter(
    (d: any) => d.Kode?.trim() && Number(d.jumlah || 0) !== 0,
  );
  showSaveDialog.value = true;
};

// --- DIALOG CETAK ---
const formatQty = (val: any) => {
  return Number(val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

watch(
  () => formData.value.detail.map((d: any) => d.spk),
  (newVals, oldVals) => {
    newVals.forEach((spk: string, i: number) => {
      if (!spk && oldVals[i]) {
        formData.value.detail[i].namaspk = "";
      }
    });
  },
);
</script>

<template>
  <BaseForm
    :title="(isEditMode ? 'Ubah BPB ' : 'BPB ') + formJenis"
    menu-id="67"
    :icon="IconPackage"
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
    <template #dialog-warning>
      <v-alert
        v-if="formData.header.hasVoucher"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-2 text-caption"
      >
        BPB ini sudah tercatat dalam
        <strong>Voucher Pembelian (Invoice)</strong>. Data tidak dapat diubah.
      </v-alert>
      <v-alert
        v-else-if="formData.header.isTutupBuku"
        type="warning"
        variant="tonal"
        density="compact"
        class="mt-2 text-caption"
      >
        Periode tutup buku. Anda harus mengajukan PIN untuk mengubah data ini.
      </v-alert>
    </template>

    <template #left-column>
      <div class="desktop-form-section header-section hide-details">
        <div class="fr">
          <label class="lbl">Nomor BPB</label>
          <input
            :value="formData.header.bpb_nomor"
            class="inp ro text-primary font-weight-bold"
            placeholder="<-- Otomatis"
            readonly
          />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Tanggal</label>
          <input
            type="date"
            v-model="formData.header.bpb_tanggal"
            class="idate"
            :readonly="
              formData.header.isTutupBuku || formData.header.hasVoucher
            "
          />
        </div>

        <div class="fr mt-1">
          <label class="lbl">Cabang</label>
          <input
            :value="cabangTujuan"
            class="inp ro font-weight-bold text-primary"
            readonly
          />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Bagian</label>
          <input
            :value="authStore.user?.bagian || ''"
            class="inp ro"
            readonly
          />
        </div>

        <div class="sep mt-2 mb-2" />

        <div class="fr">
          <label class="lbl">No. Minta Beli</label>
          <div class="lkp-grp">
            <input
              v-model="formData.header.bpb_mb_nomor"
              class="inp"
              :class="{ ro: isSumberLocked }"
              :readonly="isSumberLocked"
              placeholder="F1 / nomor + Enter"
              style="text-transform: uppercase"
              @keydown="onMintaKeydown"
              @keydown.enter.prevent="onMintaEnter"
            />
            <button
              type="button"
              class="lkp-btn"
              :disabled="isSumberLocked"
              title="Cari Minta Beli (F1)"
              @click="showMintaModal = true"
            >
              <IconSearch :size="12" color="#1565c0" />
            </button>
          </div>
        </div>
        <div class="fr mt-1">
          <label class="lbl">No. Minta Barang</label>
          <div class="lkp-grp">
            <input
              v-model="formData.header.bpb_min_nomor"
              class="inp"
              :class="{ ro: isSumberLocked }"
              :readonly="isSumberLocked"
              placeholder="F1 / nomor + Enter"
              style="text-transform: uppercase"
              @keydown="onMintaBarangKeydown"
              @keydown.enter.prevent="onMintaBarangEnter"
            />
            <button
              type="button"
              class="lkp-btn"
              :disabled="isSumberLocked"
              title="Cari Minta Barang (F1)"
              @click="showMintaBarangModal = true"
            >
              <IconSearch :size="12" color="#1565c0" />
            </button>
          </div>
        </div>
        <div v-if="formData.header.mb_daftar" class="fr mt-1">
          <label class="lbl">Permintaan Pembelian</label>
          <input
            :value="formData.header.mb_daftar"
            class="inp ro"
            :title="formData.header.mb_daftar"
            readonly
          />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Tgl Permintaan</label>
          <input
            :value="formatDateLocal(formData.header.tglminta)"
            class="inp ro"
            readonly
          />
        </div>

        <div class="fr mt-1">
          <label class="lbl">No. PO</label>
          <div class="lkp-grp">
            <input
              v-model="formData.header.bpb_po_nomor"
              class="inp"
              :class="{ ro: isSumberLocked }"
              :readonly="isSumberLocked"
              placeholder="F1 / nomor + Enter"
              style="text-transform: uppercase"
              @keydown="onPoKeydown"
              @keydown.enter.prevent="onPoEnter"
            />
            <button
              type="button"
              class="lkp-btn"
              :disabled="isSumberLocked"
              title="Cari PO (F1)"
              @click="showPoModal = true"
            >
              <IconSearch :size="12" color="#1565c0" />
            </button>
          </div>
        </div>
        <div class="fr mt-1">
          <label class="lbl">Tgl PO</label>
          <input
            :value="formatDateLocal(formData.header.tglpo)"
            class="inp ro"
            readonly
          />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Ket. PO</label>
          <input :value="formData.header.ketpo" class="inp ro" readonly />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Tujuan Turun</label>
          <input :value="tujuanTurunLabel" class="inp ro" readonly />
        </div>

        <div
          v-if="formData.header.bpb_po_nomor && formData.header.po_mb_daftar"
          class="fr mt-1"
        >
          <label class="lbl">Permintaan PO</label>
          <input
            :value="formData.header.po_mb_daftar"
            class="inp ro"
            :title="formData.header.po_mb_daftar"
            readonly
          />
        </div>

        <template v-if="canSeeSup">
          <div class="sep mt-2 mb-2" />
          <div class="fr">
            <label class="lbl">Supplier</label>
            <div class="lkp-grp">
              <input
                v-model="formData.header.bpb_sup_kode"
                class="inp font-weight-bold text-primary"
                :class="{ ro: isSupLocked }"
                :readonly="isSupLocked"
                placeholder="F1 / kode + Enter"
                style="text-transform: uppercase"
                @keydown="onSupKeydown"
                @keydown.enter.prevent="onSupEnter"
              />
              <button
                type="button"
                class="lkp-btn"
                :disabled="isSupLocked"
                title="Cari Supplier (F1)"
                @click="showSupModal = true"
              >
                <IconSearch :size="12" color="#1565c0" />
              </button>
            </div>
          </div>
          <div class="fr mt-1">
            <label class="lbl">Nama Supplier</label>
            <input :value="formData.header.sup_nama" class="inp ro" readonly />
          </div>
          <div class="fr mt-1">
            <label class="lbl">Alamat / Kota</label>
            <input
              :value="
                formData.header.sup_alamat
                  ? `${formData.header.sup_alamat}, ${formData.header.sup_kota}`
                  : ''
              "
              class="inp ro"
              readonly
            />
          </div>
        </template>

        <div class="sep mt-2 mb-2" />
        <div class="fr" style="align-items: flex-start">
          <label class="lbl pt-1">Ket. BPB</label>
          <textarea
            v-model="formData.header.bpb_ket"
            class="ta"
            rows="3"
            placeholder="Notes Penerimaan..."
            :readonly="
              formData.header.isTutupBuku || formData.header.hasVoucher
            "
          />
        </div>
      </div>
    </template>

    <template #right-column>
      <div class="right-content-wrapper d-flex flex-column h-100 gap-2 pa-2">
        <div class="tbl-header blue">
          <span class="font-weight-bold">Rincian Barang Diterima (BPB)</span>
        </div>
        <div class="tbl-wrap flex-grow-1">
          <table class="gt">
            <thead>
              <tr>
                <th style="width: 40px" class="text-center">No</th>
                <th style="width: 100px">Kode</th>
                <th style="min-width: 200px">Nama Bahan</th>
                <th v-if="formData.header.bpb_min_nomor" class="th-mb">
                  Perm. Pembelian
                </th>
                <th style="width: 60px" class="text-center">Satuan</th>
                <th style="width: 80px" class="text-right">Minta/PO</th>
                <th style="width: 80px" class="text-right">Sudah</th>
                <th style="width: 80px" class="text-right">Kurang</th>
                <th
                  style="width: 90px; background: #ffeb3b"
                  class="text-right text-dark"
                >
                  Jumlah Terima
                </th>
                <th v-if="formJenis === 'ACCESORIES'" style="width: 110px">
                  SPK
                </th>
                <th v-if="formJenis === 'ACCESORIES'" style="min-width: 140px">
                  Nama SPK
                </th>
                <th v-if="isDetailRinci" style="min-width: 130px">
                  Spesifikasi
                </th>
                <th v-if="isDetailRinci" style="min-width: 130px">Kegunaan</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in formData.detail" :key="idx">
                <td class="text-center gt-lbl">{{ Number(idx) + 1 }}</td>
                <td class="fw-mono text-primary px-2 font-weight-bold">
                  {{ item.Kode || item.pod_brg_kode || item.bpbd_brg_kode }}
                </td>
                <td class="px-2 font-weight-bold truncate" :title="item.Nama">
                  {{ item.Nama }}
                </td>
                <td
                  v-if="formData.header.bpb_min_nomor"
                  class="px-2 fw-mono ro"
                >
                  {{ item.mb || formData.header.bpb_mb_nomor }}
                </td>
                <td class="text-center text-grey-darken-1">
                  {{ item.Satuan }}
                </td>
                <td class="text-right px-2 ro text-grey">
                  {{ formatQty(item.minta) }}
                </td>
                <td class="text-right px-2 ro text-grey">
                  {{ formatQty(item.sudah) }}
                </td>
                <td class="text-right px-2 ro text-error font-weight-bold">
                  {{ formatQty(item.kurang) }}
                </td>

                <td class="p0">
                  <input
                    v-model.number="item.jumlah"
                    type="number"
                    class="ci text-right font-weight-bold text-success"
                    :class="{
                      ro:
                        formData.header.isTutupBuku ||
                        formData.header.hasVoucher,
                    }"
                    :readonly="
                      formData.header.isTutupBuku || formData.header.hasVoucher
                    "
                    v-select-on-focus
                  />
                </td>

                <td v-if="formJenis === 'ACCESORIES'" class="p0">
                  <div class="spk-grp">
                    <input
                      v-model="formData.detail[Number(idx)].spk"
                      class="ci fw-mono"
                      placeholder="F1 / nomor"
                      style="text-transform: uppercase"
                      :readonly="
                        formData.header.isTutupBuku ||
                        formData.header.hasVoucher
                      "
                      :class="{
                        ro:
                          formData.header.isTutupBuku ||
                          formData.header.hasVoucher,
                      }"
                      @keydown="onSpkKeydown($event, Number(idx))"
                      @keydown.enter.prevent="onSpkEnter(Number(idx))"
                    />
                    <button
                      type="button"
                      class="ci-btn"
                      :disabled="
                        formData.header.isTutupBuku ||
                        formData.header.hasVoucher
                      "
                      title="Cari SPK (F1)"
                      @click.stop="openSpkModal(Number(idx))"
                    >
                      <IconSearch :size="12" color="#1565c0" />
                    </button>
                  </div>
                </td>
                <td
                  v-if="formJenis === 'ACCESORIES'"
                  class="px-2 ro truncate"
                  :title="item.namaspk || item.NamaSpk"
                >
                  {{ item.namaspk || item.NamaSpk || "-" }}
                </td>

                <td v-if="isDetailRinci" class="p0">
                  <input v-model="item.ket" class="ci ro" readonly />
                </td>
                <td v-if="isDetailRinci" class="p0">
                  <input v-model="item.kegunaan" class="ci ro" readonly />
                </td>
              </tr>
              <tr v-if="formData.detail.length === 0">
                <td
                  :colspan="
                    isDetailRinci ? 10 : formJenis === 'ACCESORIES' ? 10 : 8
                  "
                  class="text-center text-grey font-italic py-4 ro"
                >
                  Pilih No. Minta Beli, No. Minta Barang, atau No. PO untuk
                  menampilkan barang.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- ── Footer info gudang tujuan ── -->
        <div class="tbl-footer-info">
          <span class="footer-icon">📦</span>
          Barang akan disimpan ke gudang:
          <span class="footer-cabang">{{ cabangTujuan || "—" }}</span>
          <span class="footer-sep">|</span>
          <span class="footer-bagian">{{ authStore.user?.bagian || "—" }}</span>
        </div>
      </div>
    </template>
  </BaseForm>

  <PermintaanBeliSearchModal
    v-model="showMintaModal"
    :jenis="formJenis"
    @selected="setPermintaan"
  />
  <PermintaanBarangSearchModal
    v-model="showMintaBarangModal"
    :jenis="formJenis"
    untuk-bpb
    @selected="setPermintaanBarang"
  />
  <PoNonBahanSearchModal
    v-model="showPoModal"
    :jenis="formJenis"
    @selected="setPo"
  />
  <SupplierSearchModal
    v-model="showSupModal"
    :jenis="formJenis"
    @selected="setSupplier"
  />
  <SpkSearchModal v-model="showSpkModal" @selected="setSpk" />
</template>

<style scoped>
.header-section {
  display: flex;
  flex-direction: column;
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e0e0e0;
}
.th-mb {
  width: 130px;
}
.header-section :deep(.fr) {
  margin-bottom: 6px;
}
.fr {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
  min-height: 26px;
}
.lbl {
  width: 100px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #424242;
}
.inp,
.idate,
.ta {
  flex: 1;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 12px;
  outline: none;
  background: white;
  box-sizing: border-box;
}
.inp:focus,
.idate:focus,
.ta:focus {
  border-color: #1565c0;
}
.ro {
  background: #eeeeee !important;
  color: #555555 !important;
}
.ta {
  resize: vertical;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  width: 100%;
}

.tbl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  font-size: 12px;
  border-radius: 4px 4px 0 0;
}
.tbl-header.blue {
  background: #1565c0;
  color: white;
}
.tbl-wrap {
  border: 1px solid #bdbdbd;
  border-top: none;
  background: white;
  overflow: auto;
  border-radius: 0;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11px;
}
.gt thead th {
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  padding: 6px 8px;
  font-weight: 700;
  color: #424242;
  position: sticky;
  top: 0;
  z-index: 1;
  text-align: left;
}
.gt tbody td {
  border: 1px solid #e0e0e0;
  height: 28px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gt-lbl {
  font-size: 11px;
  color: #9e9e9e;
}
.p0 {
  padding: 0 !important;
}
.ci {
  width: 100%;
  height: 27px;
  border: none;
  background: transparent;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
  box-sizing: border-box;
}
.ci:focus:not(.ro) {
  background: #fffde7;
}
/* ── Lookup group di header — tidak terpotong di layar kecil ── */
.lkp-grp {
  display: flex;
  flex: 1;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  height: 28px;
  background: white;
  min-width: 0;
}
.lkp-grp .inp {
  flex: 1;
  border: none;
  border-radius: 0;
  min-width: 0;
  height: 100%;
  padding: 0 6px;
}
.lkp-btn {
  width: 30px;
  min-width: 30px;
  height: 100%;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lkp-btn:hover:not(:disabled) {
  background: #bbdefb;
}
.lkp-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  background: #f5f5f5;
}
/* ── SPK cell di grid — inline, tidak turun ke bawah ── */
.spk-grp {
  display: flex;
  align-items: center;
  height: 100%;
  width: 100%;
  min-width: 0;
}
.spk-grp .ci {
  flex: 1;
  min-width: 0;
}
.spk-grp .ci-btn {
  width: 26px;
  min-width: 26px;
  height: 100%;
  flex-shrink: 0;
}

/* Fix .cell-grp di header agar sama konsisten */
.cell-grp {
  display: flex;
  align-items: center;
  height: 26px;
  width: 100%;
  min-width: 0;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  background: white;
}
.cell-grp .inp {
  flex: 1;
  min-width: 0;
  border: none;
  height: 100%;
  padding: 0 6px;
}

/* ── ci-btn di grid — tetap tidak terpotong ── */
.ci-btn {
  width: 26px;
  min-width: 26px;
  height: 100%;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1565c0;
}
.ci-btn:hover:not(:disabled) {
  background: #bbdefb;
}
.ci-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  background: #f5f5f5;
}
.fw-mono {
  font-family: monospace;
}
.truncate {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tbl-footer-info {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  background: #e8f5e9;
  border: 1px solid #bdbdbd;
  border-top: none; /* nyambung ke tbl-wrap */
  border-radius: 0 0 4px 4px;
  font-size: 11px;
  color: #2e7d32;
  font-weight: 500;
  flex-shrink: 0; /* tidak ikut flex-grow */
}
.footer-icon {
  font-size: 13px;
}
.footer-cabang {
  font-weight: 700;
  color: #1565c0;
  background: #e3f2fd;
  padding: 1px 6px;
  border-radius: 3px;
  border: 1px solid #90caf9;
}
.footer-bagian {
  font-weight: 700;
  color: #1b5e20;
}
.footer-sep {
  color: #a5d6a7;
}
</style>
