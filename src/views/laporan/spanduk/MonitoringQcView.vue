<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useToast } from "vue-toastification";
import { IconClipboardCheck } from "@tabler/icons-vue";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
  LaporanFooterTambahan,
  LaporanKolom,
  LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import { useBrowse } from "@/composables/useBrowse";
import {
  laporanQcService,
  type LaporanQcRingkasan,
  type LaporanQcRow,
} from "@/services/laporan/spanduk/laporanQcService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();

interface FilterState {
  dtAwal: string;
  dtAkhir: string;
}

type BarisTabel = LaporanQcRow & { Kunci: string };

const pad = (n: number): string => String(n).padStart(2, "0");
const ymd = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filter = ref<FilterState>({
  dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
  dtAkhir: ymd(sekarang),
});
const tabel = ref<LaporanTableApi<BarisTabel> | null>(null);
const ringkasan = ref<LaporanQcRingkasan[]>([]);

// Parameter yang dipakai saat data diambil (bukan nilai input yang sedang diubah)
const periodeTampil = ref({
  awal: filter.value.dtAwal,
  akhir: filter.value.dtAkhir,
});

const { items, isLoading, canExport, fetchData } = useBrowse<BarisTabel>({
  menuId: "2009",
  fetchApi: async () => {
    const res = await laporanQcService.getLaporan({
      startDate: periodeTampil.value.awal,
      endDate: periodeTampil.value.akhir,
    });
    const data = res.data?.data;
    ringkasan.value = data?.Ringkasan ?? [];
    return (data?.Baris ?? []).map((r) => ({
      ...r,
      Kunci: `${r.Nomor_SPK}|${r.No_Butir}`,
    }));
  },
  immediate: false,
});

const itemsTampil = computed<BarisTabel[]>(() => items.value ?? []);

const muatData = async () => {
  const f = filter.value;
  if (!f.dtAwal || !f.dtAkhir) {
    toast.warning("Periode wajib diisi.");
    return;
  }
  if (f.dtAwal > f.dtAkhir) {
    toast.warning("Tanggal awal tidak boleh melebihi tanggal akhir.");
    return;
  }
  if (f.dtAwal.slice(0, 7) !== f.dtAkhir.slice(0, 7)) {
    toast.warning("Periode harus di bulan dan tahun yang sama.");
    return;
  }
  periodeTampil.value = { awal: f.dtAwal, akhir: f.dtAkhir };
  await fetchData();
};

// Komplain bukan nilai mutu (keparahan, 0 = tidak ada): baris dibedakan warna
const LATAR_KOMPLAIN = "#FFF8E1";
const latarBaris = (row: BarisTabel): string | undefined =>
  row.Komplain ? LATAR_KOMPLAIN : undefined;

// Rata-rata per butir untuk seluruh periode (semua SPK), bukan hasil pencarian
const footerTambahan = (): LaporanFooterTambahan[] =>
  ringkasan.value.map((r) => ({
    labelKey: "Butir",
    label: `Rata-rata ${r.No_Butir}. ${r.Butir}`,
    nilaiKey: "Rata",
    nilai: r.Rata,
  }));

const kolomHari: LaporanKolom[] = Array.from(
  { length: 31 },
  (_, i): LaporanKolom => ({
    key: `H${i + 1}`,
    title: String(i + 1),
    group: "Tanggal",
    width: 38,
    tipe: "number",
    align: "center",
    numFmt: "0.0",
    excelWidth: 5,
  }),
);

const columns: LaporanKolom[] = [
  {
    key: "Nomor_SPK",
    title: "No. SPK / MAP",
    width: 130,
    sticky: "left",
    excelWidth: 18,
  },
  { key: "Nama_SPK", title: "Nama SPK", width: 220, excelWidth: 34 },
  { key: "Butir", title: "Butir Penilaian", width: 170, excelWidth: 26 },
  {
    key: "Target",
    title: "Target",
    width: 60,
    tipe: "number",
    align: "center",
    excelWidth: 8,
  },
  ...kolomHari,
  {
    key: "Jumlah",
    title: "Jumlah",
    width: 70,
    tipe: "number",
    align: "right",
    excelWidth: 9,
  },
  {
    key: "Rata",
    title: "Rata-rata",
    width: 75,
    tipe: "number",
    align: "right",
    excelWidth: 10,
  },
  {
    key: "Nilai_SPK",
    title: "Nilai SPK",
    width: 75,
    tipe: "number",
    align: "right",
    excelWidth: 10,
  },
];

const onExport = () => {
  const p = periodeTampil.value;
  tabel.value?.exportToExcel({
    fileName: `Monitoring_Quality_Control_${p.awal}_${p.akhir}`,
    sheetName: "monitoringqc",
    judul: "MONITORING QUALITY CONTROL SPANDUK",
    periode: `Periode: ${formatTanggal(p.awal)} s.d ${formatTanggal(p.akhir)}`,
  });
};

onMounted(() => muatData());
</script>

<template>
  <LaporanTable
    ref="tabel"
    v-model:filter-state="filter"
    title="Monitoring Quality Control"
    menu-id="2009"
    storage-id="spanduk-monitoring-qc"
    :icon="IconClipboardCheck"
    :columns="columns"
    :items="itemsTampil"
    row-key="Kunci"
    satuan="baris"
    search-placeholder="Cari nomor / nama SPK, butir..."
    :is-loading="isLoading"
    :can-export="canExport"
    :latar-baris="latarBaris"
    :footer-tambahan="footerTambahan"
    :items-per-page="50"
    @refresh="muatData"
    @export="onExport"
  >
    <template #filter-left>
      <span class="mq-lbl">Tanggal penilaian</span>
      <input v-model="filter.dtAwal" type="date" class="mq-inp" />
      <span class="mq-lbl">s.d</span>
      <input v-model="filter.dtAkhir" type="date" class="mq-inp" />
    </template>
  </LaporanTable>
</template>

<style scoped>
.mq-lbl {
  font-size: 11px;
  font-weight: 500;
}
.mq-inp {
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  outline: none;
}
.mq-inp:focus {
  border-color: rgb(var(--v-theme-primary));
}
</style>
