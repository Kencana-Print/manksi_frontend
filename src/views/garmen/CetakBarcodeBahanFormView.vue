<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import type { AxiosError, AxiosResponse } from "axios";
import { useForm } from "@/composables/useForm";
import { useAuthStore } from "@/stores/authStore";
import BaseForm from "@/components/BaseForm.vue";
import BahanSearchModal from "@/components/lookups/BahanSearchModal.vue";
import GenericPickerModal from "@/components/lookups/GenericPickerModal.vue";
import BarcodeBahanSearchModal from "@/components/lookups/BarcodeBahanSearchModal.vue";
import PembuatanBarcodeBahanStickerDialog from "./PembuatanBarcodeBahanStickerDialog.vue";
import {
  cetakBarcodeBahanFormService,
  type ApiResponse,
  type CetakBarcodePayload,
  type CetakBarcodeRow,
  type CetakBarcodeSimpanResult,
  type PembuatanLookupRow,
} from "@/services/garmen/cetakBarcodeBahanFormService";
import {
  IconPrinter,
  IconSearch,
  IconTrash,
  IconPlus,
  IconListDetails,
} from "@tabler/icons-vue";

interface FormState {
  nomor: string;
  tanggal: string;
  cabang: string;
  barNomor: string;
  tanggalBarcode: string;
  rows: CetakBarcodeRow[];
}

interface BahanPilih {
  Kode: string;
  Nama: string;
  Satuan?: string;
}

interface StikerRow {
  kode: string;
  nama: string;
  barcode: string;
  jumlah: number;
  satuan: string;
  tanggal: string;
  po: string;
  supplier: string;
}

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const nomorParam = computed(() => route.params.nomor as string | undefined);
// Dipakai di dalam opsi useForm (submitApi). Tidak boleh memakai isEditMode
// hasil useForm di situ, karena itu membuat tipe melingkar.
const isEdit = computed(() => !!nomorParam.value);

// Sama dengan Pembuatan Barcode Bahan (daftar cabang combo tidak ada sumbernya)
const CABANG_OPTIONS = ["P01", "P02", "P04"];

const hariIniLokal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const pesanError = (e: unknown, fallback: string) =>
  (e as AxiosError<{ message?: string }>).response?.data?.message || fallback;

const numFormat = (val: number | string | null | undefined) =>
  Number(val || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });

const initialData: FormState = {
  nomor: "",
  tanggal: hariIniLokal(),
  cabang: "",
  barNomor: "",
  tanggalBarcode: "",
  rows: [],
};

const cabangLocked = ref(false);
const lastSumber = ref("");
const sedangCari = ref(false);

const canLihatSup = computed(
  () => Number(authStore.user?.flags?.lihatSup) === 1,
);

// --- STIKER ---
const showStikerDialog = ref(false);
const stikerRows = ref<StikerRow[]>([]);
const tutupSetelahCetak = ref(false);

// Satu baris = satu stiker. Angka di stiker adalah stok berjalan (tujuan
// menu ini reprint), bukan jumlah terima saat roll dibuat.
const bangunStiker = (rows: CetakBarcodeRow[]): StikerRow[] =>
  rows
    .filter((r) => Number(r.jumlah) > 0)
    .flatMap((r) =>
      Array.from({ length: Math.floor(Number(r.jumlah)) }, () => ({
        kode: r.kode,
        nama: r.nama,
        barcode: r.barcode,
        jumlah: r.stok,
        satuan: r.satuan,
        tanggal: r.tanggal,
        po: r.po,
        supplier: r.supKode,
      })),
    );

