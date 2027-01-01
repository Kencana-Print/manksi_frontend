<script setup lang="ts">
import { ref, watch, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcel, type ExcelColumn } from "@/utils/excelExport";
import * as lhkService from "@/services/spanduk/lhk/lhkCetakService";
import type {
  LhkCetakRow,
  LhkCetakDetailRow,
  LhkCetakKainRow,
  LhkCetakMaklonRow,
  AksiApproval,
} from "@/services/spanduk/lhk/lhkCetakService";
import {
  IconPrinter,
  IconFileExport,
  IconCircleCheck,
  IconCircleX,
} from "@tabler/icons-vue";
import { formatTanggalSingkat } from "@/utils/dateFormat";
import TanggalInput from "@/components/TanggalInput.vue";

interface ExportMasterRow {
  Nomor: string;
  Tanggal: string;
  Sesi: string;
  Kode_Pabrik: string;
  Nama_Pabrik: string;
  Kar_Borongan: number;
  Kar_Harian: number;
  Jml_Meter: number;
  Jml_Kain: number | null;
  Approval: string;
  Disetujui_Oleh: string;
  Tgl_Approval: string;
  Alasan_Approval: string;
  Input_Terlambat: string;
}

interface ExportMaklonRow {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string;
  Nomor_Maklon: string;
  Kode_Polos: string;
  Nama_Polos: string;
  Qty_Masuk: number;
  Satuan: string;
  Kode_Hasil: string;
  Nama_Hasil: string;
  Qty_Hasil: number;
  Bs_Afval: number;
  Nomor_SJ: string;
  Status: string;
}

interface ExportKainRow {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string;
  Nama_Pabrik: string;
  Nomor_SPK: string;
  Kode_Bahan: string;
  Nama_Bahan: string;
  Lebar: string;
  Qty_Meter: number;
}

interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string;
  Nama_Pabrik: string;
  Nomor_SPK: string;
  Nama_SPK: string;
  Jumlah_Order: number;
  Panjang: number;
  Lebar: number;
  Qty_Cetak: number;
  Output_Produksi: number;
  Jml_Plangkan: number;
}

const toast = useToast();
const router = useRouter();

// --- STATE FILTER: default awal bulan s.d. hari ini ---
const d = new Date();

const toLocalDateStr = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const firstDay = toLocalDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
const today = toLocalDateStr(d);

const filterState = ref({
  dtAwal: firstDay,
  dtAkhir: today,
});

// --- DETAIL: dimuat sekali untuk seluruh periode, dikelompokkan per nomor ---
const detailMap = ref<Record<string, LhkCetakDetailRow[]>>({});
const kainMap = ref<Record<string, LhkCetakKainRow[]>>({});
const maklonMap = ref<Record<string, LhkCetakMaklonRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<LhkCetakRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  const [master, detail, kain, maklon] = await Promise.all([
    lhkService.getBrowse(dtAwal, dtAkhir),
    lhkService.getDetail(dtAwal, dtAkhir),
    lhkService.getKain(dtAwal, dtAkhir),
    lhkService.getMaklon(dtAwal, dtAkhir),
  ]);

  const peta: Record<string, LhkCetakDetailRow[]> = {};
  for (const row of detail) {
    (peta[row.Nomor] ??= []).push(row);
  }
  detailMap.value = peta;

  const petaKain: Record<string, LhkCetakKainRow[]> = {};
  for (const row of kain) {
    (petaKain[row.Nomor] ??= []).push(row);
  }
  kainMap.value = petaKain;

  const petaMaklon: Record<string, LhkCetakMaklonRow[]> = {};
  for (const row of maklon) {
    (petaMaklon[row.Nomor] ??= []).push(row);
  }
  maklonMap.value = petaMaklon;

  expandedRows.value = [];
  return master;
};

// --- BROWSE SETUP ---
const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  selectedItem,
  fetchData,
  exportToExcel,
} = useBrowse<LhkCetakRow>({
  menuId: "4",
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "170px" },
  { title: "Tanggal", key: "Tanggal", width: "110px", align: "center" },
  { title: "Sesi", key: "Sesi", width: "90px", align: "center" },
  { title: "Input", key: "Input_Terlambat", width: "110px", align: "center" },
  { title: "Kode Pabrik", key: "Kode_Pabrik", width: "120px" },
  { title: "Nama Pabrik", key: "Nama_Pabrik", width: "260px" },
  { title: "Kar Borongan", key: "Kar_Borongan", width: "120px", align: "end" },
  { title: "Kar Harian", key: "Kar_Harian", width: "110px", align: "end" },
  {
    title: "Output Produksi (m)",
    key: "Jml_Meter",
    width: "155px",
    align: "end",
  },
  {
    title: "Pemakaian Kain (m)",
    key: "Jml_Kain",
    width: "150px",
    align: "end",
  },
  { title: "Approval", key: "Apv_Status", width: "110px", align: "center" },
];

