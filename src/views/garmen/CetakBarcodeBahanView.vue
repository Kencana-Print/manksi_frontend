<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import {
  cetakBarcodeBahanService,
  type CetakBarcodeBahanRow,
  type CetakBarcodeBahanDetailRow,
} from "@/services/garmen/cetakBarcodeBahanService";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconPrinter, IconFileExport } from "@tabler/icons-vue";
import { formatTanggal } from "@/utils/dateFormat";

const router = useRouter();
const toast = useToast();

const pesanError = (e: unknown, cadangan: string): string => {
  const pesan = (e as { response?: { data?: { message?: string } } })?.response
    ?.data?.message;
  return pesan || cadangan;
};

// --- STATE FILTER (default: awal bulan s.d. hari ini) ---
const toLocalDateStr = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const d = new Date();
const firstDay = toLocalDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
const today = toLocalDateStr(d);

const filterState = ref({
  dtAwal: firstDay,
  dtAkhir: today,
});

// --- BROWSE SETUP ---
const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  fetchData,
} = useBrowse({
  menuId: "134",
  fetchApi: async () => {
    const res = await cetakBarcodeBahanService.getBrowse({
      startDate: filterState.value.dtAwal,
      endDate: filterState.value.dtAkhir,
    });
    return res.data.data;
  },
  immediate: false,
});

// --- HEADERS UTAMA ---
const headers = [
  { title: "Nomor", key: "nomor", width: "150px", fixed: true },
  { title: "Tanggal", key: "tanggal", width: "100px", align: "center" },
  { title: "Cab", key: "cab", width: "70px", align: "center" },
  { title: "No. Barcode", key: "noBarcode", width: "150px" },
  { title: "User", key: "usr", width: "150px" },
];

// --- EXPAND LOGIC (DETAIL, lazy load) ---
const expandedRows = ref<CetakBarcodeBahanRow[]>([]);
const detailCache = ref<Record<string, CetakBarcodeBahanDetailRow[]>>({});
const expandedLoading = ref<Record<string, boolean>>({});

const onUpdateExpanded = async (newExpanded: CetakBarcodeBahanRow[]) => {
  expandedRows.value = newExpanded;
  const baru = newExpanded.filter(
    (item) =>
      !detailCache.value[item.nomor] && !expandedLoading.value[item.nomor],
  );

  for (const item of baru) {
    const nomor = item.nomor;
    expandedLoading.value[nomor] = true;
    try {
      const res = await cetakBarcodeBahanService.getDetail(nomor);
      detailCache.value[nomor] = res.data.data;
    } catch {
      toast.error(`Gagal memuat detail Cetak Barcode ${nomor}`);
    } finally {
      expandedLoading.value[nomor] = false;
    }
  }
};

// --- HANDLERS ---
onMounted(() => fetchData());
watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

const onAdd = () => {
  router.push({ name: "CetakBarcodeBahanCreate" });
};

const onEdit = (item: CetakBarcodeBahanRow) => {
  if (!item || !item.nomor) return;
  router.push({
    name: "CetakBarcodeBahanEdit",
    params: { nomor: item.nomor },
  });
};

const onDelete = async (item: CetakBarcodeBahanRow) => {
  try {
    await cetakBarcodeBahanService.delete(item.nomor);
    delete detailCache.value[item.nomor];
    toast.success("Cetak barcode berhasil dihapus.");
    fetchData();
  } catch (e) {
    toast.error(pesanError(e, "Gagal menghapus data."));
  }
};

// --- EXPORT (header) ---
const onExport = async () => {
  if (!items.value || items.value.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }
  try {
    const columns: ExcelColumn[] = [
      { header: "Nomor", key: "nomor", width: 20 },
      { header: "Tanggal", key: "tanggal", width: 14, align: "center" },
      { header: "Cab", key: "cab", width: 10, align: "center" },
      { header: "No. Barcode", key: "noBarcode", width: 20 },
      { header: "User", key: "usr", width: 20 },
    ];
    await exportExcelSingle(
      `Export_Cetak_Barcode_Bahan_${today}.xlsx`,
      "Cetak Barcode Bahan",
      columns,
      items.value.map((it: CetakBarcodeBahanRow) => ({
        ...it,
        tanggal: formatTanggal(it.tanggal),
      })),
      "Laporan Cetak Barcode Bahan",
    );
    toast.success("Berhasil export data.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat export.");
  }
};