const {
  formData,
  isEditMode,
  isLoading,
  isSaving,
  isDirty,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  canSave,
  executeSave,
  executeCancel,
  executeClose,
  goBack,
} = useForm<FormState>({
  menuId: "134",
  initialData,
  fetchApi: async () => {
    const res = await cetakBarcodeBahanFormService.getFormData(
      nomorParam.value as string,
    );
    const { header, rows } = res.data.data;
    lastSumber.value = header.barNomor;
    return {
      nomor: header.nomor,
      tanggal: header.tanggal,
      cabang: header.cabang,
      barNomor: header.barNomor,
      tanggalBarcode: header.tanggalBarcode ?? "",
      rows,
    };
  },
  submitApi: async (
    data,
  ): Promise<AxiosResponse<ApiResponse<CetakBarcodeSimpanResult>>> => {
    const payload: CetakBarcodePayload = {
      tanggal: data.tanggal,
      cabang: data.cabang,
      barNomor: data.barNomor.trim(),
      rows: data.rows
        .filter((r) => Number(r.jumlah) > 0)
        .map((r) => ({ barcode: r.barcode, jumlah: Number(r.jumlah) })),
    };
    return isEdit.value
      ? await cetakBarcodeBahanFormService.update(data.nomor, payload)
      : await cetakBarcodeBahanFormService.create(payload);
  },
  onSuccess: (response) => {
    const hasil = (
      response as AxiosResponse<ApiResponse<CetakBarcodeSimpanResult>>
    ).data;
    formData.value.nomor = hasil.data.nomor;
    toast.success(hasil.message || `Tersimpan: ${hasil.data.nomor}`);
    // Seperti Delphi: setelah simpan langsung cetak
    stikerRows.value = bangunStiker(formData.value.rows);
    tutupSetelahCetak.value = true;
    showStikerDialog.value = true;
  },
  onFormReset: () => {
    lastSumber.value = "";
    muatDefault();
  },
});

const muatDefault = async () => {
  isLoading.value = true;
  try {
    const res = await cetakBarcodeBahanFormService.getDefault();
    const d = res.data.data;
    formData.value = { ...initialData, tanggal: d.tanggal, cabang: d.cabang };
    cabangLocked.value = d.cabangLocked;
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat default form."));
  } finally {
    await nextTick();
    isDirty.value = false;
    isLoading.value = false;
  }
};

onMounted(() => {
  if (!isEditMode.value) muatDefault();
});

const cabangReadonly = computed(() => isEditMode.value || cabangLocked.value);

// --- LOOKUP NO. PEMBUATAN BARCODE (F1) ---
const showPembuatanModal = ref(false);
const pembuatanItems = ref<PembuatanLookupRow[]>([]);
const pembuatanLoading = ref(false);

const pembuatanColumns = computed(() => {
  const kolom = [
    { key: "nomor", title: "Nomor" },
    { key: "tanggal", title: "Tanggal" },
    { key: "bpb", title: "BPB" },
    { key: "tglBpb", title: "Tgl BPB" },
  ];
  // Nama supplier hanya untuk user yang berhak lihat supplier
  if (canLihatSup.value) kolom.push({ key: "supplier", title: "Supplier" });
  return kolom;
});

const cariLookupPembuatan = async (q: string) => {
  pembuatanLoading.value = true;
  try {
    const res = await cetakBarcodeBahanFormService.lookupPembuatan(q);
    pembuatanItems.value = res.data.data;
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat daftar pembuatan barcode."));
  } finally {
    pembuatanLoading.value = false;
  }
};

const bukaLookupPembuatan = () => {
  if (isEditMode.value) return;
  showPembuatanModal.value = true;
  cariLookupPembuatan("");
};

const onPembuatanSelected = (item: PembuatanLookupRow) => {
  formData.value.barNomor = item.nomor;
  cariPembuatan();
};

// --- ISI BARIS DARI NO. PEMBUATAN BARCODE (edtNoBarExit) ---
const showGantiDialog = ref(false);

const cariPembuatan = async (paksa = false) => {
  const nomorSumber = formData.value.barNomor.trim();
  if (isEditMode.value || sedangCari.value) return;
  if (!nomorSumber || nomorSumber === lastSumber.value) return;

  // Mengganti baris yang sudah ada harus disetujui dulu
  if (formData.value.rows.length > 0 && !paksa) {
    showGantiDialog.value = true;
    return;
  }

  sedangCari.value = true;
  isLoading.value = true;
  try {
    const res = await cetakBarcodeBahanFormService.getSumber(nomorSumber);
    const d = res.data.data;
    if (d.existingNomor) {
      toast.info(
        `Nomor ini sudah punya dokumen cetak: ${d.existingNomor}. Dibuka dalam mode Ubah.`,
      );
      router.replace({
        name: "CetakBarcodeBahanEdit",
        params: { nomor: d.existingNomor },
      });
      return;
    }
    formData.value.barNomor = d.barNomor ?? nomorSumber;
    formData.value.tanggalBarcode = d.tanggalBarcode ?? "";
    formData.value.rows = d.rows ?? [];
    lastSumber.value = nomorSumber;
  } catch (e) {
    toast.error(pesanError(e, "No. Pembuatan Barcode tsb belum ada."));
    formData.value.barNomor = lastSumber.value;
  } finally {
    isLoading.value = false;
    sedangCari.value = false;
  }
};

