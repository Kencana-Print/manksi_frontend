<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import {
  penjadwalanPpicService,
  type PencapaianRow,
} from "@/services/ppic/penjadwalanPpicService";
import {
  IconCalendarWeek,
  IconLock,
  IconLockOpen,
  IconTrash,
  IconFileExport,
  IconListDetails,
  IconEye,
  IconX,
  IconReportAnalytics,
  IconFilter,
  IconFilterOff,
} from "@tabler/icons-vue";
import { exportExcelSingle, exportExcel } from "@/utils/excelExport";
import { formatTanggalSingkat as formatTanggal } from "@/utils/dateFormat";
import TanggalInput from "@/components/TanggalInput.vue";
import KomitmenKaosanBrowse from "./components/KomitmenKaosanBrowse.vue";

interface BrowseItem {
  Nomor: string;
  TglAwal: string;
  TglAkhir: string;
  Cabang: string;
  Close: string;
  Keterangan: string;
  JumlahSO: number;
  JumlahMap: number;
  KapasitasMenit: number | null;
  TotalMenitOrder: number | null;
  KapasitasPersen: number | null;
  KapasitasTanpaSmv: number;
  Divisi?: number;
}
interface NotifSoPeriode {
  pjwNomor: string;
  cab: string;
  tgl1: string;
  tgl2: string;
  items: {
    pjwdId: number;
    soNomor: string;
    nama: string;
    dateline: string;
    rencana: number;
  }[];
}
interface DetailRow {
  PjwdId: number;
  PjwdTipe: string;
  Nomor: string;
  Sumber: string;
  NomorMap: string;
  NomorMh: string;
  NomorPen: string;
  PenId: string;
  Nama: string;
  Tanggal: string;
  Panjang: number;
  Lebar: number;
  Pesan: number;
  Kirim: number;
  Kurang: number;
  Rencana: number;
  KetRencana: string;
  RealisasiLalu: number;
  Realisasi: number;
  PermintaanKirim: string;
  StatusPermintaan: string;
  Kesepakatan: string;
  QtyKesepakatan: number;
  KetKesepakatan: string;
  NomorPraOrder: string;
  KesepakatanBd?: { Tanggal: string; Qty: number }[];
  SpkRef?: string | null;
  StatusBahan?: string;
  EstimasiKedatangan?: string;
}
interface RiwayatKirim {
  Nomor: string;
  Tanggal: string;
  Qty: number;
}

const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();
const canCreate = computed(() => {
  const isAdmin = authStore.user?.kode?.toUpperCase() === "ADMIN";
  const isMarketing = authStore.user?.bagian?.toUpperCase() === "MARKETING";
  return isAdmin || isMarketing;
});

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const getMonthRange = (d: Date) => {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { first, last };
};

const today = new Date();
const { first: monthStart, last: monthEnd } = getMonthRange(today);

const filterState = ref({
  start: toLocalDate(monthStart),
  end: toLocalDate(monthEnd),
  cabang: "",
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

const filterCabang = computed({
  get: () => filterState.value.cabang,
  set: (v) => {
    filterState.value = { ...filterState.value, cabang: v };
  },
});

const hariStart = computed(() =>
  filterStart.value
    ? HARI[new Date(filterStart.value + "T00:00:00").getDay()]
    : "",
);
const hariEnd = computed(() =>
  filterEnd.value ? HARI[new Date(filterEnd.value + "T00:00:00").getDay()] : "",
);

const onFilterStateRestored = (state: Record<string, any>) => {
  if (state.start) filterState.value.start = state.start;
  if (state.end) filterState.value.end = state.end;
  if (state.cabang !== undefined) filterState.value.cabang = state.cabang;
};

const items = ref<BrowseItem[]>([]);
const isLoading = ref(false);
const modulKaosan = ref(false);
const cabangOptions = ref<{ value: string; title: string }[]>([]);

const selected = ref<BrowseItem[]>([]);
const expandedRows = ref<BrowseItem[]>([]);
const detailCache = ref<Record<string, DetailRow[]>>({});
const detailLoading = ref<Set<string>>(new Set());

const showCloseDialog = ref(false);
const showOpenDialog = ref(false);
const showDeleteDialog = ref(false);
const isActioning = ref(false);
const selectedItem = ref<BrowseItem | null>(null);

const showPreviewDialog = ref(false);
const previewNomor = ref("");
const previewDetail = ref<DetailRow[]>([]);
const previewLoading = ref(false);
const previewCabang = ref("");

const loadCabang = async () => {
  try {
    const res = await penjadwalanPpicService.getCabang();
    cabangOptions.value = res.data.data.map((c: any) => ({
      value: c.Kode,
      title: `${c.Kode} - ${c.Nama}`,
    }));
  } catch {
    console.error("Gagal load cabang");
  }
};

const openPreview = async () => {
  if (!selected.value.length) return;
  const item = selected.value[0];
  previewNomor.value = item.Nomor;
  previewCabang.value = item.Cabang;
  activePreviewTab.value = "SO";
  previewSearch.value = "";
  showPreviewDialog.value = true;

  if (detailCache.value[item.Nomor]) {
    previewDetail.value = detailCache.value[item.Nomor];
    return;
  }

  previewLoading.value = true;
  try {
    const res = await penjadwalanPpicService.getDetail(item.Nomor);
    previewDetail.value = res.data.data ?? [];
    detailCache.value = {
      ...detailCache.value,
      [item.Nomor]: previewDetail.value,
    };
  } catch {
    toast.error(`Gagal memuat detail ${item.Nomor}`);
  } finally {
    previewLoading.value = false;
  }
};

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);
const isExporting = ref(false);
const isExportingDetail = ref(false);
const showExportDetailChoice = ref(false);

const headers = [
  { title: "NOMOR", key: "Nomor", width: "200px" },
  { title: "TGL AWAL", key: "TglAwal", width: "100px", align: "center" },
  { title: "TGL AKHIR", key: "TglAkhir", width: "100px", align: "center" },
  { title: "CABANG", key: "Cabang", width: "70px", align: "center" },
  { title: "STATUS", key: "Close", width: "80px", align: "center" },
  { title: "JML SO", key: "JumlahSO", width: "70px", align: "center" },
  { title: "JML MAP", key: "JumlahMap", width: "70px", align: "center" },
  {
    title: "KAPASITAS (MENIT)",
    key: "KapasitasMenit",
    width: "120px",
    align: "end",
  },
  {
    title: "TOTAL MENIT ORDER",
    key: "TotalMenitOrder",
    width: "130px",
    align: "end",
  },
  {
    title: "PERSENTASE",
    key: "KapasitasPersen",
    width: "100px",
    align: "center",
  },
  { title: "KETERANGAN", key: "Keterangan", width: "300px" },
];

const activeExpandTab = ref<Record<string, "SO" | "MAP">>({});

const getExpandTab = (nomor: string) => activeExpandTab.value[nomor] || "SO";
const setExpandTab = (nomor: string, tab: "SO" | "MAP") => {
  activeExpandTab.value = { ...activeExpandTab.value, [nomor]: tab };
};

const filterByTipe = (rows: DetailRow[], tipe: "SO" | "MAP") =>
  rows.filter((d) =>
    tipe === "MAP" ? d.PjwdTipe === "MAP" : d.PjwdTipe !== "MAP",
  );

// ── Search global di detail ──
const globalSearch = ref("");
const isSearching = ref(false);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
const detailSearch = ref<Record<string, string>>({});
const getDetailSearch = (nomor: string) => detailSearch.value[nomor] || "";
const setDetailSearch = (nomor: string, v: string) => {
  detailSearch.value = { ...detailSearch.value, [nomor]: v };
};
const previewSearch = ref("");

const shouldCache = (r: BrowseItem, data: DetailRow[]) =>
  data.length > 0 || r.JumlahSO + r.JumlahMap === 0;

const loadAllDetails = async () => {
  const belumAda = items.value.filter((r) => !detailCache.value[r.Nomor]);
  if (!belumAda.length) return;

  const next = { ...detailCache.value };
  const BATCH = 4;
  for (let i = 0; i < belumAda.length; i += BATCH) {
    const batch = belumAda.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((r) =>
        penjadwalanPpicService
          .getDetail(r.Nomor)
          .then((res) => ({ r, data: (res.data.data ?? []) as DetailRow[] })),
      ),
    );
    results.forEach((res) => {
      if (
        res.status === "fulfilled" &&
        shouldCache(res.value.r, res.value.data)
      )
        next[res.value.r.Nomor] = res.value.data;
    });
  }
  detailCache.value = next;
};

// ── Filter Lanjutan (Popover Client-Side) ──
const showAdvFilterMenu = ref(false);
const advFilter = ref({
  statusDokumen: "",
  tipeItem: "",
  statusKirim: "",
  statusKesepakatan: "",
});

const advFilterActiveCount = computed(() => {
  let count = 0;
  if (advFilter.value.statusDokumen) count++;
  if (advFilter.value.tipeItem) count++;
  if (advFilter.value.statusKirim) count++;
  if (advFilter.value.statusKesepakatan) count++;
  return count;
});

const isAdvDetailFilterActive = computed(() => {
  return (
    Boolean(advFilter.value.tipeItem) ||
    Boolean(advFilter.value.statusKirim) ||
    Boolean(advFilter.value.statusKesepakatan)
  );
});

const resetAdvFilter = () => {
  advFilter.value = {
    statusDokumen: "",
    tipeItem: "",
    statusKirim: "",
    statusKesepakatan: "",
  };
};

