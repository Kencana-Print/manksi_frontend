<script setup lang="ts">
// Laporan Stok Barang Jadi Spanduk: port Delphi ufrmBrowsebrgjadi (per SPK, periode tanggal SPK).
import { computed, ref, watch } from "vue";
import { IconBoxSeam } from "@tabler/icons-vue";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcel, type ExcelColumn } from "@/utils/excelExport";
import { buatKopPreLines } from "@/utils/kopLaporan";
import { formatTanggal } from "@/utils/dateFormat";
import {
  stokBarangJadiSpandukService,
  type StokBarangJadiSpandukRow,
} from "@/services/laporan/spanduk/stokBarangJadiSpandukService";

type Baris = Record<string, unknown>;

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dmy = (s: string) => {
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
};
const hariIni = new Date();
const dtAwal = ref(ymd(new Date(hariIni.getFullYear(), hariIni.getMonth(), 1)));
const dtAkhir = ref(ymd(hariIni));

const canLihatCus = ref(false);

const { items, isLoading, canExport, fetchData } =
  useBrowse<StokBarangJadiSpandukRow>({
    menuId: "963",
    immediate: false,
    fetchApi: async () => {
      const res = await stokBarangJadiSpandukService.getBrowse({
        tglAwal: dtAwal.value,
        tglAkhir: dtAkhir.value,
      });
      canLihatCus.value = Boolean(res.data.canLihatCus);
      return res.data.data ?? [];
    },
  });

let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  [dtAwal, dtAkhir],
  () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (dtAwal.value && dtAkhir.value) fetchData();
    }, 300);
  },
  { immediate: true },
);

const fmtNum = (v: unknown) =>
  new Intl.NumberFormat("id-ID").format(Number(v) || 0);
const tgl = (v: unknown) => (v ? formatTanggal(String(v)) : "-");

// Urutan dan judul kolom mengikuti Delphi (nama customer hanya untuk yang berhak)
const headers = computed(() => [
  { title: "No SPK", key: "Nomor_SPK", width: 160 },
  { title: "Tanggal SPK", key: "Tanggal", width: 100 },
  { title: "Deadline", key: "Deadline", width: 100 },
  { title: "Divisi", key: "Divisi", width: 90 },
  { title: "Customer", key: "Kode_Customer", width: 90 },
  ...(canLihatCus.value
    ? [{ title: "Nama Customer", key: "Nama_Customer", width: 200 }]
    : []),
  { title: "Nama Produk", key: "Nama_Produk", width: 240 },
  { title: "J Order", key: "Kode_Jenis_Order", width: 80 },
  { title: "Nama J Order", key: "Nama_Jenis_Order", width: 150 },
  { title: "Status", key: "Status", width: 80 },
  { title: "Ukuran", key: "Ukuran", width: 90 },
  { title: "Kain", key: "Kain", width: 130 },
  { title: "Finishing", key: "Finishing", width: 110 },
  { title: "Order", key: "Jml_Order", width: 80, align: "end" as const },
  { title: "Tanggal Masuk Gudang", key: "Tanggal_Masuk", width: 130 },
  { title: "P1", key: "P1", width: 80, align: "end" as const },
  { title: "P2", key: "P2", width: 80, align: "end" as const },
  { title: "MMT", key: "MMT", width: 80, align: "end" as const },
  { title: "J Jadi", key: "Jml_Jadi", width: 90, align: "end" as const },
  { title: "J Kirim", key: "Jml_Kirim", width: 90, align: "end" as const },
  { title: "J Stock", key: "Jml_Stok", width: 90, align: "end" as const },
  { title: "Last Kirim", key: "Last_Kirim", width: 100 },
]);

const KOLOM_TOTAL = [
  "Jml_Order",
  "P1",
  "P2",
  "MMT",
  "Jml_Jadi",
  "Jml_Kirim",
  "Jml_Stok",
];
const summaryFormatters = {
  Nomor_SPK: () => "TOTAL :",
};

const sel = (item: unknown, key: string): unknown => (item as Baris)[key];

const browseRef = ref<{ getFilteredItems?: () => Baris[] } | null>(null);

