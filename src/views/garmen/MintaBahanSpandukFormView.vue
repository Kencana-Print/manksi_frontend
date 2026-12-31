<script setup lang="ts">
import { ref, onMounted, watch, computed, nextTick } from "vue";
import { useToast } from "vue-toastification";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import { useForm } from "@/composables/useForm";
import { mintaBahanFormService } from "@/services/garmen/mintaBahanFormService";
import BaseForm from "@/components/BaseForm.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import BahanSearchModal from "@/components/lookups/BahanSearchModal.vue";
import {
  IconBox,
  IconSearch,
  IconTrash,
  IconPlus,
  IconCircleCheck,
  IconPrinter,
} from "@tabler/icons-vue";

interface SpkRow {
  spk: string;
  namaSpk: string;
  pcs: number;
  jumlah: number;
  ket: string;
  // Batas minimum qty (Butuh Yard SPK) untuk Keterangan BARU; null = tanpa batas
  minJumlah: number | null;
}

interface BahanItem {
  Kode: string;
  Nama: string;
  Satuan: string;
  Konstruksi?: string;
  Panjang?: number | string | null;
  Lebar?: number | string | null;
}

interface SpkItem {
  Nomor: string;
}

interface MkbDetail {
  kode: string;
  pcs: number;
  babaran: number;
  jumlah: number;
}

interface SpkInfoData {
  spkInfo: { Nama: string; Jumlah: number };
  terkunci: boolean;
  mkbDetails: MkbDetail[];
}

interface ApiError {
  response?: { data?: { message?: string } };
}

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const PATH_BROWSE = "/garmen/bahan-baku/minta-bahan";
// Harus sama dengan CABANG_SPANDUK, DIVISI_SPK_PEMINTA, DIVISI_PEMINTA di backend
const MINTA_KE_SPANDUK = "P02"; // format Spanduk selalu minta ke gudang P02
const CABANG_PEMINTA_SPANDUK = ["P02", "P05"];
const DIVISI_SPK_PEMINTA: Record<string, number> = { P02: 1, P05: 5 };
const DIVISI_SPANDUK = ["PROOF", "PRODUKSI P02", "PRODUKSI MITRA", "BATIK"];
const DIVISI_MMT = ["CUTING", "SUBLIM", "PROOF", "FINISHING"];
const divisiPeminta = (cab: string): string[] =>
  cab === "P05" ? DIVISI_MMT : DIVISI_SPANDUK;
const ketOptions = ["BARU", "GANTI BS", "GANTI HILANG", "TAMBAHAN", "LAINNYA"];

const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

const pesanError = (e: unknown, fallback: string) => {
  const dariApi = (e as ApiError)?.response?.data?.message;
  if (dariApi) return dariApi;
  return e instanceof Error && e.message ? e.message : fallback;
};

const barisKosong = (): SpkRow => ({
  spk: "",
  namaSpk: "",
  pcs: 0,
  jumlah: 0,
  ket: "",
  minJumlah: null,
});

const cabangDefault = CABANG_PEMINTA_SPANDUK.includes(
  authStore.userCabang ?? "",
)
  ? (authStore.userCabang as string)
  : MINTA_KE_SPANDUK;

const initialData = {
  nomor: "",
  tanggal: formatDateLocal(new Date()),
  cabang: cabangDefault,
  mintaKe: MINTA_KE_SPANDUK,
  divisi: divisiPeminta(cabangDefault)[0],
  keterangan: "BARU",
  bahan: "",
  bahanNama: "",
  bahanSatuan: "",
  bahanKonstruksi: "",
  bahanPanjang: null as number | string | null,
  bahanLebar: null as number | string | null,
  status: "OPEN",
  pin_status: "",
  pin_acc: "",
  pin_dipakai: "",
  details: [] as SpkRow[],
};

