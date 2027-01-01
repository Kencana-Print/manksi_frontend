<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useToast } from "vue-toastification";
import { IconFlask } from "@tabler/icons-vue";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
  LaporanKolom,
  LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import { useBrowse } from "@/composables/useBrowse";
import {
  monitoringPemakaianObatService,
  type KolomObat,
  type MonitoringPemakaianObatRow,
} from "@/services/laporan/spanduk/monitoringPemakaianObatService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();

interface FilterState {
  dtAwal: string;
  dtAkhir: string;
}

const pad = (n: number): string => String(n).padStart(2, "0");
const ymd = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filter = ref<FilterState>({
  dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
  dtAkhir: ymd(sekarang),
});
const tabel = ref<LaporanTableApi<MonitoringPemakaianObatRow> | null>(null);

// Periode yang dipakai saat data diambil (bukan nilai input yang sedang diubah)
const periodeTampil = ref({
  awal: filter.value.dtAwal,
  akhir: filter.value.dtAkhir,
});

// Kolom obat dikirim server bersama datanya (nama dan satuan dari master)
const kolomObat = ref<KolomObat[]>([]);

const { items, isLoading, canExport, fetchData } =
  useBrowse<MonitoringPemakaianObatRow>({
    menuId: "963",
    fetchApi: async () => {
      const res = await monitoringPemakaianObatService.getBrowse({
        tglAwal: periodeTampil.value.awal,
        tglAkhir: periodeTampil.value.akhir,
      });
      kolomObat.value = res.data?.data?.Kolom ?? [];
      return res.data?.data?.Baris ?? [];
    },
    immediate: false,
  });

const itemsTampil = computed<MonitoringPemakaianObatRow[]>(
  () => items.value ?? [],
);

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
  periodeTampil.value = { awal: f.dtAwal, akhir: f.dtAkhir };
  await fetchData();
};

// Satuan ditulis di judul kolom hanya bila bukan KG (mis. SMT dalam LITER)
const judulObat = (k: KolomObat): string => {
  const satuan = k.satuan.toUpperCase();
  return satuan && satuan !== "KG" && satuan !== "0"
    ? `${k.nama} (${k.satuan})`
    : k.nama;
};

// Judul header tidak dibungkus: lebar disesuaikan dengan panjang judul
// (± 7,5 px per huruf kapital 11px tebal + ruang ikon geser dan filter)
const lebarJudul = (judul: string, minimal = 90): number =>
  Math.max(minimal, Math.ceil(judul.length * 7.5) + 56);

const kolomPemakaian = computed<LaporanKolom[]>(() =>
  kolomObat.value.map((k) => ({
    key: k.alias,
    title: judulObat(k),
    group: "Pemakaian Obat",
    width: lebarJudul(judulObat(k)),
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 12,
    numFmt: "#,##0.0000",
  })),
);

const columns = computed<LaporanKolom[]>(() => [
  { key: "Hari", title: "Hari", width: 70, excelWidth: 10 },
  { key: "Tanggal", title: "Tanggal", width: 90, tipe: "date", excelWidth: 12 },
  { key: "Nomor_LHK", title: "Nomor LHK", width: 120, excelWidth: 16 },
  { key: "Jenis", title: "Jenis", width: 90, excelWidth: 12 },
  { key: "Rujukan", title: "LHK Proof / Cetak", width: 130, excelWidth: 18 },
  { key: "Nomor", title: "Nomor SPK/MAP", width: 180, excelWidth: 20 },
  { key: "Nama", title: "Nama SPK", width: 300, excelWidth: 60 },
  {
    key: "Panjang",
    title: "Panjang",
    group: "Ukuran",
    width: 70,
    tipe: "number",
    align: "right",
    excelWidth: 10,
  },
  {
    key: "Lebar",
    title: "Lebar",
    group: "Ukuran",
    width: 60,
    tipe: "number",
    align: "right",
    excelWidth: 8,
  },
  {
    key: "Jumlah",
    title: "Jumlah",
    group: "Ukuran",
    width: 70,
    tipe: "number",
    align: "right",
    excelWidth: 10,
  },
  ...kolomPemakaian.value,
  {
    key: "Air",
    title: "AIR (LITER)",
    group: "Pemakaian Obat",
    width: 100,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 12,
    numFmt: "#,##0.0000",
  },
  { key: "Lainnya", title: "Obat Lainnya", width: 200, excelWidth: 36 },
  {
    key: "Pembuatan",
    title: "Pembuatan",
    group: "Rekap Pembuatan",
    width: 100,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 13,
    numFmt: "#,##0.0000",
  },
  {
    key: "Sisa",
    title: "Sisa",
    group: "Rekap Pembuatan",
    width: 90,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 12,
    numFmt: "#,##0.0000",
  },
  {
    key: "Aktual",
    title: "Aktual Pakai",
    group: "Rekap Pembuatan",
    width: 110,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 13,
    numFmt: "#,##0.0000",
  },
  {
    key: "Biaya_Total",
    title: "Biaya Pemakaian (Rp)",
    group: "Biaya",
    width: 160,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 18,
    numFmt: "#,##0",
  },
  {
    key: "Biaya_Per_M",
    title: "Biaya/M (Rp)",
    group: "Biaya",
    width: 110,
    tipe: "number",
    align: "right",
    excelWidth: 14,
    numFmt: "#,##0.00",
  },
  {
    key: "Ket_Harga",
    title: "Ket. Harga",
    group: "Biaya",
    width: 170,
    excelWidth: 24,
  },
]);

const onExport = () => {
  const p = periodeTampil.value;
  tabel.value?.exportToExcel({
    fileName: `Monitoring_Pemakaian_Obat_${p.awal}_${p.akhir}`,
    sheetName: "monitoringpemakaianobat",
    judul: "LAPORAN MONITORING PEMAKAIAN OBAT",
    periode: `Periode: ${formatTanggal(p.awal)} s.d ${formatTanggal(p.akhir)}`,
  });
};

onMounted(() => muatData());
</script>

<template>
  <LaporanTable
    ref="tabel"
    v-model:filter-state="filter"
    title="Laporan Monitoring Pemakaian Obat"
    menu-id="963"
    storage-id="spanduk-monitoring-pemakaian-obat"
    :icon="IconFlask"
    :columns="columns"
    :items="itemsTampil"
    row-key="Kunci"
    satuan="baris"
    search-placeholder="Cari nomor LHK / nomor SPK / nama SPK..."
    :is-loading="isLoading"
    :can-export="canExport"
    @refresh="muatData"
    @export="onExport"
  >
    <template #filter-left>
      <span class="ma-lbl">Periode</span>
      <input v-model="filter.dtAwal" type="date" class="ma-inp" />
      <span class="ma-lbl">s.d</span>
      <input v-model="filter.dtAkhir" type="date" class="ma-inp" />
    </template>
  </LaporanTable>
</template>

<style scoped>
.ma-lbl {
  font-size: 11px;
  font-weight: 500;
}
.ma-inp {
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  outline: none;
}
.ma-inp:focus {
  border-color: rgb(var(--v-theme-primary));
}
</style>
