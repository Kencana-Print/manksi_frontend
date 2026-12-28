<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useToast } from "vue-toastification";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import SpkPreviewDialog from "@/components/laporan/SpkPreviewDialog.vue";
import type {
  LaporanKolom,
  LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import { useBrowse } from "@/composables/useBrowse";
import { formatTanggal } from "@/utils/dateFormat";
import { IconPrinter } from "@tabler/icons-vue";
import {
  monitoringProofMmtService,
  type MonitoringProofMmtRow,
} from "@/services/laporan/mmt/monitoringProofMmtService";

const toast = useToast();

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filterState = ref({
  dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
  dtAkhir: ymd(sekarang),
});

const periodeTampil = ref({ awal: "", akhir: "" });

const muatData = async (): Promise<MonitoringProofMmtRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  const raw = await monitoringProofMmtService.getReport({
    startDate: dtAwal,
    endDate: dtAkhir,
  });

  periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };
  return raw;
};

const { items, isLoading, canExport, fetchData } =
  useBrowse<MonitoringProofMmtRow>({
    menuId: "5555",
    fetchApi: muatData,
    immediate: false,
  });

onMounted(() => fetchData());

// Kolom dan warna mengikuti "Laporan Monitoring Proof" di sistem MMT lama
const BIRU = "#1565c0";
const kolom: LaporanKolom[] = [
  { key: "jenis", title: "Jenis", width: 85, align: "center", sticky: "left" },
  { key: "mspk_tanggal", title: "Tgl Memo", width: 95, tipe: "date" },
  { key: "mspk_dateline", title: "Deadline", width: 95, tipe: "date", warnaTetap: "#c62828" },
  { key: "nama_order", title: "Nama Order", width: 240, excelWidth: 40 },
  { key: "mspk_panjang", title: "Panjang", group: "Ukuran", width: 75, tipe: "number" },
  { key: "mspk_lebar", title: "Lebar", group: "Ukuran", width: 75, tipe: "number" },
  { key: "mspk_nomor", title: "Nomor Memo", width: 140, excelWidth: 18, sticky: "left", warnaTetap: BIRU, link: true },
  { key: "jml_order", title: "Jml Order", group: "Order SPK", width: 85, tipe: "number", total: true },
  { key: "rencana_order", title: "Rencana Order", group: "Order SPK", width: 100, tipe: "number", total: true, warnaTetap: "#3949ab" },
  { key: "lprd_jproof", title: "Pcs Proof", group: "Aktual Proof", width: 90, tipe: "number", total: true,
    warnaPositif: { latar: "#FFFFFF", teks: "#2e7d32" }, warnaTetap: "#c62828" },
  { key: "lama_proof", title: "Hari", group: "Lama Proofing", width: 75, align: "center" },
  { key: "lpr_tanggal", title: "Tgl Proof", width: 95, tipe: "date" },
  { key: "lokasi_proof", title: "Lokasi Proof", width: 100 },
  { key: "mesin_proof", title: "Mesin Proof", width: 100, align: "center" },
  { key: "jenis_bahan", title: "Jenis Bahan", width: 150 },
  { key: "gramasi", title: "Gramasi", width: 80, align: "right" },
  { key: "keterangan", title: "Keterangan", width: 200, excelWidth: 30 },
  { key: "statusmemo", title: "Status", width: 75, align: "center" },
  { key: "spktanggal", title: "Tgl SPK", width: 95, tipe: "date" },
  { key: "nomorspk", title: "Nomor SPK", width: 140, excelWidth: 18, warnaTetap: BIRU },
];

// Baris kuning: memo yang belum ada proof
const latarBaris = (r: MonitoringProofMmtRow) =>
  Number(r.lprd_jproof) > 0 ? undefined : "#FFF9C4";

const tableRef = ref<LaporanTableApi | null>(null);

// Klik Nomor Memo membuka preview Memo Approval Produk (MAP)
const showPreview = ref(false);
const selectedMemo = ref("");
const previewUrl = computed(
  () => `/mmt/map/print/${encodeURIComponent(selectedMemo.value)}?preview=1`,
);
const onCellClick = (row: MonitoringProofMmtRow, key: string) => {
  if (key !== "mspk_nomor") return;
  selectedMemo.value = row.mspk_nomor;
  showPreview.value = true;
};

const bukaPrint = () => {
  const { dtAwal, dtAkhir } = filterState.value;
  const p = new URLSearchParams({
    startDate: dtAwal,
    endDate: dtAkhir,
  });
  window.open(
    `/laporan/produksi-mmt/monitoring-proof/print?${p.toString()}`,
    "_blank",
  );
};

const judulLaporan = computed(() => {
  if (periodeTampil.value.awal && periodeTampil.value.akhir) {
    return `Laporan Monitoring Proof MMT Periode ${formatTanggal(periodeTampil.value.awal)} s/d ${formatTanggal(periodeTampil.value.akhir)}`;
  }
  return "Laporan Monitoring Proof MMT";
});

const onExport = () => {
  const { awal, akhir } = periodeTampil.value;
  return tableRef.value?.exportToExcel({
    fileName: `Monitoring_Proof_MMT_${awal}_sd_${akhir}`,
    sheetName: "proof_mmt",
    judul: "LAPORAN MONITORING PROOF MMT",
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
    menu-id="5555"
    storage-id="mmt-monitoring-proof"
    :columns="kolom"
    :items="items ?? []"
    :is-loading="isLoading"
    :can-export="canExport"
    row-key="_id"
    :latar-baris="latarBaris"
    search-placeholder="Cari No. Memo / SPK / Order / Bahan..."
    satuan="baris"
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
    v-model="showPreview"
    jenis="MAP"
    :no-spk="selectedMemo"
    :print-url="previewUrl"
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