const {
  formData,
  isEditMode,
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  executeSave,
  executeCancel,
  executeClose,
  fetchData,
} = useForm({
  menuId: "127",
  initialData,
  fetchApi: async () => {
    const res = await mintaBahanFormService.getDetail(
      route.params.nomor as string,
    );
    const h = res.data.data.header;
    const rows = res.data.data.details as Omit<SpkRow, "minJumlah">[];
    return {
      nomor: h.min_nomor,
      tanggal: formatDateLocal(h.min_tanggal),
      cabang: h.min_cab,
      mintaKe: MINTA_KE_SPANDUK,
      divisi: h.min_divisi,
      keterangan: h.min_ket,
      bahan: h.min_bhn_kode,
      bahanNama: h.bhn_nama,
      bahanSatuan: h.bhn_satuan,
      bahanKonstruksi: h.bhn_konstruksi,
      bahanPanjang: h.bhn_panjang,
      bahanLebar: h.bhn_lebar,
      status: h.min_close === 0 ? "OPEN" : "CLOSED",
      pin_status: h.pin_status || "",
      pin_acc: h.pin_acc,
      pin_dipakai: h.pin_dipakai,
      details: rows.map((r) => ({ ...r, minJumlah: null })),
    };
  },
  submitApi: async (data: typeof initialData): Promise<unknown> => {
    const nomor = isEditMode.value ? (route.params.nomor as string) : undefined;
    const payload = {
      ...data,
      details: data.details
        .filter((d) => d.spk)
        .map((d) => ({
          spk: d.spk,
          pcs: d.pcs,
          jumlah: d.jumlah,
          ket: d.ket,
        })),
    };
    const res = await mintaBahanFormService.saveData(payload, nomor);
    savedNomor.value = res.data?.data?.nomor || nomor || data.nomor;
    showPrintConfirm.value = true;
    return res;
  },
});

const showSpkModal = ref(false);
const showBahanModal = ref(false);
const activeRowIndex = ref(-1);
const showPrintConfirm = ref(false);
const savedNomor = ref("");
// Watcher boleh jalan setelah data edit selesai dimuat
const siapWatch = ref(false);

const fmtUkuran = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? ""
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });

const totalQty = computed(() =>
  formData.value.details.reduce(
    (a: number, b: SpkRow) => a + (Number(b.jumlah) || 0),
    0,
  ),
);
const adaBatasMinimum = computed(() =>
  formData.value.details.some((d: SpkRow) => d.minJumlah !== null),
);
const divisiOptions = computed(() => divisiPeminta(formData.value.cabang));
const divisiSpkPeminta = computed(
  () => DIVISI_SPK_PEMINTA[formData.value.cabang] ?? 1,
);
// Peminta terkunci ke cabang user (P02/P05) dan saat ubah dokumen
const cabangTerkunci = computed(
  () =>
    isEditMode.value ||
    CABANG_PEMINTA_SPANDUK.includes(authStore.userCabang ?? ""),
);

// Ganti Cabang Peminta: divisi menyesuaikan, daftar SPK dikosongkan (divisi SPK berbeda)
watch(
  () => formData.value.cabang,
  () => {
    if (!siapWatch.value || isEditMode.value) return;
    formData.value.divisi = divisiPeminta(formData.value.cabang)[0];
    if (formData.value.details.length) {
      toast.info("Cabang Peminta diganti, daftar SPK dikosongkan.");
    }
    formData.value.details = [];
  },
);

// Info SPK dari endpoint yang sama dengan form lama (validasi SPK ada di server)
const ambilInfo = async (spk: string): Promise<SpkInfoData> => {
  const res = await mintaBahanFormService.getSpkInfo(
    spk,
    formData.value.cabang,
    formData.value.keterangan,
    isEditMode.value,
    formData.value.mintaKe,
  );
  return res.data.data as SpkInfoData;
};

const isiBarisDariInfo = (row: SpkRow, data: SpkInfoData) => {
  row.namaSpk = data.spkInfo.Nama;
  if (data.terkunci) {
    const p = data.mkbDetails[0];
    if (!p || p.kode !== formData.value.bahan) {
      throw new Error(
        `Bahan SPK ${row.spk} adalah ${p?.kode ?? "-"}, bukan ${formData.value.bahan}.\nPermintaan ini khusus bahan ${formData.value.bahan}.`,
      );
    }
    row.pcs = p.pcs;
    row.minJumlah = p.jumlah;
    // Isi awal = batas minimum; boleh dinaikkan, tidak boleh di bawahnya
    if (!(Number(row.jumlah) >= p.jumlah)) row.jumlah = p.jumlah;
    return;
  }
  row.minJumlah = null;
  const mkb = data.mkbDetails.find((d) => d.kode === formData.value.bahan);
  if (!(row.pcs > 0)) row.pcs = Number(data.spkInfo.Jumlah) || 0;
  if (!(row.jumlah > 0) && mkb) row.jumlah = mkb.jumlah;
};