const matchAdvDetail = (d: DetailRow): boolean => {
  if (advFilter.value.tipeItem) {
    if (advFilter.value.tipeItem === "MAP") {
      if (d.PjwdTipe !== "MAP") return false;
    } else if (advFilter.value.tipeItem === "PRAORDER") {
      if (d.PjwdTipe !== "PRAORDER" && !d.NomorPraOrder) return false;
    } else if (advFilter.value.tipeItem === "SO") {
      if (
        d.PjwdTipe === "MAP" ||
        d.PjwdTipe === "PRAORDER" ||
        Boolean(d.NomorPraOrder)
      )
        return false;
    }
  }

  if (advFilter.value.statusKirim) {
    const kirim = Number(d.Kirim) || 0;
    const kurang = Number(d.Kurang) || 0;
    if (advFilter.value.statusKirim === "BELUM") {
      if (kirim > 0) return false;
    } else if (advFilter.value.statusKirim === "SEBAGIAN") {
      if (kirim <= 0 || kurang <= 0) return false;
    } else if (advFilter.value.statusKirim === "LENGKAP") {
      if (kurang > 0) return false;
    }
  }

  if (advFilter.value.statusKesepakatan) {
    const hasSepakat = Boolean(d.Kesepakatan && d.Kesepakatan.trim());
    const hasBd = Array.isArray(d.KesepakatanBd) && d.KesepakatanBd.length > 0;
    if (advFilter.value.statusKesepakatan === "SUDAH") {
      if (!hasSepakat && !hasBd) return false;
    } else if (advFilter.value.statusKesepakatan === "BELUM") {
      if (hasSepakat || hasBd) return false;
    } else if (advFilter.value.statusKesepakatan === "BREAKDOWN") {
      if (!hasBd) return false;
    }
  }

  return true;
};

const displayItems = computed(() => {
  let list = items.value;

  if (advFilter.value.statusDokumen === "OPEN") {
    list = list.filter((i) => i.Close !== "Y");
  } else if (advFilter.value.statusDokumen === "CLOSED") {
    list = list.filter((i) => i.Close === "Y");
  }

  const q = globalSearch.value.trim();
  const needDetail = Boolean(q) || isAdvDetailFilterActive.value;
  if (!needDetail || isSearching.value) return list;

  return list.filter((i) => {
    const rows = detailCache.value[i.Nomor] || [];
    return rows.some((d) => matchSearch(d, q) && matchAdvDetail(d));
  });
});

let advTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  advFilter,
  () => {
    if (advTimer) clearTimeout(advTimer);
    advTimer = setTimeout(async () => {
      if (isAdvDetailFilterActive.value) {
        isSearching.value = true;
        try {
          await loadAllDetails();
          for (const i of items.value) {
            const rows = detailCache.value[i.Nomor] || [];
            if (
              !filterDetail(rows, "SO", globalSearch.value).length &&
              filterDetail(rows, "MAP", globalSearch.value).length
            ) {
              setExpandTab(i.Nomor, "MAP");
            } else {
              setExpandTab(i.Nomor, "SO");
            }
          }
        } catch {
          toast.error("Gagal memuat detail untuk filter.");
        } finally {
          isSearching.value = false;
        }
      }
    }, 250);
  },
  { deep: true },
);

watch(globalSearch, (q) => {
  if (searchTimer) clearTimeout(searchTimer);
  if (!q.trim()) {
    expandedRows.value = [];
    return;
  }
  searchTimer = setTimeout(async () => {
    isSearching.value = true;
    try {
      await loadAllDetails();
      // buka tab yang ada hasilnya (SO dulu, kalau kosong pindah ke MAP)
      for (const i of items.value) {
        const rows = detailCache.value[i.Nomor] || [];
        if (
          !filterDetail(rows, "SO", q).length &&
          filterDetail(rows, "MAP", q).length
        ) {
          setExpandTab(i.Nomor, "MAP");
        } else {
          setExpandTab(i.Nomor, "SO");
        }
      }
      expandedRows.value = [...displayItems.value];
    } catch {
      toast.error("Gagal memuat detail untuk pencarian.");
    } finally {
      isSearching.value = false;
    }
  }, 400);
});

const matchSearch = (d: DetailRow, q: string) => {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [
    nomorTampil(d),
    d.Nama,
    d.NomorPraOrder,
    d.Sumber,
    d.KetRencana,
    d.KetKesepakatan,
    d.StatusPermintaan,
  ].some((v) => (v ?? "").toString().toLowerCase().includes(s));
};

const filterDetail = (rows: DetailRow[], tipe: "SO" | "MAP", q = "") =>
  filterByTipe(rows, tipe)
    .filter((d) => matchSearch(d, q))
    .filter((d) => matchAdvDetail(d));

const activePreviewTab = ref<"SO" | "MAP">("SO");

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

const showNotifDialog = ref(false);
const notifPeriodeList = ref<any[]>([]);
const notifSoList = ref<NotifSoPeriode[]>([]);
const jumlahNotifSo = computed(() =>
  notifSoList.value.reduce((s, p) => s + p.items.length, 0),
);

const checkUnnotifiedMap = async () => {
  const bagian = authStore.user?.bagian?.toUpperCase();
  if (bagian === "MARKETING") return; // notifikasi ini buat non-Marketing (yg isi Kesepakatan)
  // Silent — notifikasi bukan fitur kritikal, jangan ganggu load halaman
  const [resMap, resSo] = await Promise.allSettled([
    penjadwalanPpicService.getUnnotifiedMap(),
    penjadwalanPpicService.getUnnotifiedSo(),
  ]);
  if (resMap.status === "fulfilled")
    notifPeriodeList.value = resMap.value.data.data || [];
  if (resSo.status === "fulfilled")
    notifSoList.value = resSo.value.data.data || [];
  if (notifPeriodeList.value.length > 0 || notifSoList.value.length > 0) {
    showNotifDialog.value = true;
  }
};

const closeNotifDialog = async () => {
  const mapIds = notifPeriodeList.value.flatMap((p) =>
    p.items.map((i: any) => i.pjwdId),
  );
  const soIds = notifSoList.value.flatMap((p) => p.items.map((i) => i.pjwdId));
  showNotifDialog.value = false;
  // Best-effort — kalau gagal, akan muncul lagi next load, tidak fatal
  if (mapIds.length > 0) {
    try {
      await penjadwalanPpicService.markMapNotified(mapIds);
    } catch {
      /* diabaikan */
    }
  }
  if (soIds.length > 0) {
    try {
      await penjadwalanPpicService.markSoNotified(soIds);
    } catch {
      /* diabaikan */
    }
  }
};

const openFromNotif = (pjwNomor: string) => {
  closeNotifDialog();
  router.push(`/ppic/penjadwalan/edit/${encodeURIComponent(pjwNomor)}`);
};

const fetchData = async () => {
  isLoading.value = true;
  selected.value = [];
  expandedRows.value = [];
  detailCache.value = {};
  globalSearch.value = "";
  try {
    const res = await penjadwalanPpicService.getBrowse({
      startDate: filterStart.value,
      endDate: filterEnd.value,
      cabang: filterState.value.cabang,
    });
    const data: BrowseItem[] = res.data.data ?? [];
    // Header mingguan Kaosan (P04 divisi 3) dikelola di tampilan Kaosan, bukan di daftar ini
    const umum = data.filter(
      (d) => !(d.Cabang === "P04" && Number(d.Divisi) === 3),
    );
    items.value = [...umum].sort(
      (a, b) =>
        a.TglAwal.localeCompare(b.TglAwal) ||
        a.Cabang.localeCompare(b.Cabang) ||
        a.Nomor.localeCompare(b.Nomor),
    );
    if (globalSearch.value.trim() || isAdvDetailFilterActive.value) {
      await loadAllDetails();
    }
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat data");
  } finally {
    isLoading.value = false;
  }
};

const handleExpand = async (newExpanded: BrowseItem[]) => {
  const added = newExpanded.find((i) => !expandedRows.value.includes(i));
  expandedRows.value = newExpanded;
  if (!added) return;

  const nomor = added.Nomor;
  if (detailCache.value[nomor]) return;

  detailLoading.value = new Set([...detailLoading.value, nomor]);
  try {
    const res = await penjadwalanPpicService.getDetail(nomor);
    const data = res.data.data ?? [];
    if (shouldCache(added, data)) {
      detailCache.value = { ...detailCache.value, [nomor]: data };
    }
  } catch {
    toast.error(`Gagal memuat detail ${nomor}`);
  } finally {
    const s = new Set(detailLoading.value);
    s.delete(nomor);
    detailLoading.value = s;
  }
};

const rowPropsFn = (data: any) => {
  const item = data.item?.raw || data.item;
  if (item.Close === "Y") return { class: "text-grey-darken-1" };
  return {};
};

const rowStyleForStatus = (
  statusPermintaan: string,
): import("@/utils/excelExport").RowStyleResult | null => {
  if (statusPermintaan === "NECESSARY")
    return { fillColor: "B71C1C", fontColor: "FFFFFF", bold: true };
  if (statusPermintaan === "PARTIAL") return { fillColor: "FFF3E0" };
  return null; // CLOSE / default — tidak ada override, ikut zebra biasa
};

const detailRowClass = (d: DetailRow) => {
  if (d.StatusPermintaan === "NECESSARY") return "row-necessary";
  if (d.StatusPermintaan === "PARTIAL") return "row-partial";
  if (Number(d.Kurang) <= 0) return "row-done";
  return "";
};

