<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { laporanStokBahanBarcodeService } from "@/services/laporan/gudang-garmen/laporanStokBahanBarcodeService";
import {
  IconEdit,
  IconX,
  IconDatabase,
  IconListDetails,
} from "@tabler/icons-vue";
import {
  exportExcel,
  exportExcelSingle,
  type ExcelColumn,
} from "@/utils/excelExport";
import { formatTanggal } from "@/utils/dateFormat";
import { useAuthStore } from "@/stores/authStore";

const toast = useToast();
const browseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const getLocalDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

type JenisBahan = "ALL" | "GARMEN" | "SPANDUK";

const authStore = useAuthStore();

// Sama dengan backend: bagian GUDANG semua; P02 Spanduk; P01/P04 Garmen; lainnya (HO) semua
const jenisDiizinkan = computed<JenisBahan>(() => {
  if ((authStore.user?.bagian || "").toUpperCase().includes("GUDANG")) {
    return "ALL";
  }
  const cab = (authStore.user?.cabang || "").toUpperCase();
  if (cab === "P02") return "SPANDUK";
  if (cab === "P01" || cab === "P04") return "GARMEN";
  return "ALL";
});

const filterState = ref({
  endDate: getLocalDate(),
  tampilkanKosong: false,
  janganTampilkanKosongDetail: true,
  jenis: jenisDiizinkan.value,
});

const semuaOpsiJenis: { title: string; value: JenisBahan }[] = [
  { title: "Semua", value: "ALL" },
  { title: "Garmen", value: "GARMEN" },
  { title: "Spanduk", value: "SPANDUK" },
];

const opsiJenis = computed(() =>
  jenisDiizinkan.value === "ALL"
    ? semuaOpsiJenis
    : semuaOpsiJenis.filter((o) => o.value === jenisDiizinkan.value),
);

// Cache & Loading State Expand Detail
const expandedRows = ref<any[]>([]);
const detailsCache = ref<Record<string, any[]>>({});
const loadingDetails = ref(new Set<string>());
const soDetailCache = ref<Record<string, any[]>>({});
const loadingSoDetail = ref(new Set<string>());

// Dialog Update Keterangan
const dialogKeterangan = ref(false);
const isLoadingKeterangan = ref(false);
const barcodeItems = ref<any[]>([]);
const selectedBahan = ref({ kode: "", nama: "" });

const semuaHeaders = [
  { title: "KODE", key: "Kode", width: "120px" },
  { title: "NAMA BAHAN", key: "Nama", minWidth: "250px" },
  { title: "SATUAN", key: "Satuan", width: "90px", align: "center" },
  { title: "WARNA", key: "Warna", width: "130px" },
  { title: "GRAMASI", key: "Gramasi", width: "100px" },
  { title: "SETTING", key: "Setting", width: "100px" },
  { title: "KONSTRUKSI", key: "Konstruksi", width: "110px" },
  { title: "PANJANG", key: "Panjang", width: "90px", align: "right" },
  { title: "LEBAR", key: "Lebar", width: "80px", align: "right" },
  { title: "BUFFER", key: "Buffer", width: "90px", align: "right" },
  { title: "IN", key: "Masuk_In", width: "100px", align: "right" },
  { title: "OUT", key: "Keluar_Out", width: "100px", align: "right" },
  { title: "STOK", key: "Stok", width: "100px", align: "right" },
  { title: "JML ROLL", key: "JumlahRoll", width: "90px", align: "right" },
  {
    title: "SO BELUM REALISASI",
    key: "SoBelumRealisasi",
    width: "150px",
    align: "right",
  },
  {
    title: "PO BELUM BPB (OPEN)",
    key: "PoBelumBpb",
    width: "150px",
    align: "right",
  },
];

// Spanduk tidak punya Gramasi dan Setting (sama seperti Master Bahan).
// Satu daftar ini dipakai browse dan kedua export.
const kolomTersembunyi = computed<string[]>(() => {
  if (filterState.value.jenis === "SPANDUK") return ["Gramasi", "Setting"];
  if (filterState.value.jenis === "GARMEN")
    return ["Konstruksi", "Panjang", "Lebar"];
  return [];
});

const headers = computed(() =>
  semuaHeaders.filter((h) => !kolomTersembunyi.value.includes(h.key)),
);

