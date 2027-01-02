<script setup lang="ts">
import { ref } from "vue";
import { useToast } from "vue-toastification";
import { IconChecklist } from "@tabler/icons-vue";
import BaseBrowse from "@/components/BaseBrowse.vue";
import NilaiQcFormDialog from "@/components/dialogs/NilaiQcFormDialog.vue";
import { useBrowse } from "@/composables/useBrowse";
import type { ExcelColumn } from "@/utils/excelExport";
import {
  getList,
  remove,
  pesanError,
  type NilaiQcRow,
} from "@/services/master/nilaiQcService";

const MENU_ID = "2007";

const toast = useToast();

const showDialog = ref(false);
const isNewMode = ref(true);
const editData = ref<NilaiQcRow | null>(null);

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  fetchData,
  exportToExcel,
} = useBrowse<NilaiQcRow>({
  menuId: MENU_ID,
  fetchApi: () => getList(),
  immediate: true,
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "No", key: "Nomor", width: "60px", align: "center" },
  { title: "Butir Penilaian", key: "Nama", minWidth: "220px" },
  { title: "Nilai Standar", key: "NilaiStandar", width: "110px", align: "end" },
  { title: "Divisi", key: "NamaDivisi", width: "100px" },
  { title: "Dipakai", key: "JumlahPakai", width: "100px", align: "end" },
];

const fmtStandar = (v: number): string =>
  Number(v).toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtJumlah = (v: number): string => Number(v).toLocaleString("id-ID");

// ── Export ──
const kolomExport: ExcelColumn[] = [
  { header: "No", key: "Nomor", width: 8, align: "center" },
  { header: "Butir Penilaian", key: "Nama", width: 36 },
  {
    header: "Nilai Standar",
    key: "NilaiStandar",
    width: 14,
    align: "right",
    numFmt: "0.00",
  },
  { header: "Divisi", key: "NamaDivisi", width: 12 },
  {
    header: "Dipakai (penilaian)",
    key: "JumlahPakai",
    width: 18,
    align: "right",
    numFmt: "#,##0",
  },
];

// Data yang sedang tampil (ikut pencarian dan filter kolom)
const dataTampil = (): NilaiQcRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Master_Nilai_QC_Spanduk", {
    columns: kolomExport,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        NilaiStandar: Number(r.NilaiStandar),
        JumlahPakai: Number(r.JumlahPakai),
      })),
  });

// ── Aksi ──
const onAdd = () => {
  isNewMode.value = true;
  editData.value = null;
  showDialog.value = true;
};

const onEdit = (item: NilaiQcRow) => {
  isNewMode.value = false;
  editData.value = item;
  showDialog.value = true;
};

// Butir yang sudah dipakai tidak boleh dihapus (server juga menolak)
const cegahHapus = (item: NilaiQcRow): boolean => {
  if (item.JumlahPakai > 0) {
    toast.warning(
      `Butir "${item.Nama}" sudah dipakai di ${fmtJumlah(item.JumlahPakai)} penilaian QC, tidak bisa dihapus.`,
    );
    return false;
  }
  return true;
};

const onDelete = async (item: NilaiQcRow) => {
  try {
    await remove(item.Kode);
    toast.success(`Butir "${item.Nama}" berhasil dihapus.`);
    fetchData();
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menghapus data."));
  }
};
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Master Nilai QC Spanduk"
    :menu-id="MENU_ID"
    storage-id="master-nilai-qc"
    :icon="IconChecklist"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :before-delete="cegahHapus"
    item-value="Kode"
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @export="exportMaster"
  >
    <template #item.NilaiStandar="{ item }">{{
      fmtStandar(item.NilaiStandar)
    }}</template>
    <template #item.JumlahPakai="{ item }">{{
      fmtJumlah(item.JumlahPakai)
    }}</template>
  </BaseBrowse>

  <NilaiQcFormDialog
    v-model="showDialog"
    :is-new-mode="isNewMode"
    :edit-data="editData"
    @saved="fetchData"
  />
</template>