const handleAdd = () => router.push("/ppic/penjadwalan/create");
const handleEdit = (item: BrowseItem) =>
  router.push(`/ppic/penjadwalan/edit/${encodeURIComponent(item.Nomor)}`);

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
    await penjadwalanPpicService.toggleClose(selectedItem.value.Nomor, true);
    toast.success("Periode berhasil diclose.");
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
    await penjadwalanPpicService.toggleClose(selectedItem.value.Nomor, false);
    toast.success("Periode berhasil dibuka.");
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
    await penjadwalanPpicService.deleteData(selectedItem.value.Nomor);
    toast.success("Periode berhasil dihapus.");
    showDeleteDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menghapus.");
  } finally {
    isActioning.value = false;
  }
};

const KATEGORI_SUGGESTIONS = [
  "Cust",
  "Bahan",
  "Preparation",
  "Sewing/Produksi",
  "Ekspedisi",
];

const showPencapaianDialog = ref(false);
const pencapaianLoading = ref(false);
const pencapaianSaving = ref(false);
const pencapaianNomor = ref("");
const pencapaianRencana = ref(0);
const pencapaianRealisasi = ref(0);
const tidakTercapaiRows = ref<PencapaianRow[]>([]);
const tambahanRows = ref<PencapaianRow[]>([]);
const activePencapaianTab = ref<"SO" | "MAP">("SO");
const pencapaianDataSo = ref<any>(null);
const pencapaianDataMap = ref<any>(null);

const pencapaianPersen = computed(() =>
  pencapaianRencana.value > 0
    ? (pencapaianRealisasi.value / pencapaianRencana.value) * 100
    : 0,
);
const tambahanPersenTotal = computed(() =>
  pencapaianRencana.value > 0
    ? (tambahanRows.value.reduce((s, r) => s + (Number(r.pcs) || 0), 0) /
        pencapaianRencana.value) *
      100
    : 0,
);
const totalPencapaian = computed(
  () => pencapaianPersen.value + tambahanPersenTotal.value,
);
const rowPersen = (pcs: number) =>
  pencapaianRencana.value > 0
    ? ((Number(pcs) || 0) / pencapaianRencana.value) * 100
    : 0;

const openPencapaian = async () => {
  if (!selected.value.length) return;
  const item = selected.value[0];
  pencapaianNomor.value = item.Nomor;
  activePencapaianTab.value = "SO";
  showPencapaianDialog.value = true;
  pencapaianLoading.value = true;
  try {
    const res = await penjadwalanPpicService.getPencapaian(item.Nomor);
    pencapaianDataSo.value = res.data.data.So;
    pencapaianDataMap.value = res.data.data.Map;
    loadPencapaianTab("SO");
  } catch {
    toast.error(`Gagal memuat pencapaian ${item.Nomor}`);
  } finally {
    pencapaianLoading.value = false;
  }
};

const loadPencapaianTab = (tab: "SO" | "MAP") => {
  const d = tab === "MAP" ? pencapaianDataMap.value : pencapaianDataSo.value;
  if (!d) return;
  pencapaianRencana.value = d.Rencana;
  pencapaianRealisasi.value = d.Realisasi;
  tidakTercapaiRows.value = d.TidakTercapai.map((r: any) => ({
    Id: r.Id,
    kategori: r.Kategori,
    keterangan: r.Keterangan,
    pcs: r.Pcs,
  }));
  tambahanRows.value = d.Tambahan.map((r: any) => ({
    Id: r.Id,
    kategori: r.Kategori,
    keterangan: r.Keterangan,
    pcs: r.Pcs,
  }));
};

const switchPencapaianTab = (tab: "SO" | "MAP") => {
  activePencapaianTab.value = tab;
  loadPencapaianTab(tab);
};

const addTidakTercapaiRow = () =>
  tidakTercapaiRows.value.push({ kategori: "", keterangan: "", pcs: 0 });
const removeTidakTercapaiRow = (i: number) =>
  tidakTercapaiRows.value.splice(i, 1);
const addTambahanRow = () =>
  tambahanRows.value.push({ kategori: "", keterangan: "", pcs: 0 });
const removeTambahanRow = (i: number) => tambahanRows.value.splice(i, 1);

const savePencapaian = async () => {
  pencapaianSaving.value = true;
  try {
    await penjadwalanPpicService.savePencapaian(pencapaianNomor.value, {
      tidakTercapai: tidakTercapaiRows.value,
      tambahan: tambahanRows.value,
      group: activePencapaianTab.value === "MAP" ? "MAP" : undefined,
    });
    toast.success("Pencapaian berhasil disimpan.");
    // Perbarui cache lokal supaya kalau user pindah tab tanpa reload,
    // datanya tetap sinkron dengan yang baru disimpan.
    const target =
      activePencapaianTab.value === "MAP"
        ? "pencapaianDataMap"
        : "pencapaianDataSo";
    if (activePencapaianTab.value === "MAP" && pencapaianDataMap.value) {
      pencapaianDataMap.value.TidakTercapai = tidakTercapaiRows.value.map(
        (r) => ({
          Id: r.Id,
          Kategori: r.kategori,
          Keterangan: r.keterangan,
          Pcs: r.pcs,
        }),
      );
      pencapaianDataMap.value.Tambahan = tambahanRows.value.map((r) => ({
        Id: r.Id,
        Kategori: r.kategori,
        Keterangan: r.keterangan,
        Pcs: r.pcs,
      }));
    } else if (pencapaianDataSo.value) {
      pencapaianDataSo.value.TidakTercapai = tidakTercapaiRows.value.map(
        (r) => ({
          Id: r.Id,
          Kategori: r.kategori,
          Keterangan: r.keterangan,
          Pcs: r.pcs,
        }),
      );
      pencapaianDataSo.value.Tambahan = tambahanRows.value.map((r) => ({
        Id: r.Id,
        Kategori: r.kategori,
        Keterangan: r.keterangan,
        Pcs: r.pcs,
      }));
    }
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menyimpan pencapaian.");
  } finally {
    pencapaianSaving.value = false;
  }
};

const onExport = async () => {
  const rawData =
    baseBrowseRef.value?.getFilteredItems?.() ?? items.value ?? [];
  if (!rawData.length) {
    toast.warning("Tidak ada data untuk diekspor.");
    return;
  }
  isExporting.value = true;
  try {
    const detailPerNomor: Record<string, DetailRow[]> = {
      ...detailCache.value,
    };
    const belumAda = rawData.filter(
      (r: BrowseItem) => !detailPerNomor[r.Nomor],
    );
    if (belumAda.length) {
      const results = await Promise.all(
        belumAda.map((r: BrowseItem) =>
          penjadwalanPpicService.getDetail(r.Nomor).then((res) => ({
            nomor: r.Nomor,
            data: res.data.data ?? [],
          })),
        ),
      );
      results.forEach((r) => (detailPerNomor[r.nomor] = r.data));
      detailCache.value = { ...detailCache.value, ...detailPerNomor };
    }

    const allRows: DetailRow[] = [];
    for (const periode of rawData as BrowseItem[]) {
      const rows = detailPerNomor[periode.Nomor] || [];
      allRows.push(...rows);
    }

    const uniqueSpks = Array.from(
      new Set(
        allRows.map((d) => d.SpkRef).filter((s): s is string => Boolean(s)),
      ),
    );

    const riwayatMap: Record<string, RiwayatKirim[]> = {};
    const BATCH_SIZE = 15;
    for (let i = 0; i < uniqueSpks.length; i += BATCH_SIZE) {
      const batch = uniqueSpks.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map((spk) =>
          penjadwalanPpicService
            .getRiwayatKirim(spk)
            .then((res) => {
              riwayatMap[spk] = res.data.data ?? [];
            })
            .catch(() => {
              riwayatMap[spk] = [];
            }),
        ),
      );
    }

    // ponytail: tabel flat 1 sheet per SJ/SO; tanpa SJ tetap 1 baris
    const exportRows: any[] = [];
    for (const periode of rawData as BrowseItem[]) {
      const rows = (detailPerNomor[periode.Nomor] || []).filter((d) =>
        matchAdvDetail(d),
      );
      if (!rows.length) {
        exportRows.push({
          PeriodeNomor: periode.Nomor,
          Cabang: periode.Cabang,
          TglAwal: formatTanggal(periode.TglAwal),
          TglAkhir: formatTanggal(periode.TglAkhir),
          Tipe: "",
          Nomor: "",
          Nama: "",
          Pesan: "",
          Kirim: "",
          Kurang: "",
          Rencana: "",
          NoSj: "",
          QtySj: "",
          TglSj: "",
        });
        continue;
      }

      for (const d of rows) {
        const riwayat = d.SpkRef ? riwayatMap[d.SpkRef] || [] : [];
        if (riwayat.length > 0) {
          for (const rw of riwayat) {
            exportRows.push({
              PeriodeNomor: periode.Nomor,
              Cabang: periode.Cabang,
              TglAwal: formatTanggal(periode.TglAwal),
              TglAkhir: formatTanggal(periode.TglAkhir),
              Tipe: d.PjwdTipe === "MAP" ? "MAP" : "SO",
              Nomor: nomorTampil(d),
              Nama: d.Nama,
              Pesan: Number(d.Pesan) || 0,
              Kirim: Number(d.Kirim) || 0,
              Kurang: Number(d.Kurang) || 0,
              Rencana: Number(d.Rencana) || 0,
              NoSj: rw.Nomor,
              QtySj: Number(rw.Qty) || 0,
              TglSj: formatTanggal(rw.Tanggal),
            });
          }
        } else {
          exportRows.push({
            PeriodeNomor: periode.Nomor,
            Cabang: periode.Cabang,
            TglAwal: formatTanggal(periode.TglAwal),
            TglAkhir: formatTanggal(periode.TglAkhir),
            Tipe: d.PjwdTipe === "MAP" ? "MAP" : "SO",
            Nomor: nomorTampil(d),
            Nama: d.Nama,
            Pesan: Number(d.Pesan) || 0,
            Kirim: Number(d.Kirim) || 0,
            Kurang: Number(d.Kurang) || 0,
            Rencana: Number(d.Rencana) || 0,
            NoSj: "",
            QtySj: "",
            TglSj: "",
          });
        }
      }
    }

    await exportExcelSingle(
      `Komitmen_Kirim_${filterStart.value}_${filterEnd.value}.xlsx`,
      "Komitmen Kirim",
      [
        { header: "No. Periode", key: "PeriodeNomor" },
        { header: "Cabang", key: "Cabang", align: "center" },
        { header: "Tgl Awal", key: "TglAwal", align: "center" },
        { header: "Tgl Akhir", key: "TglAkhir", align: "center" },
        { header: "Tipe", key: "Tipe", align: "center" },
        { header: "Nomor", key: "Nomor" },
        { header: "Nama", key: "Nama" },
        { header: "Pesan", key: "Pesan", align: "right", numFmt: "#,##0" },
        { header: "Kirim", key: "Kirim", align: "right", numFmt: "#,##0" },
        { header: "Kurang", key: "Kurang", align: "right", numFmt: "#,##0" },
        { header: "Rencana", key: "Rencana", align: "right", numFmt: "#,##0" },
        { header: "NO SJ", key: "NoSj" },
        { header: "QTY", key: "QtySj", align: "right", numFmt: "#,##0" },
        { header: "TANGGAL", key: "TglSj", align: "center" },
      ],
      exportRows,
    );
  } catch {
    toast.error("Gagal export.");
  } finally {
    isExporting.value = false;
  }
};