const batalGanti = () => {
  showGantiDialog.value = false;
  formData.value.barNomor = lastSumber.value;
};

const lanjutGanti = () => {
  showGantiDialog.value = false;
  cariPembuatan(true);
};

// --- TAMBAH BARCODE PER BAHAN (loadbrg) ---
const showBahanModal = ref(false);
const showBarcodeModal = ref(false);
const kodeBahanAktif = ref("");
const namaBahanAktif = ref("");

const onBahanSelected = (b: BahanPilih) => {
  kodeBahanAktif.value = b.Kode;
  namaBahanAktif.value = b.Nama;
  showBarcodeModal.value = true;
};

const onBarcodeSelected = (item: CetakBarcodeRow) => {
  const idx = formData.value.rows.findIndex((r) => r.barcode === item.barcode);
  if (idx >= 0) {
    toast.warning(
      `Kode bahan dengan barcode tsb sudah di input, di baris ${idx + 1}.`,
    );
    return;
  }
  formData.value.rows.push({
    kode: item.kode,
    kodex: item.kode,
    barcode: item.barcode,
    nama: item.nama,
    satuan: item.satuan,
    jumlah: 1,
    jmlTerima: item.jmlTerima,
    stok: item.stok,
    barNomor: item.barNomor,
    bpb: item.bpb,
    po: item.po,
    supKode: item.supKode,
    tanggal: item.tanggal,
  });
};

const hapusBaris = (idx: number) => {
  formData.value.rows.splice(idx, 1);
};

// --- SET JUMLAH SEMUA BARIS (btnUpdate) ---
const jumlahSemua = ref(1);

const terapkanJumlahSemua = () => {
  const n = Number(jumlahSemua.value);
  if (!Number.isInteger(n) || n < 0)
    return toast.warning("Jumlah harus bilangan bulat 0 atau lebih.");
  formData.value.rows.forEach((r) => {
    r.jumlah = n;
  });
};

const totalStiker = computed(() =>
  formData.value.rows.reduce((acc, r) => acc + (Number(r.jumlah) || 0), 0),
);

// --- SIMPAN ---
const validateSave = () => {
  if (!canSave.value)
    return toast.error("Anda tidak memiliki hak akses untuk menyimpan.");
  if (!formData.value.cabang) return toast.warning("Cabang wajib dipilih.");
  if (formData.value.rows.length === 0)
    return toast.warning("Detail harus diisi.");
  const tidakBulat = formData.value.rows.find(
    (r) => !Number.isInteger(Number(r.jumlah)) || Number(r.jumlah) < 0,
  );
  if (tidakBulat)
    return toast.warning(
      `Jumlah stiker barcode ${tidakBulat.barcode} harus bilangan bulat.`,
    );
  if (totalStiker.value === 0)
    return toast.warning("Isi Jumlah untuk mencetak barcode.");
  showSaveDialog.value = true;
};

// --- CETAK ULANG TANPA SIMPAN (mode Ubah) ---
const cetakSekarang = () => {
  const baris = bangunStiker(formData.value.rows);
  if (baris.length === 0)
    return toast.warning("Isi Jumlah untuk mencetak barcode.");
  stikerRows.value = baris;
  tutupSetelahCetak.value = false;
  showStikerDialog.value = true;
};

const onStikerToggle = (terbuka: boolean) => {
  if (!terbuka && tutupSetelahCetak.value) {
    tutupSetelahCetak.value = false;
    goBack();
  }
};
</script>

