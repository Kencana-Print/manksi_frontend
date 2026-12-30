<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import {
  planningSpkService,
  type PlanningSpkKeteranganPayload,
} from "@/services/ppic/planningSpkService";
import {
  IconCalendarStats,
  IconLock,
  IconLockOpen,
  IconFileExport,
  IconTrash,
  IconPrinter,
} from "@tabler/icons-vue";
import {
  exportExcel,
  exportExcelSingle,
  type ExcelColumn,
  type ExcelSheetConfig,
} from "@/utils/excelExport";
import { formatTanggal } from "@/utils/dateFormat";

// ─── Types ────────────────────────────────────────────────────────────────────
interface BrowseItem {
  Nomor: string;
  TglAwal: string;
  TglAkhir: string;
  Cabang: string;
  Close: string;
  JumlahSPK: number;
}
interface DetailRow {
  NomorSPK: string;
  NamaSPK: string;
  TglJadwal: string;
  Wip: number;
  WipBahan?: number;
  WipQty?: number;
  WipSatuan?: string;
  WipCatatan?: string;
  StatusBahan?: string;
  MkbNomor?: string;
  EstimasiKedatangan?: string;
  StatusMarker?: string;
  MarkerNomor?: string;
  PembuatMarker?: string;
  PembuatSumber?: string;
  QtyPo: number;
  QtyJadwal: number;
  LineKelompok: string;
  Keterangan: string;
  KeyTanggal: string;
  // Khusus Sewing format baru (Format === "BARU"); selain itu kosong
  Format?: "BARU" | "LAMA";
  Mp?: number;
  Smv?: number;
  SmvSumber?: string;
  Hari?: number;
  Jam?: number;
  Target?: number;
  ActualOutput?: number;
  ActualJam?: number | null;
  WaktuProduksi?: number;
  Resume?: number | null;
  Output?: number;
  ActualHarian?: ActualHarian[];
  OutputHarian?: ActualHarian[];
}
interface DetailCache {
  cutting: DetailRow[];
  sewing: DetailRow[];
}
interface ActualHarian {
  tgl: string; // YYYY-MM-DD
  nomor?: string; // No. Mutasi Produksi (hanya Sewing)
  qty: number;
}
interface ExportPlan {
  Nomor: string;
  TglAwal: string;
  TglAkhir: string;
  Cabang: string;
  cutting: DetailRow[];
  sewing: DetailRow[];
}
type BarisExport = Record<string, string | number | boolean>;

// ─── Router / Toast ───────────────────────────────────────────────────────────
const router = useRouter();
const toast = useToast();
const browseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

// ─── Helpers ──────────────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const getMondayOfWeek = (d: Date) => {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diff);
  return mon;
};

const today = new Date();
const monday = getMondayOfWeek(today);
const saturday = new Date(monday);
saturday.setDate(monday.getDate() + 5);

// ─── Filter ───────────────────────────────────────────────────────────────────
const filterState = ref({
  start: toLocalDate(monday),
  end: toLocalDate(saturday),
});

const filterStart = computed({
  get: () => filterState.value.start,
  set: (v) => {
    filterState.value = { ...filterState.value, start: v };
  },
});
const filterEnd = computed({
  get: () => filterState.value.end,
  set: (v) => {
    filterState.value = { ...filterState.value, end: v };
  },
});

const hariStart = computed(() => {
  if (!filterStart.value) return "";
  return HARI[new Date(filterStart.value + "T00:00:00").getDay()];
});
const hariEnd = computed(() => {
  if (!filterEnd.value) return "";
  return HARI[new Date(filterEnd.value + "T00:00:00").getDay()];
});

const onFilterStateRestored = (state: Record<string, any>) => {
  if (state.start) filterState.value.start = state.start;
  if (state.end) filterState.value.end = state.end;
};

// Auto-adjust Sabtu saat pilih Senin
watch(filterStart, (val) => {
  if (!val) return;
  const d = new Date(val + "T00:00:00");
  if (d.getDay() === 1) {
    const sat = new Date(d);
    sat.setDate(d.getDate() + 5);
    filterEnd.value = toLocalDate(sat);
  }
});

// ─── State ────────────────────────────────────────────────────────────────────
const items = ref<BrowseItem[]>([]);
const isLoading = ref(false);
const selected = ref<BrowseItem[]>([]);
const expandedRows = ref<BrowseItem[]>([]);
const detailCache = ref<Record<string, DetailCache>>({});
const detailLoading = ref<Set<string>>(new Set());

// expand tab state per nomor
const expandTab = ref<Record<string, string>>({});

const showCloseDialog = ref(false);
const showOpenDialog = ref(false);
const showDeleteDialog = ref(false);
const isActioning = ref(false);
const selectedItem = ref<BrowseItem | null>(null);

const showPrintDialog = ref(false);
const printDivisi = ref<"cutting" | "sewing">("cutting");

const openPrintDialog = () => {
  if (!selected.value.length) {
    toast.warning("Pilih planning yang akan dicetak.");
    return;
  }
  selectedItem.value = selected.value[0];
  showPrintDialog.value = true;
};

const doPrint = () => {
  if (!selectedItem.value) return;
  const url = router.resolve({
    name: "PpicPlanningSpkPrint",
    params: { nomor: selectedItem.value.Nomor },
    query: {
      divisi: printDivisi.value,
      awal: selectedItem.value.TglAwal,
      akhir: selectedItem.value.TglAkhir,
      cab: selectedItem.value.Cabang,
    },
  }).href;
  window.open(url, "_blank");
  showPrintDialog.value = false;
};

// ─── Headers ──────────────────────────────────────────────────────────────────
const headers = [
  { title: "NOMOR", key: "Nomor", width: "200px" },
  { title: "TGL AWAL", key: "TglAwal", width: "100px", align: "center" },
  { title: "TGL AKHIR", key: "TglAkhir", width: "100px", align: "center" },
  { title: "CABANG", key: "Cabang", width: "70px", align: "center" },
  { title: "STATUS", key: "Close", width: "80px", align: "center" },
  { title: "JML SPK", key: "JumlahSPK", width: "80px", align: "center" },
];

// ─── Fetch ────────────────────────────────────────────────────────────────────
let filterTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  filterState,
  () => {
    expandedRows.value = [];
    detailCache.value = {};
    if (filterTimer) clearTimeout(filterTimer);
    filterTimer = setTimeout(fetchData, 400);
  },
  { deep: true },
);

const fetchData = async () => {
  isLoading.value = true;
  selected.value = [];
  expandedRows.value = [];
  detailCache.value = {};
  bukaHarian.value = new Set();
  try {
    const res = await planningSpkService.getBrowse({
      startDate: filterStart.value,
      endDate: filterEnd.value,
    });
    items.value = res.data.data ?? [];
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat data");
  } finally {
    isLoading.value = false;
  }
};

