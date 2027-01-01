<script setup lang="ts">
import { computed, ref } from "vue";
import { useToast } from "vue-toastification";
import { useBrowse } from "@/composables/useBrowse";
import { IconCoin } from "@tabler/icons-vue";

import BaseBrowse from "@/components/BaseBrowse.vue";
import ConfirmDeleteDialog from "@/components/dialogs/ConfirmDeleteDialog.vue";
import SpandukHargaObatFormDialog from "@/components/dialogs/SpandukHargaObatFormDialog.vue";
import * as hargaService from "@/services/spanduk/daftar/hargaObatService";
import type {
  HargaObatDetail,
  HargaObatRow,
} from "@/services/spanduk/daftar/hargaObatService";

const toast = useToast();

const headers = [
  { title: "PERIODE", key: "Periode", width: "120px", sortable: true },
  { title: "OBAT BERHARGA", key: "Jumlah_Harga", width: "140px", align: "end" },
  { title: "TOTAL OBAT", key: "Jumlah_Baris", width: "110px", align: "end" },
  { title: "TERAKHIR UPDATE", key: "Terakhir_Update", width: "170px" },
];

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
  fetchApi: () => hargaService.getBrowse(),
});

const fmtWaktu = (v: string | null): string =>
  v
    ? new Date(v).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

const rows = computed(() =>
  (items.value ?? []).map((r: HargaObatRow) => ({
    ...r,
    Terakhir_Update: fmtWaktu(r.Terakhir_Update),
  })),
);

// --- STATE DIALOG FORM ---
const showDialog = ref(false);
const isNewMode = ref(true);
const selectedData = ref<HargaObatDetail | null>(null);

const handleAdd = () => {
  isNewMode.value = true;
  selectedData.value = null;
  showDialog.value = true;
};

const handleEdit = async (item: HargaObatRow) => {
  try {
    selectedData.value = await hargaService.getByPeriode(item.Periode);
    isNewMode.value = false;
    showDialog.value = true;
  } catch (e) {
    toast.error(hargaService.pesanError(e, "Gagal memuat harga obat."));
  }
};

// --- HAPUS ---
const showDelete = ref(false);
const itemToDelete = ref<HargaObatRow | null>(null);
const isDeleting = ref(false);

const confirmDelete = (item: HargaObatRow) => {
  itemToDelete.value = item;
  showDelete.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await hargaService.remove(itemToDelete.value.Periode);
    toast.success(`Harga periode ${itemToDelete.value.Periode} dihapus.`);
    showDelete.value = false;
    fetchData();
  } catch (e) {
    toast.error(hargaService.pesanError(e, "Gagal menghapus data."));
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Harga Obat Spanduk"
    menu-id="4"
    storage-id="spanduk-harga-obat"
    :icon="IconCoin"
    :headers="headers"
    :items="rows"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="Periode"
    @refresh="fetchData"
    @add="handleAdd"
    @edit="handleEdit"
    @delete="confirmDelete"
    @export="exportToExcel('Harga_Obat_Spanduk')"
  />

  <SpandukHargaObatFormDialog
    v-model="showDialog"
    :is-new-mode="isNewMode"
    :data="selectedData"
    @saved="fetchData"
  />

  <ConfirmDeleteDialog
    v-model="showDelete"
    :item-name="`harga periode ${itemToDelete?.Periode ?? ''}`"
    :is-loading="isDeleting"
    @confirm="executeDelete"
  />
</template>
