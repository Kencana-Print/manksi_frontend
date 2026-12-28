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
  monitoringFinishingMmtService,
  type MonitoringFinishingMmtRow,
} from "@/services/laporan/mmt/monitoringFinishingMmtService";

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

const muatData = async (): Promise<MonitoringFinishingMmtRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  const data = await monitoringFinishingMmtService.getReport({
    startDate: dtAwal,
    endDate: dtAkhir,
  });

  periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };
  return data;
};

const { items, isLoading, canExport, fetchData } =
  useBrowse<MonitoringFinishingMmtRow>({
    menuId: "5556",
    fetchApi: muatData,
    immediate: false,
  });

onMounted(() => fetchData());

// Warna sel sama dengan sistem lama: hasil selesai hijau toska, kekurangan merah
const SUDAH = { latar: "#E0F2F1", teks: "#00695C" };
const KURANG = { latar: "#FFEBEE", teks: "#C62828" };

// Kolom mengikuti "Laporan Monitoring Finishing" di sistem MMT lama
const kolom: LaporanKolom[] = [
  { key: "spk_perush_kode", title: "Perush", width: 90, excelWidth: 15, align: "center", sticky: "left" },
  { key: "spk_tanggal", title: "Tgl SPK", width: 95, tipe: "date" },
  { key: "spk_dateline", title: "Deadline", width: 95, tipe: "date", warnaTetap: "#c62828" },
  { key: "spk_nama", title: "Nama Order", width: 240, excelWidth: 40 },
  { key: "spk_panjang", title: "Panjang", group: "Ukuran", width: 75, tipe: "number" },
  { key: "spk_lebar", title: "Lebar", group: "Ukuran", width: 75, tipe: "number" },
  { key: "spk_nomor", title: "No SPK", width: 140, excelWidth: 18, link: true },
  { key: "spk_kain", title: "Jenis Kain", width: 140 },
  { key: "spk_jumlah", title: "Qty", group: "Order SPK", width: 75, tipe: "number", total: true },
  { key: "order_meter", title: "Mtr", group: "Order SPK", width: 85, tipe: "number", total: true },
  { key: "jmlseaming", title: "Seaming", group: "Hasil Finishing", width: 80, tipe: "number", total: true, warnaPositif: SUDAH },
  { key: "jmlmataayam", title: "M. Ayam", group: "Hasil Finishing", width: 80, tipe: "number", total: true, warnaPositif: SUDAH },
  { key: "jmlcoly", title: "Coly", group: "Hasil Finishing", width: 75, tipe: "number", total: true, warnaPositif: SUDAH },
  { key: "k_seaming", title: "K. Seam", group: "Sisa Kekurangan", width: 80, tipe: "number", total: true, warnaPositif: KURANG },
  { key: "k_mataayam", title: "K. Ayam", group: "Sisa Kekurangan", width: 80, tipe: "number", total: true, warnaPositif: KURANG },
  { key: "k_coly", title: "K. Coly", group: "Sisa Kekurangan", width: 75, tipe: "number", total: true, warnaPositif: KURANG },
  { key: "cetak_luar", title: "Cetak Luar", width: 95, tipe: "number", total: true },
];

const tableRef = ref<LaporanTableApi | null>(null);

const onCellClick = (row: MonitoringFinishingMmtRow, key: string) => {
  const spk = (row.spk_nomor || "").trim();
  if (key === "spk_nomor" && spk && spk !== "-") {
    selectedSpk.value = spk;
    showSpkPreview.value = true;
  }
};

const bukaPrint = () => {
  const { dtAwal, dtAkhir } = filterState.value;
  const p = new URLSearchParams({ startDate: dtAwal, endDate: dtAkhir });
  window.open(
    `/laporan/produksi-mmt/monitoring-finishing/print?${p.toString()}`,
    "_blank",
  );
};

const judulLaporan = computed(() => {
  if (periodeTampil.value.awal && periodeTampil.value.akhir) {
    return `Laporan Monitoring Finishing MMT Periode ${formatTanggal(periodeTampil.value.awal)} s/d ${formatTanggal(periodeTampil.value.akhir)}`;
  }
  return "Laporan Monitoring Finishing MMT";
});

const onExport = () => {
  const { awal, akhir } = periodeTampil.value;
  return tableRef.value?.exportToExcel({
    fileName: `Monitoring_Finishing_MMT_${awal}_sd_${akhir}`,
    sheetName: "finishing_mmt",
    judul: "LAPORAN MONITORING FINISHING MMT",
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
    menu-id="5556"
    storage-id="mmt-monitoring-finishing"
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
