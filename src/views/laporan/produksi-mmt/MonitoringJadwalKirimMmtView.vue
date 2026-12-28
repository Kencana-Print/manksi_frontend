<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useToast } from "vue-toastification";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
  LaporanKolom,
  LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import SpkPreviewDialog from "@/components/laporan/SpkPreviewDialog.vue";
import { useBrowse } from "@/composables/useBrowse";
import { formatTanggal } from "@/utils/dateFormat";
import { IconPrinter } from "@tabler/icons-vue";
import {
  monitoringKirimanMmtService,
  type MonitoringKirimanMmtRow,
} from "@/services/laporan/mmt/monitoringJadwalKirimMmtService";

const toast = useToast();

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filterState = ref({
  dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
  dtAkhir: ymd(sekarang),
});

const selectedSpk = ref("");
const showSpkPreview = ref(false);
const periodeTampil = ref({ awal: "", akhir: "" });

const muatData = async (): Promise<MonitoringKirimanMmtRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  const data = await monitoringKirimanMmtService.getReport({
    startDate: dtAwal,
    endDate: dtAkhir,
  });

  periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };
  return data;
};

const { items, isLoading, canExport, fetchData } =
  useBrowse<MonitoringKirimanMmtRow>({
    menuId: "5558",
    fetchApi: muatData,
    immediate: false,
  });

onMounted(() => fetchData());

const kolom: LaporanKolom[] = [
  { key: "SPK", title: "SPK", width: 140, excelWidth: 20 },
  { key: "Nama_SPK", title: "Nama SPK", width: 240, excelWidth: 40 },
  { key: "Panjang", title: "Panjang", group: "Ukuran", width: 80, tipe: "number" },
  { key: "Lebar", title: "Lebar", group: "Ukuran", width: 80, tipe: "number" },
  { key: "Order_Pcs", title: "Pcs", group: "Order", width: 80, tipe: "number", total: true },
  { key: "Order_Meter", title: "Meter", group: "Order", width: 80, tipe: "number", total: true },
  { key: "Dijadwalkan_Pcs", title: "Pcs", group: "Dijadwalkan", width: 80, tipe: "number", total: true },
  { key: "Dijadwalkan_Meter", title: "Meter", group: "Dijadwalkan", width: 80, tipe: "number", total: true },
  { key: "Dijadwalkan_Koli", title: "Koli", group: "Dijadwalkan", width: 80, tipe: "number", total: true },
  { key: "Dikirim_Pcs", title: "Pcs", group: "Dikirim (SJ Approved)", width: 80, tipe: "number", total: true, warnaTetap: "#2e7d32" },
  { key: "Dikirim_Meter", title: "Meter", group: "Dikirim (SJ Approved)", width: 80, tipe: "number", total: true, warnaTetap: "#2e7d32" },
  { key: "Dikirim_Koli", title: "Koli", group: "Dikirim (SJ Approved)", width: 80, tipe: "number", total: true, warnaTetap: "#2e7d32" },
  { key: "Kurang_Pcs", title: "Pcs", group: "Kurang Kirim", width: 80, tipe: "number", total: true, warnaTetap: "#c62828" },
  { key: "Kurang_Meter", title: "Meter", group: "Kurang Kirim", width: 80, tipe: "number", total: true, warnaTetap: "#c62828" },
  { key: "Kurang_Koli", title: "Koli", group: "Kurang Kirim", width: 80, tipe: "number", total: true, warnaTetap: "#c62828" },
];

const tableRef = ref<LaporanTableApi | null>(null);

const onRowDblClick = (row: MonitoringKirimanMmtRow) => {
  const spk = (row.SPK || "").trim();
  if (spk) {
    selectedSpk.value = spk;
    showSpkPreview.value = true;
  }
};

const bukaPrint = () => {
  const { dtAwal, dtAkhir } = filterState.value;
  const p = new URLSearchParams({
    startDate: dtAwal,
    endDate: dtAkhir,
  });
  window.open(
    `/laporan/produksi-mmt/monitoring-jadwal-kirim/print?${p.toString()}`,
    "_blank",
  );
};

const judulLaporan = computed(() => {
  const { awal, akhir } = periodeTampil.value;
  const judul = "Laporan Rekapitulasi Jadwal & Kiriman SPK";
  return awal && akhir
    ? `${judul} Periode ${formatTanggal(awal)} s/d ${formatTanggal(akhir)}`
    : judul;
});

const onExport = () => {
  const { awal, akhir } = periodeTampil.value;
  return tableRef.value?.exportToExcel({
    fileName: `Laporan_Kiriman_SPK_${awal}_sd_${akhir}`,
    sheetName: "Rekap_SPK",
    judul: "LAPORAN REKAPITULASI JADWAL & KIRIMAN SPK",
    periode:
      awal && akhir
        ? `Periode: ${formatTanggal(awal)} s.d ${formatTanggal(akhir)}`
        : undefined,
  });
};
</script>

<template>
  <LaporanTable
    ref="tableRef"
    v-model:filter-state="filterState"
    :title="judulLaporan"
    menu-id="5558"
    storage-id="mmt-monitoring-kiriman"
    :columns="kolom"
    :items="items ?? []"
    :is-loading="isLoading"
    :can-export="canExport"
    row-key="SPK"
    search-placeholder="Cari No. SPK atau Nama SPK..."
    satuan="SPK"
    @refresh="fetchData"
    @export="onExport"
    @row-dblclick="onRowDblClick"
  >
    <template #extra-actions>
      <button
        type="button"
        class="lap-btn lap-btn-print"
        title="Buka halaman cetak laporan"
        @click="bukaPrint"
      >
        <IconPrinter :size="14" :stroke-width="1.8" />
        <span>Cetak</span>
      </button>
    </template>

    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Periode</span>
        <input v-model="filterState.dtAwal" type="date" class="f-inp" />
        <span class="f-sep">s/d</span>
        <input v-model="filterState.dtAkhir" type="date" class="f-inp" />
      </div>
    </template>
  </LaporanTable>

  <SpkPreviewDialog
    v-model="showSpkPreview"
    :no-spk="selectedSpk"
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
.f-sep {
  font-size: 11px;
  color: #777;
}
.f-inp {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 11px;
  background: white;
  outline: none;
}
.lap-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid #ccc;
  background: #fff;
  color: #333;
}
.lap-btn-print:hover {
  background: #f0f7ff;
  border-color: #1976d2;
  color: #1976d2;
}
</style>