// ─── Expand ───────────────────────────────────────────────────────────────────
const handleExpand = async (newExpanded: BrowseItem[]) => {
  const added = newExpanded.find((i) => !expandedRows.value.includes(i));
  expandedRows.value = newExpanded;
  if (!added) return;

  const nomor = added.Nomor;
  if (detailCache.value[nomor]) return;

  detailLoading.value = new Set([...detailLoading.value, nomor]);
  // default tab
  if (!expandTab.value[nomor]) expandTab.value[nomor] = "cutting";

  try {
    const res = await planningSpkService.getDetail(nomor);
    detailCache.value = {
      ...detailCache.value,
      [nomor]: res.data.data ?? { cutting: [], sewing: [] },
    };
  } catch {
    toast.error(`Gagal memuat detail ${nomor}`);
  } finally {
    const s = new Set(detailLoading.value);
    s.delete(nomor);
    detailLoading.value = s;
  }
};

// ─── Row props ────────────────────────────────────────────────────────────────
const rowPropsFn = (data: any) => {
  const item = data.item?.raw || data.item;
  if (item.Close === "Y") return { class: "text-grey-darken-1" };
  return {};
};

// ─── Actions ──────────────────────────────────────────────────────────────────
const handleAdd = () => router.push("/ppic/planning-spk/create");
const handleEdit = (item: BrowseItem) =>
  router.push(`/ppic/planning-spk/edit/${encodeURIComponent(item.Nomor)}`);

const openCloseDialog = () => {
  if (!selected.value.length) return;
  selectedItem.value = selected.value[0];
  if (selectedItem.value.Close === "Y") {
    toast.warning("Sudah Close.");
    return;
  }
  showCloseDialog.value = true;
};
const openOpenDialog = () => {
  if (!selected.value.length) return;
  selectedItem.value = selected.value[0];
  if (selectedItem.value.Close === "N") {
    toast.warning("Sudah Open.");
    return;
  }
  showOpenDialog.value = true;
};
const openDeleteDialog = () => {
  if (!selected.value.length) return;
  selectedItem.value = selected.value[0];
  showDeleteDialog.value = true;
};

const confirmClose = async () => {
  if (!selectedItem.value) return;
  isActioning.value = true;
  try {
    await planningSpkService.toggleClose(selectedItem.value.Nomor, true);
    toast.success("Planning berhasil diclose.");
    showCloseDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal close.");
  } finally {
    isActioning.value = false;
  }
};
const confirmOpen = async () => {
  if (!selectedItem.value) return;
  isActioning.value = true;
  try {
    await planningSpkService.toggleClose(selectedItem.value.Nomor, false);
    toast.success("Planning berhasil dibuka.");
    showOpenDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal membuka.");
  } finally {
    isActioning.value = false;
  }
};
const confirmDelete = async () => {
  if (!selectedItem.value) return;
  isActioning.value = true;
  try {
    await planningSpkService.deleteData(selectedItem.value.Nomor);
    toast.success("Planning berhasil dihapus.");
    showDeleteDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menghapus.");
  } finally {
    isActioning.value = false;
  }
};

// ─── Export ───────────────────────────────────────────────────────────────────
const isExportingDetail = ref(false);

// Data yang sedang tampil di BaseBrowse (search + filter kolom ikut dihitung)
const dataTampil = (): BrowseItem[] =>
  (browseRef.value?.getFilteredItems() as BrowseItem[] | undefined) ??
  items.value;

const angkaAtauKosong = (n: number | null | undefined) =>
  n == null ? "" : Number(n);

const doExportMaster = async () => {
  const rows = dataTampil();
  if (!rows.length) {
    toast.warning("Tidak ada data untuk diekspor.");
    return;
  }
  try {
    await exportExcelSingle(
      `PlanningSpk_${filterStart.value}_${filterEnd.value}.xlsx`,
      "Planning SPK",
      [
        { header: "Nomor", key: "Nomor", width: 24 },
        { header: "Tgl Awal", key: "TglAwal", width: 12 },
        { header: "Tgl Akhir", key: "TglAkhir", width: 12 },
        { header: "Cabang", key: "Cabang", width: 9 },
        { header: "Status", key: "Status", width: 10 },
        {
          header: "Jml SPK",
          key: "JumlahSPK",
          align: "right",
          numFmt: "#,##0",
        },
      ],
      rows.map((r) => ({
        Nomor: r.Nomor,
        TglAwal: formatTanggal(r.TglAwal),
        TglAkhir: formatTanggal(r.TglAkhir),
        Cabang: r.Cabang,
        Status: r.Close === "Y" ? "Closed" : "Open",
        JumlahSPK: Number(r.JumlahSPK) || 0,
      })),
    );
  } catch {
    toast.error("Gagal export.");
  }
};

const kolomMaster: ExcelColumn[] = [
  { header: "Nomor Plan", key: "NomorPlan", width: 24 },
  { header: "Tgl Awal", key: "TglAwal", width: 12 },
  { header: "Tgl Akhir", key: "TglAkhir", width: 12 },
  { header: "Cabang", key: "Cabang", width: 9 },
];

