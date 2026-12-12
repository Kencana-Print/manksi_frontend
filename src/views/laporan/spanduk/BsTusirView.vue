<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useToast } from "vue-toastification";
import { IconAlertTriangle } from "@tabler/icons-vue";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
  LaporanKolom,
  LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import { useBrowse } from "@/composables/useBrowse";
import {
  bsTusirService,
  type BsTusirRow,
} from "@/services/laporan/spanduk/bsTusirService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();

type BarisTampil = BsTusirRow & { Kunci: string };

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
const tabel = ref<LaporanTableApi<BarisTampil> | null>(null);

// Parameter yang dipakai saat data diambil (bukan nilai input yang sedang diubah)
const periodeTampil = ref({
  awal: filter.value.dtAwal,
  akhir: filter.value.dtAkhir,
});

const { items, isLoading, canExport, fetchData } = useBrowse<BsTusirRow>({
  menuId: "963",
  fetchApi: async () => {
    const res = await bsTusirService.getBrowse({
      tglAwal: periodeTampil.value.awal,
      tglAkhir: periodeTampil.value.akhir,
    });
    return res.data?.data ?? [];
  },
  immediate: false,
});

// Kunci baris unik: SPK yang sama boleh muncul lebih dari sekali di satu BS
const itemsTampil = computed<BarisTampil[]>(() =>
  (items.value ?? []).map((r, i) => ({
    ...r,
    Kunci: `${r.Nomor}|${r.No_SPK}|${i}`,
  })),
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

const columns: LaporanKolom[] = [
  { key: "Gudang", title: "Gudang", width: 70, excelWidth: 10 },
  { key: "Tanggal", title: "Tanggal", width: 90, tipe: "date", excelWidth: 12 },
  { key: "Nama_Order", title: "Nama Order", width: 340, excelWidth: 60 },
  {
    key: "Panjang",
    title: "Panjang",
    group: "Ukuran",
    width: 70,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    excelWidth: 10,
  },
  {
    key: "Lebar",
    title: "Lebar",
    group: "Ukuran",
    width: 60,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    excelWidth: 8,
  },
  { key: "No_SPK", title: "No SPK", width: 140, excelWidth: 18 },
  {
    key: "Pcs_Order",
    title: "Order",
    group: "PCS",
    width: 80,
    tipe: "number",
    align: "right",
    numFmt: "#,##0",
    total: true,
    excelWidth: 12,
  },
  {
    key: "Pcs_Sisa",
    title: "Sisa",
    group: "PCS",
    width: 80,
    tipe: "number",
    align: "right",
    numFmt: "#,##0",
    total: true,
    excelWidth: 12,
  },
  {
    key: "Pcs_Kantor",
    title: "BS Kantor",
    group: "PCS",
    width: 80,
    tipe: "number",
    align: "right",
    numFmt: "#,##0",
    total: true,
    excelWidth: 12,
  },
  {
    key: "Pcs_Cetak",
    title: "BS Cetak",
    group: "PCS",
    width: 80,
    tipe: "number",
    align: "right",
    numFmt: "#,##0",
    total: true,
    excelWidth: 12,
  },
  {
    key: "Pcs_Tusir",
    title: "Tusir",
    group: "PCS",
    width: 80,
    tipe: "number",
    align: "right",
    numFmt: "#,##0",
    total: true,
    excelWidth: 12,
  },
  {
    key: "Pcs_Cuci",
    title: "Cuci",
    group: "PCS",
    width: 80,
    tipe: "number",
    align: "right",
    numFmt: "#,##0",
    total: true,
    excelWidth: 12,
  },
  { key: "Kode_Kain", title: "Kode Kain", width: 100, excelWidth: 14 },
  {
    key: "Meter_Order",
    title: "Order",
    group: "METER",
    width: 90,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 13,
  },
  {
    key: "Meter_Sisa",
    title: "Sisa",
    group: "METER",
    width: 90,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 13,
  },
  {
    key: "Meter_Kantor",
    title: "BS Kantor",
    group: "METER",
    width: 90,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 13,
  },
  {
    key: "Meter_Cetak",
    title: "BS Cetak",
    group: "METER",
    width: 90,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 13,
  },
  {
    key: "Meter_Tusir",
    title: "Tusir",
    group: "METER",
    width: 90,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 13,
  },
  {
    key: "Meter_Cuci",
    title: "Cuci",
    group: "METER",
    width: 90,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 13,
  },
  {
    key: "Harga_Meter",
    title: "Harga/Meter",
    width: 100,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    excelWidth: 14,
  },
  {
    key: "Tagihan",
    title: "Tagihan",
    width: 110,
    tipe: "number",
    align: "right",
    numFmt: "#,##0.00",
    total: true,
    excelWidth: 16,
  },
];

const onExport = () => {
  const p = periodeTampil.value;
  tabel.value?.exportToExcel({
    fileName: `Laporan_BS_Tusir_${p.awal}_${p.akhir}`,
    sheetName: "bstusir",
    judul: "LAPORAN TUSIR, BS DAN SISA",
    periode: `Periode: ${formatTanggal(p.awal)} s.d ${formatTanggal(p.akhir)}`,
  });
};

onMounted(() => muatData());
</script>

<template>
  <LaporanTable
    ref="tabel"
    v-model:filter-state="filter"
    title="Laporan BS & Tusir"
    menu-id="963"
    storage-id="spanduk-bs-tusir"
    :icon="IconAlertTriangle"
    :columns="columns"
    :items="itemsTampil"
    row-key="Kunci"
    satuan="baris"
    search-placeholder="Cari nomor SPK / nama order / kode kain..."
    :is-loading="isLoading"
    :can-export="canExport"
    @refresh="muatData"
    @export="onExport"
  >
    <template #filter-left>
      <span class="mk-lbl">Periode</span>
      <input v-model="filter.dtAwal" type="date" class="mk-inp" />
      <span class="mk-lbl">s.d</span>
      <input v-model="filter.dtAkhir" type="date" class="mk-inp" />
    </template>
  </LaporanTable>
</template>

<style scoped>
.mk-lbl {
  font-size: 11px;
  font-weight: 500;
}
.mk-inp {
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  outline: none;
}
.mk-inp:focus {
  border-color: rgb(var(--v-theme-primary));
}
</style>
