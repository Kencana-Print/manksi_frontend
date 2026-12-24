<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import {
  stokFgService,
  type StokFgRow,
} from "@/services/laporan/gudang-garmen/stokFgService";
import {
  IconBuildingWarehouse,
  IconFileSpreadsheet,
  IconPrinter,
} from "@tabler/icons-vue";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { formatTanggal } from "@/utils/dateFormat";

const authStore = useAuthStore();
const router = useRouter();
const toast = useToast();
const menuId = "976";

const filters = ref({
  tampilkanKosong: false,
});

const canLihatCus = computed(
  () => Number(authStore.user?.flags?.lihatCus) === 1,
);

const masterHeaders = computed(() => {
  const h = [
    { title: "Kode", key: "Kode", width: "150px" },
    { title: "Tanggal", key: "Tanggal", width: "100px" },
    { title: "Nama", key: "Nama", minWidth: "220px" },
    { title: "Ukuran", key: "Ukuran", width: "90px" },
    { title: "Kain", key: "Kain", width: "130px" },
    { title: "Finishing", key: "Finishing", width: "110px" },
    { title: "Stok (Pcs)", key: "Stok", width: "100px", align: "end" },
    { title: "Koli", key: "Koli", width: "80px", align: "end" },
    { title: "Kode Cus", key: "Kodecus", width: "90px" },
  ];
  if (canLihatCus.value) {
    h.push(
      { title: "Customer", key: "Customer", minWidth: "200px" },
      { title: "Alamat", key: "Alamat", minWidth: "220px" },
    );
  }
  return h;
});

const { items, isLoading, canExport, selected, isSingleSelected, fetchData } =
  useBrowse<StokFgRow>({
    menuId,
    fetchApi: async () => {
      const res = await stokFgService.getBrowse(filters.value.tampilkanKosong);
      return res.data.data;
    },
    immediate: true,
  });

watch(() => filters.value.tampilkanKosong, fetchData);

const fmtNum = (val: number | string) =>
  new Intl.NumberFormat("id-ID").format(Number(val) || 0);

// Footer total: dijumlah BaseBrowse dari baris yang tampil (ikut cari + filter kolom)
const summaryColumns = ["Stok", "Koli"];

// ── Export ──
const isExporting = ref(false);
const onExport = async () => {
  isExporting.value = true;
  try {
    const res = await stokFgService.getExportData(
      filters.value.tampilkanKosong,
    );
    const rows = (res.data.data || []).map((r: Record<string, unknown>) => ({
      ...r,
      Tanggal: formatTanggal(r.Tanggal as string | null),
    }));
    if (!rows.length) {
      toast.warning("Tidak ada data untuk diexport.");
      return;
    }
    const columns: ExcelColumn[] = [
      { header: "Kode", key: "Kode", width: 18 },
      { header: "Tanggal", key: "Tanggal", width: 12 },
      { header: "Nama", key: "Nama", width: 34 },
      { header: "Ukuran", key: "Ukuran", width: 12 },
      { header: "Kain", key: "Kain", width: 18 },
      { header: "Finishing", key: "Finishing", width: 16 },
      {
        header: "Stok (Pcs)",
        key: "Stok",
        width: 14,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Koli",
        key: "Koli",
        width: 10,
        align: "right",
        numFmt: "#,##0",
      },
      { header: "Kode Cus", key: "Kodecus", width: 12 },
      ...(canLihatCus.value
        ? [
            { header: "Customer", key: "Customer", width: 30 },
            { header: "Alamat", key: "Alamat", width: 40 },
          ]
        : []),
    ];
    await exportExcelSingle(
      "Stok_Gudang_FG.xlsx",
      "Stok Gudang FG",
      columns,
      rows,
      "LAPORAN STOK GUDANG FINISHED GOODS (GFG01)",
    );
  } catch {
    toast.error("Gagal export.");
  } finally {
    isExporting.value = false;
  }
};

// ── Cetak SPK: pakai SpkPrintView yang sudah ada ──
const onCetakSpk = () => {
  if (!isSingleSelected.value) return;
  const url = router.resolve({
    name: "PpicSpkPrint",
    params: { nomor: selected.value[0].Kode },
  }).href;
  window.open(url, "_blank");
};
</script>

<template>
  <BaseBrowse
    title="Stok Gudang Finished Goods"
    :menu-id="menuId"
    :icon="IconBuildingWarehouse"
    :headers="masterHeaders"
    :items="items ?? []"
    item-value="Kode"
    :is-loading="isLoading"
    :summary-columns="summaryColumns"
    v-model:selected="selected"
    @refresh="fetchData"
  >
    <template #filter-left>
      <span class="f-label">Gudang</span>
      <span class="f-fixed">GFG01</span>
      <label class="chk-lbl">
        <input type="checkbox" v-model="filters.tampilkanKosong" />
        Tampilkan Stok Kosong
      </label>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        color="secondary"
        class="mr-1"
        :disabled="!isSingleSelected"
        @click="onCetakSpk"
      >
        <template #prepend><IconPrinter :size="15" /></template>Cetak SPK
      </v-btn>
      <v-btn
        v-if="canExport"
        size="small"
        color="success"
        :loading="isExporting"
        @click="onExport"
      >
        <template #prepend><IconFileSpreadsheet :size="15" /></template>Export
      </v-btn>
    </template>

    <template #item.Tanggal="{ item }">
      {{ formatTanggal(item.Tanggal) }}
    </template>

    <template #item.Stok="{ item }">
      <span :class="{ 'text-error font-weight-bold': Number(item.Stok) < 0 }">
        {{ fmtNum(item.Stok) }}
      </span>
    </template>

    <template #item.Koli="{ item }">
      {{ fmtNum(item.Koli) }}
    </template>
  </BaseBrowse>
</template>

<style scoped>
.f-label {
  font-size: 11px;
  font-weight: 700;
  color: #555;
  white-space: nowrap;
  margin-right: 6px;
}
.f-fixed {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 10px;
  margin-right: 14px;
  border: 1px solid #90caf9;
  border-radius: 4px;
  background: #e3f2fd;
  color: #0d47a1;
  font-size: 12px;
  font-weight: 700;
}
.chk-lbl {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.chk-lbl input[type="checkbox"] {
  accent-color: rgb(var(--v-theme-primary));
  cursor: pointer;
}
</style>
