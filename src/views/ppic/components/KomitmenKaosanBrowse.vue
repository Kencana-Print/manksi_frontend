<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import TanggalInput from "@/components/TanggalInput.vue";
import KaosanTanggalDialog from "./KaosanTanggalDialog.vue";
import KaosanKonselingDialog from "./KaosanKonselingDialog.vue";
import {
  penjadwalanPpicService,
  type KaosanTab,
  type KaosanSub,
  type KaosanRow,
  type KaosanItemDc,
  type KaosanPareto,
  type KaosanCounts,
  type KaosanStatus,
  type KaosanProgres,
  type KaosanTanggalResult,
  type KaosanPlanningGroup,
} from "@/services/ppic/penjadwalanPpicService";
import {
  IconCalendarWeek,
  IconArrowLeft,
  IconFileExport,
  IconLock,
  IconX,
} from "@tabler/icons-vue";
import { formatTanggalSingkat as formatTanggal } from "@/utils/dateFormat";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";

interface KaosanRowView extends KaosanRow {
  Warna: string;
  BahanKain: string;
  KnsTglMasuk: string | null;
  KnsQtyJadi: number | null;
  KnsUmurSo: number | null;
  KnsUmur: number | null;
  KnsStatus: string;
  KnsTglClose: string | null;
  KnsCatatan: number;
  KnsAlasan: string;
}
interface KaosanPlanningGroupView extends Omit<KaosanPlanningGroup, "Items"> {
  Periode: string;
  Items: KaosanRowView[];
}
interface KolomHeader {
  title: string;
  key: string;
  width?: string;
  align?: "start" | "center" | "end";
}
interface RowCtx {
  item: KaosanRowView | { raw: KaosanRowView };
}
interface GroupRowCtx {
  item: KaosanPlanningGroupView | { raw: KaosanPlanningGroupView };
}

const emit = defineEmits<{ (e: "kembali"): void }>();
const toast = useToast();

const SUB_TAB: { key: KaosanSub; label: string }[] = [
  { key: "SEMUA", label: "Semua" },
  { key: "BELUM_PLANNING", label: "Belum Planning" },
  { key: "PERLU_RESCHEDULE", label: "Perlu Reschedule" },
  { key: "MONITORING_PLANNING", label: "Monitoring Planning" },
  { key: "MONITORING_KONSELING", label: "Monitoring Konseling" },
  { key: "SELESAI", label: "Selesai" },
  { key: "SO_LAMA", label: "SO Lama" },
];
const SUB_BERPERIODE: KaosanSub[] = [
  "SEMUA",
  "BELUM_PLANNING",
  "PERLU_RESCHEDULE",
  "MONITORING_PLANNING",
  "SELESAI",
];
const COUNT_KOSONG: KaosanCounts = {
  SEMUA: 0,
  BELUM_PLANNING: 0,
  PERLU_RESCHEDULE: 0,
  MONITORING_PLANNING: 0,
  MONITORING_KONSELING: 0,
  SELESAI: 0,
  SO_LAMA: 0,
};
const STATUS_LABEL: Record<KaosanStatus, string> = {
  SELESAI: "Selesai",
  BELUM_PLANNING: "Belum Planning",
  BERJALAN: "Berjalan",
  PERLU_RESCHEDULE: "Perlu Reschedule",
  KONSELING: "Konseling",
  SO_LAMA: "SO Lama",
  DI_RESCHEDULE: "Di-Reschedule",
};
const STATUS_WARNA: Record<KaosanStatus, string> = {
  SELESAI: "success",
  BELUM_PLANNING: "grey",
  BERJALAN: "info",
  PERLU_RESCHEDULE: "warning",
  KONSELING: "error",
  SO_LAMA: "blue-grey",
  DI_RESCHEDULE: "deep-purple",
};
const PROGRES_LABEL: Record<KaosanProgres, string> = {
  BELUM_MULAI: "Belum Mulai",
  SEBAGIAN: "Sebagian",
  SELESAI: "Selesai",
};
const PROGRES_WARNA: Record<KaosanProgres, string> = {
  BELUM_MULAI: "grey",
  SEBAGIAN: "orange",
  SELESAI: "success",
};
const KNS_WARNA: Record<string, string> = {
  OPEN: "error",
  CLOSE: "grey",
  SELESAI: "success",
};
const MAKS_ALASAN_CLOSE = 500;

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = new Date();

const tab = ref<KaosanTab>("RETAIL");
const sub = ref<KaosanSub>("SEMUA");
const startDate = ref(
  toLocalDate(new Date(now.getFullYear(), now.getMonth(), 1)),
);
const endDate = ref(
  toLocalDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
);
const cari = ref("");

const rows = ref<KaosanRowView[]>([]);
const groups = ref<KaosanPlanningGroupView[]>([]);
const totalGroups = ref(0);
const planningPage = ref(1);
const planningLimit = ref(10);
const expandedGroups = ref<KaosanPlanningGroupView[]>([]);
const counts = ref<KaosanCounts>({ ...COUNT_KOSONG });
const pareto = ref<KaosanPareto[]>([]);
const hari = ref("");
const isLoading = ref(false);
const selected = ref<(KaosanRowView | KaosanPlanningGroupView)[]>([]);

const dialogTanggal = ref(false);
const dialogMode = ref<"PLANNING" | "RESCHEDULE">("PLANNING");
const dialogRow = ref<KaosanRow | null>(null);

const dialogCloseSpk = ref(false);
const rowCloseSpk = ref<KaosanRowView | null>(null);
const closeAlasan = ref("");
const isClosingSpk = ref(false);

const isMonPlanning = computed(() => sub.value === "MONITORING_PLANNING");
const periodeBerlaku = computed(() => SUB_BERPERIODE.includes(sub.value));
const browseStorageId = computed(() =>
  isMonPlanning.value ? "176_kaosan_planning" : "176_kaosan",
);

const fmt = (n: number | string | null | undefined) =>
  (Number(n) || 0).toLocaleString("id-ID");