const INT = "#,##0";
const NUM = "#,##0.00";

const sesiLabel = (s: string | null | undefined): string =>
  s === "PAGI" ? "Pagi" : s === "SIANG" ? "Siang" : "-";

const apvLabel = (s: string | null | undefined): string =>
  s === "W" ? "Menunggu" : s === "Y" ? "Disetujui" : s === "N" ? "Ditolak" : "";

const apvColor = (s: string | null | undefined): string =>
  s === "W" ? "orange-darken-2" : s === "Y" ? "green-darken-1" : "red-darken-1";

// 'YYYY-MM-DD HH:mm' dari server -> 'DD-MM-YYYY HH:mm' (tanpa Date, anti geser zona)
const fmtApvTgl = (v: string | null | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/.exec(String(v ?? ""));
  return m ? `${m[3]}-${m[2]}-${m[1]} ${m[4]}` : "";
};

const selisihKain = (r: LhkCetakRow): number =>
  (Number(r.Jml_Kain) || 0) - (Number(r.Jml_Meter) || 0);

// Output Produksi = panjang x J. Cetak / lajur (dihitung, tidak disimpan)
const outputProduksi = (
  panjang: number | null | undefined,
  qty: number | null | undefined,
  lajur: number | null | undefined,
): number =>
  Math.round(
    (((Number(panjang) || 0) * (Number(qty) || 0)) / (Number(lajur) || 1)) *
      100,
  ) / 100;

const kolomMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Sesi", key: "Sesi", width: 10, align: "center" },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 30 },
  {
    header: "Kar Borongan",
    key: "Kar_Borongan",
    width: 14,
    align: "right",
    numFmt: INT,
  },
  {
    header: "Kar Harian",
    key: "Kar_Harian",
    width: 12,
    align: "right",
    numFmt: INT,
  },
  {
    header: "Output Produksi (m)",
    key: "Jml_Meter",
    width: 18,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Pemakaian Kain (m)",
    key: "Jml_Kain",
    width: 18,
    align: "right",
    numFmt: NUM,
  },
  { header: "Approval", key: "Approval", width: 12 },
  { header: "Disetujui Oleh", key: "Disetujui_Oleh", width: 16 },
  { header: "Tgl Approval", key: "Tgl_Approval", width: 18 },
  { header: "Alasan Approval", key: "Alasan_Approval", width: 30 },
  { header: "Input Terlambat", key: "Terlambat", width: 14 },
];

const kolomDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 28 },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Nama SPK", key: "Nama_SPK", width: 36 },
  {
    header: "Jml Order (pcs)",
    key: "Jumlah_Order",
    width: 15,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Panjang (m)",
    key: "Panjang",
    width: 12,
    align: "right",
    numFmt: NUM,
  },
  { header: "Lebar (m)", key: "Lebar", width: 12, align: "right", numFmt: NUM },
  {
    header: "Qty Cetak (pcs)",
    key: "Qty_Cetak",
    width: 15,
    align: "right",
    numFmt: INT,
  },
  {
    header: "Output Produksi (m)",
    key: "Output_Produksi",
    width: 18,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Jml Plangkan",
    key: "Jml_Plangkan",
    width: 13,
    align: "right",
    numFmt: INT,
  },
];

const kolomKain: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 28 },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Kode Bahan", key: "Kode_Bahan", width: 14 },
  { header: "Nama Kain", key: "Nama_Bahan", width: 36 },
  { header: "Lebar", key: "Lebar", width: 10, align: "right" },
  {
    header: "Qty (meter)",
    key: "Qty_Meter",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
];