// Export mengikuti Delphi: kop, pita "LOKASI GUDANG" di atas P1/P2, baris TOTAL, tanda tangan
async function onExport() {
  const list =
    browseRef.value?.getFilteredItems?.() ??
    (items.value ?? []).map((r): Baris => ({ ...r }));

  const total: Baris = {};
  for (const k of KOLOM_TOTAL)
    total[k] = list.reduce((a, r) => a + (Number(r[k]) || 0), 0);

  const num = (header: string, key: string, width = 10): ExcelColumn => ({
    header,
    key,
    width,
    align: "right",
    numFmt: "#,##0",
  });

  // Kolom tanpa subHeader di-merge vertikal; P1 dan P2 berpita "LOKASI GUDANG" (MMT berdiri sendiri, seperti Delphi)
  const kolom: ExcelColumn[] = [
    { header: "NO SPK", key: "Nomor_SPK", width: 20 },
    { header: "TANGGAL SPK", key: "Tanggal", width: 13 },
    { header: "DEADLINE", key: "Deadline", width: 13 },
    { header: "DIVISI", key: "Divisi", width: 12 },
    { header: "CUSTOMER", key: "Kode_Customer", width: 12 },
    ...(canLihatCus.value
      ? [
          {
            header: "NAMA CUSTOMER",
            key: "Nama_Customer",
            width: 28,
          } as ExcelColumn,
        ]
      : []),
    { header: "NAMA PRODUK", key: "Nama_Produk", width: 34 },
    { header: "J ORDER", key: "Kode_Jenis_Order", width: 10 },
    { header: "NAMA J ORDER", key: "Nama_Jenis_Order", width: 20 },
    { header: "STATUS", key: "Status", width: 10 },
    { header: "UKURAN", key: "Ukuran", width: 12 },
    { header: "KAIN", key: "Kain", width: 18 },
    { header: "FINISHING", key: "Finishing", width: 16 },
    num("ORDER", "Jml_Order"),
    { header: "TANGGAL MASUK GUDANG", key: "Tanggal_Masuk", width: 14 },
    { ...num("LOKASI GUDANG", "P1"), subHeader: "P1" },
    { ...num("LOKASI GUDANG", "P2"), subHeader: "P2" },
    num("MMT", "MMT"),
    num("J JADI", "Jml_Jadi", 11),
    num("J KIRIM", "Jml_Kirim", 11),
    num("J STOCK", "Jml_Stok", 11),
    { header: "LAST KIRIM", key: "Last_Kirim", width: 13 },
  ];

  const rows: Baris[] = list.map((r) => ({
    ...r,
    Tanggal: tgl(r.Tanggal),
    Deadline: tgl(r.Deadline),
    Tanggal_Masuk: r.Tanggal_Masuk ? tgl(r.Tanggal_Masuk) : "",
    Last_Kirim: r.Last_Kirim ? tgl(r.Last_Kirim) : "",
  }));
  rows.push({ Nomor_SPK: "TOTAL :", ...total, _total: true });

  // Blok tanda tangan (baris data, karena exportExcel tidak punya footer)
  rows.push({}, { Nomor_SPK: "TERTANDA,", Kain: "MENGETAHUI," }, {}, {}, {});
  rows.push({
    Nomor_SPK: "ADMIN PRODUKSI",
    Nama_Produk: "SUPERVISOR PRODUKSI",
    Kain: "MANAGER PRODUKSI",
  });

  await exportExcel(
    `Laporan_Stok_Barang_Jadi_${dtAwal.value}_${dtAkhir.value}.xlsx`,
    [
      {
        sheetName: "Stok Barang Jadi",
        columns: kolom,
        rows,
        preLines: buatKopPreLines(
          "LAPORAN STOK BARANG JADI",
          `Periode: ${dmy(dtAwal.value)} s.d ${dmy(dtAkhir.value)}`,
        ),
        headerColor: "9DC3E6",
        headerFontColor: "000000",
        zebra: false,
        autoFilter: false, // agar baris TOTAL dan tanda tangan tidak ikut tersortir
        rowStyleFn: (r) =>
          r._total ? { fillColor: "9DC3E6", bold: true } : null,
      },
    ],
  );
}
</script>

<template>
  <BaseBrowse
    ref="browseRef"
    title="Stok Barang Jadi"
    menu-id="963"
    storage-id="spanduk-stok-barang-jadi"
    item-value="Nomor_SPK"
    :icon="IconBoxSeam"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    :can-export="canExport"
    :summary-columns="KOLOM_TOTAL"
    :summary-formatters="summaryFormatters"
    @refresh="fetchData"
    @export="onExport"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tanggal SPK</span>
        <input v-model="dtAwal" type="date" class="f-date" />
        <span class="f-sep">s/d</span>
        <input v-model="dtAkhir" type="date" class="f-date" />
      </div>
    </template>

    <template #item.Tanggal="{ item }">{{
      tgl(sel(item, "Tanggal"))
    }}</template>
    <template #item.Deadline="{ item }">{{
      tgl(sel(item, "Deadline"))
    }}</template>
    <template #item.Tanggal_Masuk="{ item }">{{
      tgl(sel(item, "Tanggal_Masuk"))
    }}</template>
    <template #item.Last_Kirim="{ item }">{{
      tgl(sel(item, "Last_Kirim"))
    }}</template>
    <template #item.Jml_Order="{ item }">{{
      fmtNum(sel(item, "Jml_Order"))
    }}</template>
    <template #item.P1="{ item }">{{ fmtNum(sel(item, "P1")) }}</template>
    <template #item.P2="{ item }">{{ fmtNum(sel(item, "P2")) }}</template>
    <template #item.MMT="{ item }">{{ fmtNum(sel(item, "MMT")) }}</template>
    <template #item.Jml_Jadi="{ item }">{{
      fmtNum(sel(item, "Jml_Jadi"))
    }}</template>
    <template #item.Jml_Kirim="{ item }">{{
      fmtNum(sel(item, "Jml_Kirim"))
    }}</template>
    <template #item.Jml_Stok="{ item }">
      <span
        :class="{
          'text-error font-weight-bold': Number(sel(item, 'Jml_Stok')) < 0,
        }"
        >{{ fmtNum(sel(item, "Jml_Stok")) }}</span
      >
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
  outline: none;
  background: white;
  color: #212121;
}
.f-sep {
  font-size: 12px;
  color: #9ca3af;
  white-space: nowrap;
}
</style>