const sesuaikanKolom = (kolom: ExcelColumn[]): ExcelColumn[] =>
  kolom.filter((c) => !kolomTersembunyi.value.includes(c.key));

const labelJenis = computed(() => {
  const o = semuaOpsiJenis.find((x) => x.value === filterState.value.jenis);
  return o && o.value !== "ALL" ? `  |  Jenis: ${o.title}` : "";
});

const fetchApi = async () => {
  const res = await laporanStokBahanBarcodeService.getBrowse({
    endDate: filterState.value.endDate,
    tampilkanKosong: filterState.value.tampilkanKosong,
    jenis: filterState.value.jenis === "ALL" ? "" : filterState.value.jenis,
  });
  detailsCache.value = {};
  expandedRows.value = [];
  return res.data?.data || [];
};

const { items, isLoading, selected, fetchData } = useBrowse({
  menuId: "501",
  fetchApi,
  immediate: false,
});

onMounted(() => fetchData());

// Trigger reload otomatis saat filter berubah
watch(filterState, () => fetchData(), { deep: true });

// Baris terpilih (Update Keterangan) dari jenis lain tidak boleh terbawa
watch(
  () => filterState.value.jenis,
  () => {
    selected.value = [];
  },
);

// Handler Rincian Barcode saat Baris di-Expand
const onUpdateExpanded = async (newExpanded: any[]) => {
  expandedRows.value = newExpanded;
  const newlyExpanded = newExpanded.filter(
    (item) =>
      !detailsCache.value[item.Kode] && !loadingDetails.value.has(item.Kode),
  );
  for (const item of newlyExpanded) {
    const kodeBahan = item.Kode;
    loadingDetails.value.add(kodeBahan);
    loadingSoDetail.value.add(kodeBahan);
    try {
      const [resBarcode, resSo] = await Promise.all([
        laporanStokBahanBarcodeService.getBrowseDetail(kodeBahan, {
          endDate: filterState.value.endDate,
          janganTampilkanKosongDetail:
            filterState.value.janganTampilkanKosongDetail,
        }),
        laporanStokBahanBarcodeService.getMkbBelumRealisasiDetail(kodeBahan),
      ]);
      detailsCache.value[kodeBahan] = resBarcode.data?.data || [];
      soDetailCache.value[kodeBahan] = resSo.data?.data || [];
    } catch {
      toast.error(`Gagal memuat rincian untuk kode ${kodeBahan}`);
    } finally {
      loadingDetails.value.delete(kodeBahan);
      loadingSoDetail.value.delete(kodeBahan);
    }
  }
};

// Open Dialog Update Keterangan
const openUpdateKeterangan = async () => {
  if (selected.value.length === 0) return;
  const row = selected.value[0];
  selectedBahan.value = { kode: row.Kode, nama: row.Nama };

  barcodeItems.value = [];
  dialogKeterangan.value = true;
  isLoadingKeterangan.value = true;
  try {
    const res = await laporanStokBahanBarcodeService.getKeteranganList(
      row.Kode,
    );
    barcodeItems.value = res.data?.data || [];
  } catch {
    toast.error("Gagal mengambil data rincian barcode.");
    dialogKeterangan.value = false;
  } finally {
    isLoadingKeterangan.value = false;
  }
};

const saveKeterangan = async () => {
  if (barcodeItems.value.length === 0) return;
  isLoadingKeterangan.value = true;
  try {
    await laporanStokBahanBarcodeService.updateKeteranganList(
      barcodeItems.value,
    );
    toast.success("Berhasil menyimpan keterangan barcode.");
    dialogKeterangan.value = false;
    fetchData(); // Refresh data master
  } catch (error: any) {
    toast.error(error.response?.data?.message || "Gagal menyimpan data.");
  } finally {
    isLoadingKeterangan.value = false;
  }
};

const fmtNum = (val: any) =>
  new Intl.NumberFormat("id-ID").format(Number(val) || 0);

// Panjang/Lebar kosong tetap kosong di Excel (bukan 0)
const angkaAtauKosong = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === "" ? "" : Number(v);