const buildDetailColumns = (cabang: string) => {
  const cols: any[] = [
    { header: "Tipe", key: "Tipe", align: "center" },
    { header: "Cabang", key: "Cabang", align: "center" },
    { header: "Tanggal", key: "Tanggal" },
    { header: "Nomor", key: "NomorSo" },
    { header: "Nama", key: "Nama" },
  ];
  if (showStatusBahan(cabang)) {
    cols.push(
      { header: "Status Bahan", key: "StatusBahan", align: "center" },
      { header: "Est. Kedatangan", key: "EstimasiKedatangan", align: "center" },
    );
  }
  if (showPanjangLebar(cabang)) {
    cols.push(
      { header: "Panjang", key: "Panjang", align: "right", numFmt: "#,##0.00" },
      { header: "Lebar", key: "Lebar", align: "right", numFmt: "#,##0.00" },
    );
  }
  cols.push(
    { header: "Pesan", key: "Pesan", align: "right", numFmt: "#,##0" },
    { header: "Kirim", key: "Kirim", align: "right", numFmt: "#,##0" },
    { header: "Kurang", key: "Kurang", align: "right", numFmt: "#,##0" },
    { header: "Rencana", key: "Rencana", align: "right", numFmt: "#,##0" },
    { header: "Ket. Rencana", key: "KetRencana" },
    {
      header: "Realisasi Minggu Lalu",
      key: "RealisasiLalu",
      align: "right",
      numFmt: "#,##0",
    },
    {
      header: "Realisasi Minggu Ini",
      key: "Realisasi",
      align: "right",
      numFmt: "#,##0",
    },
    { header: "Permintaan Kirim", key: "PermintaanKirim", align: "center" },
    { header: "Permintaan", key: "StatusPermintaan", align: "center" },
    {
      header: "Qty Kesepakatan",
      key: "QtyKesepakatan",
      align: "right",
      numFmt: "#,##0",
    },
    { header: "Kesepakatan", key: "Kesepakatan", align: "center" },
    { header: "Breakdown Kesepakatan", key: "BreakdownKesepakatan" },
    { header: "Ket Kesepakatan", key: "KetKesepakatan" },
  );
  return cols;
};

const onExportDetail = async (tipe: "SO" | "MAP") => {
  showExportDetailChoice.value = false; // ⬅ BARU: tutup dialog pilihan
  const rawData =
    baseBrowseRef.value?.getFilteredItems?.() ?? items.value ?? [];
  if (!rawData.length) {
    toast.warning("Tidak ada data untuk diekspor.");
    return;
  }
  isExportingDetail.value = true;
  try {
    const detailPerNomor: Record<string, DetailRow[]> = {
      ...detailCache.value,
    };
    const belumAda = rawData.filter(
      (r: BrowseItem) => !detailPerNomor[r.Nomor],
    );
    if (belumAda.length) {
      const results = await Promise.all(
        belumAda.map((r: BrowseItem) =>
          penjadwalanPpicService.getDetail(r.Nomor).then((res) => ({
            nomor: r.Nomor,
            data: res.data.data ?? [],
          })),
        ),
      );
      results.forEach((r) => (detailPerNomor[r.nomor] = r.data));
    }

    const usedNames = new Set<string>();
    const sanitizeSheetName = (raw: string) => {
      let name = raw.replace(/[\\/?*[\]:]/g, "-").trim();
      if (!name) name = "Periode";
      name = name.slice(0, 31);
      let final = name;
      let i = 2;
      while (usedNames.has(final)) {
        const suffix = `(${i})`;
        final = name.slice(0, 31 - suffix.length) + suffix;
        i++;
      }
      usedNames.add(final);
      return final;
    };

    const sheets: any[] = [];
    for (const periode of rawData as BrowseItem[]) {
      // ⬅ BARU: filter dulu sesuai tipe yang dipilih, sebelum dipakai
      const detailRows = filterByTipe(
        detailPerNomor[periode.Nomor] || [],
        tipe,
      ).filter((d) => matchAdvDetail(d));
      if (!detailRows.length) continue;

      const columns = buildDetailColumns(periode.Cabang);

      const rows = detailRows.map((d) => ({
        Tipe: d.PjwdTipe === "MAP" ? "MAP" : "SO",
        Cabang: periode.Cabang,
        Tanggal: formatTanggal(d.Tanggal),
        NomorSo: nomorTampil(d),
        Nama: d.Nama,
        StatusBahan: d.StatusBahan || "",
        EstimasiKedatangan: d.EstimasiKedatangan
          ? formatTanggal(d.EstimasiKedatangan)
          : "",
        Panjang: Number(d.Panjang) || 0,
        Lebar: Number(d.Lebar) || 0,
        Pesan: Number(d.Pesan) || 0,
        Kirim: Number(d.Kirim) || 0,
        Kurang: Number(d.Kurang) || 0,
        Rencana: Number(d.Rencana) || 0,
        KetRencana: d.KetRencana || "",
        RealisasiLalu: Number(d.RealisasiLalu) || 0,
        Realisasi: Number(d.Realisasi) || 0,
        PermintaanKirim: formatTanggal(d.PermintaanKirim),
        StatusPermintaan: d.StatusPermintaan,
        QtyKesepakatan: Number(d.QtyKesepakatan) || 0,
        Kesepakatan: formatTanggal(d.Kesepakatan),
        BreakdownKesepakatan: teksBreakdown(d),
        KetKesepakatan: d.KetKesepakatan || "",
      }));

      // ⬅ DIUBAH: cuma satu baris total, sesuai tipe yang dipilih
      // (sebelumnya selalu dua baris — Total SO dan Total MAP — karena
      // export lama mencampur keduanya dalam satu sheet)
      const totalRencana = detailRows.reduce(
        (sum, d) => sum + (Number(d.Rencana) || 0),
        0,
      );
      rows.push({
        Tipe: tipe,
        Cabang: "",
        Tanggal: "",
        NomorSo: "",
        Nama:
          tipe === "MAP" ? "TOTAL RENCANA MAP (SAMPEL)" : "TOTAL RENCANA SO",
        Pesan: "" as any,
        Kirim: "" as any,
        Kurang: "" as any,
        Rencana: totalRencana,
        KetRencana: "",
        RealisasiLalu: "" as any,
        Realisasi: "" as any,
        PermintaanKirim: "",
        StatusPermintaan: "",
        Kesepakatan: "",
        KetKesepakatan: "",
        _isSummary: true,
      } as any);

      sheets.push({
        sheetName: sanitizeSheetName(
          `${periode.Cabang} ${formatTanggal(periode.TglAwal)}-${formatTanggal(periode.TglAkhir)}`,
        ),
        title: `${periode.Cabang} - ${formatTanggal(periode.TglAwal)} s/d ${formatTanggal(periode.TglAkhir)}`,
        headerColor: "FFEB3B",
        columns,
        rows,
        rowStyleFn: (row: any) =>
          row._isSummary
            ? { fillColor: "FFD54F", fontColor: "212121", bold: true }
            : rowStyleForStatus(row.StatusPermintaan),
      });
    }

    if (!sheets.length) {
      toast.warning(
        `Tidak ada detail ${tipe === "MAP" ? "MAP/Sampel" : "SO"} untuk periode yang ditampilkan.`,
      );
      return;
    }

    // ⬅ BARU: nama file ikut menyebut tipe yang diekspor
    await exportExcel(
      `Komitmen_Kirim_Detail_${tipe}_${filterStart.value}_${filterEnd.value}.xlsx`,
      sheets,
    );
  } catch (e) {
    console.error(e);
    toast.error("Gagal export detail.");
  } finally {
    isExportingDetail.value = false;
  }
};

const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("id-ID");
const fmtPersen = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const warnaKap = (p: number) =>
  p > 100 ? "error" : p >= 85 ? "warning" : "success";