<template>
  <BaseForm
    :title="
      isEditMode
        ? `Ubah Cetak Barcode Bahan - ${formData.nomor}`
        : 'Tambah Cetak Barcode Bahan'
    "
    menu-id="134"
    :icon="IconPrinter"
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
    <template #header-actions-prepend>
      <v-btn
        v-if="isEditMode"
        size="small"
        variant="tonal"
        color="success"
        class="mr-2"
        :disabled="isSaving || totalStiker === 0"
        @click="cetakSekarang"
      >
        <template #prepend>
          <span class="d-flex align-center">
            <IconPrinter :size="15" :stroke-width="1.7" />
          </span>
        </template>
        Cetak
      </v-btn>
    </template>

    <!-- ================= KIRI: HEADER ================= -->
    <template #left-column>
      <div class="ccb-left">
        <div class="ccb-judul">HEADER</div>

        <v-text-field
          :model-value="formData.nomor"
          label="Nomor"
          placeholder="Kosong = Baru (otomatis BCD...)"
          readonly
          hide-details
          variant="outlined"
          density="compact"
          class="ccb-ro"
        />
        <v-text-field
          v-model="formData.tanggal"
          label="Tanggal"
          type="date"
          hide-details
          variant="outlined"
          density="compact"
        />
        <v-text-field
          v-if="cabangReadonly"
          :model-value="formData.cabang"
          label="Cabang"
          readonly
          hide-details
          variant="outlined"
          density="compact"
          class="ccb-ro"
        />
        <v-select
          v-else
          v-model="formData.cabang"
          :items="CABANG_OPTIONS"
          label="Cabang"
          hide-details
          variant="outlined"
          density="compact"
        />

        <div class="ccb-sep"></div>

        <v-text-field
          v-model="formData.barNomor"
          label="No. Pembuatan Barcode"
          placeholder="F1 = cari, Enter = muat barcode"
          :readonly="isEditMode"
          hide-details
          variant="outlined"
          density="compact"
          :class="{ 'ccb-ro': isEditMode }"
          @keydown.f1.prevent="bukaLookupPembuatan"
          @keydown.enter.prevent="cariPembuatan()"
        >
          <template v-if="!isEditMode" #append-inner>
            <IconSearch
              :size="15"
              :stroke-width="1.7"
              class="ccb-klik"
              @click="bukaLookupPembuatan"
            />
          </template>
        </v-text-field>
        <v-text-field
          :model-value="formData.tanggalBarcode"
          label="Tgl. Pembuatan Barcode"
          type="date"
          readonly
          hide-details
          variant="outlined"
          density="compact"
          class="ccb-ro"
        />

        <div class="ccb-sep"></div>

        <div class="ccb-judul">SET JUMLAH STIKER SEMUA BARIS</div>
        <div class="ccb-baris">
          <v-text-field
            v-model.number="jumlahSemua"
            type="number"
            min="0"
            step="1"
            hide-details
            variant="outlined"
            density="compact"
          />
          <v-btn
            size="small"
            variant="tonal"
            color="primary"
            :disabled="formData.rows.length === 0"
            @click="terapkanJumlahSemua"
          >
            Update
          </v-btn>
        </div>
      </div>
    </template>

    <!-- ================= KANAN: DAFTAR BARCODE ================= -->
    <template #right-column>
      <v-card border flat class="ccb-card">
        <div class="ccb-card-head">
          <IconListDetails :size="14" :stroke-width="1.7" />
          <span>Daftar Barcode</span>
          <v-spacer />
          <v-btn
            size="x-small"
            variant="flat"
            color="white"
            class="text-primary"
            @click="showBahanModal = true"
          >
            <template #prepend>
              <span class="d-flex align-center">
                <IconPlus :size="13" :stroke-width="2" />
              </span>
            </template>
            Tambah Barcode
          </v-btn>
        </div>

        <div class="ccb-table-wrap">
          <table class="ccb-table">
            <thead>
              <tr>
                <th width="40">No.</th>
                <th width="130">Kode</th>
                <th>Nama Bahan</th>
                <th width="60">Satuan</th>
                <th width="150">Barcode</th>
                <th width="90" class="bg-yellow-darken-2">Jml Stiker</th>
                <th width="90">Stok</th>
                <th width="130">BPB</th>
                <th width="130">PO</th>
                <th width="40"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="formData.rows.length === 0">
                <td colspan="10" class="ccb-kosong">
                  Isi No. Pembuatan Barcode atau klik "Tambah Barcode".
                </td>
              </tr>
              <tr v-for="(r, idx) in formData.rows" :key="r.barcode">
                <td class="text-center ccb-ro-cell">{{ idx + 1 }}</td>
                <td class="ccb-ro-cell ccb-pad">{{ r.kode }}</td>
                <td class="ccb-ro-cell ccb-pad ccb-nama">{{ r.nama }}</td>
                <td class="text-center ccb-ro-cell">{{ r.satuan }}</td>
                <td class="ccb-ro-cell ccb-pad">{{ r.barcode }}</td>
                <td class="bg-yellow-lighten-5">
                  <input
                    v-model.number="r.jumlah"
                    type="number"
                    min="0"
                    step="1"
                    class="ccb-input ccb-kanan"
                    v-select-on-focus
                  />
                </td>
                <td class="ccb-ro-cell ccb-pad ccb-kanan">
                  {{ numFormat(r.stok) }}
                </td>
                <td class="ccb-ro-cell ccb-pad">{{ r.bpb }}</td>
                <td class="ccb-ro-cell ccb-pad">{{ r.po }}</td>
                <td class="text-center">
                  <IconTrash
                    :size="14"
                    :stroke-width="1.7"
                    class="ccb-hapus"
                    @click="hapusBaris(idx)"
                  />
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="5" class="ccb-total-lbl">Total Stiker:</td>
                <td class="ccb-total-val">{{ numFormat(totalStiker) }}</td>
                <td colspan="4"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </v-card>
    </template>
  </BaseForm>

  <GenericPickerModal
    v-model="showPembuatanModal"
    title="Cari No. Pembuatan Barcode"
    :columns="pembuatanColumns"
    :items="pembuatanItems"
    :loading="pembuatanLoading"
    server-search
    search-placeholder="Cari nomor, BPB, atau supplier..."
    @search="cariLookupPembuatan"
    @selected="onPembuatanSelected"
  />

  <BahanSearchModal v-model="showBahanModal" @selected="onBahanSelected" />

  <BarcodeBahanSearchModal
    v-model="showBarcodeModal"
    :kode="kodeBahanAktif"
    :nama="namaBahanAktif"
    @selected="onBarcodeSelected"
  />

  <v-dialog v-model="showGantiDialog" max-width="380" persistent>
    <v-card>
      <v-card-title class="text-subtitle-1 pa-4">Ganti baris?</v-card-title>
      <v-card-text class="pt-0">
        Baris yang sudah ada akan diganti dengan isi dokumen pembuatan barcode
        tersebut.
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="batalGanti">Batal</v-btn>
        <v-btn color="primary" variant="flat" @click="lanjutGanti">
          Ganti
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <PembuatanBarcodeBahanStickerDialog
    v-model="showStikerDialog"
    :barcodes="stikerRows"
    @update:model-value="onStikerToggle"
  />
