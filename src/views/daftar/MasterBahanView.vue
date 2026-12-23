<script setup lang="ts">
import { ref, computed, watch } from "vue";
import api from "@/services/api";
import { useToast } from "vue-toastification";
import { useBrowse } from "@/composables/useBrowse";
import { IconBox } from "@tabler/icons-vue";

// Components
import BaseBrowse from "@/components/BaseBrowse.vue";
import MasterBahanFormDialog from "@/components/dialogs/MasterBahanFormDialog.vue";

const toast = useToast();

// 2. Logic Fetching menggunakan Composable
const {
  items,
  isLoading,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  selected,
  fetchData,
  exportToExcel,
} = useBrowse({
  menuId: "11",
  fetchApi: async () => {
    const response = await api.get("/master/bahan");
    return response.data.data;
  },
});

// 1. Filter Tipe Bahan + Konfigurasi Header
interface BahanRow {
  Kode: string;
  Tipe: "GARMEN" | "SPANDUK" | "MMT";
}
type FilterTipe = "ALL" | BahanRow["Tipe"];

const filterTipe = ref<FilterTipe>("ALL");
const opsiTipe: { value: FilterTipe; title: string }[] = [
  { value: "ALL", title: "Semua" },
  { value: "GARMEN", title: "Garmen" },
  { value: "SPANDUK", title: "Spanduk" },
  { value: "MMT", title: "MMT" },
];

const rows = computed(() => (items.value ?? []) as BahanRow[]);
const itemsTampil = computed(() =>
  filterTipe.value === "ALL"
    ? rows.value
    : rows.value.filter((r) => r.Tipe === filterTipe.value),
);

// Semua = semua kolom; Garmen tanpa Konstruksi/Panjang/Lebar;
// Spanduk tanpa Gramasi/Setting; MMT tetap seperti sebelumnya.
const adaMmt = computed(() => rows.value.some((r) => r.Tipe === "MMT"));
const tampil = computed(() => {
  const t = filterTipe.value;
  const semua = t === "ALL";
  return {
    warna: semua || t === "GARMEN" || t === "SPANDUK",
    gramasiSetting: semua || t === "GARMEN",
    ukuran: semua || t === "SPANDUK" || t === "MMT",
    konstruksi: semua || t === "SPANDUK",
    mmt: t === "MMT" || (semua && adaMmt.value),
  };
});

// Selection ikut dibersihkan saat filter berganti, supaya baris yang
// sudah tersembunyi tidak ikut ter-Edit/Hapus
watch(filterTipe, () => {
  selected.value = [];
});

const headers = computed(() => [
  { title: "KODE", key: "Kode", width: "100px", sortable: true },
  { title: "NAMA", key: "Nama", width: "280px" },
  { title: "TIPE", key: "Tipe", width: "90px", align: "center" },
  { title: "SATUAN", key: "Satuan", width: "70px", align: "center" },
  ...(tampil.value.warna
    ? [{ title: "WARNA", key: "Warna", width: "120px" }]
    : []),
  ...(tampil.value.gramasiSetting
    ? [
        { title: "GRAMASI", key: "Gramasi", width: "80px" },
        { title: "SETTING", key: "Setting", width: "70px" },
      ]
    : []),
  ...(tampil.value.ukuran
    ? [
        { title: "LEBAR", key: "Lebar", width: "70px", align: "end" },
        { title: "PANJANG", key: "Panjang", width: "70px", align: "end" },
      ]
    : []),
  ...(tampil.value.konstruksi
    ? [{ title: "KONSTRUKSI", key: "Konstruksi", width: "90px" }]
    : []),
  ...(tampil.value.mmt
    ? [
        { title: "STATUS", key: "Status", width: "70px", align: "center" },
        { title: "KATEGORI", key: "Kategori", width: "110px" },
      ]
    : []),
  { title: "DEADSTOCK", key: "DeadStock", width: "80px", align: "center" },
  { title: "BUFFER", key: "Buffer", width: "80px", align: "right" },
  { title: "STOK", key: "Stok", width: "80px", align: "right" },
  { title: "SAFETY", key: "Safety", width: "80px", align: "right" },
  { title: "KETERANGAN", key: "Keterangan", minWidth: "150px" },
]);

const fmtUkuran = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? ""
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });

// 3. Logic Pewarnaan Baris (DeadStock = Merah)
const rowPropsFn = (data: any) => {
  const item = data.item;
  return {
    class: item.DeadStock === "YA" ? "row-dead-stock" : "",
  };
};

// --- STATE DIALOG FORM ---
const showDialog = ref(false);
const isNewMode = ref(true);
const selectedBahanData = ref(null);

// --- STATE DIALOG HAPUS ---
const isDeleting = ref(false);

// 4. Action Handlers
const handleAdd = () => {
  isNewMode.value = true;
  selectedBahanData.value = null;
  showDialog.value = true;
};

const handleEdit = async (item: any) => {
  isNewMode.value = false;
  try {
    // Ambil detail lengkap berdasarkan Kode
    const res = await api.get(`/master/bahan/${item.Kode}`);
    selectedBahanData.value = res.data.data;
    showDialog.value = true;
  } catch (e) {
    toast.error("Gagal memuat detail data bahan.");
  }
};

const handleDelete = async (item: any) => {
  isDeleting.value = true;

  try {
    await api.delete(`/master/bahan/${item.Kode}`);

    toast.success(`Bahan ${item.Nama} berhasil dihapus.`);
    fetchData();
  } catch (e: any) {
    const pesanError = e.response?.data?.message || "Gagal menghapus data.";

    toast.error(pesanError);
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Master Bahan"
    menu-id="11"
    :icon="IconBox"
    :headers="headers"
    :items="itemsTampil"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :row-props-fn="rowPropsFn"
    item-value="Kode"
    @refresh="fetchData"
    @add="handleAdd"
    @edit="handleEdit"
    @delete="handleDelete"
    @export="exportToExcel('Data_Master_Bahan', { getData: () => itemsTampil })"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tipe Bahan</span>
        <select v-model="filterTipe" class="f-select">
          <option v-for="o in opsiTipe" :key="o.value" :value="o.value">
            {{ o.title }}
          </option>
        </select>
      </div>
    </template>

    <template #filter-right-prepend>
      <div class="d-flex align-center mr-6">
        <div class="dead-stock-box mr-2"></div>
        <span class="text-dead-stock font-weight-bold">= DEAD STOCK</span>
      </div>

      <v-checkbox
        label="Sembunyikan Stok Kosong"
        density="compact"
        hide-details
        class="mt-0 pt-0 mr-4"
      ></v-checkbox>
    </template>

    <template #item.Tipe="{ value }">
      <v-chip
        size="x-small"
        label
        :color="
          value === 'MMT'
            ? 'deep-purple-darken-1'
            : value === 'SPANDUK'
              ? 'orange-darken-3'
              : 'blue-darken-3'
        "
        variant="tonal"
        class="font-weight-bold"
      >
        {{ value }}
      </v-chip>
    </template>

    <template #item.Panjang="{ value }">{{ fmtUkuran(value) }}</template>
    <template #item.Lebar="{ value }">{{ fmtUkuran(value) }}</template>

    <template #item.DeadStock="{ value }">
      <v-chip
        v-if="value === 'YA'"
        color="error"
        size="x-small"
        label
        variant="flat"
      >
        DEAD
      </v-chip>
    </template>
  </BaseBrowse>

  <MasterBahanFormDialog
    v-model="showDialog"
    :is-new-mode="isNewMode"
    :bahan-data="selectedBahanData"
    :tipe-awal="filterTipe === 'ALL' ? undefined : filterTipe"
    @saved="fetchData"
  />
</template>

<style scoped>
.f-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.f-label {
  font-size: 11px;
  font-weight: 700;
  color: #555;
  white-space: nowrap;
}
.f-select {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 700;
  background: white;
  outline: none;
}
/* 1. Warna Legend & Baris Dead Stock */
.text-dead-stock {
  color: #d32f2f;
  font-size: 11px;
}
.dead-stock-box {
  width: 14px;
  height: 14px;
  background-color: #d32f2f;
  border-radius: 2px;
}

/* 2. Style Baris Dead Stock */
:deep(.row-dead-stock) {
  color: #d32f2f !important;
  font-weight: bold;
}

/* 3. Highlight Selection Fix */
:deep(.v-data-table__selected.row-dead-stock),
:deep(.v-data-table__selected) {
  background-color: #bbdefb !important;
  color: #0d47a1 !important;
}

:deep(tbody tr:hover) {
  background-color: #eeeeee !important;
}
</style>