// Periksa ulang semua baris (muat edit, ganti keterangan, ganti bahan)
const refreshRows = async (hapusBilaGagal: boolean) => {
  if (!formData.value.bahan) return;
  for (const row of formData.value.details) {
    if (!row.spk) continue;
    try {
      isiBarisDariInfo(row, await ambilInfo(row.spk));
    } catch (e) {
      toast.warning(pesanError(e, `Gagal memeriksa SPK ${row.spk}.`));
      if (hapusBilaGagal) Object.assign(row, barisKosong());
    }
  }
  if (hapusBilaGagal) {
    formData.value.details = formData.value.details.filter(
      (r: SpkRow) => r.spk,
    );
  }
};

onMounted(async () => {
  if (isEditMode.value) {
    await fetchData();
    await refreshRows(false);
  }
  await nextTick();
  siapWatch.value = true;
});

watch(
  () => formData.value.keterangan,
  () => {
    if (siapWatch.value) refreshRows(true);
  },
);
watch(
  () => formData.value.bahan,
  () => {
    if (siapWatch.value) refreshRows(true);
  },
);

const openBahanModal = () => {
  showBahanModal.value = true;
};

const onBahanSelected = (item: BahanItem) => {
  if (!item.Kode.toUpperCase().startsWith("SB")) {
    toast.error("Cabang Spanduk hanya boleh memilih bahan spanduk.");
    return;
  }
  formData.value.bahan = item.Kode;
  formData.value.bahanNama = item.Nama;
  formData.value.bahanSatuan = item.Satuan;
  formData.value.bahanKonstruksi = item.Konstruksi ?? "";
  formData.value.bahanPanjang = item.Panjang ?? null;
  formData.value.bahanLebar = item.Lebar ?? null;
  showBahanModal.value = false;
};

const openSpkModal = (index: number) => {
  if (!formData.value.bahan) {
    toast.warning("Pilih bahan dulu ya!");
    return;
  }
  activeRowIndex.value = index;
  showSpkModal.value = true;
};

const addRow = () => {
  if (!formData.value.bahan) {
    toast.warning("Pilih bahan dulu ya!");
    return;
  }
  formData.value.details.push(barisKosong());
  openSpkModal(formData.value.details.length - 1);
};

const onSpkSelected = async (item: SpkItem) => {
  const idx = activeRowIndex.value;
  showSpkModal.value = false;
  if (idx < 0) return;

  const dobel = formData.value.details.some(
    (d: SpkRow, i: number) => d.spk === item.Nomor && i !== idx,
  );
  if (dobel) {
    toast.error(`SPK ${item.Nomor} sudah ada di baris lain.`);
    return;
  }

  const row = formData.value.details[idx];
  row.spk = item.Nomor;
  try {
    isiBarisDariInfo(row, await ambilInfo(item.Nomor));
  } catch (e) {
    toast.warning(pesanError(e, "Gagal mengambil info SPK."));
    Object.assign(row, barisKosong());
  }
};

const removeRow = (index: number) => {
  formData.value.details.splice(index, 1);
};

const validateBeforeSave = () => {
  if (!formData.value.bahan)
    return toast.warning("Pilih bahan terlebih dahulu.");
  const rows = formData.value.details.filter((d: SpkRow) => d.spk);
  if (rows.length === 0) return toast.warning("Isi minimal satu SPK/MAP.");
  if (rows.some((d: SpkRow) => !(Number(d.jumlah) > 0)))
    return toast.warning("Qty setiap SPK harus lebih dari 0.");
  const kurang = rows.find(
    (d: SpkRow) => d.minJumlah !== null && Number(d.jumlah) < d.minJumlah,
  );
  if (kurang) {
    return toast.warning(
      `Qty SPK ${kurang.spk} kurang dari kebutuhan SPK (${kurang.minJumlah}).`,
    );
  }
  showSaveDialog.value = true;
};

const doPrint = () => {
  showPrintConfirm.value = false;
  window.open(
    `${PATH_BROWSE}/print/${encodeURIComponent(savedNomor.value)}`,
    "_blank",
  );
  router.push(PATH_BROWSE);
};

const doNotPrint = () => {
  showPrintConfirm.value = false;
  router.push(PATH_BROWSE);
};
</script>