const showRiwayatDialog = ref(false);
const riwayatLoading = ref(false);
const riwayatJudul = ref("");
const riwayatList = ref<RiwayatKirim[]>([]);
const riwayatTotal = computed(() =>
  riwayatList.value.reduce((s, r) => s + (Number(r.Qty) || 0), 0),
);

const openRiwayat = async (d: DetailRow) => {
  if (!d.SpkRef) return;
  riwayatJudul.value = `${nomorTampil(d)} — ${d.Nama}`;
  riwayatList.value = [];
  showRiwayatDialog.value = true;
  riwayatLoading.value = true;
  try {
    const res = await penjadwalanPpicService.getRiwayatKirim(d.SpkRef);
    riwayatList.value = res.data.data ?? [];
  } catch {
    toast.error("Gagal memuat riwayat kirim.");
  } finally {
    riwayatLoading.value = false;
  }
};

const teksBreakdown = (d: DetailRow) =>
  (d.KesepakatanBd ?? [])
    .map((b) => `${formatTanggal(b.Tanggal)}: ${fmt(b.Qty)}`)
    .join("; ");
const showPanjangLebar = (cabang: string) => ["P02", "P05"].includes(cabang);
const showStatusBahan = (cabang: string) => ["P01", "P04"].includes(cabang);
const statusBahanClass = (s?: string) => {
  if (s === "Ready" || s === "Sudah realisasi") return "sb-ready";
  if (s === "PO") return "sb-po";
  if (s === "MKB belum dibuat") return "sb-none";
  return "sb-warn";
};
const nomorTampil = (d: DetailRow) =>
  d.Nomor || d.NomorMap || d.NomorMh || d.NomorPen || d.NomorPraOrder || "-";

loadCabang();
fetchData();
checkUnnotifiedMap();
</script>

