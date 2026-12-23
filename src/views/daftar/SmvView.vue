<script setup lang="ts">
import { ref, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconClockHour4 } from "@tabler/icons-vue";
import { useBrowse } from "@/composables/useBrowse";
import BaseBrowse from "@/components/BaseBrowse.vue";
import ConfirmDeleteDialog from "@/components/dialogs/ConfirmDeleteDialog.vue";
import SmvFormDialog from "@/components/dialogs/SmvFormDialog.vue";
import {
  getBrowse,
  removeSmv,
  pesanError,
  type DivisiSmv,
  type SmvRow,
} from "@/services/master/smvService";

const toast = useToast();

const showDialog = ref(false);
const isNewMode = ref(true);
const editData = ref<SmvRow | null>(null);
// 4 = Garmen (Corporate), 3 = Retail Kaosan
const divisi = ref<DivisiSmv>(4);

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
  menuId: "1329",
  immediate: true,
  fetchApi: () => getBrowse(divisi.value),
});

watch(divisi, () => {
  selected.value = [];
  fetchData();
});

const headers = [
  { title: "KODE", key: "Kode", width: "80px" },
  { title: "JENIS ORDER", key: "Nama", minWidth: "180px" },
  {
    title: "RATA-RATA (MENIT)",
    key: "RataMenit",
    width: "130px",
    align: "end",
  },
  { title: "SMV (MENIT)", key: "Menit", width: "110px", align: "end" },
  { title: "SMV (JAM)", key: "Jam", width: "100px", align: "end" },
  { title: "KETERANGAN", key: "Keterangan", minWidth: "220px" },
  { title: "DIUBAH OLEH", key: "UserModified", width: "110px" },
  { title: "TGL UBAH", key: "DateModified", width: "150px" },
];

const fmt = (v: number | string | null, desimal: number): string => {
  if (v === null || v === "") return "—";
  return Number(v).toLocaleString("id-ID", {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
};

// Baris tanpa SMV (belum ada data) diberi warna agar mudah dikenali
const rowPropsFn = ({ item }: { item: SmvRow }) => ({
  class: item.Menit === null ? "row-kosong" : "",
});

const handleAdd = () => {
  isNewMode.value = true;
  editData.value = null;
  showDialog.value = true;
};

const handleEdit = (item: SmvRow) => {
  isNewMode.value = false;
  editData.value = item;
  showDialog.value = true;
};

const showDelete = ref(false);
const itemToDelete = ref<SmvRow | null>(null);
const isDeleting = ref(false);

const confirmDelete = (item: SmvRow) => {
  itemToDelete.value = item;
  showDelete.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await removeSmv(itemToDelete.value.Kode, divisi.value);
    toast.success("Data SMV berhasil dihapus.");
    showDelete.value = false;
    fetchData();
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menghapus data."));
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Master SMV Jenis Order"
    menu-id="1329"
    :icon="IconClockHour4"
    :headers="headers"
    :items="items ?? []"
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
    @delete="confirmDelete"
    @export="exportToExcel(`Master_SMV_${divisi === 4 ? 'Garmen' : 'Kaosan'}`)"
  >
    <template #filter-left>
      <v-radio-group
        v-model="divisi"
        inline
        density="compact"
        hide-details
        class="radio-filter"
      >
        <v-radio label="GARMEN" :value="4" color="primary" />
        <v-radio label="KAOSAN" :value="3" color="primary" />
      </v-radio-group>
    </template>

    <template #filter-right>
      <div class="d-flex align-center bg-white pa-1 px-3 rounded border mr-2">
        <div class="legend-box mr-2" style="background: #b86500"></div>
        <span class="text-caption font-weight-bold">Belum ada SMV</span>
      </div>
    </template>

    <template #item.RataMenit="{ item }">{{ fmt(item.RataMenit, 2) }}</template>
    <template #item.Menit="{ item }">{{ fmt(item.Menit, 2) }}</template>
    <template #item.Jam="{ item }">{{ fmt(item.Jam, 4) }}</template>
  </BaseBrowse>

  <SmvFormDialog
    v-model="showDialog"
    :is-new-mode="isNewMode"
    :edit-data="editData"
    :divisi="divisi"
    @saved="fetchData"
  />

  <ConfirmDeleteDialog
    v-model="showDelete"
    :item-name="itemToDelete?.Nama"
    :is-loading="isDeleting"
    @confirm="executeDelete"
  />
</template>

<style scoped>
.legend-box {
  width: 14px;
  height: 14px;
  border-radius: 2px;
}
.radio-filter :deep(.v-selection-control) {
  margin-right: 16px;
}
.radio-filter :deep(.v-label) {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}
</style>

<style>
.row-kosong td,
.row-kosong td * {
  color: #b86500 !important;
}
</style>