// Sewing format lama (sama dengan tabel di expand)
const kolomJadwal: ExcelColumn[] = [
  { header: "Nomor SPK", key: "NomorSPK", width: 22 },
  { header: "Nama SPK", key: "NamaSPK", width: 34 },
  { header: "Tgl Jadwal", key: "TglJadwal", width: 12 },
  { header: "WIP", key: "Wip", align: "right", numFmt: "#,##0" },
  { header: "Qty PO", key: "QtyPo", align: "right", numFmt: "#,##0" },
  { header: "Qty Jadwal", key: "QtyJadwal", align: "right", numFmt: "#,##0" },
  { header: "Line/Kelompok", key: "LineKelompok", width: 16 },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

const kolomCutting: ExcelColumn[] = [
  { header: "Nomor SPK", key: "NomorSPK", width: 22 },
  { header: "Nama SPK", key: "NamaSPK", width: 34 },
  {
    header: "WIP Bahan Qty",
    key: "WipBahan",
    align: "right",
    numFmt: "#,##0.00",
  },
  { header: "WIP Bahan Satuan", key: "WipSatuan", width: 16 },
  { header: "Status Bahan", key: "StatusBahan", width: 24 },
  { header: "Est. Kedatangan", key: "EstKedatangan", width: 14 },
  { header: "Status Marker", key: "StatusMarker", width: 18 },
  { header: "Pembuat Marker", key: "PembuatMarker", width: 18 },
  { header: "Qty Target", key: "QtyJadwal", align: "right", numFmt: "#,##0" },
  { header: "Proses Produksi", key: "LineKelompok", width: 16 },
  { header: "Output", key: "Output", align: "right", numFmt: "#,##0" },
];

// Sewing format baru (sama dengan tabel di expand + baris judul per Line)
const kolomSewing: ExcelColumn[] = [
  { header: "Line", key: "Line", width: 16 },
  { header: "MP", key: "Mp", align: "right", numFmt: "#,##0" },
  { header: "Hari", key: "Hari", align: "right", numFmt: "#,##0.0" },
  { header: "Jam", key: "Jam", align: "right", numFmt: "#,##0.0" },
  {
    header: "Waktu Prod (mnt)",
    key: "WaktuProduksi",
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Target Waktu (mnt)",
    key: "TargetWaktu",
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Persentase Pencapaian (%)",
    key: "Pencapaian",
    align: "right",
    numFmt: "#,##0.0",
  },
  { header: "No", key: "No", align: "center", width: 6 },
  { header: "Nomor SPK", key: "NomorSPK", width: 22 },
  { header: "Nama SPK", key: "NamaSPK", width: 34 },
  { header: "SMV (mnt)", key: "Smv", align: "right", numFmt: "#,##0.000" },
  { header: "Sumber SMV", key: "SmvSumber", width: 12 },
  { header: "Target", key: "Target", align: "right", numFmt: "#,##0" },
  {
    header: "Act. Output",
    key: "ActualOutput",
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Output (mnt)",
    key: "OutputMenit",
    align: "right",
    numFmt: "#,##0.0",
  },
  { header: "Resume (mnt)", key: "Resume", align: "right", numFmt: "#,##0.0" },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

// Breakdown harian (datar: 1 baris per SPK per tanggal, siap di-pivot)
const kolomCuttingHarian: ExcelColumn[] = [
  { header: "Nomor SPK", key: "NomorSPK", width: 22 },
  { header: "Nama SPK", key: "NamaSPK", width: 34 },
  { header: "Proses Produksi", key: "LineKelompok", width: 16 },
  { header: "Tanggal", key: "Tanggal", width: 12 },
  { header: "Output", key: "Output", align: "right", numFmt: "#,##0" },
];

const kolomSewingHarian: ExcelColumn[] = [
  { header: "Line", key: "Line", width: 16 },
  { header: "Nomor SPK", key: "NomorSPK", width: 22 },
  { header: "Nama SPK", key: "NamaSPK", width: 34 },
  { header: "SMV (mnt)", key: "Smv", align: "right", numFmt: "#,##0.000" },
  { header: "Tanggal", key: "Tanggal", width: 12 },
  { header: "No. Mutasi", key: "NomorMutasi", width: 24 },
  {
    header: "Act. Output",
    key: "ActualOutput",
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Output (mnt)",
    key: "OutputMenit",
    align: "right",
    numFmt: "#,##0.0",
  },
];

const styleSewing = (row: BarisExport) => {
  if (row._grp) return { fillColor: "C8E6C9", fontColor: "1B5E20", bold: true };
  if (row._over) return { fontColor: "C62828", bold: true };
  return null;
};

const styleCutting = (row: BarisExport) =>
  row._grp ? { fillColor: "CFD8DC", fontColor: "263238", bold: true } : null;

const doExportDetail = async () => {
  // Hanya plan yang sedang tampil (search + filter kolom BaseBrowse)
  const nomorTampil = new Set(dataTampil().map((r) => r.Nomor));
  if (!nomorTampil.size) {
    toast.warning("Tidak ada data untuk diekspor.");
    return;
  }

  isExportingDetail.value = true;
  try {
    const res = await planningSpkService.exportDetail({
      startDate: filterStart.value,
      endDate: filterEnd.value,
    });
    const plans = ((res.data.data ?? []) as ExportPlan[]).filter((p) =>
      nomorTampil.has(p.Nomor),
    );

    const induk = (p: ExportPlan, tampil: boolean): BarisExport =>
      tampil
        ? {
            NomorPlan: p.Nomor,
            TglAwal: formatTanggal(p.TglAwal),
            TglAkhir: formatTanggal(p.TglAkhir),
            Cabang: p.Cabang,
          }
        : { NomorPlan: "", TglAwal: "", TglAkhir: "", Cabang: "" };

    const barisJadwal = (d: DetailRow): BarisExport => ({
      NomorSPK: d.NomorSPK,
      NamaSPK: d.NamaSPK || "",
      TglJadwal: formatTanggal(d.TglJadwal),
      Wip: angkaAtauKosong(d.Wip),
      QtyPo: angkaAtauKosong(d.QtyPo),
      QtyJadwal: Number(d.QtyJadwal) || 0,
      LineKelompok: d.LineKelompok || "",
      Keterangan: d.Keterangan || "",
    });

    const sheetCutting: BarisExport[] = [];
    const sheetSewingBaru: BarisExport[] = [];
    const sheetSewingLama: BarisExport[] = [];
    const sheetCuttingHarian: BarisExport[] = [];
    const sheetSewingHarian: BarisExport[] = [];

    const isiJadwal = (
      p: ExportPlan,
      rows: DetailRow[],
      tujuan: BarisExport[],
    ) =>
      rows.forEach((d, i) =>
        tujuan.push({ ...induk(p, i === 0), ...barisJadwal(d) }),
      );

    for (const p of plans) {
      // Baris total di atas blok Cutting tiap planning (sama pola dengan baris Line di sheet Sewing)
      if (p.cutting.length) {
        sheetCutting.push({
          ...induk(p, true),
          NomorSPK: "TOTAL",
          NamaSPK: "",
          WipBahan: "",
          WipSatuan: "",
          StatusBahan: "",
          EstKedatangan: "",
          StatusMarker: "",
          PembuatMarker: "",
          QtyJadwal: p.cutting.reduce(
            (s, d) => s + (Number(d.QtyJadwal) || 0),
            0,
          ),
          LineKelompok: "",
          Output: "",
          _grp: true,
        });
      }
      p.cutting.forEach((d) =>
        sheetCutting.push({
          ...induk(p, false),
          NomorSPK: d.NomorSPK,
          NamaSPK: d.NamaSPK || "",
          WipBahan: angkaAtauKosong(d.WipSatuan ? d.WipBahan : undefined),
          WipSatuan: d.WipSatuan || "",
          StatusBahan: d.StatusBahan || "",
          EstKedatangan: d.EstimasiKedatangan
            ? formatTanggal(d.EstimasiKedatangan)
            : "",
          StatusMarker: d.StatusMarker || "",
          PembuatMarker: d.PembuatMarker || "",
          QtyJadwal: Number(d.QtyJadwal) || 0,
          LineKelompok: d.LineKelompok || "",
          Output: angkaAtauKosong(d.Output),
        }),
      );
      for (const d of p.cutting) {
        for (const h of d.OutputHarian ?? []) {
          sheetCuttingHarian.push({
            ...induk(p, true),
            NomorSPK: d.NomorSPK,
            NamaSPK: d.NamaSPK || "",
            LineKelompok: d.LineKelompok || "",
            Tanggal: formatTanggal(h.tgl),
            Output: h.qty,
          });
        }
      }
      for (const d of p.sewing.filter((r) => r.Format === "BARU")) {
        for (const h of d.ActualHarian ?? []) {
          sheetSewingHarian.push({
            ...induk(p, true),
            Line: d.LineKelompok || "(Tanpa line)",
            NomorSPK: d.NomorSPK,
            NamaSPK: d.NamaSPK || "",
            Smv: angkaAtauKosong(d.Smv),
            Tanggal: formatTanggal(h.tgl),
            NomorMutasi: h.nomor ?? "",
            ActualOutput: h.qty,
            OutputMenit: angkaAtauKosong(outputMenitHari(d, h.qty)),
          });
        }
      }
      isiJadwal(
        p,
        p.sewing.filter((r) => r.Format !== "BARU"),
        sheetSewingLama,
      );

      let barisPertama = true;
      for (const g of groupSewing(
        p.sewing.filter((r) => r.Format === "BARU"),
      )) {
        sheetSewingBaru.push({
          ...induk(p, barisPertama),
          Line: g.line || "(Tanpa line)",
          Mp: angkaAtauKosong(g.items[0].Mp),
          Hari: angkaAtauKosong(g.items[0].Hari),
          Jam: angkaAtauKosong(g.items[0].Jam),
          WaktuProduksi: g.items[0].WaktuProduksi
            ? g.items[0].WaktuProduksi
            : "",
          TargetWaktu: g.totalTargetWaktu,
          Pencapaian: angkaAtauKosong(pencapaian(g)),
          Target: g.totalTarget,
          ActualOutput: g.totalActual,
          _grp: true,
        });
        barisPertama = false;
        g.items.forEach((d, n) =>
          sheetSewingBaru.push({
            ...induk(p, false),
            No: n + 1,
            NomorSPK: d.NomorSPK,
            NamaSPK: d.NamaSPK || "",
            Smv: angkaAtauKosong(d.Smv),
            SmvSumber: d.SmvSumber ?? "",
            Target: angkaAtauKosong(d.Target),
            ActualOutput: angkaAtauKosong(d.ActualOutput),
            OutputMenit: angkaAtauKosong(outputMenit(d)),
            Resume: angkaAtauKosong(d.Resume),
            Keterangan: d.Keterangan || "",
            _over: isOver(d),
          }),
        );
      }
    }

    const sheets: ExcelSheetConfig[] = [];
    if (sheetCutting.length)
      sheets.push({
        sheetName: "Cutting",
        columns: [...kolomMaster, ...kolomCutting],
        rows: sheetCutting,
        headerColor: "546E7A",
        rowStyleFn: styleCutting,
      });
    if (sheetCuttingHarian.length)
      sheets.push({
        sheetName: "Cutting Harian",
        columns: [...kolomMaster, ...kolomCuttingHarian],
        rows: sheetCuttingHarian,
        headerColor: "546E7A",
      });
    if (sheetSewingBaru.length)
      sheets.push({
        sheetName: "Sewing",
        columns: [...kolomMaster, ...kolomSewing],
        rows: sheetSewingBaru,
        headerColor: "2E7D32",
        rowStyleFn: styleSewing,
      });
    if (sheetSewingHarian.length)
      sheets.push({
        sheetName: "Sewing Harian",
        columns: [...kolomMaster, ...kolomSewingHarian],
        rows: sheetSewingHarian,
        headerColor: "2E7D32",
      });
    if (sheetSewingLama.length)
      sheets.push({
        sheetName: "Sewing (Format Lama)",
        columns: [...kolomMaster, ...kolomJadwal],
        rows: sheetSewingLama,
        headerColor: "2E7D32",
      });

    if (!sheets.length) {
      toast.warning("Tidak ada data untuk diekspor.");
      return;
    }

    await exportExcel(
      `Detail_PlanningSpk_${filterStart.value}_${filterEnd.value}.xlsx`,
      sheets,
    );
  } catch {
    toast.error("Gagal export detail.");
  } finally {
    isExportingDetail.value = false;
  }
};

const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("id-ID");

const statusBahanClass = (s: string) => {
  if (s === "Ready" || s === "Sudah realisasi") return "sb-ready";
  if (s === "PO") return "sb-po";
  if (s === "MKB belum dibuat") return "sb-none";
  return "sb-warn";
};

const pembuatTampil = (d: {
  PembuatMarker?: string;
  PembuatSumber?: string;
}) =>
  !d.PembuatMarker
    ? "—"
    : d.PembuatSumber === "RENCANA"
      ? `${d.PembuatMarker} (ditunjuk)`
      : d.PembuatMarker;

const statusMarkerClass = (s: string) => {
  if (s === "Done Serah Terima") return "sb-ready";
  if (s === "Selesai Dikerjakan") return "sb-po";
  if (s === "Open") return "sb-none";
  return "sb-warn"; // Sedang Dikerjakan, Pending
};

const fmtDec = (n: number | null | undefined, d = 2) =>
  n == null
    ? "—"
    : Number(n).toLocaleString("id-ID", { maximumFractionDigits: d });

// Format !== "BARU" (termasuk kalau backend belum mengirim Format) = tampilan lama
const sewingBaru = (nomor: string) =>
  detailCache.value[nomor]?.sewing.filter((r) => r.Format === "BARU") ?? [];
const sewingLama = (nomor: string) =>
  detailCache.value[nomor]?.sewing.filter((r) => r.Format !== "BARU") ?? [];

const groupSewing = (rows: DetailRow[]) => {
  const map = new Map<
    string,
    {
      line: string;
      items: DetailRow[];
      totalTarget: number;
      totalActual: number;
      totalTargetWaktu: number;
    }
  >();
  for (const r of rows) {
    const k = r.LineKelompok || "";
    if (!map.has(k))
      map.set(k, {
        line: k,
        items: [],
        totalTarget: 0,
        totalActual: 0,
        totalTargetWaktu: 0,
      });
    const g = map.get(k)!;
    g.items.push(r);
    g.totalTarget += Number(r.Target) || 0;
    g.totalActual += Number(r.ActualOutput) || 0;
    // Target Waktu = SMV x Target (SMV kosong dihitung 0)
    g.totalTargetWaktu +=
      r.Smv != null && r.Smv > 0 ? r.Smv * (Number(r.Target) || 0) : 0;
  }
  const rank = (l: string) =>
    !l ? "0" : l === "LINE EXTERNAL" ? "2" : "1" + l;
  return [...map.values()].sort((a, b) =>
    rank(a.line).localeCompare(rank(b.line)),
  );
};

const sewingGroups = (nomor: string) => groupSewing(sewingBaru(nomor));

// Σ Qty Target tab Cutting untuk satu planning (dari detail yang sudah dimuat)
const cuttingTotalTarget = (nomor: string) =>
  (detailCache.value[nomor]?.cutting ?? []).reduce(
    (s, d) => s + (Number(d.QtyJadwal) || 0),
    0,
  );

// Resume minus = output sudah melebihi waktu produksi line
const isOver = (d: DetailRow) => d.Resume != null && d.Resume < 0;

// Pencapaian (%) = Target Waktu / Waktu Produksi line
const pencapaian = (g: {
  items: DetailRow[];
  totalTargetWaktu: number;
}): number | null => {
  const wp = Number(g.items[0]?.WaktuProduksi) || 0;
  return wp > 0 ? (g.totalTargetWaktu / wp) * 100 : null;
};

// Output menit = SMV x Act. Output (kosong kalau SMV belum ada)
const outputMenit = (d: DetailRow): number | null =>
  d.Smv != null && d.Smv > 0 ? d.Smv * (Number(d.ActualOutput) || 0) : null;

// Output menit untuk satu hari = SMV x qty hari itu (kosong kalau SMV belum ada)
const outputMenitHari = (d: DetailRow, qty: number): number | null =>
  d.Smv != null && d.Smv > 0 ? d.Smv * qty : null;

// Format tanggal YYYY-MM-DD -> DD/MM/YYYY
const fmtTgl = (t: string) => t.split("-").reverse().join("/");

// Baris SPK yang breakdown hariannya sedang dibuka
const bukaHarian = ref<Set<string>>(new Set());
const kunciHarian = (nomor: string, d: DetailRow) =>
  `${nomor}|${d.LineKelompok ?? ""}|${d.NomorSPK}|${d.KeyTanggal}`;
const toggleHarian = (key: string) => {
  const s = new Set(bukaHarian.value);
  if (s.has(key)) s.delete(key);
  else s.add(key);
  bukaHarian.value = s;
};

const simpanKeterangan = async (
  nomor: string,
  divisi: PlanningSpkKeteranganPayload["divisi"],
  d: DetailRow,
  e: Event,
) => {
  const el = e.target as HTMLInputElement;
  const baru = el.value.trim();
  if (baru === (d.Keterangan ?? "")) {
    el.value = baru;
    return;
  }
  try {
    await planningSpkService.updateKeterangan(nomor, {
      divisi,
      spk: d.NomorSPK,
      tanggal: d.KeyTanggal,
      line: d.LineKelompok ?? "",
      keterangan: baru,
    });
    d.Keterangan = baru;
    toast.success("Keterangan disimpan.");
  } catch (err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response
      ?.data?.message;
    toast.error(msg || "Gagal menyimpan keterangan.");
    el.value = d.Keterangan ?? "";
  }
};

// ─── Init ─────────────────────────────────────────────────────────────────────
fetchData();
</script>

<template>
  <BaseBrowse
    ref="browseRef"
    title="Planning SPK PPIC"
    menu-id="56"
    :icon="IconCalendarStats"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    v-model:selected="selected"
    :expanded="expandedRows"
    @update:expanded="handleExpand"
    show-expand
    :can-insert="true"
    :can-edit="true"
    :can-delete="false"
    :can-export="true"
    item-value="Nomor"
    :row-props-fn="rowPropsFn"
    :filter-state="filterState"
    @update:filter-state="onFilterStateRestored"
    @refresh="fetchData"
    @add="handleAdd"
    @edit="handleEdit"
    @export="doExportMaster"
  >
    <!-- ─── Filter ─── -->
    <template #filter-left>
      <div class="date-filter">
        <span class="f-label">Periode Minggu</span>
        <div class="date-with-day">
          <input type="date" v-model="filterStart" class="f-date" />
          <span class="f-day">{{ hariStart }}</span>
        </div>
        <span class="f-sep">sd</span>
        <div class="date-with-day">
          <input type="date" v-model="filterEnd" class="f-date" />
          <span class="f-day">{{ hariEnd }}</span>
        </div>
        <v-btn
          color="primary"
          variant="tonal"
          size="small"
          height="26"
          class="px-2"
          @click="fetchData"
          >Filter</v-btn
        >
      </div>
    </template>

    <!-- ─── Extra actions ─── -->
    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="error"
        :disabled="!selected.length"
        @click="openDeleteDialog"
      >
        <template #prepend><IconTrash :size="15" /></template>
        Hapus
      </v-btn>
      <v-btn
        size="small"
        color="blue-grey-darken-2"
        :disabled="!selected.length"
        @click="openCloseDialog"
      >
        <template #prepend><IconLock :size="14" /></template>Close
      </v-btn>
      <v-btn
        size="small"
        color="teal-darken-2"
        :disabled="!selected.length"
        @click="openOpenDialog"
      >
        <template #prepend><IconLockOpen :size="14" /></template>Open
      </v-btn>
      <v-btn
        size="small"
        color="indigo-darken-2"
        :disabled="!selected.length"
        @click="openPrintDialog"
      >
        <template #prepend><IconPrinter :size="14" /></template>Cetak
      </v-btn>
      <v-btn
        size="small"
        color="green-darken-2"
        :loading="isExportingDetail"
        @click="doExportDetail"
      >
        <template #prepend><IconFileExport :size="14" /></template>Export Detail
      </v-btn>
    </template>

    <!-- ─── Kolom Status ─── -->
    <template #item.Close="{ item }">
      <v-chip
        size="x-small"
        :color="item.Close === 'Y' ? 'grey' : 'success'"
        variant="flat"
        class="font-weight-bold"
      >
        {{ item.Close === "Y" ? "Closed" : "Open" }}
      </v-chip>
    </template>
    <template #item.TglAwal="{ item }">
      {{ formatTanggal(item.TglAwal) }}
    </template>

    <template #item.TglAkhir="{ item }">
      {{ formatTanggal(item.TglAkhir) }}
    </template>

    <!-- ─── Expand: 3 panel divisi ─── -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <!-- Loading -->
        <div v-if="detailLoading.has(item.Nomor)" class="expand-loading">
          <v-progress-circular indeterminate color="primary" size="20" />
          <span>Memuat detail...</span>
        </div>

        <template v-else-if="detailCache[item.Nomor]">
          <v-tabs
            v-model="expandTab[item.Nomor]"
            density="compact"
            class="expand-tabs"
          >
            <v-tab value="cutting" class="expand-tab-item"
              >Cutting
              <v-chip
                v-if="detailCache[item.Nomor].cutting.length"
                size="x-small"
                color="blue-grey"
                variant="flat"
                class="ml-1"
              >
                {{ detailCache[item.Nomor].cutting.length }}
              </v-chip>
            </v-tab>
            <v-tab value="sewing" class="expand-tab-item"
              >Sewing
              <v-chip
                v-if="detailCache[item.Nomor].sewing.length"
                size="x-small"
                color="green"
                variant="flat"
                class="ml-1"
              >
                {{ detailCache[item.Nomor].sewing.length }}
              </v-chip>
            </v-tab>
          </v-tabs>

          <v-tabs-window v-model="expandTab[item.Nomor]">
            <!-- Cutting -->
            <v-tabs-window-item value="cutting">
              <table class="dt">
                <thead>
                  <tr class="thead-cutting">
                    <th rowspan="2">Nomor SPK</th>
                    <th rowspan="2">Nama SPK</th>
                    <th colspan="2" style="text-align: center">WIP Bahan</th>
                    <th rowspan="2">Status Bahan</th>
                    <th rowspan="2">Est. Kedatangan</th>
                    <th rowspan="2">Status Marker</th>
                    <th rowspan="2">Pembuat Marker</th>
                    <th rowspan="2" class="tr">Qty Target</th>
                    <th rowspan="2">Proses Produksi</th>
                    <th rowspan="2" class="tr">Output</th>
                  </tr>
                  <tr class="thead-cutting">
                    <th class="tr">Qty</th>
                    <th>Satuan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-if="detailCache[item.Nomor].cutting.length"
                    class="sum-row-cutting"
                  >
                    <td colspan="11">
                      <div class="grp-bar">
                        <span class="grp-title">Cutting</span>
                        <span class="grp-chip"
                          >Σ Qty Target
                          <b>{{ fmt(cuttingTotalTarget(item.Nomor)) }}</b></span
                        >
                      </div>
                    </td>
                  </tr>
                  <template
                    v-for="(d, i) in detailCache[item.Nomor].cutting"
                    :key="i"
                  >
                    <tr>
                      <td class="mono">{{ d.NomorSPK }}</td>
                      <td>{{ d.NamaSPK || "—" }}</td>
                      <td
                        class="tr"
                        :title="
                          d.WipCatatan ? 'Satuan lain: ' + d.WipCatatan : ''
                        "
                      >
                        {{ d.WipSatuan ? fmt(d.WipBahan) : "—"
                        }}<span v-if="d.WipCatatan">*</span>
                      </td>
                      <td>{{ d.WipSatuan || "—" }}</td>
                      <td :title="d.MkbNomor">
                        <span
                          v-if="d.StatusBahan"
                          class="sb-badge"
                          :class="statusBahanClass(d.StatusBahan)"
                          >{{ d.StatusBahan }}</span
                        >
                        <template v-else>—</template>
                      </td>
                      <td>
                        {{
                          d.EstimasiKedatangan
                            ? fmtTgl(d.EstimasiKedatangan)
                            : "—"
                        }}
                      </td>
                      <td :title="d.MarkerNomor">
                        <span
                          v-if="d.StatusMarker"
                          class="sb-badge"
                          :class="statusMarkerClass(d.StatusMarker)"
                          >{{ d.StatusMarker }}</span
                        >
                        <template v-else>—</template>
                      </td>
                      <td>{{ pembuatTampil(d) }}</td>
                      <td class="tr fw">{{ fmt(d.QtyJadwal) }}</td>
                      <td>{{ d.LineKelompok || "—" }}</td>
                      <td class="tr fw">
                        <span
                          v-if="d.OutputHarian?.length"
                          class="hr-toggle"
                          title="Lihat breakdown per tanggal"
                          @click="toggleHarian(`${item.Nomor}|CUT|${i}`)"
                        >
                          {{
                            bukaHarian.has(`${item.Nomor}|CUT|${i}`) ? "▾" : "▸"
                          }}
                          {{ fmt(d.Output) }}
                        </span>
                        <template v-else>
                          {{ d.Output ? fmt(d.Output) : "—" }}
                        </template>
                      </td>
                    </tr>

                    <!-- Breakdown Output per tanggal -->
                    <tr
                      v-if="bukaHarian.has(`${item.Nomor}|CUT|${i}`)"
                      class="hr-row"
                    >
                      <td colspan="10">
                        <table class="hr-table">
                          <thead>
                            <tr>
                              <th>Tanggal</th>
                              <th class="tr">Output</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr v-for="h in d.OutputHarian" :key="h.tgl">
                              <td>{{ fmtTgl(h.tgl) }}</td>
                              <td class="tr">{{ fmt(h.qty) }}</td>
                            </tr>
                            <tr class="hr-total">
                              <td>Total</td>
                              <td class="tr">{{ fmt(d.Output) }}</td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </template>
                  <tr v-if="!detailCache[item.Nomor].cutting.length">
                    <td colspan="10" class="empty-row">
                      Tidak ada data cutting
                    </td>
                  </tr>
                </tbody>
              </table>
            </v-tabs-window-item>

            <!-- Sewing -->
            <v-tabs-window-item value="sewing">
              <!-- Format baru: per Line, SPK di dalamnya -->
              <table v-if="sewingBaru(item.Nomor).length" class="dt">
                <thead>
                  <tr class="thead-sewing">
                    <th style="width: 28px">No</th>
                    <th>Nomor SPK</th>
                    <th>Nama SPK</th>
                    <th class="tr">SMV (mnt)</th>
                    <th class="tr">Target</th>
                    <th class="tr">Act. Output</th>
                    <th class="tr">Output (mnt)</th>
                    <th class="tr">Resume (mnt)</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  <template
                    v-for="g in sewingGroups(item.Nomor)"
                    :key="g.line || '_blank'"
                  >
                    <tr class="grp-row">
                      <td colspan="9">
                        <div class="grp-bar">
                          <span class="grp-title">{{
                            g.line || "(Tanpa line)"
                          }}</span>
                          <span class="grp-chip"
                            >MP <b>{{ fmtDec(g.items[0].Mp, 0) }}</b></span
                          >
                          <span class="grp-chip"
                            >Hari <b>{{ fmtDec(g.items[0].Hari, 1) }}</b></span
                          >
                          <span class="grp-chip"
                            >Jam <b>{{ fmtDec(g.items[0].Jam, 1) }}</b></span
                          >
                          <span class="grp-chip"
                            >Waktu Prod
                            <b>{{
                              (g.items[0].WaktuProduksi ?? 0) > 0
                                ? fmtDec(g.items[0].WaktuProduksi, 0)
                                : "—"
                            }}</b>
                            mnt</span
                          >
                          <span class="grp-chip"
                            >Target Waktu
                            <b>{{
                              g.totalTargetWaktu > 0
                                ? fmtDec(g.totalTargetWaktu, 0)
                                : "—"
                            }}</b>
                            mnt</span
                          >
                          <span class="grp-chip">
                            Persentase Pencapaian
                            <b>{{
                              pencapaian(g) === null
                                ? "—"
                                : fmtDec(pencapaian(g), 1) + "%"
                            }}</b></span
                          >
                          <span class="grp-chip"
                            >Σ Target <b>{{ fmt(g.totalTarget) }}</b></span
                          >
                          <span class="grp-chip"
                            >Σ Act. Output <b>{{ fmt(g.totalActual) }}</b></span
                          >
                        </div>
                      </td>
                    </tr>
                    <template v-for="(d, n) in g.items" :key="n">
                      <tr>
                        <td class="tc">{{ n + 1 }}</td>
                        <td class="mono">{{ d.NomorSPK }}</td>
                        <td>{{ d.NamaSPK || "—" }}</td>
                        <td
                          class="tr"
                          :class="{ 'smv-manual': d.SmvSumber === 'MANUAL' }"
                          :title="
                            d.SmvSumber === 'PROOF'
                              ? 'Dari Proof Garmen lini Jahit'
                              : 'Input manual'
                          "
                        >
                          <IconLock
                            v-if="d.SmvSumber === 'PROOF'"
                            :size="10"
                            class="smv-lock"
                          />
                          {{ fmtDec(d.Smv, 3) }}
                        </td>
                        <td class="tr fw">{{ fmt(d.Target) }}</td>
                        <td class="tr">
                          <span
                            v-if="d.ActualHarian?.length"
                            class="hr-toggle"
                            title="Lihat breakdown per tanggal"
                            @click="toggleHarian(kunciHarian(item.Nomor, d))"
                          >
                            {{
                              bukaHarian.has(kunciHarian(item.Nomor, d))
                                ? "▾"
                                : "▸"
                            }}
                            {{ fmt(d.ActualOutput) }}
                          </span>
                          <template v-else>{{ fmt(d.ActualOutput) }}</template>
                        </td>
                        <td class="tr">{{ fmtDec(outputMenit(d), 1) }}</td>
                        <td class="tr" :class="{ over: isOver(d) }">
                          {{ fmtDec(d.Resume, 1) }}
                        </td>
                        <td class="ket-cell">
                          <input
                            class="ket-inp"
                            :value="d.Keterangan"
                            :disabled="item.Close === 'Y'"
                            :title="
                              item.Close === 'Y' ? 'Planning sudah Close' : ''
                            "
                            maxlength="200"
                            placeholder="—"
                            @keydown.enter.prevent="
                              ($event.target as HTMLInputElement).blur()
                            "
                            @blur="
                              simpanKeterangan(item.Nomor, 'SEWING', d, $event)
                            "
                          />
                        </td>
                      </tr>

                      <!-- Breakdown Act. Output per tanggal -->
                      <tr
                        v-if="bukaHarian.has(kunciHarian(item.Nomor, d))"
                        class="hr-row"
                      >
                        <td colspan="9">
                          <table class="hr-table">
                            <thead>
                              <tr>
                                <th>Tanggal</th>
                                <th>No. Mutasi</th>
                                <th class="tr">Act. Output</th>
                                <th class="tr">Output (mnt)</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr
                                v-for="h in d.ActualHarian"
                                :key="h.nomor ?? h.tgl"
                              >
                                <td>{{ fmtTgl(h.tgl) }}</td>
                                <td>{{ h.nomor ?? "—" }}</td>
                                <td class="tr">{{ fmt(h.qty) }}</td>
                                <td class="tr">
                                  {{ fmtDec(outputMenitHari(d, h.qty), 1) }}
                                </td>
                              </tr>
                              <tr class="hr-total">
                                <td colspan="2">Total</td>
                                <td class="tr">{{ fmt(d.ActualOutput) }}</td>
                                <td class="tr">
                                  {{ fmtDec(outputMenit(d), 1) }}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    </template>
                  </template>
                </tbody>
              </table>

              <!-- Format lama (planning sebelum rombak tab Sewing) -->
              <table v-if="sewingLama(item.Nomor).length" class="dt">
                <thead>
                  <tr class="thead-sewing">
                    <th>Nomor SPK</th>
                    <th>Nama SPK</th>
                    <th>Tgl Jadwal</th>
                    <th class="tr">WIP</th>
                    <th class="tr">Qty PO</th>
                    <th class="tr">Qty Jadwal</th>
                    <th>Line/Kelompok</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(d, i) in sewingLama(item.Nomor)" :key="i">
                    <td class="mono">{{ d.NomorSPK }}</td>
                    <td>{{ d.NamaSPK || "—" }}</td>
                    <td>{{ formatTanggal(d.TglJadwal) }}</td>
                    <td class="tr">{{ fmt(d.Wip) }}</td>
                    <td class="tr">{{ fmt(d.QtyPo) }}</td>
                    <td class="tr fw">{{ fmt(d.QtyJadwal) }}</td>
                    <td>{{ d.LineKelompok || "—" }}</td>
                    <td class="ket-cell">
                      <input
                        class="ket-inp"
                        :value="d.Keterangan"
                        :disabled="item.Close === 'Y'"
                        :title="
                          item.Close === 'Y' ? 'Planning sudah Close' : ''
                        "
                        maxlength="200"
                        placeholder="—"
                        @keydown.enter.prevent="
                          ($event.target as HTMLInputElement).blur()
                        "
                        @blur="
                          simpanKeterangan(item.Nomor, 'SEWING', d, $event)
                        "
                      />
                    </td>
                  </tr>
                </tbody>
              </table>

              <div
                v-if="!detailCache[item.Nomor].sewing.length"
                class="empty-row"
              >
                Tidak ada data sewing
              </div>
            </v-tabs-window-item>
          </v-tabs-window>
        </template>

        <div v-else class="expand-empty">Tidak ada data detail.</div>
      </div>
    </template>
  </BaseBrowse>

  <!-- ─── Dialog Close ─── -->
  <v-dialog v-model="showCloseDialog" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-blue-grey-darken-2 text-white pa-3 text-subtitle-1"
      >
        Konfirmasi Close Planning
      </v-card-title>
      <v-card-text class="pa-4">
        Yakin ingin menutup planning <b>{{ selectedItem?.Nomor }}</b
        >?
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="showCloseDialog = false">Batal</v-btn>
        <v-spacer />
        <v-btn
          color="blue-grey-darken-2"
          variant="elevated"
          :loading="isActioning"
          @click="confirmClose"
          >Ya, Close</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- ─── Dialog Cetak ─── -->
  <v-dialog v-model="showPrintDialog" max-width="340" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-indigo-darken-2 text-white pa-3 text-subtitle-1">
        Cetak Planning SPK
      </v-card-title>
      <v-card-text class="pa-4">
        <div class="mb-2">
          Planning <b>{{ selectedItem?.Nomor }}</b>
        </div>
        <v-radio-group v-model="printDivisi" hide-details density="compact">
          <v-radio label="Cutting" value="cutting" />
          <v-radio label="Sewing" value="sewing" />
        </v-radio-group>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="showPrintDialog = false">Batal</v-btn>
        <v-spacer />
        <v-btn color="indigo-darken-2" variant="elevated" @click="doPrint">
          Cetak
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- ─── Dialog Open ─── -->
  <v-dialog v-model="showOpenDialog" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-teal-darken-2 text-white pa-3 text-subtitle-1">
        Konfirmasi Buka Planning
      </v-card-title>
      <v-card-text class="pa-4">
        Yakin ingin membuka planning <b>{{ selectedItem?.Nomor }}</b
        >?
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="showOpenDialog = false">Batal</v-btn>
        <v-spacer />
        <v-btn
          color="teal-darken-2"
          variant="elevated"
          :loading="isActioning"
          @click="confirmOpen"
          >Ya, Buka</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- ─── Dialog Delete ─── -->
  <v-dialog v-model="showDeleteDialog" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-error text-white pa-3 text-subtitle-1">
        Konfirmasi Hapus
      </v-card-title>
      <v-card-text class="pa-4">
        Yakin ingin menghapus planning <b>{{ selectedItem?.Nomor }}</b
        >? Data tidak bisa dipulihkan.
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="showDeleteDialog = false">Batal</v-btn>
        <v-spacer />
        <v-btn
          color="error"
          variant="elevated"
          :loading="isActioning"
          @click="confirmDelete"
          >Ya, Hapus</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* ─── Filter ─── */
.date-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 4px 10px;
}
.f-label {
  font-size: 11px;
  font-weight: 600;
  color: #424242;
  white-space: nowrap;
}
.f-date {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 4px;
  font-size: 11px;
  outline: none;
  background: white;
}
.f-date:focus {
  border-color: #1976d2;
}
.f-sep {
  font-size: 11px;
  color: #757575;
}
.date-with-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.f-day {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  line-height: 1;
}

/* ─── Expand ─── */
.expand-wrap {
  padding: 6px 6px 6px 48px;
  background: #eceff1;
  min-width: 0;
}
.expand-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  font-size: 12px;
  color: #555;
}
.expand-empty {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 12px;
  font-size: 11px;
}