const fmtPersen = (n: number | null | undefined) =>
  `${(Number(n) || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const fmtTgl = (v: string | null | undefined) => (v ? formatTanggal(v) : "-");
const fmtMinggu = (a?: string, b?: string) =>
  a ? `${formatTanggal(a)} – ${formatTanggal(b ?? a)}` : "-";
const warnaPersen = (p: number) =>
  p >= 100 ? "success" : p >= 70 ? "warning" : p > 0 ? "info" : "grey";
// Kapasitas terpakai: merah bila > 100%, kuning bila > 90% (seperti Garmen)
const warnaKapasitas = (p: number) =>
  p > 100 ? "error" : p > 90 ? "warning" : "success";
const formatAlasanKonseling = (v?: string | null) => {
  if (!v) return "";
  if (v === "RESCHEDULE_LEWAT") return "Reschedule Lewat";
  return v.replace(/_/g, " ");
};

const ringkas = (items: KaosanItemDc[] | undefined, f: "warna" | "bahan") =>
  [...new Set((items ?? []).map((i) => i[f]).filter(Boolean))].join(", ");

const toView = (r: KaosanRow): KaosanRowView => ({
  ...r,
  Warna: ringkas(r.ItemDc, "warna"),
  BahanKain: ringkas(r.ItemDc, "bahan"),
  KnsTglMasuk: r.Konseling?.TglMasuk ?? null,
  KnsQtyJadi: r.Konseling?.QtyJadiMasuk ?? null,
  KnsUmurSo: r.Konseling?.UmurSoMasuk ?? null,
  KnsUmur: r.Konseling?.UmurKonseling ?? null,
  KnsStatus: r.Konseling?.Status ?? "",
  KnsTglClose: r.Konseling?.TglClose ?? null,
  KnsCatatan: r.Konseling?.JumlahCatatan ?? 0,
  KnsAlasan: formatAlasanKonseling(r.AlasanKonseling),
});

const toGroupView = (g: KaosanPlanningGroup): KaosanPlanningGroupView => ({
  ...g,
  Periode: fmtMinggu(g.PjwTgl1, g.PjwTgl2),
  Items: (g.Items ?? []).map(toView),
});

const cocokCariRow = (r: KaosanRowView, q: string) =>
  [
    r.Nomor,
    r.Nama,
    r.SpkRef ?? "",
    r.Warna,
    r.BahanKain,
    r.AsalStoreKode ?? "",
    r.AsalStoreNama ?? "",
  ].some((v) => v.toLowerCase().includes(q));

const filterGroups = (list: KaosanPlanningGroupView[], rawQ: string) => {
  const q = rawQ.trim().toLowerCase();
  if (!q) return list;
  const out: KaosanPlanningGroupView[] = [];
  for (const g of list) {
    const headerMatch = [g.PjwNomor, g.PjwTgl1, g.PjwTgl2].some((v) =>
      (v ?? "").toLowerCase().includes(q),
    );
    if (headerMatch) {
      out.push(g);
      continue;
    }
    const matchedItems = g.Items.filter((r) => cocokCariRow(r, q));
    if (matchedItems.length) {
      out.push({ ...g, Items: matchedItems });
    }
  }
  return out;
};

const tampil = computed(() => {
  const q = cari.value.trim().toLowerCase();
  if (!q) return rows.value;
  return rows.value.filter((r) => cocokCariRow(r, q));
});

const tampilGroups = computed(() => filterGroups(groups.value, cari.value));

const planningHeaders: KolomHeader[] = [
  { title: "NOMOR", key: "PjwNomor", width: "190px" },
  { title: "PERIODE", key: "Periode", width: "160px", align: "center" },
  { title: "JML ITEM", key: "JumlahItem", width: "75px", align: "center" },
  { title: "BERJALAN", key: "JumlahBerjalan", width: "80px", align: "center" },
  {
    title: "PERLU RESCHEDULE",
    key: "JumlahPerluReschedule",
    width: "125px",
    align: "center",
  },
  { title: "SELESAI", key: "JumlahSelesai", width: "75px", align: "center" },
  {
    title: "DI-RESCH.",
    key: "JumlahDiReschedule",
    width: "85px",
    align: "center",
  },
  { title: "TOTAL PESAN", key: "TotalPesan", width: "95px", align: "end" },
  { title: "TARGET MINGGU", key: "TotalRencana", width: "110px", align: "end" },
  {
    title: "JADI AWAL",
    key: "TotalQtyJadiAwal",
    width: "90px",
    align: "end",
  },
  {
    title: "SELESAI MINGGU",
    key: "TotalSelesaiMinggu",
    width: "115px",
    align: "end",
  },
  { title: "TOTAL JADI", key: "TotalQtyJadi", width: "90px", align: "end" },
  { title: "TOTAL SISA", key: "TotalSisa", width: "90px", align: "end" },
  { title: "CAPAIAN", key: "PersenCapaian", width: "95px", align: "center" },
  {
    title: "KAPASITAS (MNT)",
    key: "KapasitasMenit",
    width: "125px",
    align: "end",
  },
  { title: "BEBAN (MNT)", key: "BebanMenit", width: "110px", align: "end" },
  {
    title: "% KAPASITAS",
    key: "KapasitasPersen",
    width: "105px",
    align: "center",
  },
];

const headers = computed<KolomHeader[]>(() => {
  const isDc = tab.value === "DC";
  const lama = sub.value === "SO_LAMA";
  const selesai = sub.value === "SELESAI";
  const h: KolomHeader[] = [
    { title: "NOMOR", key: "Nomor", width: "150px" },
    { title: "AKSI", key: "Aksi", width: "210px", align: "center" },
    { title: "NAMA", key: "Nama", width: "220px" },
  ];
  if (isDc) {
    h.push(
      { title: "WARNA", key: "Warna", width: "120px" },
      { title: "BAHAN KAIN", key: "BahanKain", width: "130px" },
    );
  } else {
    h.push({ title: "ASAL STORE", key: "AsalStoreNama", width: "150px" });
  }
  if (!lama) {
    h.push({
      title: "MINGGU",
      key: "PjwTgl1",
      width: "130px",
      align: "center",
    });
  }
  h.push({ title: "TGL SO", key: "Tanggal", width: "90px", align: "center" });
  if (lama) {
    h.push({ title: "TGL SPK", key: "TglSpk", width: "90px", align: "center" });
  }
  h.push({
    title: "DATELINE",
    key: "Dateline",
    width: "90px",
    align: "center",
  });
  if (selesai) {
    h.push({
      title: "TGL CLOSED",
      key: "TglClosedSpk",
      width: "95px",
      align: "center",
    });
  }
  if (!lama) {
    h.push(
      {
        title: "TGL PLANNING",
        key: "TglPlanning",
        width: "100px",
        align: "center",
      },
      {
        title: "TGL RESCHEDULE",
        key: "TglReschedule",
        width: "110px",
        align: "center",
      },
    );
  }
  h.push(
    { title: "QTY PESAN", key: "QtyPesan", width: "80px", align: "end" },
    { title: "QTY JADI", key: "QtyJadi", width: "80px", align: "end" },
    { title: "SISA", key: "SisaKurang", width: "70px", align: "end" },
  );
  if (!lama) {
    h.push({ title: "RENCANA", key: "Rencana", width: "80px", align: "end" });
  }
  if (isDc) {
    h.push(
      {
        title: "STOK RIIL DC",
        key: "StokRiilDc",
        width: "120px",
        align: "end",
      },
      { title: "PARETO", key: "Pareto", width: "70px", align: "center" },
    );
  }
  h.push(
    {
      title: "STATUS BAHAN",
      key: "StatusBahan",
      width: "130px",
      align: "center",
    },
    { title: "PROGRES", key: "StatusProgres", width: "90px", align: "center" },
    { title: "STATUS", key: "Status", width: "120px", align: "center" },
  );
  if (sub.value === "MONITORING_KONSELING") {
    h.push(
      {
        title: "MASUK KONSELING",
        key: "KnsTglMasuk",
        width: "110px",
        align: "center",
      },
      {
        title: "QTY JADI SAAT MASUK",
        key: "KnsQtyJadi",
        width: "110px",
        align: "end",
      },
      {
        title: "UMUR SO SAAT MASUK",
        key: "KnsUmurSo",
        width: "110px",
        align: "end",
      },
      { title: "UMUR KONSELING", key: "KnsUmur", width: "100px", align: "end" },
      {
        title: "STATUS KONSELING",
        key: "KnsStatus",
        width: "110px",
        align: "center",
      },
      {
        title: "ALASAN KONSELING",
        key: "KnsAlasan",
        width: "130px",
        align: "center",
      },
      {
        title: "TGL CLOSE",
        key: "KnsTglClose",
        width: "90px",
        align: "center",
      },
      { title: "CATATAN", key: "KnsCatatan", width: "70px", align: "center" },
    );
  }
  return h;
});

let reqSeq = 0;
const fetchData = async () => {
  const seq = ++reqSeq;
  const monPlanning = isMonPlanning.value;
  const expandedKeys = new Set(expandedGroups.value.map((g) => g.PjwNomor));
  isLoading.value = true;
  selected.value = [];
  try {
    const res = await penjadwalanPpicService.getKaosanBrowse({
      tab: tab.value,
      sub: sub.value,
      startDate: startDate.value,
      endDate: endDate.value,
      ...(monPlanning
        ? { page: planningPage.value, limit: planningLimit.value }
        : {}),
    });
    if (seq !== reqSeq) return;
    const d = res.data.data;
    hari.value = d.Hari;
    counts.value = d.Counts;
    pareto.value = d.Pareto;
    rows.value = d.Rows.map(toView);
    if (monPlanning) {
      const nextGroups = (d.Groups ?? []).map(toGroupView);
      groups.value = nextGroups;
      totalGroups.value = d.TotalGroups ?? nextGroups.length;
      expandedGroups.value = expandedKeys.size
        ? nextGroups.filter((g) => expandedKeys.has(g.PjwNomor))
        : [];
    } else {
      groups.value = [];
      totalGroups.value = 0;
      expandedGroups.value = [];
    }
  } catch (e) {
    if (seq !== reqSeq) return;
    rows.value = [];
    groups.value = [];
    totalGroups.value = 0;
    expandedGroups.value = [];
    const msg = (e as { response?: { data?: { message?: string } } }).response
      ?.data?.message;
    toast.error(msg || "Gagal memuat data Komitmen Kirim Kaosan");
  } finally {
    if (seq === reqSeq) isLoading.value = false;
  }
};

let timer: ReturnType<typeof setTimeout> | null = null;
const scheduleFetch = (delay = 0) => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(fetchData, delay);
};

watch([tab, sub, startDate, endDate], () => {
  planningPage.value = 1;
  expandedGroups.value = [];
  scheduleFetch(300);
});

const onPlanningPageChange = (p: number) => {
  if (p === planningPage.value) return;
  planningPage.value = p;
  expandedGroups.value = [];
  scheduleFetch(0);
};

const onPlanningLimitChange = (l: number) => {
  planningLimit.value = l;
  planningPage.value = 1;
  expandedGroups.value = [];
  scheduleFetch(0);
};

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  reqSeq++;
});

const rowPropsFn = (data: RowCtx) => {
  const r = "raw" in data.item ? data.item.raw : data.item;
  if (r.Status === "KONSELING") return { class: "row-konseling" };
  if (r.Pareto) return { class: "row-pareto" };
  if (r.Closed) return { class: "text-grey-darken-1" };
  if (r.Status === "DI_RESCHEDULE") return { class: "row-di-reschedule" };
  return {};
};

const detailRowClass = (r: KaosanRowView) => {
  if (r.Status === "KONSELING") return "row-konseling";
  if (r.Pareto) return "row-pareto";
  if (r.Closed) return "text-grey-darken-1";
  if (r.Status === "DI_RESCHEDULE") return "row-di-reschedule";
  return "";
};

const warnaStatusBahan = (s: string): string => {
  if (s === "Ready" || s === "Sudah realisasi") return "success";
  if (s === "PO") return "info";
  if (s === "MKB belum dibuat") return "error";
  if (s === "Non Bahan") return "grey";
  return "warning"; // Diminta, Realisasi sebagian, kondisi MKB lain
};

const titleStatusBahan = (r: KaosanRowView): string =>
  r.EstimasiKedatangan
    ? `Estimasi kedatangan: ${fmtTgl(r.EstimasiKedatangan)}`
    : "";

const planningRowPropsFn = (data: GroupRowCtx) => {
  const g = "raw" in data.item ? data.item.raw : data.item;
  if (g.JumlahPerluReschedule > 0) return { class: "row-reschedule" };
  return {};
};

const bisaUbah = (r: KaosanRow) =>
  !r.Closed &&
  !r.IsRescheduleKeluar &&
  r.Status !== "DI_RESCHEDULE" &&
  r.Status !== "SELESAI" &&
  r.Status !== "KONSELING" &&
  !r.AdaKonseling;
const bisaReschedule = (r: KaosanRow) =>
  bisaUbah(r) &&
  !r.Lama &&
  !!r.TglPlanning &&
  (r.Status === "BERJALAN" || r.Status === "PERLU_RESCHEDULE");

const bukaDialog = (r: KaosanRow, mode: "PLANNING" | "RESCHEDULE") => {
  dialogRow.value = r;
  dialogMode.value = mode;
  dialogTanggal.value = true;
};

const setelahSimpan = (res: KaosanTanggalResult) => {
  const judul = dialogMode.value === "PLANNING" ? "Planning" : "Reschedule";
  const ket = res.baru
    ? " Baris dibuat di header minggu tujuan."
    : res.moved
      ? " Baris dipindah ke header minggu tujuan."
      : "";
  toast.success(`${judul} tersimpan.${ket}`);
  fetchData();
};

const bukaCloseSpk = (r: KaosanRowView) => {
  rowCloseSpk.value = r;
  closeAlasan.value = "";
  dialogCloseSpk.value = true;
};

const konfirmasiCloseSpk = async () => {
  if (!rowCloseSpk.value || closeAlasan.value.length > MAKS_ALASAN_CLOSE)
    return;
  isClosingSpk.value = true;
  try {
    await penjadwalanPpicService.closeKaosanSpkLama({
      nomor: rowCloseSpk.value.Nomor,
      alasan: closeAlasan.value.trim() || undefined,
    });
    toast.success(`SPK ${rowCloseSpk.value.Nomor} berhasil di-close.`);
    dialogCloseSpk.value = false;
    fetchData();
  } catch (e) {
    const msg = (e as { response?: { data?: { message?: string } } }).response
      ?.data?.message;
    toast.error(msg || "Gagal meng-close SPK lama.");
  } finally {
    isClosingSpk.value = false;
  }
};

const dialogCatatan = ref(false);
const rowCatatan = ref<KaosanRowView | null>(null);
const bukaCatatan = (r: KaosanRowView) => {
  rowCatatan.value = r;
  dialogCatatan.value = true;
};

// ── Export Excel ──
const isExporting = ref(false);

const KOLOM_TANGGAL = new Set([
  "Tanggal",
  "TglSpk",
  "Dateline",
  "TglClosedSpk",
  "TglPlanning",
  "TglReschedule",
  "KnsTglMasuk",
  "KnsTglClose",
]);
const KOLOM_ANGKA = new Set([
  "QtyPesan",
  "QtyJadiAwal",
  "QtyJadi",
  "SisaKurang",
  "Rencana",
  "QtySelesaiMinggu",
  "PersenCapaian",
  "HeaderPersenCapaian",
  "StokRiilDc",
  "KnsQtyJadi",
  "KnsUmurSo",
  "KnsUmur",
  "KnsCatatan",
]);
const KOLOM_HARI = new Set(["KnsUmurSo", "KnsUmur"]);

const nilaiExport = (r: KaosanRowView, key: string): string | number => {
  if (key === "Sumber") return r.Sumber;
  if (key === "PjwTgl1")
    return r.PjwTgl1 ? fmtMinggu(r.PjwTgl1, r.PjwTgl2) : "";
  if (key === "Pareto") return r.Pareto ? "PARETO" : "";
  if (key === "StatusProgres") return PROGRES_LABEL[r.StatusProgres];
  if (key === "Status") return STATUS_LABEL[r.Status];
  if (key === "KnsAlasan") return r.KnsAlasan;
  if (key === "AsalStoreNama") return r.AsalStoreNama || r.AsalStoreKode || "";
  if (key === "PindahKe")
    return r.IsRescheduleKeluar && r.PjwTgl1Tujuan
      ? `${r.HeaderTujuan ? r.HeaderTujuan + " | " : ""}${fmtMinggu(r.PjwTgl1Tujuan, r.PjwTgl2Tujuan ?? undefined)}`
      : "";
  const v: unknown = r[key as keyof KaosanRowView];
  if (KOLOM_TANGGAL.has(key))
    return typeof v === "string" && v ? formatTanggal(v) : "";
  if (KOLOM_ANGKA.has(key))
    return v === null || v === undefined || v === "" ? "" : Number(v) || 0;
  return v === null || v === undefined ? "" : String(v);
};

const kolomExport = computed<ExcelColumn[]>(() => {
  const cols: ExcelColumn[] = [];
  for (const h of headers.value) {
    if (h.key.toLowerCase() === "aksi") continue;
    const lebar = parseInt(h.width ?? "", 10);
    const kol: ExcelColumn = {
      header: KOLOM_HARI.has(h.key) ? `${h.title} (HARI)` : h.title,
      key: h.key,
      width: lebar ? Math.max(10, Math.round(lebar / 7)) : 14,
    };
    if (h.align === "center") kol.align = "center";
    if (h.align === "end") kol.align = "right";
    if (KOLOM_ANGKA.has(h.key)) kol.numFmt = "#,##0";
    cols.push(kol);
    if (h.key === "Nomor")
      cols.push({ header: "SUMBER", key: "Sumber", width: 9, align: "center" });
  }
  return cols;
});

const kolomExportPlanning = computed<ExcelColumn[]>(() => {
  const isDc = tab.value === "DC";
  const cols: ExcelColumn[] = [
    { header: "HEADER MINGGU", key: "HeaderNomor", width: 24 },
    {
      header: "PERIODE",
      key: "HeaderPeriode",
      width: 24,
      align: "center",
    },
    {
      header: "CAPAIAN MINGGU (%)",
      key: "HeaderPersenCapaian",
      width: 16,
      align: "right",
      numFmt: "0.0",
    },
    {
      header: "KAPASITAS MINGGU (MNT)",
      key: "HeaderKapasitasMenit",
      width: 20,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "BEBAN MINGGU (MNT)",
      key: "HeaderBebanMenit",
      width: 18,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "KAPASITAS TERPAKAI (%)",
      key: "HeaderKapasitasPersen",
      width: 20,
      align: "right",
      numFmt: "0.0",
    },
    { header: "NOMOR", key: "Nomor", width: 22 },
    { header: "SUMBER", key: "Sumber", width: 9, align: "center" },
    { header: "NAMA", key: "Nama", width: 30 },
  ];
  if (isDc) {
    cols.push(
      { header: "WARNA", key: "Warna", width: 16 },
      { header: "BAHAN KAIN", key: "BahanKain", width: 18 },
    );
  }
  if (!isDc) {
    cols.push({ header: "ASAL STORE", key: "AsalStoreNama", width: 22 });
  }
  cols.push(
    { header: "TGL SO", key: "Tanggal", width: 13, align: "center" },
    { header: "DATELINE", key: "Dateline", width: 13, align: "center" },
    { header: "TGL PLANNING", key: "TglPlanning", width: 14, align: "center" },
    {
      header: "TGL RESCHEDULE",
      key: "TglReschedule",
      width: 15,
      align: "center",
    },
    {
      header: "QTY PESAN",
      key: "QtyPesan",
      width: 12,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "QTY JADI AWAL",
      key: "QtyJadiAwal",
      width: 13,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "QTY JADI",
      key: "QtyJadi",
      width: 12,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "SISA",
      key: "SisaKurang",
      width: 10,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "RENCANA",
      key: "Rencana",
      width: 12,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "SELESAI MINGGU",
      key: "QtySelesaiMinggu",
      width: 14,
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "CAPAIAN (%)",
      key: "PersenCapaian",
      width: 12,
      align: "right",
      numFmt: "0.0",
    },
  );
  if (isDc) {
    cols.push(
      {
        header: "STOK RIIL DC",
        key: "StokRiilDc",
        width: 14,
        align: "right",
        numFmt: "#,##0",
      },
      { header: "PARETO", key: "Pareto", width: 10, align: "center" },
    );
  }
  cols.push(
    { header: "STATUS BAHAN", key: "StatusBahan", width: 18, align: "center" },
    { header: "PROGRES", key: "StatusProgres", width: 13, align: "center" },
    { header: "STATUS", key: "Status", width: 16, align: "center" },
    { header: "PINDAH KE", key: "PindahKe", width: 24, align: "center" },
    { header: "ALASAN RESCHEDULE", key: "AlasanReschedule", width: 26 },
  );
  return cols;
});

const onExport = async () => {
  isExporting.value = true;
  try {
    const label = SUB_TAB.find((s) => s.key === sub.value)?.label ?? sub.value;
    const namaFile = `Komitmen_Kirim_Kaosan_${tab.value}_${sub.value}_${hari.value || toLocalDate(now)}.xlsx`;

    if (isMonPlanning.value) {
      let sumberGroups = groups.value;
      if (totalGroups.value > groups.value.length) {
        const resAll = await penjadwalanPpicService.getKaosanBrowse({
          tab: tab.value,
          sub: sub.value,
          startDate: startDate.value,
          endDate: endDate.value,
        });
        sumberGroups = (resAll.data.data.Groups ?? []).map(toGroupView);
      }
      const filtered = filterGroups(sumberGroups, cari.value);
      if (!filtered.length) {
        toast.warning("Tidak ada data untuk diekspor.");
        return;
      }
      const kolom = kolomExportPlanning.value;
      const exportRows: Record<string, string | number>[] = [];
      for (const g of filtered) {
        for (const r of g.Items) {
          const o: Record<string, string | number> = {};
          for (const k of kolom) {
            if (k.key === "HeaderNomor") o[k.key] = g.PjwNomor;
            else if (k.key === "HeaderPeriode") o[k.key] = g.Periode;
            else if (k.key === "HeaderPersenCapaian")
              o[k.key] = Number(g.PersenCapaian) || 0;
            else if (k.key === "HeaderKapasitasMenit")
              o[k.key] = g.KapasitasMenit ?? "";
            else if (k.key === "HeaderBebanMenit")
              o[k.key] = Math.round(Number(g.BebanMenit) || 0);
            else if (k.key === "HeaderKapasitasPersen")
              o[k.key] = g.KapasitasPersen ?? "";
            else o[k.key] = nilaiExport(r, k.key);
          }
          exportRows.push(o);
        }
      }
      await exportExcelSingle(
        namaFile,
        `${tab.value} - ${label}`,
        kolom,
        exportRows,
      );
      toast.success("Berhasil export Komitmen Kirim Kaosan.");
      return;
    }

    const data = tampil.value;
    if (!data.length) {
      toast.warning("Tidak ada data untuk diekspor.");
      return;
    }
    const kolom = kolomExport.value;
    const exportRows = data.map((r) => {
      const o: Record<string, string | number> = {};
      for (const k of kolom) o[k.key] = nilaiExport(r, k.key);
      return o;
    });
    await exportExcelSingle(
      namaFile,
      `${tab.value} - ${label}`,
      kolom,
      exportRows,
    );
    toast.success("Berhasil export Komitmen Kirim Kaosan.");
  } catch (e) {
    console.error(e);
    toast.error("Gagal export.");
  } finally {
    isExporting.value = false;
  }
};

fetchData();
</script>

<template>
  <BaseBrowse
    :key="browseStorageId"
    class="kk-browse"
    title="Komitmen Kirim Kaosan"
    menu-id="176"
    :storage-id="browseStorageId"
    :icon="IconCalendarWeek"
    :headers="isMonPlanning ? planningHeaders : headers"
    :items="isMonPlanning ? tampilGroups : tampil"
    :is-loading="isLoading"
    v-model:selected="selected"
    :expanded="expandedGroups"
    @update:expanded="expandedGroups = $event"
    :show-expand="isMonPlanning"
    :manual-pagination="isMonPlanning"
    :total-items="isMonPlanning ? totalGroups : undefined"
    :page="isMonPlanning ? planningPage : undefined"
    :items-per-page="isMonPlanning ? planningLimit : 50"
    :per-page-options="isMonPlanning ? [5, 10, 20, 50] : [25, 50, 100, 200]"
    :can-insert="false"
    :can-edit="false"
    :can-delete="false"
    :can-export="false"
    :item-value="isMonPlanning ? 'PjwNomor' : 'RowKey'"
    :row-props-fn="isMonPlanning ? planningRowPropsFn : rowPropsFn"
    @refresh="fetchData"
    @update:page="onPlanningPageChange"
    @update:items-per-page="onPlanningLimitChange"
  >
    <template #filter-left>
      <div class="kk-filter">
        <div class="kk-row">
          <div class="mini-tab-switch">
            <button
              type="button"
              :class="{ active: tab === 'RETAIL' }"
              @click="tab = 'RETAIL'"
            >
              Retail
            </button>
            <button
              type="button"
              :class="{ active: tab === 'DC' }"
              @click="tab = 'DC'"
            >
              DC
            </button>
          </div>
          <span class="f-label">Periode</span>
          <TanggalInput
            v-model="startDate"
            class="f-date"
            ikon
            placeholder="Pilih tanggal"
          />
          <span class="f-sep">sd</span>
          <TanggalInput
            v-model="endDate"
            class="f-date"
            ikon
            placeholder="Pilih tanggal"
          />
          <span v-if="!periodeBerlaku" class="f-note">
            Periode tidak berlaku di sub-tab ini
          </span>
          <span v-else-if="sub === 'SELESAI'" class="f-note">
            Periode berdasarkan minggu header (atau tgl closed/dateline untuk SO
            Lama)
          </span>
          <span v-else class="f-note">
            Periode berdasarkan tgl awal minggu header (Senin)
          </span>
          <input
            v-model="cari"
            type="text"
            class="f-search"
            :placeholder="
              isMonPlanning
                ? 'Cari minggu / nomor / nama (halaman ini)...'
                : 'Cari nomor / nama / warna / bahan...'
            "
          />
          <span v-if="hari" class="f-note">Hari ini: {{ fmtTgl(hari) }}</span>
        </div>

        <div class="mini-tab-switch kk-sub">
          <button
            v-for="s in SUB_TAB"
            :key="s.key"
            type="button"
            :class="{ active: sub === s.key }"
            @click="sub = s.key"
          >
            {{ s.label }}
            <span class="cnt">{{ counts[s.key] }}</span>
          </button>
        </div>

        <div v-if="tab === 'DC' && pareto.length" class="kk-row pareto-bar">
          <span class="f-label">Pareto 30 hari:</span>
          <div
            v-for="(p, i) in pareto"
            :key="p.kode"
            class="pareto-item"
            :title="`${p.nama || p.kode} (${p.kode})`"
          >
            <div class="pareto-nama">
              <b>{{ i + 1 }}.</b> {{ p.nama || p.kode }}
            </div>
            <div class="pareto-sub">
              <span>{{ p.kode }}</span>
              <b class="pareto-qty">{{ fmt(p.qty) }}</b>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        variant="outlined"
        color="success"
        :loading="isExporting"
        @click="onExport"
      >
        <IconFileExport :size="14" style="margin-right: 4px" />
        Export
      </v-btn>
      <v-btn
        size="small"
        variant="outlined"
        color="primary"
        @click="emit('kembali')"
      >
        <IconArrowLeft :size="14" style="margin-right: 4px" />
        Komitmen Kirim
      </v-btn>
    </template>

    <!-- ── Slot Header Mode MONITORING_PLANNING ── -->
    <template #item.PjwNomor="{ item }">
      <span class="mono">{{ item.PjwNomor }}</span>
    </template>
    <template #item.Periode="{ item }">{{ item.Periode }}</template>
    <template #item.JumlahBerjalan="{ item }">
      <span class="text-info fw">{{ fmt(item.JumlahBerjalan) }}</span>
    </template>
    <template #item.JumlahPerluReschedule="{ item }">
      <span
        :class="{ 'text-warning fw': Number(item.JumlahPerluReschedule) > 0 }"
      >
        {{ fmt(item.JumlahPerluReschedule) }}
      </span>
    </template>
    <template #item.JumlahSelesai="{ item }">
      <span :class="{ 'text-success fw': Number(item.JumlahSelesai) > 0 }">
        {{ fmt(item.JumlahSelesai) }}
      </span>
    </template>
    <template #item.TotalPesan="{ item }">{{ fmt(item.TotalPesan) }}</template>
    <template #item.TotalRencana="{ item }">
      <span
        title="Total target seluruh item planned di header minggu ini (termasuk yang sudah selesai/close & di-reschedule)"
      >
        {{ fmt(item.TotalRencana) }}
      </span>
    </template>
    <template #item.TotalQtyJadiAwal="{ item }">
      {{ fmt(item.TotalQtyJadiAwal) }}
    </template>
    <template #item.TotalSelesaiMinggu="{ item }">
      <span
        title="Realisasi selesai minggu ini terhadap target seluruh item planned di header minggu ini (termasuk yang sudah selesai/close & di-reschedule)"
      >
        {{ fmt(item.TotalSelesaiMinggu) }}
      </span>
    </template>
    <template #item.TotalQtyJadi="{ item }">
      {{ fmt(item.TotalQtyJadi) }}
    </template>
    <template #item.TotalSisa="{ item }">
      <span :class="{ 'text-red fw': Number(item.TotalSisa) > 0 }">
        {{ fmt(item.TotalSisa) }}
      </span>
    </template>
    <template #item.PersenCapaian="{ item }">
      <v-chip
        size="x-small"
        variant="flat"
        class="font-weight-bold"
        :color="warnaPersen(Number(item.PersenCapaian) || 0)"
        title="Persentase capaian seluruh item planned di header minggu ini (termasuk yang sudah selesai/close & di-reschedule)"
      >
        {{ fmtPersen(item.PersenCapaian) }}
      </v-chip>
    </template>
    <template #item.KapasitasMenit="{ item }">
      <span
        v-if="item.KapasitasMenit != null"
        title="Hari kerja x jam/hari x operator dari Master Kapasitas Mingguan (divisi Kaosan)"
      >
        {{ fmt(item.KapasitasMenit) }}
      </span>
      <span
        v-else
        class="text-grey"
        title="Belum ada Master Kapasitas Mingguan Kaosan untuk minggu ini"
        >-</span
      >
    </template>
    <template #item.BebanMenit="{ item }">
      <span
        title="Σ rencana x SMV Kaosan, gabungan tab Retail dan DC, termasuk yang di-reschedule keluar (snapshot beku). Tidak sebanding dengan Target Minggu di tab ini."
      >
        {{ fmt(Math.round(Number(item.BebanMenit) || 0)) }}
      </span>
      <span
        v-if="Number(item.KapasitasTanpaSmv) > 0"
        class="text-warning"
        :title="`${fmt(item.KapasitasTanpaSmv)} pcs belum punya SMV Kaosan, tidak ikut dihitung`"
        >*</span
      >
    </template>
    <template #item.KapasitasPersen="{ item }">
      <v-chip
        v-if="item.KapasitasPersen != null"
        size="x-small"
        variant="flat"
        class="font-weight-bold"
        :color="warnaKapasitas(Number(item.KapasitasPersen) || 0)"
        title="Beban dibagi kapasitas minggu ini"
      >
        {{ fmtPersen(item.KapasitasPersen) }}
      </v-chip>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.JumlahDiReschedule="{ item }">
      <span
        :class="{ 'text-deep-purple fw': Number(item.JumlahDiReschedule) > 0 }"
      >
        {{ fmt(item.JumlahDiReschedule) }}
      </span>
    </template>

    <!-- ── Detail Expand Mode MONITORING_PLANNING ── -->
    <template v-if="isMonPlanning" #detail="{ item }">
      <div class="expand-wrap">
        <div class="dt-scroll">
          <table class="dt dt-planning">
            <thead>
              <tr>
                <th>Nomor</th>
                <th class="tc">Aksi</th>
                <th>Nama</th>
                <th v-if="tab === 'RETAIL'">Asal Store</th>
                <th v-if="tab === 'DC'">Warna</th>
                <th v-if="tab === 'DC'">Bahan Kain</th>
                <th class="tc">Tgl SO</th>
                <th class="tc">Dateline</th>
                <th class="tc">Tgl Planning</th>
                <th class="tc">Tgl Reschedule</th>
                <th class="tr">Qty Pesan</th>
                <th class="tr">Qty Jadi Awal</th>
                <th class="tr">Qty Jadi</th>
                <th class="tr">Sisa</th>
                <th class="tr">Rencana</th>
                <th class="tr">Selesai Minggu</th>
                <th class="tc">Capaian</th>
                <th v-if="tab === 'DC'" class="tr">Stok Riil DC</th>
                <th v-if="tab === 'DC'" class="tc">Pareto</th>
                <th class="tc">Status Bahan</th>
                <th class="tc">Progres</th>
                <th class="tc">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="r in item.Items"
                :key="r.RowKey"
                :class="detailRowClass(r)"
              >
                <td class="nw">
                  <span class="mono">{{ r.Nomor }}</span>
                  <v-chip
                    v-if="r.Sumber === 'SPK'"
                    size="x-small"
                    variant="tonal"
                    class="ml-1"
                  >
                    SPK
                  </v-chip>
                </td>
                <td class="tc nw">
                  <span class="aksi">
                    <button
                      v-if="bisaUbah(r)"
                      type="button"
                      class="btn-item"
                      @click.stop="bukaDialog(r, 'PLANNING')"
                    >
                      {{ r.TglPlanning ? "Ubah Planning" : "Planning" }}
                    </button>
                    <button
                      v-if="bisaReschedule(r)"
                      type="button"
                      class="btn-item"
                      @click.stop="bukaDialog(r, 'RESCHEDULE')"
                    >
                      {{ r.TglReschedule ? "Ubah Resch." : "Reschedule" }}
                    </button>
                    <button
                      v-if="r.Konseling"
                      type="button"
                      class="btn-item"
                      @click.stop="bukaCatatan(r)"
                    >
                      Catatan ({{ r.KnsCatatan }})
                    </button>
                  </span>
                </td>
                <td class="nama-cell">{{ r.Nama }}</td>
                <td v-if="tab === 'RETAIL'" :title="r.AsalStoreKode || ''">
                  <span v-if="r.AsalStoreNama || r.AsalStoreKode">
                    {{ r.AsalStoreNama || r.AsalStoreKode }}
                  </span>
                  <span v-else class="text-grey">-</span>
                </td>
                <td v-if="tab === 'DC'">
                  <span v-if="r.Warna">{{ r.Warna }}</span>
                  <span v-else class="text-grey">-</span>
                </td>
                <td v-if="tab === 'DC'">
                  <span v-if="r.BahanKain">{{ r.BahanKain }}</span>
                  <span v-else class="text-grey">-</span>
                </td>
                <td class="tc nw">{{ fmtTgl(r.Tanggal) }}</td>
                <td class="tc nw">{{ fmtTgl(r.Dateline) }}</td>
                <td class="tc nw">{{ fmtTgl(r.TglPlanning) }}</td>
                <td class="tc nw">{{ fmtTgl(r.TglReschedule) }}</td>
                <td class="tr nw">{{ fmt(r.QtyPesan) }}</td>
                <td class="tr nw">{{ fmt(r.QtyJadiAwal) }}</td>
                <td class="tr nw">{{ fmt(r.QtyJadi) }}</td>
                <td class="tr nw">
                  <span :class="{ 'text-red fw': Number(r.SisaKurang) > 0 }">
                    {{ fmt(r.SisaKurang) }}
                  </span>
                </td>
                <td class="tr nw">{{ fmt(r.Rencana) }}</td>
                <td class="tr nw">{{ fmt(r.QtySelesaiMinggu) }}</td>
                <td class="tc nw">
                  <v-chip
                    size="x-small"
                    variant="flat"
                    :color="warnaPersen(Number(r.PersenCapaian) || 0)"
                  >
                    {{ fmtPersen(r.PersenCapaian) }}
                  </v-chip>
                </td>
                <td v-if="tab === 'DC'" class="tr nw">
                  <v-menu location="bottom end" :close-on-content-click="false">
                    <template #activator="{ props: menuProps }">
                      <button
                        v-bind="menuProps"
                        type="button"
                        class="btn-item"
                        :class="{ 'stok-nol': !r.StokRiilDc }"
                      >
                        {{ fmt(r.StokRiilDc) }}
                        <span class="muted">
                          · {{ r.ItemDc?.length ?? 0 }} item
                        </span>
                      </button>
                    </template>
                    <v-card class="pa-2" elevation="6" min-width="560">
                      <div class="pop-title">
                        Rincian stok riil KDC — {{ r.Nomor }}
                      </div>
                      <div class="dt-scroll">
                        <table class="dt">
                          <thead>
                            <tr>
                              <th>Kode</th>
                              <th>Ukuran</th>
                              <th>Warna</th>
                              <th>Bahan Kain</th>
                              <th class="tr">Order</th>
                              <th class="tr">Stok</th>
                              <th class="tr">Beredar</th>
                              <th class="tr">Riil</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr
                              v-for="it in r.ItemDc"
                              :key="it.kode + '|' + it.ukuran"
                            >
                              <td class="mono">
                                {{ it.kode }}
                                <v-chip
                                  v-if="it.pareto"
                                  size="x-small"
                                  color="amber-darken-2"
                                  variant="flat"
                                  class="ml-1"
                                >
                                  P
                                </v-chip>
                              </td>
                              <td>{{ it.ukuran }}</td>
                              <td>{{ it.warna || "-" }}</td>
                              <td>{{ it.bahan || "-" }}</td>
                              <td class="tr">{{ fmt(it.qtyOrder) }}</td>
                              <td class="tr">{{ fmt(it.stok) }}</td>
                              <td class="tr">{{ fmt(it.beredar) }}</td>
                              <td
                                class="tr fw"
                                :class="{ 'text-red': it.riil < it.qtyOrder }"
                              >
                                {{ fmt(it.riil) }}
                              </td>
                            </tr>
                            <tr v-if="!r.ItemDc?.length">
                              <td colspan="8" class="empty-row">
                                Tidak ada item.
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </v-card>
                  </v-menu>
                </td>
                <td v-if="tab === 'DC'" class="tc nw">
                  <v-chip
                    v-if="r.Pareto"
                    size="x-small"
                    color="amber-darken-2"
                    variant="flat"
                    class="font-weight-bold"
                  >
                    PARETO
                  </v-chip>
                </td>
                <td class="tc nw">
                  <v-chip
                    v-if="r.StatusBahan"
                    size="x-small"
                    variant="flat"
                    :color="warnaStatusBahan(r.StatusBahan)"
                    :title="titleStatusBahan(r)"
                  >
                    {{ r.StatusBahan }}
                  </v-chip>
                  <span v-else class="text-grey">-</span>
                </td>
                <td class="tc nw">
                  <v-chip
                    size="x-small"
                    variant="flat"
                    :color="PROGRES_WARNA[r.StatusProgres as KaosanProgres]"
                  >
                    {{ PROGRES_LABEL[r.StatusProgres as KaosanProgres] }}
                  </v-chip>
                </td>
                <td class="tc nw">
                  <v-chip
                    size="x-small"
                    variant="flat"
                    class="font-weight-bold"
                    :color="STATUS_WARNA[r.Status as KaosanStatus]"
                    :title="
                      r.IsRescheduleKeluar
                        ? `Pindah ke ${r.HeaderTujuan || '-'} (${fmtMinggu(r.PjwTgl1Tujuan ?? undefined, r.PjwTgl2Tujuan ?? undefined)})${r.AlasanReschedule ? ' — ' + r.AlasanReschedule : ''}`
                        : ''
                    "
                  >
                    {{ STATUS_LABEL[r.Status as KaosanStatus] }}
                  </v-chip>
                  <div
                    v-if="r.IsRescheduleKeluar && r.PjwTgl1Tujuan"
                    class="muted"
                  >
                    →
                    {{
                      fmtMinggu(r.PjwTgl1Tujuan, r.PjwTgl2Tujuan ?? undefined)
                    }}
                  </div>
                </td>
              </tr>
              <tr v-if="!item.Items?.length">
                <td :colspan="tab === 'DC' ? 21 : 18" class="empty-row">
                  Tidak ada item pada header minggu ini.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ── Slot Mode Tabel Flat (sub-tab lain) ── -->
    <template #item.Nomor="{ item }">
      <span class="mono">{{ item.Nomor }}</span>
      <v-chip
        v-if="item.Sumber === 'SPK'"
        size="x-small"
        variant="tonal"
        class="ml-1"
      >
        SPK
      </v-chip>
    </template>
    <template #item.Warna="{ item }">
      <span v-if="item.Warna">{{ item.Warna }}</span>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.BahanKain="{ item }">
      <span v-if="item.BahanKain">{{ item.BahanKain }}</span>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.AsalStoreNama="{ item }">
      <span
        v-if="item.AsalStoreNama || item.AsalStoreKode"
        :title="item.AsalStoreKode || ''"
      >
        {{ item.AsalStoreNama || item.AsalStoreKode }}
      </span>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.PjwTgl1="{ item }">
      <div>{{ fmtMinggu(item.PjwTgl1, item.PjwTgl2) }}</div>
    </template>
    <template #item.Tanggal="{ item }">{{ fmtTgl(item.Tanggal) }}</template>
    <template #item.TglSpk="{ item }">{{ fmtTgl(item.TglSpk) }}</template>
    <template #item.Dateline="{ item }">{{ fmtTgl(item.Dateline) }}</template>
    <template #item.TglClosedSpk="{ item }">
      {{ fmtTgl(item.TglClosedSpk) }}
    </template>
    <template #item.TglPlanning="{ item }">
      {{ fmtTgl(item.TglPlanning) }}
    </template>
    <template #item.TglReschedule="{ item }">
      {{ fmtTgl(item.TglReschedule) }}
    </template>
    <template #item.QtyPesan="{ item }">{{ fmt(item.QtyPesan) }}</template>
    <template #item.QtyJadi="{ item }">{{ fmt(item.QtyJadi) }}</template>
    <template #item.SisaKurang="{ item }">
      <span :class="{ 'text-red fw': Number(item.SisaKurang) > 0 }">
        {{ fmt(item.SisaKurang) }}
      </span>
    </template>
    <template #item.Rencana="{ item }">{{ fmt(item.Rencana) }}</template>
    <template #item.StatusBahan="{ item }">
      <v-chip
        v-if="item.StatusBahan"
        size="x-small"
        variant="flat"
        :color="warnaStatusBahan(item.StatusBahan)"
        :title="titleStatusBahan(item)"
      >
        {{ item.StatusBahan }}
      </v-chip>
      <span v-else class="text-grey">-</span>
    </template>

    <template #item.StokRiilDc="{ item }">
      <v-menu location="bottom end" :close-on-content-click="false">
        <template #activator="{ props: menuProps }">
          <button
            v-bind="menuProps"
            type="button"
            class="btn-item"
            :class="{ 'stok-nol': !item.StokRiilDc }"
          >
            {{ fmt(item.StokRiilDc) }}
            <span class="muted">· {{ item.ItemDc?.length ?? 0 }} item</span>
          </button>
        </template>
        <v-card class="pa-2" elevation="6" min-width="560">
          <div class="pop-title">Rincian stok riil KDC — {{ item.Nomor }}</div>
          <div class="dt-scroll">
            <table class="dt">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Ukuran</th>
                  <th>Warna</th>
                  <th>Bahan Kain</th>
                  <th class="tr">Order</th>
                  <th class="tr">Stok</th>
                  <th class="tr">Beredar</th>
                  <th class="tr">Riil</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="it in item.ItemDc" :key="it.kode + '|' + it.ukuran">
                  <td class="mono">
                    {{ it.kode }}
                    <v-chip
                      v-if="it.pareto"
                      size="x-small"
                      color="amber-darken-2"
                      variant="flat"
                      class="ml-1"
                    >
                      P
                    </v-chip>
                  </td>
                  <td>{{ it.ukuran }}</td>
                  <td>{{ it.warna || "-" }}</td>
                  <td>{{ it.bahan || "-" }}</td>
                  <td class="tr">{{ fmt(it.qtyOrder) }}</td>
                  <td class="tr">{{ fmt(it.stok) }}</td>
                  <td class="tr">{{ fmt(it.beredar) }}</td>
                  <td
                    class="tr fw"
                    :class="{ 'text-red': it.riil < it.qtyOrder }"
                  >
                    {{ fmt(it.riil) }}
                  </td>
                </tr>
                <tr v-if="!item.ItemDc?.length">
                  <td colspan="8" class="empty-row">Tidak ada item.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </v-card>
      </v-menu>
    </template>
    <template #item.Pareto="{ item }">
      <v-chip
        v-if="item.Pareto"
        size="x-small"
        color="amber-darken-2"
        variant="flat"
        class="font-weight-bold"
      >
        PARETO
      </v-chip>
    </template>

    <template #item.StatusProgres="{ item }">
      <v-chip
        size="x-small"
        variant="flat"
        :color="PROGRES_WARNA[item.StatusProgres as KaosanProgres]"
      >
        {{ PROGRES_LABEL[item.StatusProgres as KaosanProgres] }}
      </v-chip>
    </template>
    <template #item.Status="{ item }">
      <v-chip
        size="x-small"
        variant="flat"
        class="font-weight-bold"
        :color="STATUS_WARNA[item.Status as KaosanStatus]"
        :title="
          item.IsRescheduleKeluar
            ? `Pindah ke ${item.HeaderTujuan || '-'} (${fmtMinggu(item.PjwTgl1Tujuan ?? undefined, item.PjwTgl2Tujuan ?? undefined)})${item.AlasanReschedule ? ' — ' + item.AlasanReschedule : ''}`
            : ''
        "
      >
        {{ STATUS_LABEL[item.Status as KaosanStatus] }}
      </v-chip>
      <div v-if="item.IsRescheduleKeluar && item.PjwTgl1Tujuan" class="muted">
        → {{ fmtMinggu(item.PjwTgl1Tujuan, item.PjwTgl2Tujuan ?? undefined) }}
      </div>
    </template>

    <template #item.KnsTglMasuk="{ item }">
      {{ fmtTgl(item.KnsTglMasuk) }}
    </template>
    <template #item.KnsQtyJadi="{ item }">{{ fmt(item.KnsQtyJadi) }}</template>
    <template #item.KnsUmurSo="{ item }">
      {{ item.KnsUmurSo ?? "-" }} hr
    </template>
    <template #item.KnsUmur="{ item }">{{ item.KnsUmur ?? "-" }} hr</template>
    <template #item.KnsStatus="{ item }">
      <v-chip
        v-if="item.KnsStatus"
        size="x-small"
        variant="flat"
        :color="KNS_WARNA[item.KnsStatus] ?? 'grey'"
      >
        {{ item.KnsStatus }}
      </v-chip>
    </template>
    <template #item.KnsAlasan="{ item }">
      <span v-if="item.KnsAlasan">{{ item.KnsAlasan }}</span>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.KnsTglClose="{ item }">
      {{ fmtTgl(item.KnsTglClose) }}
    </template>
    <template #item.KnsCatatan="{ item }">
      <span :class="{ 'text-grey': !item.KnsCatatan }">
        {{ item.KnsCatatan }}
      </span>
    </template>

    <template #item.Aksi="{ item }">
      <span class="aksi">
        <button
          v-if="bisaUbah(item)"
          type="button"
          class="btn-item"
          @click.stop="bukaDialog(item, 'PLANNING')"
        >
          {{ item.TglPlanning ? "Ubah Planning" : "Planning" }}
        </button>
        <button
          v-if="item.BisaAjukanClose"
          type="button"
          class="btn-item btn-close-spk"
          @click.stop="bukaCloseSpk(item)"
        >
          Close SPK
        </button>
        <button
          v-if="bisaReschedule(item)"
          type="button"
          class="btn-item"
          @click.stop="bukaDialog(item, 'RESCHEDULE')"
        >
          {{ item.TglReschedule ? "Ubah Resch." : "Reschedule" }}
        </button>
        <button
          v-if="item.Konseling"
          type="button"
          class="btn-item"
          @click.stop="bukaCatatan(item)"
        >
          Catatan ({{ item.KnsCatatan }})
        </button>
      </span>
    </template>
  </BaseBrowse>

  <KaosanTanggalDialog
    v-model="dialogTanggal"
    :mode="dialogMode"
    :row="dialogRow"
    @saved="setelahSimpan"
  />
  <KaosanKonselingDialog
    v-model="dialogCatatan"
    :row="rowCatatan"
    @saved="fetchData"
  />

  <!-- Dialog Close SPK Lama 2025 (sisa < 50 pcs) -->
  <v-dialog v-model="dialogCloseSpk" max-width="460" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-blue-grey-darken-2 text-white pa-3 d-flex align-center justify-space-between"
        style="font-size: 14px; font-weight: 600"
      >
        <span class="d-flex align-center ga-2">
          <IconLock :size="16" />
          Konfirmasi Close SPK Lama
        </span>
        <v-btn
          icon
          size="x-small"
          variant="text"
          color="white"
          @click="dialogCloseSpk = false"
        >
          <IconX :size="16" />
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-4">
        <div v-if="rowCloseSpk" class="cs-ringkas">
          <div>
            SPK: <b class="mono">{{ rowCloseSpk.Nomor }}</b>
          </div>
          <div>{{ rowCloseSpk.Nama }}</div>
          <div class="cs-grid">
            <span
              >Tgl SPK: <b>{{ fmtTgl(rowCloseSpk.TglSpk) }}</b></span
            >
            <span
              >Pesan: <b>{{ fmt(rowCloseSpk.QtyPesan) }}</b></span
            >
            <span
              >Jadi: <b>{{ fmt(rowCloseSpk.QtyJadi) }}</b></span
            >
            <span>
              Sisa:
              <b class="text-red">{{ fmt(rowCloseSpk.SisaKurang) }}</b> pcs
            </span>
          </div>
        </div>
        <div class="cs-field">
          <label class="f-label">Alasan Close (opsional)</label>
          <textarea
            v-model="closeAlasan"
            class="cs-area"
            rows="3"
            :maxlength="MAKS_ALASAN_CLOSE"
            placeholder="Tulis alasan close SPK lama..."
          />
          <div class="cs-counter">
            {{ closeAlasan.length }} / {{ MAKS_ALASAN_CLOSE }}
          </div>
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn
          variant="text"
          :disabled="isClosingSpk"
          @click="dialogCloseSpk = false"
        >
          Batal
        </v-btn>
        <v-spacer />
        <v-btn
          color="blue-grey-darken-2"
          variant="elevated"
          :loading="isClosingSpk"
          @click="konfirmasiCloseSpk"
        >
          Ya, Close SPK
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.kk-filter {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 6px 10px;
}
.kk-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.f-label {
  font-size: 11px;
  font-weight: 600;
  color: #424242;
  white-space: nowrap;
}
.f-sep {
  font-size: 11px;
  color: #757575;
}
.f-note {
  font-size: 10px;
  font-style: italic;
  color: #757575;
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
.f-search {
  height: 26px;
  width: 280px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 8px;
  font-size: 11px;
  outline: none;
  background: white;
}
.f-search:focus {
  border-color: #1976d2;
}
.mini-tab-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.mini-tab-switch button {
  padding: 3px 10px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  background: white;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  color: #555;
}
.mini-tab-switch button.active {
  background: #1565c0;
  color: white;
  border-color: #1565c0;
}
.cnt {
  display: inline-block;
  min-width: 16px;
  margin-left: 4px;
  padding: 0 4px;
  border-radius: 8px;
  background: #eceff1;
  color: #37474f;
  font-size: 10px;
  text-align: center;
}
.mini-tab-switch button.active .cnt {
  background: rgba(255, 255, 255, 0.25);
  color: white;
}
.pareto-bar {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 6px;
}
.pareto-bar .f-label {
  align-self: center;
}
.pareto-item {
  flex: 1 1 200px;
  min-width: 0;
  padding: 2px 8px;
  border-left: 3px solid #f9a825;
  border-radius: 4px;
  background: #fff8e1;
  font-size: 11px;
  line-height: 1.35;
}
.pareto-nama {
  overflow: hidden;
  color: #e65100;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.pareto-sub {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  font-size: 10px;
  color: #757575;
}
.pareto-qty {
  font-size: 11px;
  color: #e65100;
}
.mono {
  font-weight: 700;
}
.fw {
  font-weight: bold;
}
.tr {
  text-align: right !important;
}
.tc {
  text-align: center !important;
}
.nw {
  white-space: nowrap !important;
}
.btn-item {
  padding: 1px 8px;
  border: 1px solid #90caf9;
  border-radius: 3px;
  background: #fff;
  color: #1565c0;
  font-size: 11px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
}
.btn-item:hover {
  background: #e3f2fd;
}
.btn-item.stok-nol {
  border-color: #ef9a9a;
  color: #c62828;
}
.btn-item.btn-close-spk {
  border-color: #78909c;
  color: #37474f;
}
.btn-item.btn-close-spk:hover {
  background: #eceff1;
}
.aksi {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}
.muted {
  color: #757575;
  font-size: 10px;
}
.pop-title {
  font-size: 11px;
  font-weight: 700;
  color: #424242;
  margin-bottom: 4px;
}
.expand-wrap {
  padding: 6px 6px 6px 40px;
  background: #eceff1;
  min-width: 0;
}
.dt-scroll {
  max-height: 340px;
  overflow: auto;
}
.dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  background: white;
}
.dt thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 5px 8px;
  font-weight: 700;
  font-size: 10px;
  text-align: left;
  white-space: nowrap;
  background: #ffeb3b;
  color: #212121;
}
.dt tbody td {
  padding: 4px 8px;
  border-bottom: 1px solid #eee;
}
.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 12px;
}
/* Override aturan !important dari BaseBrowse agar tabel nested di #detail tidak terpotong */
.kk-browse :deep(.base-table .dt.dt-planning) {
  table-layout: auto !important;
  width: 100% !important;
  min-width: max-content !important;
}
.kk-browse :deep(.base-table .dt.dt-planning thead th) {
  position: sticky !important;
  top: 0 !important;
  z-index: 2 !important;
  background-color: #ffeb3b !important;
  color: #212121 !important;
  height: auto !important;
  padding: 5px 8px !important;
  overflow: visible !important;
}
.kk-browse :deep(.base-table .dt.dt-planning tbody tr) {
  height: auto !important;
  max-height: none !important;
}
.kk-browse :deep(.base-table .dt.dt-planning tbody td) {
  height: auto !important;
  max-height: none !important;
  max-width: none !important;
  padding: 4px 8px !important;
  overflow: visible !important;
  text-overflow: clip !important;
  white-space: nowrap !important;
}
.kk-browse :deep(.base-table .dt.dt-planning tbody td:first-child) {
  width: auto !important;
  min-width: 150px !important;
  max-width: none !important;
  padding: 4px 8px !important;
}
.kk-browse :deep(.base-table .dt.dt-planning tbody td.nama-cell) {
  min-width: 200px !important;
  max-width: 260px !important;
  white-space: normal !important;
  word-break: break-word !important;
}
.kk-browse :deep(tr.row-reschedule > td) {
  background: #fff8e1;
}
.kk-browse :deep(tr.row-konseling > td),
.kk-browse :deep(.base-table .dt.dt-planning tbody tr.row-konseling > td) {
  background: #ffebee !important;
}
.kk-browse :deep(tr.row-pareto > td),
.kk-browse :deep(.base-table .dt.dt-planning tbody tr.row-pareto > td) {
  background: #fff8e1 !important;
}
.cs-ringkas {
  padding: 8px 10px;
  border-radius: 4px;
  background: #f5f5f5;
  font-size: 11px;
  color: #212121;
  line-height: 1.5;
  margin-bottom: 10px;
}
.cs-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 4px;
  color: #424242;
}
.cs-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cs-area {
  width: 100%;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 6px 8px;
  font-size: 11px;
  outline: none;
  resize: vertical;
  background: white;
}
.cs-area:focus {
  border-color: #1976d2;
}
.cs-counter {
  text-align: right;
  font-size: 10px;
  color: #757575;
}
.kk-browse :deep(tr.row-di-reschedule > td),
.kk-browse :deep(.base-table .dt.dt-planning tbody tr.row-di-reschedule > td) {
  background: #f3e5f5 !important;
}
</style>