</template>

<style scoped>
.ccb-left {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  font-size: 12px;
}
.ccb-judul {
  font-size: 11px;
  font-weight: 700;
  color: #1565c0;
}
.ccb-sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
}
.ccb-baris {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ccb-ro {
  background: #f5f5f5;
}
.ccb-klik {
  cursor: pointer;
  color: #1565c0;
}
.ccb-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.ccb-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #1565c0;
  color: #fff;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 700;
}
.ccb-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: #fff;
}
.ccb-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 11px;
}
.ccb-table th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #f5f6f8;
  border-bottom: 2px solid #cfd8dc;
  border-right: 1px solid #e0e0e0;
  padding: 6px 8px;
  text-align: left;
  font-weight: 700;
  color: #37474f;
  white-space: nowrap;
}
.ccb-table td {
  border-bottom: 1px solid #eeeeee;
  border-right: 1px solid #eeeeee;
  padding: 0;
  height: 26px;
  vertical-align: middle;
}
.ccb-ro-cell {
  background: #fafafa;
}
.ccb-pad {
  padding: 0 8px;
}
.ccb-nama {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ccb-kanan {
  text-align: right;
}
.ccb-input {
  width: 100%;
  height: 100%;
  border: none;
  background: transparent;
  padding: 0 8px;
  outline: none;
  font-family: inherit;
  font-size: inherit;
  font-weight: 600;
}
.ccb-input:focus {
  background: #fff3e0;
  box-shadow: inset 0 0 0 1px #ff9800;
}
.ccb-hapus {
  cursor: pointer;
  color: #c62828;
}
.ccb-kosong {
  padding: 16px;
  text-align: center;
  color: #9e9e9e;
}
.ccb-total-lbl {
  padding: 4px 8px;
  text-align: right;
  font-weight: 700;
}
.ccb-total-val {
  padding: 4px 8px;
  text-align: right;
  font-weight: 700;
  color: #1565c0;
  background: #f5f5f5;
}
</style>