/* ─── Tabs dalam expand ─── */
.expand-tabs {
  border-bottom: 1px solid #cfd8dc;
  background: white;
}
.expand-tab-item {
  font-size: 11px !important;
  text-transform: none !important;
  min-width: 100px !important;
  padding: 0 12px !important;
}

/* ─── Detail table ─── */
.dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  background: white;
}
.dt thead th {
  padding: 4px 8px;
  font-weight: 700;
  font-size: 10px;
  text-align: left;
  white-space: nowrap;
  position: sticky;
  top: 0;
}
.thead-cutting th {
  background: #546e7a;
  color: white;
}
.thead-sewing th {
  background: #2e7d32;
  color: white;
}
.dt tbody td {
  padding: 3px 8px;
  border-bottom: 1px solid #eee;
  white-space: nowrap;
}
.dt td.mono {
  font-family: monospace;
}
.dt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
.dt tbody tr:hover td {
  background: #e8f5e9 !important;
}

.tr {
  text-align: right !important;
}
.fw {
  font-weight: bold;
}
.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 10px;
  font-size: 11px;
}

/* Blok Line di tab Sewing (format baru) */
.dt tbody tr.grp-row td,
.dt tbody tr.grp-row:hover td {
  background: #c8e6c9 !important;
  padding: 0;
  border-bottom: 1px solid #81c784;
}
.grp-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 26px;
  padding: 0 8px;
  font-size: 11px;
}
.grp-title {
  font-size: 12px;
  font-weight: 800;
  color: #1b5e20;
  min-width: 70px;
}
.grp-chip {
  color: #2e7d32;
}
.grp-chip b {
  color: #1b5e20;
  margin-left: 2px;
}
/* Baris ringkasan di tab Cutting (versi biru-abu dari blok Line Sewing) */
.dt tbody tr.sum-row-cutting td,
.dt tbody tr.sum-row-cutting:hover td {
  background: #cfd8dc !important;
  padding: 0;
  border-bottom: 1px solid #90a4ae;
}
.sum-row-cutting .grp-title,
.sum-row-cutting .grp-chip b {
  color: #263238;
}
.sum-row-cutting .grp-chip {
  color: #455a64;
}
.smv-lock {
  color: #2e7d32;
  vertical-align: -1px;
  margin-right: 2px;
}
.smv-manual {
  background: #fff3e0 !important;
}
.dt td.over {
  color: #c62828;
  font-weight: 700;
  background: #ffebee !important;
}
.hr-toggle {
  cursor: pointer;
  user-select: none;
  color: #1565c0;
  font-weight: 600;
}
.dt tbody tr.hr-row td,
.dt tbody tr.hr-row:hover td {
  background: #f1f8e9 !important;
  padding: 4px 8px 6px 60px;
}
.hr-table {
  border-collapse: collapse;
  font-size: 11px;
  min-width: 360px;
}
.hr-table th {
  position: static;
  background: #c5e1a5;
  color: #33691e;
  border: 1px solid #aed581;
  padding: 2px 8px;
}
.hr-table td {
  border: 1px solid #c5e1a5;
  padding: 2px 8px;
  background: transparent !important;
}
.hr-table td:first-child {
  text-align: left;
}
.hr-table tr.hr-total td {
  font-weight: 700;
  background: #dcedc8 !important;
}
.tc {
  text-align: center;
}

.dt td.ket-cell {
  padding: 1px 4px;
}
.ket-inp {
  width: 100%;
  min-width: 180px;
  height: 22px;
  padding: 0 4px;
  font-size: 11px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 3px;
  outline: none;
}
.ket-inp:hover:not(:disabled) {
  background: white;
  border-color: #bdbdbd;
}
.ket-inp:focus {
  background: #fffde7;
  border-color: #1976d2;
}
.ket-inp:disabled {
  color: inherit;
  cursor: default;
}

.sb-badge {
  display: inline-block;
  padding: 0 6px;
  border-radius: 8px;
  font-size: 10px;
  line-height: 15px;
  white-space: nowrap;
}
.sb-ready {
  background: #e8f5e9;
  color: #2e7d32;
}
.sb-po {
  background: #e3f2fd;
  color: #1565c0;
}
.sb-warn {
  background: #fff3e0;
  color: #e65100;
}
.sb-none {
  background: #fdecea;
  color: #c62828;
}

/* Override Vuetify tabs di dalam expand */
:deep(.v-tabs-window) {
  background: white;
}
:deep(.v-tabs-window-item) {
  padding: 0;
}
</style>