<template>
  <KomitmenKaosanBrowse v-if="modulKaosan" @kembali="modulKaosan = false" />
  <BaseBrowse
    v-else
    ref="baseBrowseRef"
    title="Komitmen Kirim"
    menu-id="176"
    :icon="IconCalendarWeek"
    :headers="headers"
    :items="displayItems"
    :is-loading="isLoading"
    v-model:selected="selected"
    :expanded="expandedRows"
    @update:expanded="handleExpand"
    show-expand
    :can-insert="canCreate"
    :can-edit="true"
    :can-delete="false"
    :can-export="false"
    item-value="Nomor"
    :row-props-fn="rowPropsFn"
    :filter-state="filterState"
    @update:filter-state="onFilterStateRestored"
    @refresh="fetchData"
    @add="handleAdd"
    @edit="handleEdit"
  >
    <template #filter-left>
      <div class="date-filter">
        <span class="f-label" style="margin-left: 10px">Periode</span>
        <div class="date-with-day">
          <TanggalInput
            v-model="filterStart"
            class="f-date"
            ikon
            placeholder="Pilih tanggal"
          />
          <span class="f-day">{{ hariStart }}</span>
        </div>
        <span class="f-sep">sd</span>
        <div class="date-with-day">
          <TanggalInput
            v-model="filterEnd"
            class="f-date"
            ikon
            placeholder="Pilih tanggal"
          />
          <span class="f-day">{{ hariEnd }}</span>
        </div>
        <span class="f-label">Cabang</span>
        <select v-model="filterCabang" class="f-select">
          <option value="">Semua Cabang</option>
          <option v-for="c in cabangOptions" :key="c.value" :value="c.value">
            {{ c.title }}
          </option>
        </select>

        <v-menu
          v-model="showAdvFilterMenu"
          :close-on-content-click="false"
          location="bottom start"
          offset="6"
        >
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              size="small"
              height="26"
              variant="outlined"
              :color="advFilterActiveCount > 0 ? 'primary' : 'grey-darken-1'"
              class="px-2 ml-1"
            >
              <IconFilter :size="14" style="margin-right: 4px" />
              Filter Lanjutan
              <span v-if="advFilterActiveCount > 0" class="adv-badge">
                {{ advFilterActiveCount }}
              </span>
            </v-btn>
          </template>

          <v-card class="pa-3 rounded-lg" width="300" elevation="6">
            <div
              class="d-flex align-center justify-space-between mb-2 pb-1 border-b"
            >
              <div class="adv-pop-title">
                <IconFilter :size="15" class="mr-1 text-primary" />
                Filter Lanjutan
              </div>
              <v-btn
                v-if="advFilterActiveCount > 0"
                variant="text"
                color="error"
                size="x-small"
                density="compact"
                @click="resetAdvFilter"
              >
                <IconFilterOff :size="12" class="mr-1" />
                Reset ({{ advFilterActiveCount }})
              </v-btn>
            </div>

            <div class="adv-pop-body">
              <div class="adv-group">
                <label class="adv-lbl">Status Dokumen</label>
                <select v-model="advFilter.statusDokumen" class="adv-sel">
                  <option value="">Semua (Open & Closed)</option>
                  <option value="OPEN">Open (Belum Selesai)</option>
                  <option value="CLOSED">Closed (Selesai)</option>
                </select>
              </div>

              <div class="adv-group">
                <label class="adv-lbl">Tipe Item</label>
                <select v-model="advFilter.tipeItem" class="adv-sel">
                  <option value="">Semua Tipe</option>
                  <option value="SO">Sales Order (SO)</option>
                  <option value="MAP">MAP (Sampel)</option>
                  <option value="PRAORDER">Pra Order</option>
                </select>
              </div>

              <div class="adv-group">
                <label class="adv-lbl">Status Pengiriman</label>
                <select v-model="advFilter.statusKirim" class="adv-sel">
                  <option value="">Semua Status Kirim</option>
                  <option value="BELUM">Belum Kirim (Kirim = 0)</option>
                  <option value="SEBAGIAN">Kirim Sebagian</option>
                  <option value="LENGKAP">Lengkap (Tuntas)</option>
                </select>
              </div>

              <div class="adv-group">
                <label class="adv-lbl">Status Kesepakatan</label>
                <select v-model="advFilter.statusKesepakatan" class="adv-sel">
                  <option value="">Semua Status Kesepakatan</option>
                  <option value="SUDAH">Sudah Ada Kesepakatan</option>
                  <option value="BELUM">Belum Ada Kesepakatan</option>
                  <option value="BREAKDOWN">Punya Breakdown</option>
                </select>
              </div>
            </div>

            <div class="d-flex justify-end pt-2 mt-2 border-t">
              <v-btn
                size="x-small"
                variant="tonal"
                color="primary"
                @click="showAdvFilterMenu = false"
              >
                Selesai
              </v-btn>
            </div>
          </v-card>
        </v-menu>
        <input
          v-model="globalSearch"
          type="text"
          class="f-search"
          placeholder="Cari di detail (nomor / nama / ket)..."
        />
        <v-progress-circular
          v-if="isSearching"
          indeterminate
          size="16"
          width="2"
          color="primary"
        />
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        variant="outlined"
        color="deep-purple"
        @click="modulKaosan = true"
      >
        <template #prepend><IconCalendarWeek :size="14" /></template>
        Kaosan
      </v-btn>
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
        variant="outlined"
        color="primary"
        :disabled="selected.length !== 1"
        @click="openPreview"
      >
        <template #prepend><IconEye :size="14" /></template>
        Preview
      </v-btn>
      <v-btn
        size="small"
        variant="outlined"
        color="deep-purple"
        :disabled="selected.length !== 1"
        @click="openPencapaian"
      >
        <template #prepend><IconReportAnalytics :size="14" /></template>
        Pencapaian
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
        color="success"
        :loading="isExportingDetail"
        @click="showExportDetailChoice = true"
      >
        <IconListDetails :size="14" style="margin-right: 4px" />
        Export Detail
      </v-btn>
    </template>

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
    <template #item.KapasitasMenit="{ item }">
      <span v-if="item.KapasitasMenit !== null">{{
        fmt(Math.round(item.KapasitasMenit))
      }}</span>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.TotalMenitOrder="{ item }">
      <span
        v-if="item.TotalMenitOrder !== null"
        :title="
          item.KapasitasTanpaSmv
            ? `${fmt(item.KapasitasTanpaSmv)} pcs belum punya SMV, belum masuk hitungan`
            : ''
        "
      >
        {{ fmt(Math.round(item.TotalMenitOrder))
        }}{{ item.KapasitasTanpaSmv ? " *" : "" }}
      </span>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.KapasitasPersen="{ item }">
      <v-chip
        v-if="item.KapasitasPersen !== null"
        size="x-small"
        variant="flat"
        :color="warnaKap(item.KapasitasPersen)"
        class="font-weight-bold"
      >
        {{ fmtPersen(item.KapasitasPersen) }}%
      </v-chip>
      <span v-else class="text-grey">-</span>
    </template>
    <template #item.TglAwal="{ item }">{{
      formatTanggal(item.TglAwal)
    }}</template>
    <template #item.TglAkhir="{ item }">{{
      formatTanggal(item.TglAkhir)
    }}</template>

    <!-- ── Expand: tabel detail SO periode ini ── -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div v-if="detailLoading.has(item.Nomor)" class="expand-loading">
          <v-progress-circular indeterminate color="primary" size="20" />
          <span>Memuat detail...</span>
        </div>

        <div v-else-if="detailCache[item.Nomor]">
          <div class="mini-tab-switch">
            <button
              type="button"
              :class="{ active: getExpandTab(item.Nomor) === 'SO' }"
              @click="setExpandTab(item.Nomor, 'SO')"
            >
              SO ({{ item.JumlahSO }})
            </button>
            <button
              type="button"
              :class="{ active: getExpandTab(item.Nomor) === 'MAP' }"
              @click="setExpandTab(item.Nomor, 'MAP')"
            >
              MAP — Sampel ({{ item.JumlahMap }})
            </button>
          </div>

          <div class="dt-scroll">
            <table class="dt dt-detail">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th class="nomor-nama-header">Nomor / Nama SO</th>
                  <th v-if="showStatusBahan(item.Cabang)" class="tc">
                    Status Bahan
                  </th>
                  <th v-if="showStatusBahan(item.Cabang)" class="tc">
                    Est. Kedatangan
                  </th>
                  <th v-if="showPanjangLebar(item.Cabang)" class="tr">
                    Panjang
                  </th>
                  <th v-if="showPanjangLebar(item.Cabang)" class="tr">Lebar</th>
                  <th class="tr">Pesan</th>
                  <th class="tr">Kirim</th>
                  <th class="tr">Kurang</th>
                  <th class="tr">Rencana</th>
                  <th class="tr">Real. Mgg Lalu</th>
                  <th class="tr">Real. Mgg Ini</th>
                  <th class="tc">Permintaan Kirim</th>
                  <th class="tc">Permintaan</th>
                  <th class="tr">Qty Kesepakatan</th>
                  <th>Kesepakatan</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="d in filterDetail(
                    detailCache[item.Nomor],
                    getExpandTab(item.Nomor),
                    globalSearch,
                  )"
                  :key="d.PjwdId"
                  :class="detailRowClass(d)"
                >
                  <td>{{ formatTanggal(d.Tanggal) }}</td>
                  <td class="nomor-nama-cell">
                    <div class="mono">{{ nomorTampil(d) }}</div>
                    <div>{{ d.Nama }}</div>
                    <div
                      v-if="d.NomorPraOrder && d.Nomor"
                      class="praorder-badge"
                    >
                      dari {{ d.NomorPraOrder }}
                    </div>
                    <div v-if="d.KetRencana" class="ket-rencana-note">
                      📝 {{ d.KetRencana }}
                    </div>
                  </td>
                  <td v-if="showStatusBahan(item.Cabang)" class="tc">
                    <span
                      v-if="d.StatusBahan"
                      class="sb-badge"
                      :class="statusBahanClass(d.StatusBahan)"
                      >{{ d.StatusBahan }}</span
                    >
                    <span v-else class="text-grey">-</span>
                  </td>
                  <td v-if="showStatusBahan(item.Cabang)" class="tc">
                    {{
                      d.EstimasiKedatangan
                        ? formatTanggal(d.EstimasiKedatangan)
                        : "-"
                    }}
                  </td>
                  <td v-if="showPanjangLebar(item.Cabang)" class="tr">
                    {{ fmt(d.Panjang) }}
                  </td>
                  <td v-if="showPanjangLebar(item.Cabang)" class="tr">
                    {{ fmt(d.Lebar) }}
                  </td>
                  <td class="tr">{{ fmt(d.Pesan) }}</td>
                  <td class="tr">{{ fmt(d.Kirim) }}</td>
                  <td
                    class="tr"
                    :class="{ 'text-red fw': Number(d.Kurang) > 0 }"
                  >
                    {{ fmt(d.Kurang) }}
                  </td>
                  <td class="tr">{{ fmt(d.Rencana) }}</td>
                  <td class="tr">{{ fmt(d.RealisasiLalu) }}</td>
                  <td class="tr">{{ fmt(d.Realisasi) }}</td>
                  <td class="tc">{{ formatTanggal(d.PermintaanKirim) }}</td>
                  <td class="tc">
                    <v-chip
                      size="x-small"
                      :color="
                        d.StatusPermintaan === 'CLOSE' ? 'success' : 'grey'
                      "
                      variant="flat"
                    >
                      {{ d.StatusPermintaan }}
                    </v-chip>
                  </td>
                  <td class="tr">
                    {{ d.QtyKesepakatan ? fmt(d.QtyKesepakatan) : "-" }}
                  </td>
                  <td class="kesepakatan-cell">
                    <span v-if="d.Kesepakatan" class="kesepakatan-tgl">{{
                      formatTanggal(d.Kesepakatan)
                    }}</span>
                    <span v-if="d.KetKesepakatan" class="kesepakatan-ket">
                      — {{ d.KetKesepakatan }}</span
                    >
                    <span v-if="!d.Kesepakatan" class="text-grey">-</span>
                    <div v-if="d.KesepakatanBd?.length" class="bd-list">
                      <div
                        v-for="(b, i) in d.KesepakatanBd"
                        :key="i"
                        class="bd-item"
                      >
                        {{ formatTanggal(b.Tanggal) }} — {{ fmt(b.Qty) }}
                      </div>
                    </div>
                    <div v-if="d.SpkRef">
                      <button
                        type="button"
                        class="btn-riwayat"
                        @click.stop="openRiwayat(d)"
                      >
                        Riwayat kirim
                      </button>
                    </div>
                  </td>
                </tr>
                <tr
                  v-if="
                    !filterDetail(
                      detailCache[item.Nomor],
                      getExpandTab(item.Nomor),
                      globalSearch,
                    ).length
                  "
                >
                  <td
                    :colspan="
                      12 +
                      (showPanjangLebar(item.Cabang) ? 2 : 0) +
                      (showStatusBahan(item.Cabang) ? 2 : 0)
                    "
                    class="empty-row"
                  >
                    <template v-if="globalSearch">
                      Tidak ada hasil untuk "{{ globalSearch }}".
                    </template>
                    <template v-else>
                      Belum ada
                      {{
                        getExpandTab(item.Nomor) === "MAP" ? "MAP/sampel" : "SO"
                      }}
                      ditambahkan di periode ini.
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-else class="expand-empty">Tidak ada data detail.</div>
      </div>
    </template>
  </BaseBrowse>

  <v-dialog v-model="showCloseDialog" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-blue-grey-darken-2 text-white pa-3 text-subtitle-1"
        >Konfirmasi Close Periode</v-card-title
      >
      <v-card-text class="pa-4"
        >Yakin ingin menutup periode <b>{{ selectedItem?.Nomor }}</b
        >?</v-card-text
      >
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

  <v-dialog v-model="showOpenDialog" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-teal-darken-2 text-white pa-3 text-subtitle-1"
        >Konfirmasi Buka Periode</v-card-title
      >
      <v-card-text class="pa-4"
        >Yakin ingin membuka periode <b>{{ selectedItem?.Nomor }}</b
        >?</v-card-text
      >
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

  <v-dialog v-model="showDeleteDialog" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-error text-white pa-3 text-subtitle-1"
        >Konfirmasi Hapus</v-card-title
      >
      <v-card-text class="pa-4"
        >Yakin ingin menghapus periode <b>{{ selectedItem?.Nomor }}</b
        >? Data tidak bisa dipulihkan.</v-card-text
      >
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

  <v-dialog v-model="showPreviewDialog" max-width="1400">
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-primary text-white pa-3 text-subtitle-1 d-flex align-center justify-space-between"
      >
        <span>Preview Komitmen Kirim — {{ previewNomor }}</span>
        <v-btn
          icon
          size="small"
          variant="text"
          color="white"
          @click="showPreviewDialog = false"
        >
          <IconX :size="18" />
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-0">
        <div v-if="previewLoading" class="expand-loading pa-4">
          <v-progress-circular indeterminate color="primary" size="20" />
          <span>Memuat detail...</span>
        </div>
        <template v-else>
          <div class="detail-toolbar pa-2">
            <div class="mini-tab-switch">
              <button
                type="button"
                :class="{ active: activePreviewTab === 'SO' }"
                @click="activePreviewTab = 'SO'"
              >
                SO
              </button>
              <button
                type="button"
                :class="{ active: activePreviewTab === 'MAP' }"
                @click="activePreviewTab = 'MAP'"
              >
                MAP — Sampel
              </button>
            </div>
            <input
              v-model="previewSearch"
              type="text"
              class="f-search"
              placeholder="Cari nomor / nama / keterangan..."
            />
          </div>
          <div class="dt-scroll dt-scroll-preview">
            <table class="dt dt-detail dt-preview">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Sumber</th>
                  <th class="nomor-nama-header">Nomor / Nama</th>
                  <th v-if="showPanjangLebar(previewCabang)" class="tr">
                    Panjang
                  </th>
                  <th v-if="showPanjangLebar(previewCabang)" class="tr">
                    Lebar
                  </th>
                  <th class="tr">Pesan</th>
                  <th class="tr">Kirim</th>
                  <th class="tr">Kurang</th>
                  <th class="tr">Rencana</th>
                  <th class="tr">Realisasi</th>
                  <th class="tc">Permintaan Kirim</th>
                  <th class="tc">Permintaan</th>
                  <th class="tr">Qty Kesepakatan</th>
                  <th>Kesepakatan</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="d in filterDetail(
                    previewDetail,
                    activePreviewTab,
                    previewSearch,
                  )"
                  :key="d.PjwdId"
                  :class="detailRowClass(d)"
                >
                  <td>{{ formatTanggal(d.Tanggal) }}</td>
                  <td>
                    <v-chip size="x-small" variant="tonal">{{
                      d.Sumber
                    }}</v-chip>
                  </td>
                  <td class="nomor-nama-cell">
                    <div class="mono">{{ nomorTampil(d) }}</div>
                    <div>{{ d.Nama }}</div>
                  </td>
                  <td v-if="showPanjangLebar(previewCabang)" class="tr">
                    {{ fmt(d.Panjang) }}
                  </td>
                  <td v-if="showPanjangLebar(previewCabang)" class="tr">
                    {{ fmt(d.Lebar) }}
                  </td>
                  <td class="tr">{{ fmt(d.Pesan) }}</td>
                  <td class="tr">{{ fmt(d.Kirim) }}</td>
                  <td
                    class="tr"
                    :class="{ 'text-red fw': Number(d.Kurang) > 0 }"
                  >
                    {{ fmt(d.Kurang) }}
                  </td>
                  <td class="tr">{{ fmt(d.Rencana) }}</td>
                  <td class="tr">{{ fmt(d.Realisasi) }}</td>
                  <td class="tc">{{ formatTanggal(d.PermintaanKirim) }}</td>
                  <td class="tc">
                    <v-chip
                      size="x-small"
                      :color="
                        d.StatusPermintaan === 'CLOSE' ? 'success' : 'grey'
                      "
                      variant="flat"
                    >
                      {{ d.StatusPermintaan }}
                    </v-chip>
                  </td>
                  <td class="tr">
                    {{ d.QtyKesepakatan ? fmt(d.QtyKesepakatan) : "-" }}
                  </td>
                  <td>
                    <span v-if="d.Kesepakatan" class="kesepakatan-tgl">{{
                      formatTanggal(d.Kesepakatan)
                    }}</span>
                    <span v-if="d.KetKesepakatan" class="kesepakatan-ket">
                      — {{ d.KetKesepakatan }}</span
                    >
                    <span v-if="!d.Kesepakatan" class="text-grey">-</span>
                    <div v-if="d.KesepakatanBd?.length" class="bd-list">
                      <div
                        v-for="(b, i) in d.KesepakatanBd"
                        :key="i"
                        class="bd-item"
                      >
                        {{ formatTanggal(b.Tanggal) }} — {{ fmt(b.Qty) }}
                      </div>
                    </div>
                    <div v-if="d.SpkRef">
                      <button
                        type="button"
                        class="btn-riwayat"
                        @click.stop="openRiwayat(d)"
                      >
                        Riwayat kirim
                      </button>
                    </div>
                  </td>
                </tr>
                <tr
                  v-if="
                    !filterDetail(
                      previewDetail,
                      activePreviewTab,
                      previewSearch,
                    ).length
                  "
                >
                  <td
                    :colspan="showPanjangLebar(previewCabang) ? 15 : 13"
                    class="empty-row"
                  >
                    <template v-if="previewSearch">
                      Tidak ada hasil untuk "{{ previewSearch }}".
                    </template>
                    <template v-else>
                      Belum ada
                      {{ activePreviewTab === "MAP" ? "MAP/sampel" : "SO" }} di
                      periode ini.
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showPencapaianDialog" max-width="650" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-deep-purple text-white pa-3 text-subtitle-1 d-flex align-center justify-space-between"
      >
        <span>Laporan Pencapaian — {{ pencapaianNomor }}</span>
        <v-btn
          icon
          size="small"
          variant="text"
          color="white"
          @click="showPencapaianDialog = false"
        >
          <IconX :size="18" />
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-4">
        <div v-if="pencapaianLoading" class="expand-loading">
          <v-progress-circular indeterminate color="primary" size="20" />
          <span>Memuat...</span>
        </div>
        <template v-else>
          <div class="mini-tab-switch mb-3">
            <button
              type="button"
              :class="{ active: activePencapaianTab === 'SO' }"
              @click="switchPencapaianTab('SO')"
            >
              Komitmen Kirim SO
            </button>
            <button
              type="button"
              :class="{ active: activePencapaianTab === 'MAP' }"
              @click="switchPencapaianTab('MAP')"
            >
              Komitmen Kirim MAP — Sampel
            </button>
          </div>

          <table class="dt dt-summary">
            <tbody>
              <tr>
                <td>Rencana</td>
                <td class="tr">{{ fmt(pencapaianRencana) }}</td>
              </tr>
              <tr>
                <td>Realisasi (Minggu Ini)</td>
                <td class="tr">{{ fmt(pencapaianRealisasi) }}</td>
              </tr>
              <tr class="fw">
                <td>Pencapaian</td>
                <td class="tr">{{ pencapaianPersen.toFixed(1) }}%</td>
              </tr>
            </tbody>
          </table>

          <div class="section-header mt-4 mb-1">
            <span class="section-title">Yang tidak tercapai</span>
            <v-btn
              size="x-small"
              variant="text"
              color="primary"
              @click="addTidakTercapaiRow"
              >+ Baris</v-btn
            >
          </div>
          <table class="dt dt-pencapaian">
            <thead>
              <tr>
                <th>Kategori</th>
                <th>Keterangan</th>
                <th class="tr">Pcs</th>
                <th class="tr">%</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in tidakTercapaiRows" :key="i">
                <td>
                  <v-combobox
                    v-model="r.kategori"
                    :items="KATEGORI_SUGGESTIONS"
                    density="compact"
                    hide-details
                    variant="underlined"
                  />
                </td>
                <td>
                  <v-text-field
                    v-model="r.keterangan"
                    density="compact"
                    hide-details
                    variant="underlined"
                  />
                </td>
                <td class="tr">
                  <v-text-field
                    v-model.number="r.pcs"
                    type="number"
                    density="compact"
                    hide-details
                    variant="underlined"
                    style="width: 90px"
                  />
                </td>
                <td class="tr">{{ rowPersen(r.pcs).toFixed(1) }}%</td>
                <td>
                  <v-btn
                    icon
                    size="x-small"
                    variant="text"
                    color="error"
                    @click="removeTidakTercapaiRow(i)"
                    ><IconX :size="14"
                  /></v-btn>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="section-header mt-4 mb-1">
            <span class="section-title">Tambahan</span>
            <v-btn
              size="x-small"
              variant="text"
              color="primary"
              @click="addTambahanRow"
              >+ Baris</v-btn
            >
          </div>
          <table class="dt dt-pencapaian">
            <thead>
              <tr>
                <th>Kategori</th>
                <th>Keterangan</th>
                <th class="tr">Pcs</th>
                <th class="tr">%</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in tambahanRows" :key="i">
                <td>
                  <v-combobox
                    v-model="r.kategori"
                    :items="KATEGORI_SUGGESTIONS"
                    density="compact"
                    hide-details
                    variant="underlined"
                  />
                </td>
                <td>
                  <v-text-field
                    v-model="r.keterangan"
                    density="compact"
                    hide-details
                    variant="underlined"
                  />
                </td>
                <td class="tr">
                  <v-text-field
                    v-model.number="r.pcs"
                    type="number"
                    density="compact"
                    hide-details
                    variant="underlined"
                    style="width: 90px"
                  />
                </td>
                <td class="tr">{{ rowPersen(r.pcs).toFixed(1) }}%</td>
                <td>
                  <v-btn
                    icon
                    size="x-small"
                    variant="text"
                    color="error"
                    @click="removeTambahanRow(i)"
                    ><IconX :size="14"
                  /></v-btn>
                </td>
              </tr>
            </tbody>
          </table>

          <table class="dt dt-total mt-3">
            <tbody>
              <tr class="fw">
                <td>Total Pencapaian</td>
                <td class="tr">{{ totalPencapaian.toFixed(1) }}%</td>
              </tr>
            </tbody>
          </table>
        </template>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="showPencapaianDialog = false"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn
          color="deep-purple"
          variant="elevated"
          :loading="pencapaianSaving"
          @click="savePencapaian"
          >Simpan</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showNotifDialog" max-width="900" persistent>
    <v-card
      class="rounded-lg"
      style="max-height: 90vh; display: flex; flex-direction: column"
    >
      <v-card-title
        class="bg-orange-darken-2 text-white pa-3 d-flex align-center flex-shrink-0"
        style="font-size: 15px; font-weight: 700"
      >
        <IconCalendarWeek :size="18" class="mr-2" />
        Komitmen Kirim Baru
      </v-card-title>
      <v-card-text class="pa-4" style="flex: 1; overflow-y: auto">
        <div v-if="notifPeriodeList.length" class="notif-sec">
          Sampel (MAP) baru
        </div>
        <div v-for="p in notifPeriodeList" :key="p.pjwNomor" class="mb-4">
          <div
            class="d-flex align-center justify-space-between mb-2"
            style="cursor: pointer"
            @click="openFromNotif(p.pjwNomor)"
          >
            <div>
              <span
                class="font-weight-bold text-primary"
                style="font-size: 13px"
                >{{ p.pjwNomor }}</span
              >
              <span class="text-grey ml-2" style="font-size: 13px">
                ({{ formatTanggal(p.tgl1) }} s/d {{ formatTanggal(p.tgl2) }},
                {{ p.cab }})
              </span>
            </div>
            <v-icon size="18" color="primary">mdi-arrow-right</v-icon>
          </div>
          <ul
            style="
              font-size: 13px;
              padding-left: 20px;
              margin: 0;
              line-height: 1.7;
            "
          >
            <li v-for="it in p.items" :key="it.pjwdId">
              <span class="mono">{{ it.mapNomor }}</span> — {{ it.nama }}
            </li>
          </ul>
        </div>

        <div v-if="notifSoList.length" class="notif-sec">
          SO baru (otomatis dari dateline)
          <span class="notif-count">{{ jumlahNotifSo }} SO</span>
        </div>
        <div v-for="p in notifSoList" :key="p.pjwNomor" class="mb-4">
          <div
            class="d-flex align-center justify-space-between mb-1"
            style="cursor: pointer"
            @click="openFromNotif(p.pjwNomor)"
          >
            <div>
              <span class="font-weight-bold text-primary notif-txt">{{
                p.pjwNomor
              }}</span>
              <span class="text-grey ml-2 notif-txt">
                ({{ formatTanggal(p.tgl1) }} s/d {{ formatTanggal(p.tgl2) }},
                {{ p.cab }}) — {{ p.items.length }} SO
              </span>
            </div>
            <v-icon size="18" color="primary">mdi-arrow-right</v-icon>
          </div>
          <ul class="notif-list">
            <li v-for="it in p.items" :key="it.pjwdId">
              <span class="mono">{{ it.soNomor }}</span> — {{ it.nama }}
              <span class="text-grey"
                >· dateline {{ formatTanggal(it.dateline) }} · Rencana
                {{ fmt(it.rencana) }}</span
              >
            </li>
          </ul>
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4 flex-shrink-0">
        <v-spacer />
        <v-btn variant="text" style="font-size: 13px" @click="closeNotifDialog"
          >Tutup</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showRiwayatDialog" max-width="520">
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white pa-3 rw-title">
        <div class="rw-title-main">Riwayat Kirim</div>
        <div class="rw-title-sub">{{ riwayatJudul }}</div>
      </v-card-title>
      <v-card-text class="pa-3">
        <div v-if="riwayatLoading" class="expand-loading">
          <v-progress-circular indeterminate color="primary" size="20" />
          <span>Memuat...</span>
        </div>
        <div v-else-if="!riwayatList.length" class="rw-empty">
          Belum ada SJ untuk SPK ini.
        </div>
        <table v-else class="rw-tbl">
          <thead>
            <tr>
              <th style="width: 100px">Tgl Kirim</th>
              <th>No SJ</th>
              <th class="tr" style="width: 70px">Qty</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in riwayatList" :key="i">
              <td>{{ formatTanggal(r.Tanggal) }}</td>
              <td class="rw-sj">{{ r.Nomor }}</td>
              <td class="tr">{{ fmt(r.Qty) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2">Total terkirim</td>
              <td class="tr">{{ fmt(riwayatTotal) }}</td>
            </tr>
          </tfoot>
        </table>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="showRiwayatDialog = false">Tutup</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showExportDetailChoice" max-width="380" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-success text-white pa-3 text-subtitle-1"
        style="font-size: 13px; font-weight: 700"
      >
        Export Detail — Pilih Tipe
      </v-card-title>
      <v-card-text class="pa-4" style="font-size: 12px">
        Export akan mencakup periode yang sedang ditampilkan di grid, hanya
        untuk tipe yang dipilih.
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="showExportDetailChoice = false"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn
          variant="outlined"
          color="primary"
          :loading="isExportingDetail"
          @click="onExportDetail('SO')"
        >
          Komitmen SO
        </v-btn>
        <v-btn
          variant="elevated"
          color="success"
          :loading="isExportingDetail"
          @click="onExportDetail('MAP')"
        >
          Komitmen MAP
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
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
.f-select {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 4px;
  font-size: 11px;
  outline: none;
  background: white;
}
.f-select:focus {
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

.dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  background: white;
}
.dt thead th {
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
  vertical-align: top;
}
.dt.dt-detail {
  table-layout: fixed !important;
  width: 100% !important;
}
.dt.dt-detail th.nomor-nama-header,
.dt.dt-detail td.nomor-nama-cell {
  width: 260px !important;
  max-width: 260px !important;
}
.dt.dt-detail td.nomor-nama-cell,
.dt.dt-detail td.nomor-nama-cell * {
  white-space: normal !important;
  word-break: break-word !important;
  overflow-wrap: anywhere !important;
}
.dt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
.dt tbody tr:hover td {
  background: #e8f5e9 !important;
}
.dt tbody tr.row-done td {
  background: #e3f2fd;
}
.dt tbody tr.row-necessary td {
  background: #b71c1c !important;
  color: white;
  font-weight: 700;
}
.dt-scroll {
  max-height: 340px;
  overflow-y: auto;
  overflow-x: auto;
}
.dt thead th {
  position: sticky;
  top: 0;
  z-index: 2;
}
.row-necessary .kesepakatan-tgl,
.row-necessary .kesepakatan-ket {
  color: #ffffff !important;
}
.dt tbody tr.row-partial td {
  background: #fff3e0;
}
.dt-pencapaian tbody td {
  vertical-align: middle;
  padding-top: 2px;
  padding-bottom: 2px;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.section-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #424242;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.dt-summary {
  font-size: 13px;
}
.dt-summary td {
  padding: 5px 8px;
}
.dt-summary tr.fw td {
  font-size: 14px;
  color: #6a1b9a;
}

.dt-pencapaian tbody td {
  vertical-align: middle;
  padding-top: 2px;
  padding-bottom: 2px;
}

.dt-total {
  font-size: 14px;
}
.dt-total td {
  padding: 8px;
  border-top: 2px solid #6a1b9a;
}
.dt-total tr.fw td {
  color: #6a1b9a;
}

.tr {
  text-align: right !important;
}
.tc {
  text-align: center !important;
}
.fw {
  font-weight: bold;
}
.mono {
  font-weight: 700;
}
.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 12px;
  font-size: 11px;
}
.praorder-badge {
  display: inline-block;
  margin-top: 2px;
  font-size: 9px;
  background: #1565c0;
  color: white;
  padding: 1px 6px;
  border-radius: 8px;
}
.ket-rencana-note {
  margin-top: 2px;
  font-size: 9.5px;
  font-style: italic;
  color: #e65100;
}
.kesepakatan-tgl {
  font-weight: 700;
  color: #e65100;
}
.kesepakatan-ket {
  color: #757575;
}
.mini-tab-switch {
  display: flex;
  gap: 4px;
  margin-bottom: 6px;
  padding-left: 2px;
}
.mini-tab-switch button {
  padding: 3px 10px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  background: white;
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  color: #555;
}
.mini-tab-switch button.active {
  background: #1565c0;
  color: white;
  border-color: #1565c0;
}
.detail-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.detail-toolbar .mini-tab-switch {
  margin-bottom: 0;
}
.f-search {
  height: 26px;
  width: 260px;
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
.dt-scroll-preview {
  max-height: 70vh;
}
/* Preview: lebar mengikuti isi, scroll horizontal kalau melebihi dialog */
.dt.dt-detail.dt-preview {
  table-layout: auto !important;
  width: 100% !important;
  min-width: max-content;
}
/* Semua sel selain Nomor/Nama tidak boleh wrap (tanggal, angka, chip) */
.dt.dt-detail.dt-preview th,
.dt.dt-detail.dt-preview td:not(.nomor-nama-cell) {
  white-space: nowrap !important;
}
.dt.dt-detail.dt-preview td.kesepakatan-cell {
  white-space: normal !important;
  min-width: 160px;
}
.kesepakatan-tgl {
  white-space: nowrap;
}
.bd-list {
  margin-top: 2px;
}
.bd-item {
  font-size: 11px;
  font-weight: 600;
  color: inherit;
}
.btn-riwayat {
  margin-top: 4px;
  padding: 1px 8px;
  border: 1px solid #90caf9;
  border-radius: 3px;
  background: #fff;
  color: #1565c0;
  font-size: 11px;
  line-height: 18px;
  cursor: pointer;
}
.btn-riwayat:hover {
  background: #e3f2fd;
}
.rw-title {
  white-space: normal !important;
  line-height: 1.3;
}
.rw-title-main {
  font-size: 14px;
  font-weight: 600;
}
.rw-title-sub {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 400;
  opacity: 0.9;
  word-break: break-word;
}
.rw-empty {
  font-size: 11px;
  color: #757575;
}
.rw-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.rw-tbl th,
.rw-tbl td {
  padding: 4px 8px;
  border-bottom: 1px solid #eee;
  color: #212121;
}
.rw-tbl th {
  background: #f5f5f5;
  text-align: left;
  font-weight: 600;
}
.rw-tbl th.tr,
.rw-tbl td.tr {
  text-align: right;
}
.rw-sj {
  font-weight: 600;
  white-space: nowrap;
}
.rw-tbl tfoot td {
  border-top: 2px solid #bdbdbd;
  border-bottom: none;
  font-weight: 700;
}
.notif-sec {
  display: flex;
  justify-content: space-between;
  margin: 4px 0 8px;
  padding-bottom: 3px;
  border-bottom: 1px solid #e0e0e0;
  font-size: 11px;
  font-weight: 700;
  color: #e65100;
}
.notif-count {
  font-weight: 400;
  color: #666;
}
.notif-txt {
  font-size: 11px;
}
.notif-list {
  margin: 0;
  padding-left: 20px;
  font-size: 11px;
  line-height: 1.7;
}
.adv-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: #1976d2;
  color: #fff;
  border-radius: 10px;
  min-width: 16px;
  height: 16px;
  font-size: 10px;
  font-weight: 700;
  margin-left: 4px;
  padding: 0 4px;
}
.adv-pop-title {
  display: flex;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #212121;
}
.adv-pop-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.adv-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.adv-lbl {
  font-size: 11px;
  font-weight: 600;
  color: #616161;
}
.adv-sel {
  height: 28px;
  font-size: 11px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  background-color: #fff;
  color: #212121;
}
.adv-sel:focus {
  outline: none;
  border-color: #1976d2;
}
.sb-badge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 8px;
  font-size: 11px;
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
  background: #fff8e1;
  color: #b26a00;
}
.sb-none {
  background: #f5f5f5;
  color: #757575;
}
</style>