const kolomMaklon: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nomor Maklon", key: "Nomor_Maklon", width: 20 },
  { header: "Kode Polos", key: "Kode_Polos", width: 14 },
  { header: "Nama Polos", key: "Nama_Polos", width: 30 },
  {
    header: "Qty Masuk",
    key: "Qty_Masuk",
    width: 12,
    align: "right",
    numFmt: "#,##0.000",
  },
  { header: "Satuan", key: "Satuan", width: 10 },
  { header: "Kode Hasil", key: "Kode_Hasil", width: 14 },
  { header: "Nama Hasil", key: "Nama_Hasil", width: 30 },
  {
    header: "Qty Hasil",
    key: "Qty_Hasil",
    width: 12,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "BS/Afval",
    key: "Bs_Afval",
    width: 12,
    align: "right",
    numFmt: NUM,
  },
  { header: "Nomor SJ Hasil", key: "Nomor_SJ", width: 20 },
  { header: "Status", key: "Status", width: 14 },
];

// Data master yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): LhkCetakRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

onMounted(() => fetchData());

watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

// --- HANDLERS ---
const onAdd = () => {
  router.push({ name: "SpandukLhkCetakCreate" });
};

const onEdit = (item: LhkCetakRow) => {
  if (!item?.Nomor) {
    return;
  }
  router.push({
    name: "SpandukLhkCetakEdit",
    params: { nomor: item.Nomor },
  });
};