const isExporting = ref(false);
const onExport = async () => {
  const dataExport = (browseRef.value?.getFilteredItems() ??
    items.value ??
    []) as MasterRow[];
  if (dataExport.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }
  isExporting.value = true;
  try {
    const columns: ExcelColumn[] = [
      { header: "Kode", key: "Kode", width: 14 },
      { header: "Nama Bahan", key: "Nama", width: 32 },
      { header: "Satuan", key: "Satuan", width: 10, align: "center" },
      { header: "Warna", key: "Warna", width: 16 },
      { header: "Gramasi", key: "Gramasi", width: 14 },
      { header: "Setting", key: "Setting", width: 14 },
      { header: "Konstruksi", key: "Konstruksi", width: 14 },
      {
        header: "Panjang",
        key: "Panjang",
        width: 10,
        align: "right",
        numFmt: "#,##0.##",
      },
      {
        header: "Lebar",
        key: "Lebar",
        width: 9,
        align: "right",
        numFmt: "0.00",
      },
      {
        header: "Buffer",
        key: "Buffer",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "In",
        key: "Masuk_In",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Out",
        key: "Keluar_Out",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Stok",
        key: "Stok",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Jml Roll",
        key: "JumlahRoll",
        width: 10,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "SO Belum Realisasi",
        key: "SoBelumRealisasi",
        width: 18,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "PO Belum BPB (Open)",
        key: "PoBelumBpb",
        width: 18,
        align: "right",
        numFmt: "#,##0",
      },
    ];

    const rows = dataExport.map((it) => ({
      Kode: it.Kode,
      Nama: it.Nama,
      Satuan: it.Satuan,
      Warna: it.Warna,
      Gramasi: it.Gramasi,
      Setting: it.Setting,
      Konstruksi: it.Konstruksi,
      Panjang: angkaAtauKosong(it.Panjang),
      Lebar: angkaAtauKosong(it.Lebar),
      Buffer: Number(it.Buffer) || 0,
      Masuk_In: Number(it.Masuk_In) || 0,
      Keluar_Out: Number(it.Keluar_Out) || 0,
      Stok: Number(it.Stok) || 0,
      JumlahRoll: Number(it.JumlahRoll) || 0,
      SoBelumRealisasi: Number(it.SoBelumRealisasi) || 0,
      PoBelumBpb: Number(it.PoBelumBpb) || 0,
    }));
    await exportExcelSingle(
      `Laporan_Stok_Bahan_Barcode_${filterState.value.endDate}.xlsx`,
      "Stok Bahan Barcode",
      sesuaikanKolom(columns),
      rows,
      `Laporan Stok Bahan Barcode  |  Per Tanggal: ${formatTanggal(filterState.value.endDate)}${labelJenis.value}`,
    );

    toast.success("Berhasil export data.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat export.");
  } finally {
    isExporting.value = false;
  }
};

interface MasterRow {
  Kode: string;
  Nama: string;
  Satuan: string;
  Warna: string;
  Gramasi: string | number;
  Setting: string | number;
  Konstruksi: string;
  Panjang: string | number | null;
  Lebar: string | number | null;
  Buffer: number;
  Masuk_In: number;
  Keluar_Out: number;
  Stok: number;
  JumlahRoll: number;
  SoBelumRealisasi: number;
  PoBelumBpb: number;
}
interface BarcodeRow {
  Kode?: string;
  Barcode: string;
  Firts_In: string | null;
  Last_Out: string | null;
  IN: number;
  OUT: number;
  Stok: number;
  Kategori: string;
  NomorPO: string | null;
  NomorSpk: string | null;
  Keterangan: string | null;
}
interface SoRow {
  Kode?: string;
  NomorSo: string;
  Spk: string;
  NamaSpk: string | null;
  NomorMinta: string;
  TglMinta: string | null;
  Minta: number;
  Realisasi: number;
  Kurang: number;
}
type SelExport = Record<string, string | number>;

const isExportingDetail = ref(false);

const tglExport = (v: string | null | undefined): string =>
  v ? formatTanggal(v) : "";

const kelompokkan = <T extends { Kode?: string }>(
  rows: T[],
): Map<string, T[]> => {
  const peta = new Map<string, T[]>();
  for (const r of rows) {
    const k = r.Kode ?? "";
    const arr = peta.get(k);
    if (arr) arr.push(r);
    else peta.set(k, [r]);
  }
  return peta;
};

