<script setup lang="ts">
import { ref } from "vue";
import { useToast } from "vue-toastification";
import { IconTag } from "@tabler/icons-vue";
import { useBrowse } from "@/composables/useBrowse";
import BaseBrowse from "@/components/BaseBrowse.vue";
import ConfirmDeleteDialog from "@/components/dialogs/ConfirmDeleteDialog.vue";
import MasterBsFormDialog from "@/components/dialogs/MasterBsFormDialog.vue";
import {
  getBrowse,
  removeBs,
  pesanError,
  type MasterBsRow,
} from "@/services/master/masterBsService";

const toast = useToast();

const showDialog = ref(false);
const isNewMode = ref(true);
const editData = ref<MasterBsRow | null>(null);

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
  menuId: "4",
  immediate: true,
  fetchApi: getBrowse,
});

const headers = [
  { title: "KODE", key: "Kode", width: "110px" },
  { title: "NAMA", key: "Nama", minWidth: "220px" },
  { title: "LEBAR", key: "Lebar", width: "90px", align: "end" },
  { title: "HARGA", key: "Harga", width: "120px", align: "end" },
  { title: "DIUBAH OLEH", key: "UserModified", width: "110px" },
  { title: "TGL UBAH", key: "DateModified", width: "150px" },
];

const fmt = (v: number | string, desimal: number): string =>
  Number(v).toLocaleString("id-ID", {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });

const handleAdd = () => {
  isNewMode.value = true;
  editData.value = null;
  showDialog.value = true;
};

const handleEdit = (item: MasterBsRow) => {
  isNewMode.value = false;
  editData.value = item;
  showDialog.value = true;
};

const showDelete = ref(false);
const itemToDelete = ref<MasterBsRow | null>(null);
const isDeleting = ref(false);

const confirmDelete = (item: MasterBsRow) => {
  itemToDelete.value = item;
  showDelete.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await removeBs(itemToDelete.value.Kode);
    toast.success("Data BS berhasil dihapus.");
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
    title="Master BS"
    menu-id="4"
    :icon="IconTag"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="Kode"
    @refresh="fetchData"
    @add="handleAdd"
    @edit="handleEdit"
    @delete="confirmDelete"
    @export="exportToExcel('Master_BS')"
  >
    <template #item.Lebar="{ item }">{{ fmt(item.Lebar, 2) }}</template>
    <template #item.Harga="{ item }">{{ fmt(item.Harga, 2) }}</template>
  </BaseBrowse>

  <MasterBsFormDialog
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