const onDelete = async (item: LhkCetakRow) => {
  try {
    await lhkService.remove(item.Nomor);
    toast.success(`LHK Cetak ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(lhkService.pesanError(e, "Gagal menghapus data."));
  }
};

const onPrint = () => {
  const item = selectedItem.value;
  if (!item) {
    return toast.warning("Pilih data LHK Cetak terlebih dahulu.");
  }
  const url = router.resolve({
    name: "SpandukLhkCetakPrint",
    params: { nomor: item.Nomor },
  }).href;
  window.open(url, "_blank");
};

// --- APPROVAL kelebihan kain ---
const dlgApv = ref(false);
const apvAksi = ref<AksiApproval>("APPROVE");
const apvItem = ref<LhkCetakRow | null>(null);
const apvAlasan = ref("");
const apvBusy = ref(false);

const bisaApprove = computed(
  () =>
    selectedItem.value?.Apv_Status === "W" ||
    selectedItem.value?.Apv_Status === "N",
);
const bisaTolak = computed(() => selectedItem.value?.Apv_Status === "W");

const bukaApproval = (aksi: AksiApproval) => {
  const item = selectedItem.value;
  if (!item) {
    return toast.warning("Pilih data LHK Cetak terlebih dahulu.");
  }
  apvAksi.value = aksi;
  apvItem.value = item;
  apvAlasan.value = "";
  dlgApv.value = true;
};

const kirimApproval = async () => {
  const item = apvItem.value;
  const alasan = apvAlasan.value.trim();
  if (!item) {
    return;
  }
  if (apvAksi.value === "TOLAK" && !alasan) {
    return toast.warning("Alasan penolakan wajib diisi.");
  }
  apvBusy.value = true;
  try {
    await lhkService.approve(item.Nomor, apvAksi.value, alasan);
    toast.success(
      apvAksi.value === "TOLAK"
        ? `LHK Cetak ${item.Nomor} ditolak.`
        : `LHK Cetak ${item.Nomor} disetujui.`,
    );
    dlgApv.value = false;
    await fetchData();
  } catch (e) {
    toast.error(lhkService.pesanError(e, "Gagal memproses approval."));
  } finally {
    apvBusy.value = false;
  }
};

// --- EXPORT ---
const exportMaster = () =>
  exportToExcel("LHK_Cetak_Header", {
    columns: kolomMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        Tanggal: formatTanggalSingkat(r.Tanggal),
        Sesi: sesiLabel(r.Sesi),
        Kode_Pabrik: r.Kode_Pabrik ?? "",
        Nama_Pabrik: r.Nama_Pabrik ?? "",
        Kar_Borongan: Number(r.Kar_Borongan) || 0,
        Kar_Harian: Number(r.Kar_Harian) || 0,
        Jml_Meter: Number(r.Jml_Meter) || 0,
        Jml_Kain: r.Jml_Kain === null ? null : Number(r.Jml_Kain) || 0,
        Approval: apvLabel(r.Apv_Status) || "-",
        Disetujui_Oleh: r.Apv_User ?? "",
        Tgl_Approval: fmtApvTgl(r.Apv_Tgl),
        Alasan_Approval: r.Apv_Alasan ?? "",
        Terlambat: r.Input_Terlambat ? "Ya" : "",
      })),
  });

// Hanya detail dari LHK yang sedang tampil di grid; dua sheet: SPK dan kain
const exportDetail = async () => {
  if (!canExport.value) {
    return toast.error("Akses ditolak: Anda tidak memiliki izin untuk export.");
  }

  const master = dataTampil();
  if (master.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }

  const rows: ExportDetailRow[] = [];
  const rowsKain: ExportKainRow[] = [];
  const rowsMaklon: ExportMaklonRow[] = [];
  for (const item of master) {
    for (const r of detailMap.value[item.Nomor] ?? []) {
      rows.push({
        Nomor: item.Nomor,
        Tanggal: formatTanggalSingkat(item.Tanggal),
        Kode_Pabrik: item.Kode_Pabrik ?? "",
        Nama_Pabrik: item.Nama_Pabrik ?? "",
        Nomor_SPK: r.Nomor_SPK,
        Nama_SPK: r.Nama_SPK ?? "",
        Jumlah_Order: Number(r.Jumlah_Order) || 0,
        Panjang: Number(r.Panjang) || 0,
        Lebar: Number(r.Lebar) || 0,
        Qty_Cetak: Number(r.Qty_Cetak) || 0,
        Output_Produksi: outputProduksi(r.Panjang, r.Qty_Cetak, r.Lajur),
        Jml_Plangkan: Number(r.Jml_Plangkan) || 0,
      });
    }
    for (const k of kainMap.value[item.Nomor] ?? []) {
      rowsKain.push({
        Nomor: item.Nomor,
        Tanggal: formatTanggalSingkat(item.Tanggal),
        Kode_Pabrik: item.Kode_Pabrik ?? "",
        Nama_Pabrik: item.Nama_Pabrik ?? "",
        Nomor_SPK: k.Nomor_SPK ?? "",
        Kode_Bahan: k.Kode_Bahan,
        Nama_Bahan: k.Nama_Bahan ?? "",
        Lebar: k.Lebar === null ? "" : String(k.Lebar),
        Qty_Meter: Number(k.Qty_Meter) || 0,
      });
    }
    for (const m of maklonMap.value[item.Nomor] ?? []) {
      rowsMaklon.push({
        Nomor: item.Nomor,
        Tanggal: formatTanggalSingkat(item.Tanggal),
        Kode_Pabrik: item.Kode_Pabrik ?? "",
        Nomor_Maklon: m.Nomor_Maklon,
        Kode_Polos: m.Kode_Polos,
        Nama_Polos: m.Nama_Polos ?? "",
        Qty_Masuk: Number(m.Qty_Masuk) || 0,
        Satuan: m.Satuan ?? "",
        Kode_Hasil: m.Kode_Hasil ?? "",
        Nama_Hasil: m.Nama_Hasil ?? "",
        Qty_Hasil: Number(m.Qty_Hasil) || 0,
        Bs_Afval: Number(m.Bs_Afval) || 0,
        Nomor_SJ: m.Nomor_Sj ?? "",
        Status: m.Nomor_Sj ? (m.Diterima ? "Diterima" : "SJ terbit") : "",
      });
    }
  }

  if (rows.length === 0 && rowsMaklon.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }

  try {
    await exportExcel(`Export_Detail_LHK_Cetak_${today}.xlsx`, [
      ...(rows.length > 0
        ? [{ sheetName: "Detail LHK Cetak", columns: kolomDetail, rows }]
        : []),
      ...(rowsKain.length > 0
        ? [{ sheetName: "Pemakaian Kain", columns: kolomKain, rows: rowsKain }]
        : []),
      ...(rowsMaklon.length > 0
        ? [{ sheetName: "Maklon", columns: kolomMaklon, rows: rowsMaklon }]
        : []),
    ]);
    toast.success("Berhasil export detail LHK Cetak.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail LHK Cetak.");
  }
};

const numFmt = (v: number | string | null) =>
  v ? Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "0";
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="LHK Cetak"
    menu-id="4"
    storage-id="spanduk-lhk-cetak"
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
    item-value="Nomor"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @refresh="fetchData"
    @export="exportMaster"
    show-expand
    v-model:expanded="expandedRows"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tanggal</span>
        <TanggalInput v-model="filterState.dtAwal" class="f-date" ikon />
        <span class="f-sep">s/d</span>
        <TanggalInput v-model="filterState.dtAkhir" class="f-date" ikon />
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ formatTanggalSingkat(item.Tanggal) }}
    </template>

    <template #item.Sesi="{ item }">
      {{ sesiLabel(item.Sesi) }}
    </template>

    <template #item.Jml_Meter="{ item }">
      {{
        Number(item.Jml_Meter ?? 0).toLocaleString("id-ID", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      }}
    </template>

    <template #item.Input_Terlambat="{ item }">
      <v-chip
        v-if="item.Input_Terlambat"
        size="x-small"
        label
        color="deep-orange-darken-1"
      >
        Lewat 13.00
      </v-chip>
    </template>

    <template #item.Jml_Kain="{ item }">
      <span :class="{ 'kain-lebih': !!item.Apv_Status }">
        {{
          item.Jml_Kain === null
            ? "-"
            : Number(item.Jml_Kain).toLocaleString("id-ID", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })
        }}
      </span>
    </template>

    <template #item.Apv_Status="{ item }">
      <v-chip
        v-if="item.Apv_Status"
        size="x-small"
        label
        :color="apvColor(item.Apv_Status)"
      >
        {{ apvLabel(item.Apv_Status) }}
      </v-chip>
    </template>

    <!-- Detail Expand -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div v-if="item.Apv_Status" class="apv-info mb-2">
          Approval kelebihan kain (SPV):
          <b>{{ apvLabel(item.Apv_Status) }}</b>
          <template v-if="item.Apv_User">
            oleh {{ item.Apv_User }} ({{ fmtApvTgl(item.Apv_Tgl) }})
          </template>
          <template v-if="item.Apv_Alasan"> - {{ item.Apv_Alasan }}</template>
        </div>
        <div class="expand-title mb-2">Detail SPK - {{ item.Nomor }}</div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="130">Nomor SPK</th>
              <th>Nama SPK</th>
              <th width="95" class="tr">Jml Order (pcs)</th>
              <th width="80" class="tr">Panjang (m)</th>
              <th width="80" class="tr">Lebar (m)</th>
              <th width="95" class="tr">Qty Cetak (pcs)</th>
              <th width="120" class="tr">Output Produksi (m)</th>
              <th width="100" class="tr">Jml Plangkan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in detailMap[item.Nomor]" :key="r.Nomor_SPK">
              <td>{{ r.Nomor_SPK }}</td>
              <td class="font-weight-bold">{{ r.Nama_SPK }}</td>
              <td class="tr">{{ numFmt(r.Jumlah_Order) }}</td>
              <td class="tr">{{ numFmt(r.Panjang) }}</td>
              <td class="tr">{{ numFmt(r.Lebar) }}</td>
              <td class="tr">{{ numFmt(r.Qty_Cetak) }}</td>
              <td class="tr">
                {{ numFmt(outputProduksi(r.Panjang, r.Qty_Cetak, r.Lajur)) }}
              </td>
              <td class="tr">{{ numFmt(r.Jml_Plangkan) }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="8" class="text-center text-grey py-3 font-italic">
                Detail LHK Cetak tidak ditemukan.
              </td>
            </tr>
          </tbody>
        </table>

        <div class="expand-title mt-3 mb-2">
          Pemakaian Kain - {{ item.Nomor }}
        </div>
        <table class="detail-table" style="max-width: 700px">
          <thead>
            <tr>
              <th width="140">Nomor SPK</th>
              <th width="100">Kode</th>
              <th>Nama Kain</th>
              <th width="80" class="tr">Lebar</th>
              <th width="120" class="tr">Qty (meter)</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="k in kainMap[item.Nomor]"
              :key="`${k.Nomor_SPK}|${k.Kode_Bahan}`"
            >
              <td>{{ k.Nomor_SPK || "-" }}</td>
              <td>{{ k.Kode_Bahan }}</td>
              <td class="font-weight-bold">{{ k.Nama_Bahan }}</td>
              <td class="tr">{{ k.Lebar }}</td>
              <td class="tr">{{ numFmt(k.Qty_Meter) }}</td>
            </tr>
            <tr v-if="!kainMap[item.Nomor]?.length">
              <td colspan="5" class="text-center text-grey py-3 font-italic">
                Belum ada data kain (LHK lama atau dari aplikasi desktop).
              </td>
            </tr>
          </tbody>
        </table>

        <template v-if="maklonMap[item.Nomor]?.length">
          <div class="expand-title mt-3 mb-2">Maklon - {{ item.Nomor }}</div>
          <table class="detail-table">
            <thead>
              <tr>
                <th width="130">Nomor Maklon</th>
                <th>Bahan Polos</th>
                <th width="95" class="tr">Qty Masuk</th>
                <th width="130">Item Hasil</th>
                <th>Nama Hasil</th>
                <th width="85" class="tr">Qty Hasil</th>
                <th width="85" class="tr">BS/Afval</th>
                <th width="150">SJ Hasil Maklon</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(m, i) in maklonMap[item.Nomor]" :key="i">
                <td>{{ m.Nomor_Maklon }}</td>
                <td>{{ m.Kode_Polos }} - {{ m.Nama_Polos }}</td>
                <td class="tr">{{ numFmt(m.Qty_Masuk) }} {{ m.Satuan }}</td>
                <td>{{ m.Kode_Hasil }}</td>
                <td class="font-weight-bold">{{ m.Nama_Hasil }}</td>
                <td class="tr">{{ numFmt(m.Qty_Hasil) }}</td>
                <td class="tr">{{ numFmt(m.Bs_Afval) }}</td>
                <td>
                  <template v-if="m.Nomor_Sj">
                    {{ m.Nomor_Sj }}
                    <v-chip
                      size="x-small"
                      label
                      :color="m.Diterima ? 'green-darken-1' : 'orange-darken-2'"
                    >
                      {{ m.Diterima ? "Diterima" : "Dikirim" }}
                    </v-chip>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </template>
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="grey-darken-3"
        :disabled="selected.length === 0"
        @click="onPrint"
      >
        <template #prepend><IconPrinter :size="15" /></template>Cetak
      </v-btn>
      <v-btn
        size="small"
        color="green-darken-1"
        :disabled="!bisaApprove"
        @click="bukaApproval('APPROVE')"
      >
        <template #prepend><IconCircleCheck :size="15" /></template>Approve
      </v-btn>
      <v-btn
        size="small"
        color="red-darken-1"
        :disabled="!bisaTolak"
        @click="bukaApproval('TOLAK')"
      >
        <template #prepend><IconCircleX :size="15" /></template>Tolak
      </v-btn>
      <v-btn size="small" color="deep-purple-darken-1" @click="exportDetail">
        <template #prepend><IconFileExport :size="15" /></template>Export Detail
      </v-btn>

      <v-dialog v-model="dlgApv" max-width="460" persistent>
        <v-card v-if="apvItem">
          <v-card-title class="dlg-title">
            {{ apvAksi === "TOLAK" ? "Tolak" : "Setujui" }} Kelebihan Kain (SPV)
            -
            {{ apvItem.Nomor }}
          </v-card-title>
          <v-card-text class="dlg-body">
            <div class="dlg-row">
              <span>Output produksi (kebutuhan)</span>
              <b>{{ numFmt(apvItem.Jml_Meter) }} m</b>
            </div>
            <div class="dlg-row">
              <span>Pemakaian kain</span>
              <b>{{ numFmt(apvItem.Jml_Kain) }} m</b>
            </div>
            <div class="dlg-row">
              <span>Selisih</span>
              <b>{{ numFmt(selisihKain(apvItem)) }} m</b>
            </div>
            <v-textarea
              v-model="apvAlasan"
              :label="
                apvAksi === 'TOLAK'
                  ? 'Alasan penolakan *'
                  : 'Catatan (opsional)'
              "
              rows="2"
              maxlength="200"
              counter
              density="compact"
              variant="outlined"
              hide-details="auto"
              class="mt-3"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn size="small" :disabled="apvBusy" @click="dlgApv = false">
              Batal
            </v-btn>
            <v-btn
              size="small"
              variant="flat"
              :color="apvAksi === 'TOLAK' ? 'red-darken-1' : 'green-darken-1'"
              :loading="apvBusy"
              @click="kirimApproval"
            >
              {{ apvAksi === "TOLAK" ? "Tolak" : "Setujui" }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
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
.kain-lebih {
  color: #c62828;
  font-weight: 700;
}
.apv-info {
  font-size: 11px;
  color: #37474f;
}
.dlg-title {
  font-size: 13px;
  font-weight: 700;
}
.dlg-body {
  font-size: 11px;
}
.dlg-row {
  display: flex;
  justify-content: space-between;
  padding: 2px 0;
}
</style>