<template>
  <BaseForm
    :title="(isEditMode ? 'Ubah' : 'Baru') + ' Permintaan Bahan Spanduk'"
    menu-id="127"
    :icon="IconBox"
    :is-loading="isLoading"
    :is-saving="isSaving"
    v-model:showSaveDialog="showSaveDialog"
    v-model:showCancelDialog="showCancelDialog"
    v-model:showCloseDialog="showCloseDialog"
    @validate-save="validateBeforeSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #left-column>
      <div class="desktop-form-section header-section">
        <div class="text-caption font-weight-bold mb-3 text-primary">
          HEADER
        </div>

        <div class="d-flex align-center gap-2 mb-2">
          <v-chip
            v-if="formData.pin_status === 'WAIT'"
            color="blue"
            size="x-small"
            >WAITING PIN</v-chip
          >
          <v-chip
            v-else-if="formData.pin_status === 'ACC'"
            color="green"
            size="x-small"
            >PIN APPROVED</v-chip
          >
          <v-chip
            v-else-if="formData.pin_status === 'TOLAK'"
            color="red"
            size="x-small"
            >PIN REJECTED</v-chip
          >
        </div>

        <v-text-field
          v-model="formData.nomor"
          label="No. Permintaan"
          density="compact"
          variant="outlined"
          readonly
          placeholder="Otomatis"
          hide-details
          class="mb-2"
        />
        <v-text-field
          v-model="formData.tanggal"
          type="date"
          label="Tanggal"
          density="compact"
          variant="outlined"
          hide-details
          class="mb-2"
        />
        <v-select
          v-model="formData.cabang"
          :items="CABANG_PEMINTA_SPANDUK"
          label="Cabang Peminta"
          density="compact"
          variant="outlined"
          hide-details
          class="mb-2"
          :readonly="cabangTerkunci"
        />
        <v-text-field
          v-model="formData.mintaKe"
          label="Minta Ke"
          density="compact"
          variant="outlined"
          readonly
          hide-details
          class="mb-2 bg-grey-lighten-5"
        />
        <v-select
          v-model="formData.divisi"
          :items="divisiOptions"
          label="Divisi"
          density="compact"
          variant="outlined"
          hide-details
          class="mb-2"
        />
        <v-select
          v-model="formData.keterangan"
          :items="ketOptions"
          label="Keterangan"
          density="compact"
          variant="outlined"
          hide-details
          class="mb-2"
        />

        <v-text-field
          v-model="formData.bahan"
          label="Kode Bahan"
          density="compact"
          variant="outlined"
          hide-details
          class="mb-2 clickable"
          readonly
          color="primary"
          @click="openBahanModal"
        >
          <template #append-inner>
            <IconSearch
              :size="16"
              :stroke-width="1.7"
              class="clickable"
              @click="openBahanModal"
            />
          </template>
        </v-text-field>
        <v-textarea
          v-model="formData.bahanNama"
          label="Nama Bahan"
          density="compact"
          variant="outlined"
          rows="2"
          readonly
          hide-details
          class="mb-2 bg-grey-lighten-5"
        />
        <div class="d-flex gap-2 mb-2">
          <v-text-field
            :model-value="formData.bahanKonstruksi"
            label="Konstruksi"
            density="compact"
            variant="outlined"
            readonly
            hide-details
            class="bg-grey-lighten-5"
          />
          <v-text-field
            :model-value="fmtUkuran(formData.bahanPanjang)"
            label="Panjang"
            density="compact"
            variant="outlined"
            readonly
            hide-details
            class="bg-grey-lighten-5"
          />
          <v-text-field
            :model-value="fmtUkuran(formData.bahanLebar)"
            label="Lebar"
            density="compact"
            variant="outlined"
            readonly
            hide-details
            class="bg-grey-lighten-5"
          />
        </div>
      </div>
    </template>

    <template #right-column>
      <v-card border flat class="d-flex flex-column fill-height">
        <div class="table-container flex-grow-1">
          <table class="manksi-table">
            <thead>
              <tr>
                <th width="40">No</th>
                <th width="220">SPK / MAP</th>
                <th>Nama SPK</th>
                <th width="80">Pcs</th>
                <th width="90">Jumlah</th>
                <th>Ket</th>
                <th width="40"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in formData.details" :key="index">
                <td class="text-center">{{ Number(index) + 1 }}</td>
                <td class="pa-0">
                  <div class="d-flex align-center fill-height px-1">
                    <input
                      v-model="item.spk"
                      class="cell-input fw-bold text-primary flex-grow-1 clickable"
                      readonly
                      placeholder="Cari..."
                      @click="openSpkModal(Number(index))"
                    />
                    <v-btn
                      size="x-small"
                      variant="text"
                      density="comfortable"
                      color="primary"
                      @click="openSpkModal(Number(index))"
                    >
                      <IconSearch :size="14" :stroke-width="1.7" />
                    </v-btn>
                  </div>
                </td>
                <td>
                  <input v-model="item.namaSpk" class="cell-input" readonly />
                </td>
                <td>
                  <input
                    type="number"
                    :value="item.pcs"
                    class="cell-input tr cell-ro"
                    readonly
                  />
                </td>
                <td class="bg-yellow-lighten-5">
                  <input
                    type="number"
                    v-model.number="item.jumlah"
                    class="cell-input tr fw-bold"
                    :min="item.minJumlah ?? undefined"
                    :title="
                      item.minJumlah !== null
                        ? 'Minimal ' + item.minJumlah
                        : undefined
                    "
                    v-select-on-focus
                  />
                </td>
                <td>
                  <input v-model="item.ket" class="cell-input" />
                </td>
                <td class="text-center">
                  <v-btn
                    size="x-small"
                    variant="text"
                    color="error"
                    @click="removeRow(Number(index))"
                  >
                    <IconTrash :size="14" :stroke-width="1.7" />
                  </v-btn>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <v-divider />
        <div class="pa-2 d-flex bg-grey-lighten-4 align-center">
          <v-btn size="x-small" color="primary" variant="flat" @click="addRow">
            <template #prepend
              ><IconPlus :size="14" :stroke-width="2"
            /></template>
            Tambah SPK
          </v-btn>
          <span
            v-if="adaBatasMinimum"
            class="text-caption text-grey-darken-1 ml-3"
          >
            Keterangan BARU: qty minimal sama dengan kebutuhan bahan SPK (Butuh
            Yard), boleh lebih. MAP diisi manual.
          </span>
          <v-spacer />
          <div class="text-caption font-weight-bold">
            Total Qty: {{ totalQty.toFixed(2) }}
          </div>
        </div>
      </v-card>
    </template>
  </BaseForm>

  <SpkSearchModal
    v-model="showSpkModal"
    filter-mode="spk-bahan"
    :divisi="divisiSpkPeminta"
    :bahan="formData.keterangan === 'BARU' ? formData.bahan : ''"
    @selected="onSpkSelected"
  />
  <BahanSearchModal
    v-model="showBahanModal"
    mode="all"
    tipe="SPANDUK"
    :minta-ke="formData.mintaKe"
    @selected="onBahanSelected"
  />

  <v-dialog v-model="showPrintConfirm" max-width="400px" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-primary text-white text-subtitle-1 font-weight-bold pa-3"
      >
        Simpan Berhasil
      </v-card-title>
      <v-card-text class="pa-4 text-center mt-2">
        <IconCircleCheck :size="48" color="green" class="mb-3" />
        <div class="text-body-1 font-weight-medium">
          Permintaan Bahan berhasil disimpan!
        </div>
        <div class="text-body-2 text-grey mt-1">
          Apakah Anda ingin mencetak dokumen ini sekarang?
        </div>
      </v-card-text>
      <v-card-actions class="bg-grey-lighten-4 pa-3">
        <v-btn color="grey-darken-2" variant="outlined" @click="doNotPrint"
          >Tutup</v-btn
        >
        <v-spacer></v-spacer>
        <v-btn color="primary" variant="elevated" @click="doPrint">
          <template #prepend
            ><IconPrinter :size="15" :stroke-width="1.7"
          /></template>
          Ya, Cetak
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.manksi-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.manksi-table th {
  background: #1565c0;
  color: white;
  padding: 6px;
  position: sticky;
  top: 0;
  z-index: 1;
  border: 1px solid rgba(255, 255, 255, 0.2);
}
.manksi-table td {
  border: 1px solid #e0e0e0;
  padding: 0;
  height: 28px;
}
.cell-input {
  width: 100%;
  height: 100%;
  border: none;
  padding: 0 6px;
  outline: none;
  background: transparent;
}
.cell-input:focus {
  background: #e3f2fd;
}
.cell-input.cell-ro,
.cell-input.cell-ro:focus {
  background: #eeeeee;
  color: #555555;
}
.table-container {
  overflow: auto;
  height: 100%;
}
.tr {
  text-align: right;
}
.fw-bold {
  font-weight: bold;
}
.clickable {
  cursor: pointer;
}
</style>
