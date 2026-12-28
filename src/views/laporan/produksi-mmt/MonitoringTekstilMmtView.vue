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
  monitoringTekstilMmtService,
  type MonitoringTekstilMmtRow,
} from "@/services/laporan/mmt/monitoringTekstilMmtService";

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

const muatData = async (): Promise<MonitoringTekstilMmtRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  const raw = await monitoringTekstilMmtService.getReport({
    startDate: dtAwal,
    endDate: dtAkhir,
  });
  periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };
  return raw;
};

const { items, isLoading, canExport, fetchData } =
  useBrowse<MonitoringTekstilMmtRow>({
    menuId: "5552",
    fetchApi: muatData,
    immediate: false,
  });

onMounted(() => fetchData());

// Warna sel sama dengan Monitoring Finishing: hasil hijau toska, kekurangan merah
const SUDAH = { latar: "#E0F2F1", teks: "#00695C" };
const KURANG = { latar: "#FFEBEE", teks: "#C62828" };

// Kolom mengikuti "Laporan Monitoring Tekstil" di sistem MMT lama
const kolom: LaporanKolom[] = [
  { key: "spk_perush_kode", title: "Perush", width: 90, excelWidth: 15, align: "center", sticky: "left" },
  { key: "Tanggal_LHK", title: "Tgl LHK", width: 95, tipe: "date" },
  { key: "spk_tanggal", title: "Tgl SPK", width: 95, tipe: "date" },
  { key: "spk_dateline", title: "Deadline", width: 95, tipe: "date", warnaTetap: "#c62828" },
  { key: "spk_nama", title: "Nama Order", width: 240, excelWidth: 40 },
  { key: "spk_panjang", title: "Panjang", group: "Ukuran", width: 75, tipe: "number" },
  { key: "spk_lebar", title: "Lebar", group: "Ukuran", width: 75, tipe: "number" },
  { key: "spk_nomor", title: "No SPK", width: 140, excelWidth: 18, link: true },
  { key: "spk_kain", title: "Jenis Kain", width: 140, excelWidth: 20 },
  { key: "spk_jumlah", title: "Qty", group: "Order SPK", width: 75, tipe: "number", total: true },
  { key: "order_meter", title: "Mtr", group: "Order SPK", width: 85, tipe: "number", total: true },
  { key: "mx01", title: "MX01", group: "Hasil Cetak (PCS)", width: 70, tipe: "number", total: true },
  { key: "mx02", title: "MX02", group: "Hasil Cetak (PCS)", width: 70, tipe: "number", total: true },
  { key: "mx03", title: "MX03", group: "Hasil Cetak (PCS)", width: 70, tipe: "number", total: true },
  { key: "jmlcetak", title: "Total Qty", group: "Hasil Cetak (PCS)", width: 85, tipe: "number", total: true, warnaPositif: SUDAH },
  { key: "jmx01", title: "JMX01", group: "Hasil Cetak (Mtr)", width: 75, tipe: "number", total: true },
  { key: "jmx02", title: "JMX02", group: "Hasil Cetak (Mtr)", width: 75, tipe: "number", total: true },
  { key: "jmx03", title: "JMX03", group: "Hasil Cetak (Mtr)", width: 75, tipe: "number", total: true },
  { key: "cetak_meter", title: "Total Mtr", group: "Hasil Cetak (Mtr)", width: 85, tipe: "number", total: true },
  { key: "jmlkurang", title: "Kurang", width: 80, tipe: "number", total: true, warnaPositif: KURANG },
];

const tableRef = ref<LaporanTableApi | null>(null);

const onCellClick = (row: MonitoringTekstilMmtRow, key: string) => {
  const spk = (row.spk_nomor || "").trim();
  if (key === "spk_nomor" && spk && spk !== "-") {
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
    `/laporan/produksi-mmt/monitoring-tekstil/print?${p.toString()}`,
    "_blank",
  );
};

const judulLaporan = computed(() => {
  if (periodeTampil.value.awal && periodeTampil.value.akhir) {
    return `Laporan Monitoring Tekstil MMT Periode ${formatTanggal(periodeTampil.value.awal)} s/d ${formatTanggal(periodeTampil.value.akhir)}`;
  }
  return "Laporan Monitoring Tekstil MMT";
});

const onExport = () => {
  const { awal, akhir } = periodeTampil.value;
  return tableRef.value?.exportToExcel({
    fileName: `Monitoring_Tekstil_MMT_${awal}_sd_${akhir}`,
    sheetName: "tekstil_mmt",
    judul: "LAPORAN MONITORING TEKSTIL MMT",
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
    menu-id="5552"
    storage-id="mmt-monitoring-tekstil"
    :columns="kolom"
    :items="items ?? []"
    :is-loading="isLoading"
    :can-export="canExport"
    row-key="spk_nomor"
    search-placeholder="Cari No. SPK, Nama Order, Perusahaan..."
    satuan="spk"
    @refresh="fetchData"
    @export="onExport"
    @cell-click="onCellClick"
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
