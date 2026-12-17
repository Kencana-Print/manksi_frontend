<script setup lang="ts">
import { ref } from "vue";
import { useToast } from "vue-toastification";
import { IconRuler2 } from "@tabler/icons-vue";
import { useBrowse } from "@/composables/useBrowse";
import BaseBrowse from "@/components/BaseBrowse.vue";
import ConfirmDeleteDialog from "@/components/dialogs/ConfirmDeleteDialog.vue";
import UomFormDialog from "@/components/dialogs/UomFormDialog.vue";
import {
  getBrowse,
  removeUom,
  pesanError,
  type UomRow,
} from "@/services/master/uomService";

const toast = useToast();

const showDialog = ref(false);
const isNewMode = ref(true);
const editData = ref<UomRow | null>(null);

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
  menuId: "1332",
  immediate: true,
  fetchApi: getBrowse,
});

const headers = [
  { title: "KODE", key: "Kode", width: "90px" },
  { title: "NAMA", key: "Nama", minWidth: "160px" },
  { title: "DIMENSI", key: "Dimensi", width: "110px" },
  { title: "KONVERSI", key: "Konversi", minWidth: "200px", sortable: false },
  { title: "ALIAS", key: "Alias", width: "140px" },
  { title: "DESIMAL", key: "Desimal", width: "80px", align: "end" },
  { title: "STATUS", key: "Aktif", width: "90px", align: "center" },
  { title: "DIUBAH OLEH", key: "UserModified", width: "110px" },
  { title: "TGL UBAH", key: "DateModified", width: "150px" },
];

// 1 YARD = 0,9144 MTR; satuan dasar ditandai tersendiri
const konversi = (item: UomRow): string => {
  if (item.Dimensi === "MANDIRI") return "Mandiri (tanpa konversi otomatis)";
  if (item.Dasar === 1) return "Satuan dasar";
  const faktor = Number(item.Faktor).toLocaleString("id-ID", {
    maximumFractionDigits: 6,
  });
  return `1 ${item.Kode} = ${faktor} ${item.SatuanDasar}`;
};

// Satuan nonaktif diredupkan agar mudah dikenali
const rowPropsFn = ({ item }: { item: UomRow }) => ({
  class: item.Aktif === 0 ? "row-nonaktif" : "",
});

const handleAdd = () => {
  isNewMode.value = true;
  editData.value = null;
  showDialog.value = true;
};

const handleEdit = (item: UomRow) => {
  isNewMode.value = false;
  editData.value = item;
  showDialog.value = true;
};

const showDelete = ref(false);
const itemToDelete = ref<UomRow | null>(null);
const isDeleting = ref(false);

const confirmDelete = (item: UomRow) => {
  itemToDelete.value = item;
  showDelete.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await removeUom(itemToDelete.value.Kode);
    toast.success("Satuan berhasil dihapus.");
    showDelete.value = false;
    fetchData();
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menghapus satuan."));
    showDelete.value = false;
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Unit of Measurement (UoM)"
    menu-id="1332"
    :icon="IconRuler2"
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
    @export="exportToExcel('Master_UoM')"
  >
    <template #filter-right>
      <div class="d-flex align-center bg-white pa-1 px-3 rounded border mr-2">
        <div class="legend-box mr-2"></div>
        <span class="text-caption font-weight-bold">Nonaktif</span>
      </div>
    </template>

    <template #item.Konversi="{ item }">{{ konversi(item) }}</template>
    <template #item.Aktif="{ item }">
      <v-chip
        size="x-small"
        label
        :color="item.Aktif === 1 ? 'success' : 'grey'"
      >
        {{ item.Aktif === 1 ? "Aktif" : "Nonaktif" }}
      </v-chip>
    </template>
  </BaseBrowse>

  <UomFormDialog
    v-model="showDialog"
    :is-new-mode="isNewMode"
    :edit-data="editData"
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
  background: #9e9e9e;
}
</style>

<style>
.row-nonaktif td,
.row-nonaktif td * {
  color: #9e9e9e !important;
}
</style>