// --- EXPORT DETAIL ---
const exportDetail = async () => {
  if (!items.value || items.value.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }
  toast.info("Menyiapkan data detail untuk diexport... Mohon tunggu.");

  try {
    const semua: Record<string, string | number>[] = [];

    for (const item of items.value as CetakBarcodeBahanRow[]) {
      let detail = detailCache.value[item.nomor];
      if (!detail) {
        const res = await cetakBarcodeBahanService.getDetail(item.nomor);
        detail = res.data.data;
        detailCache.value[item.nomor] = detail;
      }
      for (const dRow of detail) {
        semua.push({
          nomor: item.nomor,
          tanggal: formatTanggal(item.tanggal),
          noBarcode: item.noBarcode ?? "",
          kode: dRow.kode,
          barcode: dRow.barcode,
          nama: dRow.nama ?? "",
          satuan: dRow.satuan ?? "",
          jumlah: Number(dRow.jumlah) || 0,
        });
      }
    }

    if (semua.length === 0) {
      return toast.warning(
        "Tidak ada satupun detail yang ditemukan dari rentang tanggal ini.",
      );
    }

    const columns: ExcelColumn[] = [
      { header: "No. Cetak", key: "nomor", width: 20 },
      { header: "Tanggal", key: "tanggal", width: 14, align: "center" },
      { header: "No. Barcode", key: "noBarcode", width: 20 },
      { header: "Kode Bahan", key: "kode", width: 14 },
      { header: "Barcode", key: "barcode", width: 24 },
      { header: "Nama Bahan", key: "nama", width: 30 },
      { header: "Satuan", key: "satuan", width: 10, align: "center" },
      {
        header: "Jumlah",
        key: "jumlah",
        width: 14,
        align: "right",
        numFmt: "#,##0.00",
      },
    ];

    await exportExcelSingle(
      `Export_Detail_Cetak_Barcode_Bahan_${today}.xlsx`,
      "Detail Cetak Barcode",
      columns,
      semua,
      "Detail Cetak Barcode Bahan",
    );
    toast.success("Berhasil export detail.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail.");
  }
};

const numFmt = (v: number | string | null): string =>
  Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });
</script>

<template>
  <BaseBrowse
    title="Cetak Barcode Bahan"
    menu-id="134"
    :icon="IconPrinter"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="nomor"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @refresh="fetchData"
    @export="onExport"
    show-expand
    :expanded="expandedRows"
    @update:expanded="onUpdateExpanded"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tanggal</span>
        <input type="date" v-model="filterState.dtAwal" class="f-date" />
        <span class="f-sep">s/d</span>
        <input type="date" v-model="filterState.dtAkhir" class="f-date" />
      </div>
    </template>

    <template #item.tanggal="{ item }">
      {{ formatTanggal(item.tanggal) }}
    </template>

    <!-- Detail Expand (Lazy Load) -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <v-progress-linear
          v-if="expandedLoading[item.nomor]"
          indeterminate
          color="primary"
          height="2"
        />
        <div v-else>
          <div class="expand-title mb-2">Detail Barcode - {{ item.nomor }}</div>
          <table class="detail-table">
            <thead>
              <tr>
                <th width="100">Kode</th>
                <th width="160">Barcode</th>
                <th>Nama Bahan</th>
                <th width="80" class="text-center">Satuan</th>
                <th width="100" class="tr">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(dRow, i) in detailCache[item.nomor]" :key="i">
                <td>{{ dRow.kode }}</td>
                <td class="font-family-mono">{{ dRow.barcode }}</td>
                <td class="font-weight-bold">{{ dRow.nama }}</td>
                <td class="text-center">{{ dRow.satuan }}</td>
                <td class="tr text-blue-darken-2 font-weight-bold">
                  {{ numFmt(dRow.jumlah) }}
                </td>
              </tr>
              <tr
                v-if="
                  !detailCache[item.nomor] ||
                  detailCache[item.nomor].length === 0
                "
              >
                <td colspan="5" class="text-center text-grey py-3 font-italic">
                  Detail barcode tidak ditemukan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- Additional Actions -->
    <template #extra-actions>
      <v-btn size="small" color="deep-purple-darken-1" @click="exportDetail">
        <template #prepend><IconFileExport :size="15" /></template>Export Detail
      </v-btn>
    </template>
  </BaseBrowse>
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
.f-date {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  outline: none;
}
.f-sep {
  font-size: 11px;
  color: #777;
}

.expand-wrap {
  padding: 10px 10px 10px 40px;
  background: #eceff1;
}
.expand-title {
  font-size: 12px;
  font-weight: bold;
  color: #1565c0;
  text-transform: uppercase;
}
.detail-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
  border-radius: 4px;
  overflow: hidden;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
  font-size: 11px;
}
.detail-table th {
  background: #546e7a;
  color: white;
  text-align: left;
  padding: 6px 8px;
  font-weight: bold;
}
.detail-table td {
  padding: 4px 8px;
  border-bottom: 1px solid #eee;
}
.tr {
  text-align: right !important;
}
.font-family-mono {
  font-family: monospace;
}
</style>