const onExportDetail = async () => {
  // Ikut search box + filter kolom yang sedang aktif di BaseBrowse
  const masters = (browseRef.value?.getFilteredItems() ??
    items.value ??
    []) as MasterRow[];
  if (masters.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }
  isExportingDetail.value = true;
  try {
    const res = await laporanStokBahanBarcodeService.getExportDetail({
      kodeList: masters.map((m) => m.Kode).filter(Boolean),
      endDate: filterState.value.endDate,
      janganTampilkanKosongDetail:
        filterState.value.janganTampilkanKosongDetail,
    });
    const barcodePerKode = kelompokkan<BarcodeRow>(
      res.data?.data?.barcode ?? [],
    );
    const soPerKode = kelompokkan<SoRow>(res.data?.data?.so ?? []);
    const tanpaKode = masters.filter((m) => !m.Kode).length;

    const kolomMaster: ExcelColumn[] = [
      { header: "Kode", key: "Kode", width: 14 },
      { header: "Nama Bahan", key: "Nama", width: 32 },
      { header: "Satuan", key: "Satuan", width: 10, align: "center" },
      { header: "Warna", key: "Warna", width: 16 },
      { header: "Gramasi", key: "Gramasi", width: 12 },
      { header: "Setting", key: "Setting", width: 12 },
      { header: "Konstruksi", key: "Konstruksi", width: 12 },
      {
        header: "Panjang",
        key: "Panjang",
        width: 9,
        align: "right",
        numFmt: "#,##0.##",
      },
      {
        header: "Lebar",
        key: "Lebar",
        width: 8,
        align: "right",
        numFmt: "0.00",
      },
      {
        header: "Buffer",
        key: "Buffer",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "In",
        key: "Masuk_In",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Out",
        key: "Keluar_Out",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Stok",
        key: "Stok",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Jml Roll",
        key: "JumlahRoll",
        width: 10,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "SO Belum Realisasi",
        key: "SoBelumRealisasi",
        width: 18,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "PO Belum BPB (Open)",
        key: "PoBelumBpb",
        width: 18,
        align: "right",
        numFmt: "#,##0",
      },
    ];

    // Sel master hanya dirender di baris detail pertama, sisanya dikosongkan
    const selMaster = (m: MasterRow): SelExport => ({
      Kode: m.Kode,
      Nama: m.Nama,
      Satuan: m.Satuan,
      Warna: m.Warna,
      Gramasi: m.Gramasi,
      Setting: m.Setting,
      Konstruksi: m.Konstruksi,
      Panjang: angkaAtauKosong(m.Panjang),
      Lebar: angkaAtauKosong(m.Lebar),
      Buffer: Number(m.Buffer) || 0,
      Masuk_In: Number(m.Masuk_In) || 0,
      Keluar_Out: Number(m.Keluar_Out) || 0,
      Stok: Number(m.Stok) || 0,
      JumlahRoll: Number(m.JumlahRoll) || 0,
      SoBelumRealisasi: Number(m.SoBelumRealisasi) || 0,
      PoBelumBpb: Number(m.PoBelumBpb) || 0,
    });
    const kosongMaster: SelExport = Object.fromEntries(
      kolomMaster.map((c) => [c.key, ""]),
    );

    // ── Sheet 1: Rincian Barcode ──
    const kolomBarcode: ExcelColumn[] = [
      { header: "Barcode", key: "Barcode", width: 18 },
      { header: "First In", key: "FirstIn", width: 12, align: "center" },
      { header: "In", key: "In", width: 10, align: "right", numFmt: "#,##0" },
      { header: "Last Out", key: "LastOut", width: 12, align: "center" },
      { header: "Out", key: "Out", width: 10, align: "right", numFmt: "#,##0" },
      {
        header: "Stok Barcode",
        key: "StokBarcode",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      { header: "Kategori", key: "Kategori", width: 10, align: "center" },
      { header: "Nama Bahan Barcode", key: "NamaBarcode", width: 32 },
      { header: "Nomor PO", key: "NomorPO", width: 20 },
      { header: "No. SPK Pemakai", key: "NomorSpk", width: 20 },
      { header: "Keterangan", key: "Keterangan", width: 30 },
    ];
    const kosongBarcode: SelExport = Object.fromEntries(
      kolomBarcode.map((c) => [c.key, ""]),
    );

    const rowsBarcode: SelExport[] = [];
    for (const m of masters) {
      const dtl = barcodePerKode.get(m.Kode) ?? [];
      if (dtl.length === 0) {
        rowsBarcode.push({ ...selMaster(m), ...kosongBarcode });
        continue;
      }
      dtl.forEach((d, idx) => {
        rowsBarcode.push({
          ...(idx === 0 ? selMaster(m) : kosongMaster),
          Barcode: d.Barcode,
          FirstIn: tglExport(d.Firts_In),
          In: Number(d.IN) || 0,
          LastOut: tglExport(d.Last_Out),
          Out: Number(d.OUT) || 0,
          StokBarcode: Number(d.Stok) || 0,
          Kategori: d.Kategori === "ECER" ? "Ecer" : "Reguler",
          NamaBarcode: `${m.Nama}${d.Kategori === "ECER" ? " -R" : ""}`,
          NomorPO: d.NomorPO || "",
          NomorSpk: d.NomorSpk || "",
          Keterangan: d.Keterangan || "",
        });
      });
    }

    // ── Sheet 2: SO Belum Realisasi (hanya bahan yang punya sisa) ──
    const kolomSo: ExcelColumn[] = [
      { header: "No. SO", key: "NomorSo", width: 20 },
      { header: "SPK", key: "Spk", width: 20 },
      { header: "Nama SPK", key: "NamaSpk", width: 36 },
      { header: "No. Permintaan", key: "NomorMinta", width: 22 },
      { header: "Tgl", key: "TglMinta", width: 12, align: "center" },
      {
        header: "Minta",
        key: "Minta",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Realisasi",
        key: "Realisasi",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
      {
        header: "Kurang",
        key: "Kurang",
        width: 11,
        align: "right",
        numFmt: "#,##0",
      },
    ];
    const rowsSo: SelExport[] = [];
    for (const m of masters) {
      const dtl = soPerKode.get(m.Kode) ?? [];
      dtl.forEach((d, idx) => {
        rowsSo.push({
          ...(idx === 0 ? selMaster(m) : kosongMaster),
          NomorSo: d.NomorSo || "",
          Spk: d.Spk,
          NamaSpk: d.NamaSpk || "",
          NomorMinta: d.NomorMinta,
          TglMinta: tglExport(d.TglMinta),
          Minta: Number(d.Minta) || 0,
          Realisasi: Number(d.Realisasi) || 0,
          Kurang: Number(d.Kurang) || 0,
        });
      });
    }

    const judul = `Laporan Stok Bahan Barcode (Detail)  |  Per Tanggal: ${formatTanggal(filterState.value.endDate)}${labelJenis.value}`;
    const sheets = [
      {
        sheetName: "Rincian Barcode",
        title: judul,
        columns: sesuaikanKolom([...kolomMaster, ...kolomBarcode]),
        rows: rowsBarcode,
      },
    ];
    if (rowsSo.length > 0) {
      sheets.push({
        sheetName: "SO Belum Realisasi",
        title: judul,
        columns: sesuaikanKolom([...kolomMaster, ...kolomSo]),
        rows: rowsSo,
      });
    }

    await exportExcel(
      `Laporan_Stok_Bahan_Barcode_Detail_${filterState.value.endDate}.xlsx`,
      sheets,
    );
    if (tanpaKode > 0) {
      toast.warning(
        `Export selesai, tetapi ${tanpaKode} bahan tanpa kode tidak punya rincian.`,
      );
    } else {
      toast.success("Berhasil export detail.");
    }
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat export detail.");
  } finally {
    isExportingDetail.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    ref="browseRef"
    title="Laporan Stok Bahan Barcode"
    menu-id="501"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    item-value="Kode"
    v-model:filter-state="filterState"
    v-model:selected="selected"
    show-expand
    :expanded="expandedRows"
    can-export
    @update:expanded="onUpdateExpanded"
    @export="onExport"
    @refresh="fetchData"
  >
    <template #filter-left>
      <div class="filter-group">
        <input type="date" v-model="filterState.endDate" class="date-inp" />

        <select
          v-model="filterState.jenis"
          class="date-inp"
          :disabled="jenisDiizinkan !== 'ALL'"
        >
          <option v-for="o in opsiJenis" :key="o.value" :value="o.value">
            {{ o.title }}
          </option>
        </select>

        <label class="chk-lbl">
          <input type="checkbox" v-model="filterState.tampilkanKosong" />
          Tampilkan Stok Kosong
        </label>

        <label class="chk-lbl border-l pl-3">
          <input
            type="checkbox"
            v-model="filterState.janganTampilkanKosongDetail"
          />
          Jangan Tampilkan Stok Kosong di Detail
        </label>
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="orange-darken-2"
        :disabled="selected.length === 0"
        @click="openUpdateKeterangan"
      >
        <template #prepend><IconEdit :size="15" /></template>
        Update Keterangan
      </v-btn>
      <v-btn
        size="small"
        variant="outlined"
        color="success"
        :loading="isExportingDetail"
        @click="onExportDetail"
      >
        <template #prepend><IconListDetails :size="15" /></template>
        Export Detail
      </v-btn>
    </template>

    <template #item.Buffer="{ item }">{{ fmtNum(item.Buffer) }}</template>
    <template #item.Masuk_In="{ item }">{{ fmtNum(item.Masuk_In) }}</template>
    <template #item.Keluar_Out="{ item }">{{
      fmtNum(item.Keluar_Out)
    }}</template>
    <template #item.Stok="{ item }">{{ fmtNum(item.Stok) }}</template>
    <template #item.JumlahRoll="{ item }">{{
      fmtNum(item.JumlahRoll)
    }}</template>
    <template #item.SoBelumRealisasi="{ item }">
      <span
        :class="{ 'text-so-outstanding': Number(item.SoBelumRealisasi) > 0 }"
        >{{ fmtNum(item.SoBelumRealisasi) }}</span
      >
    </template>
    <template #item.PoBelumBpb="{ item }">
      <span :class="{ 'text-po-outstanding': Number(item.PoBelumBpb) > 0 }">{{
        fmtNum(item.PoBelumBpb)
      }}</span>
    </template>

    <template #detail="{ item }">
      <div class="expand-container pa-3 bg-grey-lighten-4">
        <div class="detail-side-by-side">
          <!-- ── SO Belum Realisasi ── -->
          <div v-if="item.SoBelumRealisasi > 0" class="detail-col">
            <v-progress-linear
              v-if="loadingSoDetail.has(item.Kode)"
              indeterminate
              color="orange"
              height="2"
              class="mb-2"
            />
            <div
              v-else
              class="border rounded overflow-hidden shadow-sm bg-white h-100"
            >
              <div
                class="detail-header px-3 py-1-5 bg-orange-darken-3 text-white font-weight-bold d-flex align-center gap-2"
              >
                SO Belum Realisasi: {{ item.Kode }} - {{ item.Nama }}
              </div>
              <div class="overflow-x-auto">
                <table class="detail-nested-table">
                  <thead>
                    <tr>
                      <th>NO SO</th>
                      <th>SPK</th>
                      <th>NAMA SPK</th>
                      <th>NO PERMINTAAN</th>
                      <th class="text-center">TGL</th>
                      <th class="text-right">MINTA</th>
                      <th class="text-right">REALISASI</th>
                      <th class="text-right">KURANG</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="(row, idx) in soDetailCache[item.Kode]"
                      :key="`${row.NomorMinta}-${idx}`"
                    >
                      <td
                        class="font-monospace text-orange-darken-4 font-weight-medium"
                      >
                        {{ row.NomorSo || "-" }}
                      </td>
                      <td>{{ row.Spk }}</td>
                      <td>{{ row.NamaSpk || "-" }}</td>
                      <td class="font-monospace">{{ row.NomorMinta }}</td>
                      <td class="text-center">
                        {{ formatTanggal(row.TglMinta) }}
                      </td>
                      <td class="text-right">{{ fmtNum(row.Minta) }}</td>
                      <td class="text-right">{{ fmtNum(row.Realisasi) }}</td>
                      <td class="text-right font-weight-bold text-error">
                        {{ fmtNum(row.Kurang) }}
                      </td>
                    </tr>
                    <tr
                      v-if="
                        !soDetailCache[item.Kode] ||
                        soDetailCache[item.Kode].length === 0
                      "
                    >
                      <td
                        colspan="8"
                        class="text-center text-grey pa-3 font-italic"
                      >
                        Tidak ada SO outstanding.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- ── Rincian Barcode ── -->
          <div class="detail-col">
            <v-progress-linear
              v-if="loadingDetails.has(item.Kode)"
              indeterminate
              color="primary"
              height="2"
              class="mb-2"
            />
            <div
              v-else
              class="border rounded overflow-hidden shadow-sm bg-white h-100"
            >
              <div
                class="detail-header px-3 py-1-5 bg-blue-grey-darken-3 text-white font-weight-bold d-flex align-center gap-2"
              >
                <IconDatabase :size="14" />
                Rincian Barcode: {{ item.Kode }} - {{ item.Nama }}
              </div>
              <div class="overflow-x-auto">
                <table class="detail-nested-table">
                  <thead>
                    <tr>
                      <th>KODE</th>
                      <th>BARCODE</th>
                      <th class="text-center">FIRST IN</th>
                      <th class="text-right">IN</th>
                      <th class="text-center">LAST OUT</th>
                      <th class="text-right">OUT</th>
                      <th>STOK</th>
                      <th>KATEGORI</th>
                      <th>NAMA BAHAN BARCODE</th>
                      <th>NOMOR PO / TANGGAL</th>
                      <th>NO. SPK PEMAKAI</th>
                      <th>KETERANGAN</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="row in detailsCache[item.Kode]"
                      :key="row.Barcode"
                    >
                      <td
                        class="font-monospace text-blue-darken-3 font-weight-medium"
                      >
                        {{ row.Kode || item.Kode }}
                      </td>
                      <td class="font-monospace">{{ row.Barcode }}</td>
                      <td class="text-center text-grey-darken-2">
                        {{ row.Firts_In ? formatTanggal(row.Firts_In) : "-" }}
                      </td>
                      <td class="text-right font-weight-medium text-success">
                        {{ fmtNum(row.IN) }}
                      </td>
                      <td class="text-center text-grey-darken-2">
                        {{ row.Last_Out ? formatTanggal(row.Last_Out) : "-" }}
                      </td>
                      <td class="text-right font-weight-medium text-error">
                        {{ fmtNum(row.OUT) }}
                      </td>
                      <td
                        class="text-right font-weight-bold"
                        :class="
                          row.Stok > 0 ? 'text-blue-darken-4' : 'text-grey'
                        "
                      >
                        {{ fmtNum(row.Stok) }}
                      </td>
                      <td class="text-center">
                        <span
                          class="kategori-badge"
                          :class="
                            row.Kategori === 'ECER'
                              ? 'badge-ecer'
                              : 'badge-reguler'
                          "
                        >
                          {{ row.Kategori === "ECER" ? "Ecer" : "Reguler" }}
                        </span>
                      </td>
                      <td>
                        {{ item.Nama
                        }}{{ row.Kategori === "ECER" ? " -R" : "" }}
                      </td>
                      <td>{{ row.NomorPO || "-" }}</td>
                      <td>{{ row.NomorSpk || "-" }}</td>
                      <td
                        class="text-truncate text-grey-darken-2"
                        style="max-width: 250px"
                        :title="row.Keterangan"
                      >
                        {{ row.Keterangan || "-" }}
                      </td>
                    </tr>
                    <tr
                      v-if="
                        !detailsCache[item.Kode] ||
                        detailsCache[item.Kode].length === 0
                      "
                    >
                      <td
                        colspan="11"
                        class="text-center text-grey pa-3 font-italic"
                      >
                        Tidak ada rincian data barcode untuk spesifikasi filter
                        ini.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </BaseBrowse>

  <v-dialog v-model="dialogKeterangan" max-width="900px" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-orange-darken-2 text-white pa-3 d-flex align-center justify-space-between"
      >
        <span class="text-subtitle-1 font-weight-bold"
          >Update Keterangan Per Barcode (F10)</span
        >
        <v-btn
          icon
          variant="text"
          color="white"
          density="compact"
          @click="dialogKeterangan = false"
        >
          <IconX :size="18" />
        </v-btn>
      </v-card-title>

      <v-card-text class="pa-4 bg-grey-lighten-4">
        <div class="d-flex gap-4 mb-3 bg-white pa-3 border rounded">
          <div>
            <span class="text-caption text-grey d-block">Kode Bahan</span>
            <span class="text-body-2 font-weight-bold text-blue-darken-4">{{
              selectedBahan.kode
            }}</span>
          </div>
          <div class="border-l pl-4">
            <span class="text-caption text-grey d-block">Nama Bahan</span>
            <span class="text-body-2 font-weight-medium">{{
              selectedBahan.nama
            }}</span>
          </div>
        </div>

        <div
          class="border rounded overflow-hidden bg-white shadow-sm"
          style="max-height: 400px; overflow-y: auto"
        >
          <div v-if="isLoadingKeterangan" class="pa-5 text-center text-grey">
            <v-progress-circular
              indeterminate
              color="primary"
              size="24"
              class="mr-2"
            />
            <span>Memuat data barcode...</span>
          </div>

          <table v-else class="detail-nested-table w-100">
            <thead style="position: sticky; top: 0; z-index: 2">
              <tr>
                <th style="width: 50px" class="text-center">NO</th>
                <th style="width: 200px">BARCODE</th>
                <th style="width: 120px" class="text-right">STOK</th>
                <th>KETERANGAN</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(subRow, subIdx) in barcodeItems"
                :key="subRow.Barcode"
              >
                <td class="text-center text-grey">{{ subIdx + 1 }}</td>
                <td class="font-monospace font-weight-medium">
                  {{ subRow.Barcode }}
                </td>
                <td class="text-right font-weight-bold text-blue-darken-3">
                  {{ fmtNum(subRow.Stok) }}
                </td>
                <td class="pa-1">
                  <input
                    v-model="subRow.Keterangan"
                    type="text"
                    class="grid-cell-input-text"
                    placeholder="Ketik keterangan di sini..."
                    @keydown.enter.prevent
                  />
                </td>
              </tr>
              <tr v-if="barcodeItems.length === 0">
                <td colspan="4" class="text-center text-grey pa-4 font-italic">
                  Tidak ada rincian barcode aktif untuk bahan ini.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </v-card-text>

      <v-card-actions class="pa-3 bg-white border-t">
        <v-spacer />
        <v-btn
          variant="text"
          :disabled="isLoadingKeterangan"
          @click="dialogKeterangan = false"
          >Batal</v-btn
        >
        <v-btn
          color="orange-darken-3"
          variant="elevated"
          :loading="isLoadingKeterangan"
          :disabled="barcodeItems.length === 0"
          class="px-5 font-weight-bold"
          @click="saveKeterangan"
        >
          Simpan Data (F10)
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.filter-group {
  display: flex;
  align-items: center;
  gap: 12px;
}
.date-inp {
  height: 30px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  padding: 0 8px;
  font-size: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  outline: none;
  cursor: pointer;
}
.date-inp:focus {
  border-color: rgb(var(--v-theme-primary));
}
.chk-lbl {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.chk-lbl input[type="checkbox"] {
  accent-color: rgb(var(--v-theme-primary));
  cursor: pointer;
}
.border-l {
  border-left: 1px solid #d0d0d0;
}
.gap-2 {
  gap: 8px;
}
.text-so-outstanding {
  color: #e65100;
  font-weight: 700;
}
.text-po-outstanding {
  color: #1565c0;
  font-weight: 700;
}

/* Styling Detail Table Nested */
.detail-header {
  font-size: 11px;
  letter-spacing: 0.02em;
}
.py-1-5 {
  padding-top: 6px;
  padding-bottom: 6px;
}
.detail-nested-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.detail-nested-table th {
  background: #455a64;
  color: white;
  padding: 6px 10px;
  font-weight: 700;
  text-align: left;
  white-space: nowrap;
}
.detail-nested-table td {
  padding: 5px 10px;
  border-bottom: 1px solid #e0e0e0;
  border-right: 1px solid #f5f5f5;
  white-space: nowrap;
}
.detail-nested-table tbody tr:hover {
  background: #f5f6f8;
}

.grid-cell-input-text {
  width: 100%;
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 0 6px;
  font-size: 11px;
  background: white;
  outline: none;
  box-sizing: border-box;
}
.grid-cell-input-text:focus {
  border-color: rgb(var(--v-theme-primary));
  background: #fdfdfd;
}

.detail-side-by-side {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.detail-col {
  flex: 1 1 480px;
  min-width: 0;
}
.h-100 {
  height: 100%;
}
.kategori-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 8px;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}
.badge-reguler {
  background: #e3f2fd;
  color: #1565c0;
}
.badge-ecer {
  background: #fff3e0;
  color: #e65100;
}
</style>
