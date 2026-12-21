<script setup lang="ts">
import {
  ref,
  computed,
  onMounted,
  onUnmounted,
  onActivated,
  onDeactivated,
  watch,
  reactive,
  nextTick,
} from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRoute, useRouter } from "vue-router";
import { useTabsStore } from "@/stores/tabsStore";
import { penjadwalanPpicService } from "@/services/ppic/penjadwalanPpicService";
import { useKomitmenKirimSocket } from "@/composables/useKomitmenKirimSocket";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import {
  IconCalendarWeek,
  IconDownload,
  IconTrash,
  IconSearch,
  IconX,
  IconListDetails,
} from "@tabler/icons-vue";
import { formatTanggalSingkat as formatTanggal } from "@/utils/dateFormat";
import TanggalInput from "@/components/TanggalInput.vue";
import SpkPreviewModal from "./components/SpkPreviewModal.vue";

const authStore = useAuthStore();
const toast = useToast();
const tabsStore = useTabsStore();
const route = useRoute();
const router = useRouter();

const showQtyWarning = (warning: any) => {
  if (!warning) return;
  toast.info(
    `Total Qty periode ini sudah ${Number(warning.totalSetelah).toLocaleString("id-ID")}, melebihi batas ${Number(warning.batas).toLocaleString("id-ID")}.`,
  );
};

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const getMondayOfWeek = (d: Date) => {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diff);
  return mon;
};

const todayMonday = getMondayOfWeek(new Date());
const todaySaturday = new Date(todayMonday);
todaySaturday.setDate(todayMonday.getDate() + 5);

interface DetailRow {
  PjwdId: number | null;
  Tipe: "SO" | "MAP";
  SoNomor: string;
  NomorPraOrder: string;
  MapNomor: string;
  MhNomor: string;
  PenNomor: string;
  PenId: string;
  Sumber: string;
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
  KesepakatanBd: BdItem[];
  SpkRef?: string | null; // undefined = belum diketahui
  JenisOrder?: string | null; // undefined = belum diketahui
  StatusBahan?: string;
  EstimasiKedatangan?: string;
}

interface BdItem {
  Tanggal: string;
  Qty: number;
}
interface RiwayatKirim {
  Nomor: string;
  Tanggal: string;
  Qty: number;
}
interface KapasitasInfo {
  hari: number;
  jam: number;
  operator: number | null;
  perBagian: Record<string, number>;
  smv: Record<string, number | null>;
}

const showCloseDialog = ref(false);
const executeClose = () => {
  showCloseDialog.value = false;
  const currentPath = route.path; // snapshot SEBELUM push, sesuai pola form lain
  router
    .push("/ppic/penjadwalan")
    .catch(() => {})
    .then(() => {
      tabsStore.closeTab(currentPath);
    });
};

// ── State lokal — pengganti formData dari useForm ──────────────────
const isLoading = ref(false);
const isEditMode = ref(false);

const header = reactive({
  pjw_nomor: "",
  pjw_tgl1: toLocalDate(todayMonday),
  pjw_tgl2: toLocalDate(todaySaturday),
  pjw_cab: "",
  pjw_divisi: "",
  pjw_keterangan: "",
  pjw_close: "N",
});

const detail = ref<DetailRow[]>([]);

// ── Socket & presence ────────────────────────────────────────────
const {
  presenceList,
  isConnected,
  joinRoom,
  leaveRoom,
  on,
  emitFieldFocus,
  emitFieldBlur,
} = useKomitmenKirimSocket();

const myUserKode = computed(() => authStore.user?.kode || "");

const fieldFocusMap = reactive<Record<string, { kode: string; nama: string }>>(
  {},
);
const focusKey = (pjwdId: number | null, field: string) => `${pjwdId}:${field}`;

const onFieldFocus = (row: DetailRow, field: string) => {
  if (!row.PjwdId) return;
  emitFieldFocus(header.pjw_nomor, row.PjwdId, field);
};
const onFieldBlur = (row: DetailRow, field: string) => {
  if (!row.PjwdId) return;
  emitFieldBlur(header.pjw_nomor, row.PjwdId, field);
};

const MANUAL_ADD_KEY = focusKey(0, "manual-add"); // 0 = sentinel, bukan pjwd_id asli (auto_increment mulai dari 1)

const onManualFocus = () => {
  if (!header.pjw_nomor) return;
  emitFieldFocus(header.pjw_nomor, 0, "manual-add");
};
const onManualBlur = () => {
  if (!header.pjw_nomor) return;
  emitFieldBlur(header.pjw_nomor, 0, "manual-add");
};

const isManualRow = (d: DetailRow) =>
  !d.SoNomor &&
  !d.NomorPraOrder &&
  !d.MapNomor &&
  !d.MhNomor &&
  !d.PenNomor &&
  d.Sumber === "MANUAL";

// ── Role permissions ────────────────────────────────────────────
const isAdmin = computed(() => authStore.user?.kode?.toUpperCase() === "ADMIN");
const canEditMarketing = computed(
  () =>
    isAdmin.value ||
    authStore.user?.bagian?.toUpperCase() === "MARKETING" ||
    authStore.user?.bagian?.toUpperCase() === "AUDIT",
);
const canEditKesepakatan = computed(
  () => isAdmin.value || authStore.user?.bagian?.toUpperCase() !== "MARKETING",
);

// ── Cabang → Divisi mapping tetap ───────────────────────────────
const CABANG_DIVISI_MAP: Record<string, string> = {
  P01: "4",
  P04: "4",
  P02: "1",
  P05: "5",
};

const cabangOptions = ref<{ value: string; title: string }[]>([]);
const divisiOptions = ref<{ value: string; title: string }[]>([
  { value: "0", title: "Semua Divisi" },
]);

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
const loadDivisi = async () => {
  try {
    const res = await penjadwalanPpicService.getDivisi();
    divisiOptions.value = [
      { value: "0", title: "Semua Divisi" },
      ...res.data.data.map((d: any) => ({
        value: String(d.Kode),
        title: `${d.Kode} - ${d.Nama}`,
      })),
    ];
  } catch {
    console.error("Gagal load divisi");
  }
};

const totalRencanaSo = computed(() =>
  detailSo.value.reduce((s, d) => s + (Number(d.Rencana) || 0), 0),
);
const totalRencanaMap = computed(() =>
  detailMap.value.reduce((s, d) => s + (Number(d.Rencana) || 0), 0),
);
const totalRencanaVisible = computed(() =>
  activeFormTab.value === "MAP" ? totalRencanaMap.value : totalRencanaSo.value,
);

// ═══════════════════════════════════════════════════════════════
// DEBOUNCE HELPER — generik, dipakai untuk auto-save header & field
// ═══════════════════════════════════════════════════════════════
const debounceTimers: Record<string, ReturnType<typeof setTimeout>> = {};
const debounce = (key: string, fn: () => void, delay = 700) => {
  if (debounceTimers[key]) clearTimeout(debounceTimers[key]);
  debounceTimers[key] = setTimeout(fn, delay);
};

// ═══════════════════════════════════════════════════════════════
// HEADER — auto-save per field, debounced
// ═══════════════════════════════════════════════════════════════
const savingHeaderField = ref<string | null>(null);

const saveHeaderField = async (field: string, value: any) => {
  if (!header.pjw_nomor) return;
  savingHeaderField.value = field;
  try {
    await penjadwalanPpicService.updateHeaderField(
      header.pjw_nomor,
      field,
      value,
    );
  } catch (e: any) {
    toast.error(e.response?.data?.message || `Gagal menyimpan ${field}.`);
  } finally {
    savingHeaderField.value = null;
  }
};

const onHeaderFieldInput = (field: string, value: any) => {
  debounce(`header:${field}`, () => saveHeaderField(field, value), 700);
};

// Periode berubah — langsung save (tidak perlu debounce lama, type=date jarang berubah cepat)
watch(
  () => header.pjw_tgl1,
  (val) => {
    if (isInitialLoad.value) return;
    onHeaderFieldInput("pjw_tgl1", val);
  },
);
watch(
  () => header.pjw_tgl2,
  (val) => {
    if (isInitialLoad.value) return;
    onHeaderFieldInput("pjw_tgl2", val);
  },
);
watch(
  () => header.pjw_keterangan,
  (val) => {
    if (isInitialLoad.value) return;
    onHeaderFieldInput("pjw_keterangan", val);
  },
);
watch(
  () => header.pjw_cab,
  (kode) => {
    header.pjw_divisi = CABANG_DIVISI_MAP[kode] || "";
    if (isInitialLoad.value) return;
    onHeaderFieldInput("pjw_cab", kode);
    onHeaderFieldInput("pjw_divisi", header.pjw_divisi);
  },
);

const divisiTarik = computed(() => header.pjw_divisi || "0");

const activeFormTab = ref<"SO" | "MAP">("SO");

const detailSo = computed(() => detail.value.filter((d) => d.Tipe !== "MAP"));
const detailMap = computed(() => detail.value.filter((d) => d.Tipe === "MAP"));
const visibleDetail = computed(() =>
  activeFormTab.value === "MAP" ? detailMap.value : detailSo.value,
);
const tampilPanjangLebar = computed(() =>
  ["P02", "P05"].includes(header.pjw_cab),
);
const tampilStatusBahan = computed(() =>
  ["P01", "P04"].includes(header.pjw_cab),
);
const statusBahanClass = (s?: string) => {
  if (s === "Ready" || s === "Sudah realisasi") return "sb-ready";
  if (s === "PO") return "sb-po";
  if (s === "MKB belum dibuat") return "sb-none";
  return "sb-warn";
};

const kapasitas = ref<KapasitasInfo | null>(null);

// Baris yang baru ditarik/ditambah belum membawa Panjang, Lebar dan Jenis
// Order. Ambil dari getDetail yang sama dengan browse, tempel hanya ke
// baris yang sudah ada; di-debounce supaya Tarik banyak SO cukup satu kali.
let syncPanjangLebarTimer: ReturnType<typeof setTimeout> | null = null;
const syncPanjangLebar = () => {
  if (!header.pjw_nomor) return;
  if (!tampilPanjangLebar.value && !kapasitas.value) return;
  if (syncPanjangLebarTimer) clearTimeout(syncPanjangLebarTimer);
  syncPanjangLebarTimer = setTimeout(async () => {
    try {
      const res = await penjadwalanPpicService.getDetail(header.pjw_nomor);
      const rows: {
        PjwdId: number;
        Panjang: number;
        Lebar: number;
        JenisOrder: string | null;
      }[] = res.data.data ?? [];
      const byId = new Map(rows.map((r) => [r.PjwdId, r]));
      for (const d of detail.value) {
        const p = d.PjwdId != null ? byId.get(d.PjwdId) : undefined;
        if (p) {
          d.Panjang = Number(p.Panjang) || 0;
          d.Lebar = Number(p.Lebar) || 0;
          d.JenisOrder = p.JenisOrder ?? null;
        }
      }
    } catch {
      // hanya tampilan; abaikan bila gagal
    }
  }, 300);
};

// ═══════════════════════════════════════════════════════════════
// LOAD DATA — mode edit (fetch existing) atau mode baru (create langsung)
// ═══════════════════════════════════════════════════════════════
const mapDetailRow = (r: any): DetailRow => ({
  PjwdId: r.PjwdId ?? null,
  Tipe: r.PjwdTipe === "MAP" ? "MAP" : "SO",
  SoNomor: r.Nomor || "",
  NomorPraOrder: r.NomorPraOrder || "",
  MapNomor: r.NomorMap || "",
  MhNomor: r.NomorMh || "",
  PenNomor: r.NomorPen || "",
  PenId: r.PenId || "",
  Sumber: r.Sumber || (r.Nomor ? "SO" : r.NomorMap ? "MAP" : "PRA ORDER"),
  Nama: r.Nama,
  Tanggal: r.Tanggal,
  Panjang: Number(r.Panjang) || 0,
  Lebar: Number(r.Lebar) || 0,
  Pesan: Number(r.Pesan) || 0,
  Kirim: Number(r.Kirim) || 0,
  Kurang: Number(r.Kurang) || 0,
  Rencana: Number(r.Rencana) || 0,
  KetRencana: r.KetRencana || "",
  RealisasiLalu: Number(r.RealisasiLalu) || 0,
  Realisasi: Number(r.Realisasi) || 0,
  PermintaanKirim: r.PermintaanKirim || "",
  StatusPermintaan: r.StatusPermintaan || "CLOSE",
  Kesepakatan: r.Kesepakatan || "",
  QtyKesepakatan: Number(r.QtyKesepakatan) || 0,
  KetKesepakatan: r.KetKesepakatan || "",
  KesepakatanBd: Array.isArray(r.KesepakatanBd)
    ? r.KesepakatanBd.map((b: { Tanggal: string; Qty: number }) => ({
        Tanggal: b.Tanggal,
        Qty: Number(b.Qty) || 0,
      }))
    : [],
  SpkRef: r.SpkRef ?? null,
  JenisOrder: r.JenisOrder ?? null,
  StatusBahan: r.StatusBahan ?? "",
  EstimasiKedatangan: r.EstimasiKedatangan ?? "",
});

const loadExisting = async (nomor: string) => {
  isLoading.value = true;
  try {
    const res = await penjadwalanPpicService.getFormDetail(nomor);
    const d = res.data.data;
    header.pjw_nomor = d.header.pjw_nomor;
    header.pjw_tgl1 = d.header.pjw_tgl1;
    header.pjw_tgl2 = d.header.pjw_tgl2;
    header.pjw_cab = d.header.pjw_cab || "";
    header.pjw_divisi = String(d.header.pjw_divisi || "");
    header.pjw_keterangan = d.header.pjw_keterangan || "";
    header.pjw_close = d.header.pjw_close;
    detail.value = (d.detail || []).map(mapDetailRow);
    kapasitas.value = d.kapasitas ?? null;
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat data.");
    router.push("/ppic/penjadwalan");
  } finally {
    isLoading.value = false;
    await nextTick(); // ⬅ pastikan watcher yang sudah kepicu selesai diproses dulu
    isInitialLoad.value = false; // ⬅ baru matikan guard
  }
};

const isCreating = ref(false);

const createNew = async () => {
  if (!header.pjw_tgl1 || !header.pjw_tgl2) {
    toast.warning("Isi periode terlebih dahulu.");
    return;
  }
  isCreating.value = true;
  try {
    const res = await penjadwalanPpicService.createHeader({
      pjw_tgl1: header.pjw_tgl1,
      pjw_tgl2: header.pjw_tgl2,
      pjw_cab: header.pjw_cab,
      pjw_divisi: header.pjw_divisi,
      pjw_keterangan: header.pjw_keterangan,
    });
    header.pjw_nomor = res.data.data.nomor;
    isEditMode.value = true;
    await nextTick();
    isInitialLoad.value = false;
    router.replace(
      `/ppic/penjadwalan/edit/${encodeURIComponent(header.pjw_nomor)}`,
    );
    joinRoom(header.pjw_nomor);
    toast.success(`Komitmen Kirim ${header.pjw_nomor} berhasil dibuat.`);
    if (res.data.data.jumlahSo > 0 || header.pjw_cab === "P04") {
      await loadExisting(header.pjw_nomor);
      if (res.data.data.jumlahSo > 0) {
        toast.info(
          `${res.data.data.jumlahSo} SO otomatis masuk berdasarkan dateline.`,
        );
      }
    }
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Gagal membuat Komitmen Kirim baru.",
    );
  } finally {
    isCreating.value = false;
  }
};

const isInitialLoad = ref(false); // ⬅ default false, bukan true

onMounted(async () => {
  await Promise.all([loadCabang(), loadDivisi()]);

  const nomorParam = route.params.nomor as string | undefined;
  if (nomorParam) {
    isEditMode.value = true;
    isInitialLoad.value = true; // ⬅ guard baru diaktifkan HANYA saat load existing
    await loadExisting(decodeURIComponent(nomorParam));
    if (header.pjw_nomor) {
      joinRoom(header.pjw_nomor);
    }
  }
});

// ── KeepAlive tidak memicu onUnmounted saat tab ditutup/dipindah —
// dia cuma deactivate. Socket join/leave HARUS mengikuti siklus
// activate/deactivate, bukan mount/unmount, supaya presence akurat
// tanpa perlu refresh.
onDeactivated(() => {
  leaveRoom();
});

onActivated(() => {
  if (header.pjw_nomor) {
    joinRoom(header.pjw_nomor);
  }
});

// ═══════════════════════════════════════════════════════════════
// TARIK SO / PRA ORDER / MAP — langsung POST ke server (bukan cuma push lokal)
// ═══════════════════════════════════════════════════════════════
const isTarikLoading = ref(false);
const isTarikPraOrderLoading = ref(false);
const isTarikMapLoading = ref(false);
const isManualLoading = ref(false);
const manualSoNomor = ref("");
const showPenawaranPicker = ref(false);
const penawaranPickerNomor = ref("");
const penawaranPickerItems = ref<any[]>([]);
const penawaranPickerDivisi = ref("");
const isPenawaranPickerLoading = ref(false);

const pushRowFromServer = (pjwdId: number, rowInput: any) => {
  if (detail.value.some((d) => d.PjwdId === pjwdId)) return;
  detail.value.push({
    PjwdId: pjwdId,
    Tipe: rowInput.Tipe === "MAP" ? "MAP" : "SO",
    SoNomor: rowInput.SoNomor || "",
    NomorPraOrder: rowInput.NomorPraOrder || "",
    MapNomor: rowInput.MapNomor || "",
    MhNomor: rowInput.MhNomor || "",
    PenNomor: rowInput.PenNomor || "",
    PenId: rowInput.PenId || "",
    Sumber:
      rowInput.Sumber ||
      (rowInput.SoNomor ? "SO" : rowInput.MapNomor ? "MAP" : "PRA ORDER"),
    Nama: rowInput.Nama,
    Tanggal: rowInput.Tanggal,
    Panjang: Number(rowInput.Panjang) || 0,
    Lebar: Number(rowInput.Lebar) || 0,
    Pesan: Number(rowInput.Pesan) || 0,
    Kirim: Number(rowInput.Kirim) || 0,
    Kurang: Number(rowInput.Kurang) || 0,
    Rencana: Number(rowInput.Rencana) || 0,
    KetRencana: "",
    RealisasiLalu: 0,
    Realisasi: Number(rowInput.Realisasi) || 0,
    PermintaanKirim: rowInput.PermintaanKirim || "",
    StatusPermintaan: "CLOSE",
    Kesepakatan: "",
    QtyKesepakatan: 0,
    KetKesepakatan: "",
    KesepakatanBd: [],
    SpkRef: undefined,
    JenisOrder: undefined,
  });
  syncPanjangLebar();
};

const isDuplicate = (sumber: string, nomor: string, penId?: string) => {
  const matches = (d: DetailRow) => {
    if (sumber === "SO") return d.SoNomor === nomor;
    if (sumber === "MAP") return d.MapNomor === nomor;
    if (sumber === "PERMINTAAN HARGA") return d.MhNomor === nomor;
    if (sumber === "PENAWARAN")
      return d.PenNomor === nomor && d.PenId === penId;
    return d.NomorPraOrder === nomor;
  };
  const rows = detail.value.filter(matches);
  if (rows.length === 0) return false;
  // Boleh nambah baris lagi HANYA kalau semua baris existing untuk
  // nomor ini sudah PARTIAL dan sudah punya Tanggal Kesepakatan —
  // batch sebelumnya sudah "dikunci", baris baru jadi batch berikutnya.
  const semuaSiapDipecah = rows.every(
    (d) => d.StatusPermintaan === "PARTIAL" && !!d.Kesepakatan,
  );
  return !semuaSiapDipecah;
};

const tarikSo = async () => {
  if (!header.pjw_cab) return toast.warning("Pilih Cabang terlebih dahulu.");
  if (!header.pjw_tgl1 || !header.pjw_tgl2)
    return toast.warning("Isi periode terlebih dahulu.");

  isTarikLoading.value = true;
  try {
    const res = await penjadwalanPpicService.searchKandidatSo(
      header.pjw_tgl1,
      header.pjw_tgl2,
      divisiTarik.value,
      header.pjw_nomor,
    );
    const kandidat = res.data.data || [];
    if (!kandidat.length) {
      toast.info(
        "Tidak ada SO baru yang perlu dijadwalkan di periode/divisi ini.",
      );
      return;
    }
    let ditambah = 0;
    for (const k of kandidat) {
      if (isDuplicate("SO", k.Nomor)) continue;
      const rowInput = {
        SoNomor: k.Nomor,
        NomorPraOrder: "",
        MapNomor: "",
        Sumber: "SO",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: k.Pesan,
        Kirim: k.Kirim,
        Kurang: k.Kurang,
        Rencana: Number(k.Kurang) || 0,
        PermintaanKirim: k.DatelineAsli || "",
      };
      const saveRes = await penjadwalanPpicService.addDetailRow(
        header.pjw_nomor,
        rowInput,
      );
      pushRowFromServer(saveRes.data.data.pjwd_id, rowInput);
      showQtyWarning(saveRes.data.data.warning);
      ditambah++;
    }
    toast.success(`${ditambah} SO baru ditambahkan ke daftar.`);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menarik data SO.");
  } finally {
    isTarikLoading.value = false;
  }
};

const tarikPraOrder = async () => {
  if (!header.pjw_cab) return toast.warning("Pilih Cabang terlebih dahulu.");
  if (!header.pjw_tgl1 || !header.pjw_tgl2)
    return toast.warning("Isi periode terlebih dahulu.");

  isTarikPraOrderLoading.value = true;
  try {
    const res = await penjadwalanPpicService.searchKandidatPraOrder(
      header.pjw_tgl1,
      header.pjw_tgl2,
      divisiTarik.value,
      header.pjw_nomor,
    );
    const kandidat = res.data.data || [];
    if (!kandidat.length) {
      toast.info("Tidak ada rencana Pra Order di periode/divisi ini.");
      return;
    }
    let ditambah = 0;
    for (const k of kandidat) {
      if (isDuplicate("PRA ORDER", k.Nomor)) continue;
      const isMapTab = activeFormTab.value === "MAP";
      const rowInput = {
        Tipe: activeFormTab.value,
        SoNomor: "",
        NomorPraOrder: k.Nomor,
        MapNomor: "",
        Sumber: "PRA ORDER",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: isMapTab ? 0 : k.QtyRencana,
        Kirim: 0,
        Kurang: isMapTab ? 0 : k.QtyRencana,
        Rencana: isMapTab ? 0 : Number(k.QtyRencana) || 0,
        PermintaanKirim: k.TglKirim || "",
      };
      const saveRes = await penjadwalanPpicService.addDetailRow(
        header.pjw_nomor,
        rowInput,
      );
      pushRowFromServer(saveRes.data.data.pjwd_id, rowInput);
      showQtyWarning(saveRes.data.data.warning);
      ditambah++;
    }
    toast.success(`${ditambah} rencana Pra Order ditambahkan ke daftar.`);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menarik data Pra Order.");
  } finally {
    isTarikPraOrderLoading.value = false;
  }
};

const tarikMap = async () => {
  if (!header.pjw_tgl1 || !header.pjw_tgl2)
    return toast.warning("Isi periode terlebih dahulu.");

  isTarikMapLoading.value = true;
  try {
    const res = await penjadwalanPpicService.searchKandidatMap(
      header.pjw_tgl1,
      header.pjw_tgl2,
      header.pjw_divisi,
      header.pjw_nomor,
    );
    const kandidat = res.data.data || [];
    if (!kandidat.length) {
      toast.info("Tidak ada MAP yang perlu dijadwalkan di periode/divisi ini.");
      return;
    }
    let ditambah = 0;
    for (const k of kandidat) {
      if (isDuplicate("MAP", k.Nomor)) continue;
      const rowInput = {
        SoNomor: "",
        NomorPraOrder: "",
        MapNomor: k.Nomor,
        Sumber: "MAP",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: k.Pesan,
        Kirim: k.Kirim,
        Kurang: k.Kurang,
        Rencana: Number(k.Kurang) || 0,
        PermintaanKirim: k.DatelineAsli || "",
      };
      const saveRes = await penjadwalanPpicService.addDetailRow(
        header.pjw_nomor,
        rowInput,
      );
      pushRowFromServer(saveRes.data.data.pjwd_id, rowInput);
      showQtyWarning(saveRes.data.data.warning);
      ditambah++;
    }
    toast.success(`${ditambah} MAP baru ditambahkan ke daftar.`);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menarik data MAP.");
  } finally {
    isTarikMapLoading.value = false;
  }
};

const detectSumberFromNomor = (
  nomor: string,
): "MH" | "MAP" | "PENAWARAN" | "SO" | "PRA" => {
  const upper = nomor.toUpperCase();
  if (upper.startsWith("PRA.")) return "PRA";
  if (upper.startsWith("MH.")) return "MH";
  if (upper.startsWith("MAP-") || upper.startsWith("MAP/")) return "MAP";
  if ((nomor.match(/\//g) || []).length >= 2) return "PENAWARAN";
  return "SO";
};

const tambahManual = async () => {
  const nomor = manualSoNomor.value.trim();
  if (!nomor) return;
  if (!header.pjw_cab) return toast.warning("Pilih Cabang terlebih dahulu.");

  const jenis = detectSumberFromNomor(nomor);

  // ── Penawaran: buka picker baris detail dulu, bukan langsung add ──
  if (jenis === "PENAWARAN") {
    isManualLoading.value = true;
    try {
      const res = await penjadwalanPpicService.getPenawaranDetailList(nomor);
      const d = res.data.data;
      if (!d || !d.items?.length) {
        toast.warning(
          "Penawaran ini tidak punya baris detail yang bisa dipilih.",
        );
        return;
      }
      penawaranPickerNomor.value = nomor;
      penawaranPickerDivisi.value = String(d.divisi || "");
      penawaranPickerItems.value = d.items;
      showPenawaranPicker.value = true;
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Penawaran tidak ditemukan.");
    } finally {
      isManualLoading.value = false;
    }
    return;
  }

  if (
    isDuplicate(
      jenis === "MH"
        ? "PERMINTAAN HARGA"
        : jenis === "PRA"
          ? "PRA ORDER"
          : jenis,
      nomor,
    )
  ) {
    toast.warning(
      `${jenis} ${nomor} sudah ada di daftar. Isi Rencana sebagian (PARTIAL) dan ` +
        `Tanggal Kesepakatan pada baris yang ada dulu sebelum menambahkan batch/tanggal kirim lain.`,
    );
    return;
  }

  isManualLoading.value = true;
  try {
    let rowInput: any;

    if (jenis === "MH") {
      const res = await penjadwalanPpicService.getMhInfo(
        nomor,
        header.pjw_divisi,
        header.pjw_nomor,
      );
      const k = res.data.data;
      const isMapTab = activeFormTab.value === "MAP";
      rowInput = {
        Tipe: activeFormTab.value,
        SoNomor: "",
        NomorPraOrder: "",
        MapNomor: "",
        MhNomor: k.Nomor,
        PenNomor: "",
        PenId: "",
        Sumber: "PERMINTAAN HARGA",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: isMapTab ? 0 : k.Pesan,
        Kirim: isMapTab ? 0 : k.Kirim,
        Kurang: isMapTab ? 0 : k.Kurang,
        Rencana: isMapTab ? 0 : Number(k.Kurang) || 0,
        PermintaanKirim: "",
      };
    } else if (jenis === "MAP") {
      const res = await penjadwalanPpicService.getMapInfo(
        nomor,
        header.pjw_divisi,
        header.pjw_nomor,
        header.pjw_tgl1,
        header.pjw_tgl2,
      );
      const k = res.data.data;
      rowInput = {
        Tipe: activeFormTab.value,
        SoNomor: "",
        NomorPraOrder: "",
        MapNomor: k.Nomor,
        MhNomor: "",
        PenNomor: "",
        PenId: "",
        Sumber: "MAP",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: k.Pesan,
        Kirim: k.Kirim,
        Kurang: k.Kurang,
        Rencana: Number(k.Pesan) || 0,
        Realisasi: activeFormTab.value === "MAP" ? k.Realisasi : 0,
        PermintaanKirim: k.DatelineAsli || "",
      };
    } else if (jenis === "PRA") {
      const res = await penjadwalanPpicService.getPraOrderInfo(
        nomor,
        header.pjw_divisi,
      );
      const k = res.data.data;
      const isMapTab = activeFormTab.value === "MAP";
      rowInput = {
        Tipe: activeFormTab.value,
        SoNomor: "",
        NomorPraOrder: k.Nomor,
        MapNomor: "",
        MhNomor: "",
        PenNomor: "",
        PenId: "",
        Sumber: "PRA ORDER",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: isMapTab ? 0 : k.Pesan,
        Kirim: 0,
        Kurang: isMapTab ? 0 : k.Kurang,
        Rencana: isMapTab ? 0 : k.Pesan,
        PermintaanKirim: k.DatelineAsli || "",
      };
    } else {
      const res = await penjadwalanPpicService.getSoInfo(
        nomor,
        header.pjw_divisi,
        header.pjw_nomor,
      );
      const k = res.data.data;
      rowInput = {
        Tipe: "SO",
        SoNomor: k.Nomor,
        NomorPraOrder: "",
        MapNomor: "",
        MhNomor: "",
        PenNomor: "",
        PenId: "",
        Sumber: "SO",
        Nama: k.Nama,
        Tanggal: k.Tanggal,
        Pesan: k.Pesan,
        Kirim: k.Kirim,
        Kurang: k.Kurang,
        Rencana: Number(k.Kurang) || 0,
        PermintaanKirim: k.DatelineAsli || "",
      };
    }

    const saveRes = await penjadwalanPpicService.addDetailRow(
      header.pjw_nomor,
      rowInput,
    );
    pushRowFromServer(saveRes.data.data.pjwd_id, rowInput);
    showQtyWarning(saveRes.data.data.warning);
    manualSoNomor.value = "";
    toast.success(`${jenis} ${nomor} ditambahkan.`);
  } catch (e: any) {
    toast.error(e.response?.data?.message || `${jenis} tidak ditemukan.`);
  } finally {
    isManualLoading.value = false;
  }
};

const pilihBarisPenawaran = async (item: any) => {
  if (item.Status === "BATAL") {
    toast.warning("Baris ini sudah BATAL, tidak bisa ditambahkan.");
    return;
  }
  if (item.SudahJadiSo) {
    toast.warning(
      `Baris ini sudah jadi SO (${item.SudahJadiSo}) — tambahkan lewat "Tarik SO Periode Ini" saja.`,
    );
    return;
  }
  if (
    isDuplicate("PENAWARAN", penawaranPickerNomor.value, String(item.PendId))
  ) {
    toast.warning("Baris ini sudah ada di daftar.");
    return;
  }

  isManualLoading.value = true;
  try {
    const res = await penjadwalanPpicService.getPenawaranItemInfo(
      penawaranPickerNomor.value,
      item.PendId,
      header.pjw_divisi,
      header.pjw_nomor,
    );
    const k = res.data.data;
    const isMapTab = activeFormTab.value === "MAP";
    const rowInput = {
      Tipe: activeFormTab.value,
      SoNomor: "",
      NomorPraOrder: "",
      MapNomor: "",
      MhNomor: "",
      PenNomor: k.PenNomor,
      PenId: String(k.PendId),
      Sumber: "PENAWARAN",
      Nama: k.Nama,
      Tanggal: k.Tanggal,
      Pesan: isMapTab ? 0 : k.Pesan,
      Kirim: isMapTab ? 0 : k.Kirim,
      Kurang: isMapTab ? 0 : k.Kurang,
      Rencana: isMapTab ? 0 : Number(k.Kurang) || 0,
      PermintaanKirim: "",
    };
    const saveRes = await penjadwalanPpicService.addDetailRow(
      header.pjw_nomor,
      rowInput,
    );
    pushRowFromServer(saveRes.data.data.pjwd_id, rowInput);
    showQtyWarning(saveRes.data.data.warning);
    toast.success(`Penawaran ${k.PenNomor} (baris ${k.PendId}) ditambahkan.`);
    showPenawaranPicker.value = false;
    manualSoNomor.value = "";
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Gagal menambahkan baris Penawaran.",
    );
  } finally {
    isManualLoading.value = false;
  }
};

const isManualAddLoading = ref(false);
const tambahBarisManual = async () => {
  if (!header.pjw_cab) return toast.warning("Pilih Cabang terlebih dahulu.");
  isManualAddLoading.value = true;
  try {
    const rowInput = {
      Tipe: activeFormTab.value,
      SoNomor: "",
      NomorPraOrder: "",
      MapNomor: "",
      Sumber: "MANUAL",
      Nama: "Baris Baru",
      Tanggal: "",
      Pesan: 0,
      Kirim: 0,
      Kurang: 0,
      Rencana: 0,
      PermintaanKirim: "",
      NamaManual: "Baris Baru",
      PesanManual: 0,
      KirimManual: 0,
      RealisasiManual: 0,
    };
    const saveRes = await penjadwalanPpicService.addDetailRow(
      header.pjw_nomor,
      rowInput,
    );
    pushRowFromServer(saveRes.data.data.pjwd_id, rowInput);
    toast.success("Baris manual ditambahkan — silakan isi datanya.");
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menambah baris manual.");
  } finally {
    isManualAddLoading.value = false;
  }
};

const onManualNamaChange = (row: DetailRow) =>
  onDetailFieldChange(row, "Nama", "pjwd_nama_manual");
const onManualPesanChange = (row: DetailRow) =>
  onDetailFieldChange(row, "Pesan", "pjwd_pesan_manual");
const onManualKirimChange = (row: DetailRow) =>
  onDetailFieldChange(row, "Kirim", "pjwd_kirim_manual");
const onManualRealisasiChange = (row: DetailRow) =>
  onDetailFieldChange(row, "Realisasi", "pjwd_realisasi_manual");

// ═══════════════════════════════════════════════════════════════
// UPDATE FIELD PER-BARIS — debounced auto-save
// ═══════════════════════════════════════════════════════════════
const onDetailFieldChange = (
  row: DetailRow,
  field: keyof DetailRow,
  dbField: string,
) => {
  if (!row.PjwdId) return;
  const previousValue = (row as any)[field];
  debounce(
    `row:${row.PjwdId}:${dbField}`,
    async () => {
      try {
        const res = await penjadwalanPpicService.updateDetailField(
          header.pjw_nomor,
          row.PjwdId!,
          dbField,
          (row as any)[field],
        );
        showQtyWarning(res.data?.data?.warning);
      } catch (e: any) {
        toast.error(e.response?.data?.message || "Gagal menyimpan perubahan.");
        (row as any)[field] = previousValue;
      }
    },
    700,
  );
};

const moveCursorToEnd = (e: Event) => {
  const input = e.target as HTMLInputElement;
  nextTick(() => {
    const len = input.value.length;
    input.setSelectionRange(len, len);
  });
};

const onRencanaInput = (row: DetailRow, raw: string, e: Event) => {
  if (row.KesepakatanBd.length) {
    (e.target as HTMLInputElement).value = String(row.Rencana);
    pendingRencana.value = { row, raw, e };
    showBdWarnDialog.value = true;
    return;
  }
  const val = raw.replace(/[^0-9]/g, "");
  row.Rencana = val ? Number(val) : 0;
  if (row.StatusPermintaan !== "NECESSARY") {
    row.StatusPermintaan = row.Rencana >= row.Kurang ? "CLOSE" : "PARTIAL";
    onDetailFieldChange(row, "StatusPermintaan", "pjwd_status_permintaan");
  }
  onDetailFieldChange(row, "Rencana", "pjwd_rencana");
  moveCursorToEnd(e);
};

const onQtyKesepakatanInput = (row: DetailRow, raw: string, e: Event) => {
  const val = raw.replace(/[^0-9]/g, "");
  row.QtyKesepakatan = val ? Number(val) : 0;
  onQtyKesepakatanChange(row);
  moveCursorToEnd(e);
};

const onManualPesanInput = (row: DetailRow, raw: string, e: Event) => {
  const val = raw.replace(/[^0-9]/g, "");
  row.Pesan = val ? Number(val) : 0;
  row.Kurang = Math.max(row.Pesan - row.Kirim, 0);
  onManualPesanChange(row);
  moveCursorToEnd(e);
};

const onManualKirimInput = (row: DetailRow, raw: string, e: Event) => {
  const val = raw.replace(/[^0-9]/g, "");
  row.Kirim = val ? Number(val) : 0;
  row.Kurang = Math.max(row.Pesan - row.Kirim, 0);
  onManualKirimChange(row);
  moveCursorToEnd(e);
};

const onPermintaanKirimChange = (row: DetailRow) =>
  onDetailFieldChange(row, "PermintaanKirim", "pjwd_tgl_permintaan_kirim");
const onStatusPermintaanChange = (row: DetailRow) =>
  onDetailFieldChange(row, "StatusPermintaan", "pjwd_status_permintaan");
const onKetRencanaChange = (row: DetailRow) =>
  onDetailFieldChange(row, "KetRencana", "pjwd_ket_rencana");
const onKesepakatanChange = (row: DetailRow) =>
  onDetailFieldChange(row, "Kesepakatan", "pjwd_tgl_kesepakatan");
const onQtyKesepakatanChange = (row: DetailRow) =>
  onDetailFieldChange(row, "QtyKesepakatan", "pjwd_qty_kesepakatan");
const onKetKesepakatanChange = (row: DetailRow) =>
  onDetailFieldChange(row, "KetKesepakatan", "pjwd_ket_kesepakatan");
// ═══════════════════════════════════════════════════════════════
// BREAKDOWN KESEPAKATAN (kiriman parsial) + RIWAYAT SJ
// ═══════════════════════════════════════════════════════════════
const showBdDialog = ref(false);
const bdRow = ref<DetailRow | null>(null);
const bdItems = ref<BdItem[]>([]);
const bdRiwayat = ref<RiwayatKirim[]>([]);
const bdLoading = ref(false);
const bdSaving = ref(false);

const showBdWarnDialog = ref(false);
const pendingRencana = ref<{ row: DetailRow; raw: string; e: Event } | null>(
  null,
);

const bdTotal = computed(() =>
  bdItems.value.reduce((s, it) => s + (Number(it.Qty) || 0), 0),
);
const bdTerkirim = computed(() =>
  bdRiwayat.value.reduce((s, r) => s + (Number(r.Qty) || 0), 0),
);

// Aturan sama dengan validasi backend (simpanKesepakatan)
const bdError = computed(() => {
  const row = bdRow.value;
  if (!row) return "";
  if (bdItems.value.length < 2) return "Minimal 2 baris untuk memecah jadwal.";
  if (bdItems.value.some((it) => !it.Tanggal))
    return "Tanggal semua baris wajib diisi.";
  if (bdItems.value.some((it) => !(Number(it.Qty) > 0)))
    return "Qty setiap baris harus lebih dari 0.";
  const awal = bdItems.value.map((it) => it.Tanggal).sort()[0];
  if (awal < header.pjw_tgl1 || awal > header.pjw_tgl2)
    return "Tanggal paling awal harus di dalam periode ini.";
  const rencana = Number(row.Rencana) || 0;
  if (bdTotal.value !== rencana)
    return `Total ${fmt(bdTotal.value)} harus sama dengan Rencana ${fmt(rencana)}.`;
  return "";
});

const openBreakdown = async (row: DetailRow) => {
  if (!row.PjwdId) return;
  bdRow.value = row;
  bdItems.value = row.KesepakatanBd.length
    ? row.KesepakatanBd.map((b) => ({ ...b }))
    : [
        { Tanggal: row.Kesepakatan || "", Qty: Number(row.Rencana) || 0 },
        { Tanggal: "", Qty: 0 },
      ];
  bdRiwayat.value = [];
  showBdDialog.value = true;
  bdLoading.value = true;
  try {
    // Baris yang baru ditarik belum membawa acuan SPK: ambil dari getDetail
    if (row.SpkRef === undefined) {
      const res = await penjadwalanPpicService.getDetail(header.pjw_nomor);
      const rows: { PjwdId: number; SpkRef: string | null }[] =
        res.data.data ?? [];
      row.SpkRef = rows.find((r) => r.PjwdId === row.PjwdId)?.SpkRef ?? null;
    }
    if (row.SpkRef) {
      const res = await penjadwalanPpicService.getRiwayatKirim(row.SpkRef);
      bdRiwayat.value = res.data.data ?? [];
    }
  } catch {
    toast.error("Gagal memuat riwayat kirim.");
  } finally {
    bdLoading.value = false;
  }
};

const onBdQtyInput = (it: BdItem, raw: string) => {
  it.Qty = Number(raw.replace(/[^0-9]/g, "")) || 0;
};
const tambahBarisBd = () => bdItems.value.push({ Tanggal: "", Qty: 0 });
const hapusBarisBd = (i: number) => bdItems.value.splice(i, 1);

const kirimBreakdown = async (items: BdItem[]) => {
  const row = bdRow.value;
  if (!row?.PjwdId) return;
  bdSaving.value = true;
  try {
    const res = await penjadwalanPpicService.saveKesepakatan(
      header.pjw_nomor,
      row.PjwdId,
      items,
    );
    const d = res.data.data;
    row.KesepakatanBd = d.items ?? [];
    row.Kesepakatan = d.tglKesepakatan || "";
    if (d.qtyKesepakatan !== null && d.qtyKesepakatan !== undefined)
      row.QtyKesepakatan = Number(d.qtyKesepakatan);
    showBdDialog.value = false;
    toast.success("Kesepakatan disimpan.");
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menyimpan breakdown.");
  } finally {
    bdSaving.value = false;
  }
};

const simpanBreakdown = () => {
  if (bdError.value) return;
  const items = bdItems.value
    .map((it) => ({ Tanggal: it.Tanggal, Qty: Number(it.Qty) }))
    .sort((a, b) => a.Tanggal.localeCompare(b.Tanggal));
  return kirimBreakdown(items);
};

// Kembali ke satu tanggal (tanpa breakdown) — tanggal paling awal dipertahankan
const hapusBreakdown = () => {
  const awal =
    bdItems.value
      .map((it) => it.Tanggal)
      .filter(Boolean)
      .sort()[0] ||
    bdRow.value?.Kesepakatan ||
    "";
  if (!awal) return toast.warning("Isi minimal satu tanggal dulu.");
  return kirimBreakdown([
    { Tanggal: awal, Qty: Number(bdRow.value?.Rencana) || 0 },
  ]);
};

const confirmUbahRencana = () => {
  const p = pendingRencana.value;
  showBdWarnDialog.value = false;
  pendingRencana.value = null;
  if (!p) return;
  p.row.KesepakatanBd = []; // backend ikut menghapus saat Rencana benar-benar berubah
  onRencanaInput(p.row, p.raw, p.e);
};
const batalUbahRencana = () => {
  showBdWarnDialog.value = false;
  pendingRencana.value = null;
};

const showMoveDialog = ref(false);
const moveTargetInfo = ref<any>(null);
const moveRowRef = ref<DetailRow | null>(null);
const movePendingTanggal = ref("");
const previousKesepakatan = reactive<Record<number, string>>({});
const isMoving = ref(false);

const doMove = async (row: DetailRow, tanggalBaru: string) => {
  if (!row.PjwdId) return;
  isMoving.value = true;
  try {
    const res = await penjadwalanPpicService.moveDetailRow(
      header.pjw_nomor,
      row.PjwdId,
      tanggalBaru,
    );
    if (res.data.data.moved) {
      const idx = detail.value.findIndex((d) => d.PjwdId === row.PjwdId);
      if (idx !== -1) detail.value.splice(idx, 1);
      if (res.data.data.arah === "MAJU") {
        toast.success(
          `Dimajukan ke periode ${res.data.data.nomor} — dicatat sebagai Tambahan Pencapaian.`,
        );
      } else {
        toast.success(`Dipindahkan ke periode ${res.data.data.nomor}.`);
      }
    }
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memindahkan baris.");
    row.Kesepakatan = previousKesepakatan[row.PjwdId] || "";
  } finally {
    isMoving.value = false;
  }
};

const onKesepakatanFocus = (row: DetailRow) => {
  if (row.PjwdId) previousKesepakatan[row.PjwdId] = row.Kesepakatan;
  onFieldFocus(row, "pjwd_tgl_kesepakatan");
};

const onKesepakatanBlur = async (row: DetailRow) => {
  onFieldBlur(row, "pjwd_tgl_kesepakatan");
  if (!row.PjwdId || !row.Kesepakatan) return;

  const prev = previousKesepakatan[row.PjwdId];
  if (prev === row.Kesepakatan) return;

  if (
    row.Kesepakatan >= header.pjw_tgl1 &&
    row.Kesepakatan <= header.pjw_tgl2
  ) {
    onKesepakatanChange(row);
    return;
  }

  try {
    const res = await penjadwalanPpicService.checkTargetPeriod(
      row.PjwdId,
      row.Kesepakatan,
    );
    const info = res.data.data;
    if (!info.needMove) {
      onKesepakatanChange(row);
      return;
    }

    if (info.arah === "MAJU") {
      // Maju: langsung eksekusi, tanpa dialog konfirmasi
      await doMove(row, row.Kesepakatan);
      return;
    }

    // Mundur: tetap lewat dialog konfirmasi seperti sebelumnya
    moveTargetInfo.value = info;
    moveRowRef.value = row;
    movePendingTanggal.value = row.Kesepakatan;
    showMoveDialog.value = true;
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal mengecek periode tujuan.");
    row.Kesepakatan = prev;
  }
};

const cancelMove = () => {
  if (moveRowRef.value?.PjwdId) {
    moveRowRef.value.Kesepakatan =
      previousKesepakatan[moveRowRef.value.PjwdId] || "";
  }
  showMoveDialog.value = false;
  moveRowRef.value = null;
  moveTargetInfo.value = null;
};

const confirmMove = async () => {
  const row = moveRowRef.value;
  if (!row) return;
  await doMove(row, movePendingTanggal.value);
  showMoveDialog.value = false;
  moveRowRef.value = null;
  moveTargetInfo.value = null;
};

// ═══════════════════════════════════════════════════════════════
// HAPUS BARIS
// ═══════════════════════════════════════════════════════════════
const removeDetail = async (row: DetailRow) => {
  if (!row.PjwdId) {
    const idx = detail.value.indexOf(row);
    if (idx !== -1) detail.value.splice(idx, 1);
    return;
  }
  try {
    await penjadwalanPpicService.deleteDetailRow(header.pjw_nomor, row.PjwdId);
    const idx = detail.value.findIndex((d) => d.PjwdId === row.PjwdId);
    if (idx !== -1) detail.value.splice(idx, 1);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menghapus baris.");
  }
};

// ═══════════════════════════════════════════════════════════════
// SOCKET LISTENERS — perubahan dari user lain
// ═══════════════════════════════════════════════════════════════
onMounted(() => {
  on("pjw:row-added", (payload: any) => {
    // Hindari duplikasi kalau event ini justru echo dari aksi saya sendiri
    // (server broadcast ke SEMUA anggota room termasuk pengirim)
    if (detail.value.some((d) => d.PjwdId === payload.pjwd_id)) return;
    pushRowFromServer(payload.pjwd_id, payload.row);
  });

  on("pjw:row-moved-in", (payload: any) => {
    if (detail.value.some((d) => d.PjwdId === payload.PjwdId)) return;
    detail.value.push(mapDetailRow(payload));
  });

  on("pjw:field-updated", (payload: any) => {
    const row = detail.value.find((d) => d.PjwdId === payload.pjwd_id);
    if (!row) return;
    const fieldMap: Record<string, keyof DetailRow> = {
      pjwd_rencana: "Rencana",
      pjwd_ket_rencana: "KetRencana",
      pjwd_tgl_permintaan_kirim: "PermintaanKirim",
      pjwd_status_permintaan: "StatusPermintaan",
      pjwd_tgl_kesepakatan: "Kesepakatan",
      pjwd_qty_kesepakatan: "QtyKesepakatan",
      pjwd_ket_kesepakatan: "KetKesepakatan",
    };
    const localField = fieldMap[payload.field];
    if (localField) (row as any)[localField] = payload.value;
  });

  on("pjw:kesepakatan-updated", (payload: any) => {
    const row = detail.value.find((d) => d.PjwdId === payload.pjwd_id);
    if (row) row.KesepakatanBd = payload.items ?? [];
  });

  on("pjw:row-deleted", (payload: any) => {
    const idx = detail.value.findIndex((d) => d.PjwdId === payload.pjwd_id);
    if (idx !== -1) detail.value.splice(idx, 1);
  });

  on("pjw:header-updated", (payload: any) => {
    if ((header as any)[payload.field] !== undefined) {
      (header as any)[payload.field] = payload.value;
    }
  });

  on("pjw:field-focus", (payload: any) => {
    fieldFocusMap[focusKey(payload.pjwdId, payload.field)] = {
      kode: payload.kode,
      nama: payload.nama,
    };
  });
  on("pjw:field-blur", (payload: any) => {
    delete fieldFocusMap[focusKey(payload.pjwdId, payload.field)];
  });
  on("pjw:user-disconnected", (payload: any) => {
    // Bersihkan semua badge milik user yang disconnect, di field manapun
    Object.keys(fieldFocusMap).forEach((key) => {
      if (fieldFocusMap[key]?.kode === payload.kode) delete fieldFocusMap[key];
    });
  });
});

const fmt = (n: number) => (n ?? 0).toLocaleString("id-ID");
const sel = (e: FocusEvent) => (e.target as HTMLInputElement).select();

const rowClass = (d: DetailRow) => {
  if (d.StatusPermintaan === "NECESSARY") return "row-necessary";
  if (d.StatusPermintaan === "PARTIAL") return "row-partial";
  if (Number(d.Kurang) <= 0) return "row-done";
  return "";
};

// ── Filter & cari (client-side, tidak mengubah `detail`) ──
const filter = reactive({
  cari: "",
  dlDari: "",
  dlSampai: "",
  kspDari: "",
  kspSampai: "",
  kspKosong: false,
});

const tgl10 = (v: unknown): string => (v ? String(v).substring(0, 10) : "");

const filterAktif = computed(
  () =>
    !!filter.cari.trim() ||
    !!filter.dlDari ||
    !!filter.dlSampai ||
    !!filter.kspDari ||
    !!filter.kspSampai ||
    filter.kspKosong,
);

const resetFilter = () => {
  filter.cari = "";
  filter.dlDari = "";
  filter.dlSampai = "";
  filter.kspDari = "";
  filter.kspSampai = "";
  filter.kspKosong = false;
};

const filteredDetail = computed(() => {
  const q = filter.cari.trim().toLowerCase();
  return visibleDetail.value.filter((d) => {
    // Baris baru yang belum tersimpan tidak boleh hilang saat diketik
    if (d.PjwdId == null) return true;

    if (q) {
      const hay = [d.SpkRef, d.SoNomor, d.MapNomor, d.NomorPraOrder, d.Nama]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    const dl = tgl10(d.PermintaanKirim);
    if (filter.dlDari && (!dl || dl < filter.dlDari)) return false;
    if (filter.dlSampai && (!dl || dl > filter.dlSampai)) return false;

    const ksp = tgl10(d.Kesepakatan);
    if (filter.kspKosong) return !ksp;
    if (filter.kspDari && (!ksp || ksp < filter.kspDari)) return false;
    if (filter.kspSampai && (!ksp || ksp > filter.kspSampai)) return false;

    return true;
  });
});

// ── Kapasitas produksi: beban = Σ Rencana x SMV (menit), dihitung ulang
// otomatis setiap Rencana berubah (termasuk dari user lain via socket) ──
const fmtDes = (n: number, d = 1) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: d });

const showKap = ref(false);

const kapasitasHitung = computed(() => {
  const k = kapasitas.value;
  if (!k) return null;

  let bebanMenit = 0;
  let tanpaSmvBaris = 0;
  let tanpaSmvPcs = 0;
  for (const d of detail.value) {
    const qty = Number(d.Rencana) || 0;
    if (qty <= 0 || d.JenisOrder === undefined) continue;
    const smv = d.JenisOrder ? k.smv[d.JenisOrder.toUpperCase()] : null;
    if (smv == null) {
      tanpaSmvBaris++;
      tanpaSmvPcs += qty;
      continue;
    }
    bebanMenit += qty * smv;
  }

  const bebanJam = bebanMenit / 60;
  const base = { bebanMenit, bebanJam, tanpaSmvBaris, tanpaSmvPcs };
  if (k.operator === null || k.operator <= 0) {
    return { ...base, siap: false as const };
  }

  const kapasitasJam = k.operator * k.hari * k.jam;
  const kapasitasMenit = kapasitasJam * 60;
  const sisaJam = kapasitasJam - bebanJam;
  return {
    ...base,
    siap: true as const,
    kapasitasJam,
    kapasitasMenit,
    persen: (bebanMenit / kapasitasMenit) * 100,
    sisaJam,
    sisaHari: sisaJam / (k.operator * k.jam),
  };
});

const warnaKapasitas = (persen: number) =>
  persen > 100 ? "over" : persen >= 85 ? "tinggi" : "aman";

// ── Preview SPK ──
const showSpkPreview = ref(false);
const spkPreviewNomor = ref("");
const bukaPreviewSpk = (nomor: string) => {
  spkPreviewNomor.value = nomor;
  showSpkPreview.value = true;
};
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah Komitmen Kirim' : 'Tambah Komitmen Kirim'"
    menu-id="176"
    :icon="IconCalendarWeek"
    :is-loading="isLoading"
    item-name="Komitmen Kirim"
    v-model:show-close-dialog="showCloseDialog"
    @confirm-close="executeClose"
  >
    <template #header-actions>
      <v-btn
        size="small"
        variant="tonal"
        color="error"
        @click="showCloseDialog = true"
      >
        <template #prepend>
          <IconX :size="15" :stroke-width="2" />
        </template>
        Tutup
      </v-btn>
    </template>
    <div class="pjw-form">
      <div class="pjw-top-row">
        <!-- Presence bar -->
        <div class="pjw-presence-bar">
          <span class="presence-status" :class="{ on: isConnected }">
            {{ isConnected ? "● Terhubung" : "○ Menghubungkan..." }}
          </span>
          <div class="presence-users">
            <span
              v-for="u in presenceList"
              :key="u.kode"
              class="presence-chip"
              :class="{ me: u.kode === myUserKode }"
            >
              {{ u.nama }} <small>({{ u.bagian }})</small>
            </span>
          </div>

          <v-menu
            v-if="kapasitasHitung && kapasitas"
            v-model="showKap"
            :close-on-content-click="false"
            location="bottom end"
          >
            <template #activator="{ props }">
              <button
                v-bind="props"
                type="button"
                class="pjw-kap-chip"
                title="Klik untuk rincian kapasitas"
              >
                <template v-if="kapasitasHitung.siap">
                  <span class="pjw-kap-mini">
                    <span
                      class="pjw-kap-fill"
                      :class="warnaKapasitas(kapasitasHitung.persen)"
                      :style="{
                        width: Math.min(kapasitasHitung.persen, 100) + '%',
                      }"
                    />
                  </span>
                  <strong>{{ fmtDes(kapasitasHitung.persen) }}%</strong>
                  <span
                    :class="
                      kapasitasHitung.sisaJam < 0 ? 'text-red fw' : 'pjw-kap-ok'
                    "
                  >
                    {{ kapasitasHitung.sisaJam < 0 ? "Kelebihan" : "Sisa" }}
                    {{ fmtDes(Math.abs(kapasitasHitung.sisaJam), 0) }} jam
                  </span>
                </template>
                <span v-else class="pjw-kap-warn-inline">
                  Kapasitas: master belum diisi
                </span>
                <span
                  v-if="kapasitasHitung.tanpaSmvBaris"
                  class="pjw-kap-warn-inline"
                  :title="`${kapasitasHitung.tanpaSmvBaris} baris belum punya SMV`"
                >
                  ⚠ {{ kapasitasHitung.tanpaSmvBaris }}
                </span>
              </button>
            </template>

            <div class="pjw-kap-pop">
              <div class="pjw-kap-title">Kapasitas Produksi</div>
              <div class="pjw-kap-sub">
                <template v-if="kapasitas.operator">
                  {{ kapasitas.jam }} jam × {{ kapasitas.hari }} hari ×
                  {{ kapasitas.operator }} operator
                </template>
                <template v-else>Master kapasitas belum diisi</template>
              </div>

              <template v-if="kapasitasHitung.siap">
                <div class="pjw-kap-bar">
                  <div
                    class="pjw-kap-fill"
                    :class="warnaKapasitas(kapasitasHitung.persen)"
                    :style="{
                      width: Math.min(kapasitasHitung.persen, 100) + '%',
                    }"
                  />
                </div>
                <div class="pjw-kap-row">
                  Kapasitas
                  <strong>{{
                    fmtDes(kapasitasHitung.kapasitasMenit, 0)
                  }}</strong>
                  menit
                </div>
                <div class="pjw-kap-row">
                  Total menit order
                  <strong>{{ fmtDes(kapasitasHitung.bebanMenit, 0) }}</strong>
                  menit
                </div>
                <div class="pjw-kap-row">
                  Persentase
                  <strong>{{ fmtDes(kapasitasHitung.persen) }}%</strong>
                </div>
                <div
                  class="pjw-kap-row"
                  :class="
                    kapasitasHitung.sisaJam < 0 ? 'text-red fw' : 'pjw-kap-ok'
                  "
                >
                  {{ kapasitasHitung.sisaJam < 0 ? "Kelebihan" : "Sisa space" }}
                  <strong>
                    {{ fmtDes(Math.abs(kapasitasHitung.sisaJam), 0) }} jam
                  </strong>
                  (≈ {{ fmtDes(Math.abs(kapasitasHitung.sisaHari)) }} hari
                  kerja)
                </div>
              </template>
              <div v-else class="pjw-kap-warn">
                Master Kapasitas Mingguan untuk periode ini belum diisi, jadi
                kapasitas belum bisa dihitung.
              </div>

              <div v-if="kapasitasHitung.tanpaSmvBaris" class="pjw-kap-warn">
                {{ kapasitasHitung.tanpaSmvBaris }} baris ({{
                  fmt(kapasitasHitung.tanpaSmvPcs)
                }}
                pcs) belum punya SMV atau jenis order, jadi belum masuk
                hitungan. Beban sebenarnya lebih besar.
              </div>
            </div>
          </v-menu>
        </div>

        <div class="pjw-tab-switch">
          <button
            type="button"
            :class="{ active: activeFormTab === 'SO' }"
            @click="activeFormTab = 'SO'"
          >
            Komitmen Kirim SO ({{ detailSo.length }})
          </button>
          <button
            type="button"
            :class="{ active: activeFormTab === 'MAP' }"
            @click="activeFormTab = 'MAP'"
          >
            Komitmen Kirim MAP — Sampel ({{ detailMap.length }})
          </button>
        </div>
      </div>
      <div class="pjw-hdr-section">
        <div class="pjw-hdr-row">
          <label class="pjw-lbl">Nomor</label>
          <input
            :value="header.pjw_nomor || '(Belum dibuat)'"
            readonly
            class="pjw-inp-ro"
            style="width: 200px"
          />

          <label class="pjw-lbl" style="margin-left: 16px">Periode</label>
          <TanggalInput
            v-model="header.pjw_tgl1"
            class="pjw-date"
            :disabled="isEditMode || !canEditMarketing"
            ikon
            placeholder="Pilih tanggal"
          />
          <span class="pjw-sep">s/d</span>
          <TanggalInput
            v-model="header.pjw_tgl2"
            class="pjw-date"
            :disabled="isEditMode || !canEditMarketing"
            ikon
            placeholder="Pilih tanggal"
          />

          <label class="pjw-lbl" style="margin-left: 16px">Cabang</label>
          <select
            v-model="header.pjw_cab"
            class="pjw-select"
            style="width: 160px"
            :disabled="!canEditMarketing"
          >
            <option value="">- Pilih Cabang -</option>
            <option v-for="c in cabangOptions" :key="c.value" :value="c.value">
              {{ c.title }}
            </option>
          </select>

          <button
            v-if="!header.pjw_nomor && canEditMarketing"
            type="button"
            class="pjw-tarik-btn"
            style="margin-left: 16px"
            :disabled="isCreating"
            @click="createNew"
          >
            {{ isCreating ? "Membuat..." : "Buat Komitmen Kirim" }}
          </button>
          <label class="pjw-lbl" style="margin-left: 16px">Keterangan</label>
          <input
            v-model="header.pjw_keterangan"
            class="pjw-inp flex-1"
            placeholder="Catatan periode ini..."
            :disabled="!canEditMarketing"
          />
        </div>
      </div>

      <div class="pjw-ctrl-row">
        <div class="pjw-toolbar">
          <input
            :value="
              divisiOptions.find((d) => d.value === header.pjw_divisi)?.title ||
              'Pilih Cabang dulu'
            "
            readonly
            class="pjw-inp-ro"
            style="width: 170px"
          />
          <button
            v-if="activeFormTab === 'SO'"
            type="button"
            class="pjw-tarik-btn"
            :disabled="isTarikLoading || !canEditMarketing"
            @click="tarikSo"
          >
            <IconDownload :size="14" class="mr-1" />{{
              isTarikLoading ? "Menarik..." : "Tarik SO Periode Ini"
            }}
          </button>
          <button
            type="button"
            class="pjw-tarik-btn pra-order"
            :disabled="isTarikPraOrderLoading || !canEditMarketing"
            @click="tarikPraOrder"
          >
            <IconDownload :size="14" class="mr-1" />{{
              isTarikPraOrderLoading ? "Menarik..." : "Tarik dari Pra Order"
            }}
          </button>
          <button
            v-if="activeFormTab === 'SO'"
            type="button"
            class="pjw-tarik-btn map"
            :disabled="isTarikMapLoading || !canEditMarketing"
            @click="tarikMap"
          >
            <IconDownload :size="14" class="mr-1" />{{
              isTarikMapLoading ? "Menarik..." : "Tarik dari MAP"
            }}
          </button>
          <button
            type="button"
            class="pjw-tarik-btn manual"
            :disabled="isManualAddLoading || !canEditMarketing"
            @click="tambahBarisManual"
          >
            <IconDownload :size="14" class="mr-1" />{{
              isManualAddLoading ? "Menambah..." : "Tambah Baris Manual"
            }}
          </button>
          <div class="pjw-manual-wrap">
            <span
              v-if="fieldFocusMap[MANUAL_ADD_KEY]"
              class="field-focus-badge"
            >
              {{ fieldFocusMap[MANUAL_ADD_KEY].nama }} sedang mengetik...
            </span>
            <div class="pjw-manual-add">
              <input
                v-model="manualSoNomor"
                type="text"
                class="pjw-manual-inp"
                placeholder="Ketik nomor SO, MAP, Pra Order, MH, atau Penawaran..."
                :disabled="!canEditMarketing"
                @focus="onManualFocus"
                @blur="onManualBlur"
                @keydown.enter.prevent="tambahManual"
              />
              <button
                type="button"
                class="pjw-manual-btn"
                :disabled="isManualLoading || !canEditMarketing"
                @click="tambahManual"
              >
                <IconSearch :size="13" />
              </button>
            </div>
          </div>
          <span class="pjw-total-info"
            >Total: <strong>{{ detail.length }}</strong></span
          >
        </div>

        <div class="pjw-filter">
          <input
            v-model="filter.cari"
            type="text"
            class="pjw-inp pjw-filter-cari"
            placeholder="Cari SPK / SO / MAP / Nama..."
          />
          <span class="pjw-lbl">DL</span>
          <input v-model="filter.dlDari" type="date" class="pjw-date" />
          <span class="pjw-sep">s/d</span>
          <input v-model="filter.dlSampai" type="date" class="pjw-date" />
          <span class="pjw-lbl ml-2">Kesepakatan</span>
          <input
            v-model="filter.kspDari"
            type="date"
            class="pjw-date"
            :disabled="filter.kspKosong"
          />
          <span class="pjw-sep">s/d</span>
          <input
            v-model="filter.kspSampai"
            type="date"
            class="pjw-date"
            :disabled="filter.kspKosong"
          />
          <label class="pjw-filter-chk">
            <input v-model="filter.kspKosong" type="checkbox" />
            Belum ada
          </label>
          <button
            v-if="filterAktif"
            type="button"
            class="pjw-filter-reset"
            @click="resetFilter"
          >
            Reset
          </button>
          <span v-if="filterAktif" class="pjw-sep">
            {{ filteredDetail.length }} / {{ visibleDetail.length }} baris
          </span>
        </div>
      </div>

      <div class="pjw-table-wrap">
        <table class="pjw-dt">
          <thead>
            <tr>
              <th style="width: 90px">Tanggal</th>
              <th>Nomor / Nama SO</th>
              <th v-if="tampilStatusBahan" style="width: 120px" class="tc">
                Status Bahan
              </th>
              <th v-if="tampilStatusBahan" style="width: 100px" class="tc">
                Est. Kedatangan
              </th>
              <th v-if="tampilPanjangLebar" style="width: 70px" class="tr">
                Panjang
              </th>
              <th v-if="tampilPanjangLebar" style="width: 70px" class="tr">
                Lebar
              </th>
              <th style="width: 80px" class="tr">Pesan</th>
              <th style="width: 80px" class="tr">Kirim</th>
              <th style="width: 80px" class="tr">Kurang</th>
              <th style="width: 80px" class="tr">Rencana</th>
              <th style="width: 80px" class="tr">Real. Mgg Lalu</th>
              <th style="width: 80px" class="tr">Real. Mgg Ini</th>
              <th style="width: 130px" class="tc">Permintaan Kirim</th>
              <th style="width: 100px" class="tc">Permintaan</th>
              <th style="width: 230px">Kesepakatan</th>
              <th style="width: 36px"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(d, idx) in filteredDetail"
              :key="d.PjwdId ?? idx"
              :class="rowClass(d)"
            >
              <td>{{ formatTanggal(d.Tanggal) }}</td>
              <td>
                <div class="mono" v-if="!isManualRow(d)">
                  {{ d.SoNomor || d.MapNomor || d.NomorPraOrder }}
                </div>
                <input
                  v-if="isManualRow(d)"
                  type="text"
                  v-model="d.Nama"
                  class="pjw-cell-text"
                  placeholder="Nama..."
                  :disabled="!canEditMarketing"
                  @focus="onFieldFocus(d, 'pjwd_nama_manual')"
                  @blur="
                    () => {
                      onFieldBlur(d, 'pjwd_nama_manual');
                      onManualNamaChange(d);
                    }
                  "
                />
                <div v-else>
                  <a
                    v-if="d.SpkRef"
                    href="#"
                    class="spk-link"
                    :title="`Preview SPK ${d.SpkRef}`"
                    @click.prevent="bukaPreviewSpk(d.SpkRef)"
                    >{{ d.Nama }}</a
                  >
                  <template v-else>{{ d.Nama }}</template>
                </div>
                <span
                  class="sumber-badge"
                  :class="{
                    'is-pra': d.Sumber === 'PRA ORDER',
                    'is-map': d.Sumber === 'MAP',
                    'is-so': d.Sumber === 'SO',
                    'is-manual': d.Sumber === 'MANUAL',
                    'is-mh': d.Sumber === 'PERMINTAAN HARGA',
                    'is-pen': d.Sumber === 'PENAWARAN',
                  }"
                  >{{ d.Sumber }}</span
                >
              </td>
              <td v-if="tampilStatusBahan" class="tc">
                <span
                  v-if="d.StatusBahan"
                  class="sb-badge"
                  :class="statusBahanClass(d.StatusBahan)"
                  >{{ d.StatusBahan }}</span
                >
                <span v-else class="text-grey">-</span>
              </td>
              <td v-if="tampilStatusBahan" class="tc">
                {{
                  d.EstimasiKedatangan
                    ? formatTanggal(d.EstimasiKedatangan)
                    : "-"
                }}
              </td>
              <td v-if="tampilPanjangLebar" class="tr">{{ fmt(d.Panjang) }}</td>
              <td v-if="tampilPanjangLebar" class="tr">{{ fmt(d.Lebar) }}</td>
              <td class="tr">
                <input
                  v-if="isManualRow(d)"
                  type="text"
                  inputmode="numeric"
                  class="pjw-cell-num"
                  :value="d.Pesan"
                  :disabled="!canEditMarketing"
                  @input="
                    onManualPesanInput(
                      d,
                      ($event.target as HTMLInputElement).value,
                      $event,
                    )
                  "
                />
                <template v-else>{{ fmt(d.Pesan) }}</template>
              </td>
              <td class="tr">
                <input
                  v-if="isManualRow(d)"
                  type="text"
                  inputmode="numeric"
                  class="pjw-cell-num"
                  :value="d.Kirim"
                  :disabled="!canEditMarketing"
                  @input="
                    onManualKirimInput(
                      d,
                      ($event.target as HTMLInputElement).value,
                      $event,
                    )
                  "
                />
                <template v-else>{{ fmt(d.Kirim) }}</template>
              </td>
              <td class="tr" :class="{ 'text-red fw': d.Kurang > 0 }">
                {{ fmt(d.Kurang) }}
              </td>
              <td class="tr" style="position: relative">
                <span
                  v-if="fieldFocusMap[focusKey(d.PjwdId, 'pjwd_rencana')]"
                  class="field-focus-badge"
                >
                  {{ fieldFocusMap[focusKey(d.PjwdId, "pjwd_rencana")].nama }}
                </span>
                <input
                  type="text"
                  inputmode="numeric"
                  class="pjw-cell-num"
                  :value="d.Rencana"
                  :disabled="!canEditMarketing"
                  @focus="
                    (e) => {
                      sel(e);
                      onFieldFocus(d, 'pjwd_rencana');
                    }
                  "
                  @blur="onFieldBlur(d, 'pjwd_rencana')"
                  @input="
                    onRencanaInput(
                      d,
                      ($event.target as HTMLInputElement).value,
                      $event,
                    )
                  "
                />
                <input
                  v-if="d.Rencana < d.Kurang"
                  type="text"
                  v-model="d.KetRencana"
                  class="pjw-cell-text pjw-ket-rencana"
                  placeholder="Catatan, mis. tanpa size S"
                  :disabled="!canEditMarketing"
                  @focus="onFieldFocus(d, 'pjwd_ket_rencana')"
                  @blur="
                    () => {
                      onFieldBlur(d, 'pjwd_ket_rencana');
                      onKetRencanaChange(d);
                    }
                  "
                />
              </td>
              <td class="tr">{{ fmt(d.RealisasiLalu) }}</td>
              <td class="tr">
                <input
                  v-if="isManualRow(d)"
                  type="text"
                  inputmode="numeric"
                  class="pjw-cell-num"
                  v-model.number="d.Realisasi"
                  :disabled="!canEditMarketing"
                  @blur="onManualRealisasiChange(d)"
                />
                <template v-else>{{ fmt(d.Realisasi) }}</template>
              </td>
              <td class="tc" style="position: relative">
                <span
                  v-if="
                    fieldFocusMap[
                      focusKey(d.PjwdId, 'pjwd_tgl_permintaan_kirim')
                    ]
                  "
                  class="field-focus-badge"
                >
                  {{
                    fieldFocusMap[
                      focusKey(d.PjwdId, "pjwd_tgl_permintaan_kirim")
                    ].nama
                  }}
                </span>
                <TanggalInput
                  v-model="d.PermintaanKirim"
                  class="pjw-cell-date"
                  :disabled="!canEditMarketing"
                  @focus="onFieldFocus(d, 'pjwd_tgl_permintaan_kirim')"
                  @blur="
                    () => {
                      onFieldBlur(d, 'pjwd_tgl_permintaan_kirim');
                      onPermintaanKirimChange(d);
                    }
                  "
                  ikon
                  placeholder="Pilih tanggal"
                />
              </td>
              <td class="tc" style="position: relative">
                <span
                  v-if="
                    fieldFocusMap[focusKey(d.PjwdId, 'pjwd_status_permintaan')]
                  "
                  class="field-focus-badge"
                >
                  {{
                    fieldFocusMap[focusKey(d.PjwdId, "pjwd_status_permintaan")]
                      .nama
                  }}
                </span>
                <select
                  v-model="d.StatusPermintaan"
                  class="pjw-cell-select"
                  :disabled="!canEditMarketing"
                  @focus="onFieldFocus(d, 'pjwd_status_permintaan')"
                  @blur="onFieldBlur(d, 'pjwd_status_permintaan')"
                  @change="onStatusPermintaanChange(d)"
                >
                  <option value="CLOSE">CLOSE</option>
                  <option value="PARTIAL">PARTIAL</option>
                  <option value="NECESSARY">NECESSARY</option>
                </select>
              </td>
              <td style="position: relative">
                <span
                  v-if="
                    fieldFocusMap[focusKey(d.PjwdId, 'pjwd_tgl_kesepakatan')]
                  "
                  class="field-focus-badge"
                >
                  {{
                    fieldFocusMap[focusKey(d.PjwdId, "pjwd_tgl_kesepakatan")]
                      .nama
                  }}
                </span>
                <span
                  v-if="
                    fieldFocusMap[focusKey(d.PjwdId, 'pjwd_qty_kesepakatan')]
                  "
                  class="field-focus-badge"
                >
                  {{
                    fieldFocusMap[focusKey(d.PjwdId, "pjwd_qty_kesepakatan")]
                      .nama
                  }}
                </span>
                <div class="pjw-kesepakatan-cell">
                  <div class="pjw-kesepakatan-top">
                    <input
                      type="text"
                      inputmode="numeric"
                      class="pjw-cell-num pjw-cell-qty"
                      placeholder="Qty"
                      :value="d.QtyKesepakatan"
                      :disabled="
                        !canEditKesepakatan || d.KesepakatanBd.length > 0
                      "
                      @focus="
                        (e) => {
                          sel(e);
                          onFieldFocus(d, 'pjwd_qty_kesepakatan');
                        }
                      "
                      @blur="onFieldBlur(d, 'pjwd_qty_kesepakatan')"
                      @input="
                        onQtyKesepakatanInput(
                          d,
                          ($event.target as HTMLInputElement).value,
                          $event,
                        )
                      "
                    />
                    <TanggalInput
                      v-model="d.Kesepakatan"
                      class="pjw-cell-date"
                      :disabled="
                        !canEditKesepakatan || d.KesepakatanBd.length > 0
                      "
                      @focus="onKesepakatanFocus(d)"
                      @blur="onKesepakatanBlur(d)"
                      ikon
                      placeholder="Pilih tanggal"
                    />
                  </div>
                  <input
                    type="text"
                    v-model="d.KetKesepakatan"
                    class="pjw-cell-text"
                    :disabled="!canEditKesepakatan"
                    @focus="onFieldFocus(d, 'pjwd_ket_kesepakatan')"
                    @blur="onFieldBlur(d, 'pjwd_ket_kesepakatan')"
                    @change="onKetKesepakatanChange(d)"
                  />
                  <div class="pjw-bd-row">
                    <button
                      v-if="canEditKesepakatan && d.PjwdId"
                      type="button"
                      class="pjw-bd-btn"
                      @click="openBreakdown(d)"
                    >
                      <IconListDetails :size="12" />
                      {{ d.KesepakatanBd.length ? "Ubah pecahan" : "Pecah" }}
                    </button>
                    <span
                      v-for="(b, i) in d.KesepakatanBd"
                      :key="i"
                      class="pjw-bd-chip"
                      >{{ formatTanggal(b.Tanggal) }} · {{ fmt(b.Qty) }}</span
                    >
                  </div>
                </div>
              </td>
              <td class="tc">
                <button
                  v-if="canEditMarketing"
                  type="button"
                  class="pjw-row-del"
                  @click="removeDetail(d)"
                >
                  <IconTrash :size="13" />
                </button>
              </td>
            </tr>
            <tr v-if="!detail.length">
              <td
                :colspan="
                  12 +
                  (tampilPanjangLebar ? 2 : 0) +
                  (tampilStatusBahan ? 2 : 0)
                "
                class="pjw-empty"
              >
                Belum ada SO/MAP/Pra Order. Klik tombol Tarik atau tambahkan
                manual di atas.
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="pjw-footer-row">
              <td
                :colspan="
                  (tampilPanjangLebar ? 7 : 5) + (tampilStatusBahan ? 2 : 0)
                "
                class="pjw-footer-label"
              >
                Total Rencana{{ activeFormTab === "MAP" ? " (Sampel)" : "" }}
              </td>
              <td class="tr pjw-footer-val">{{ fmt(totalRencanaVisible) }}</td>
              <td colspan="6"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  </BaseForm>

  <v-dialog v-model="showBdDialog" max-width="780" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white pa-3 text-subtitle-1">
        Breakdown Kesepakatan —
        {{
          bdRow?.SoNomor ||
          bdRow?.MapNomor ||
          bdRow?.NomorPraOrder ||
          bdRow?.Nama
        }}
      </v-card-title>
      <v-card-text class="pa-3">
        <div class="bd-body">
          <div class="bd-col">
            <div class="bd-title">
              Jadwal Sepakat
              <span class="bd-sub"
                >Rencana: {{ fmt(bdRow?.Rencana ?? 0) }}</span
              >
            </div>
            <table class="bd-tbl">
              <thead>
                <tr>
                  <th>Tgl Kirim</th>
                  <th class="tr">Qty</th>
                  <th style="width: 28px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, i) in bdItems" :key="i">
                  <td>
                    <TanggalInput
                      v-model="it.Tanggal"
                      class="bd-date"
                      ikon
                      placeholder="Pilih tanggal"
                    />
                  </td>
                  <td class="tr">
                    <input
                      type="text"
                      inputmode="numeric"
                      class="bd-qty"
                      :value="it.Qty"
                      @focus="sel"
                      @input="
                        onBdQtyInput(
                          it,
                          ($event.target as HTMLInputElement).value,
                        )
                      "
                    />
                  </td>
                  <td class="tc">
                    <button
                      v-if="bdItems.length > 1"
                      type="button"
                      class="pjw-row-del"
                      @click="hapusBarisBd(i)"
                    >
                      <IconTrash :size="12" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
            <button
              type="button"
              class="pjw-bd-btn mt-1"
              @click="tambahBarisBd"
            >
              + Baris
            </button>
            <div class="bd-total" :class="bdError ? 'err' : 'ok'">
              Total {{ fmt(bdTotal) }} / Rencana {{ fmt(bdRow?.Rencana ?? 0) }}
            </div>
            <div v-if="bdError" class="bd-err">{{ bdError }}</div>
          </div>

          <div class="bd-col">
            <div class="bd-title">
              Riwayat Kirim (SJ)
              <span class="bd-sub">Terkirim: {{ fmt(bdTerkirim) }}</span>
            </div>
            <div v-if="bdLoading" class="bd-note">Memuat...</div>
            <div v-else-if="bdRow?.SpkRef === null" class="bd-note">
              Baris ini tidak terhubung ke SPK, jadi tidak ada riwayat SJ.
            </div>
            <div v-else-if="!bdRiwayat.length" class="bd-note">
              Belum ada SJ untuk SPK ini.
            </div>
            <table v-else class="bd-tbl">
              <thead>
                <tr>
                  <th>Tgl Kirim</th>
                  <th>No SJ</th>
                  <th class="tr">Qty</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in bdRiwayat" :key="i">
                  <td>{{ formatTanggal(r.Tanggal) }}</td>
                  <td class="mono">{{ r.Nomor }}</td>
                  <td class="tr">{{ fmt(r.Qty) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" :disabled="bdSaving" @click="showBdDialog = false"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn
          v-if="bdRow?.KesepakatanBd.length"
          variant="text"
          color="error"
          :disabled="bdSaving"
          @click="hapusBreakdown"
          >Hapus Pecahan</v-btn
        >
        <v-btn
          color="primary"
          variant="elevated"
          :loading="bdSaving"
          :disabled="!!bdError"
          @click="simpanBreakdown"
          >Simpan</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showBdWarnDialog" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-orange-darken-2 text-white pa-3 text-subtitle-1">
        Ubah Rencana?
      </v-card-title>
      <v-card-text class="pa-4" style="font-size: 13px">
        Baris ini sudah punya pecahan jadwal kesepakatan. Mengubah Rencana akan
        <b>menghapus pecahan tersebut</b>, dan PPIC perlu mengisinya lagi.
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="batalUbahRencana">Batal</v-btn>
        <v-spacer />
        <v-btn
          color="orange-darken-2"
          variant="elevated"
          @click="confirmUbahRencana"
          >Ya, Ubah</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showMoveDialog" max-width="420" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-orange-darken-2 text-white pa-3 text-subtitle-1">
        Konfirmasi Pindah Periode
      </v-card-title>
      <v-card-text class="pa-4" style="font-size: 13px">
        <p>
          Tanggal Kesepakatan baru (<b>{{
            formatTanggal(movePendingTanggal)
          }}</b
          >) berada di luar periode <b>{{ header.pjw_nomor }}</b
          >.
        </p>
        <p class="mt-2">
          Baris
          <b>{{
            moveRowRef?.SoNomor ||
            moveRowRef?.MapNomor ||
            moveRowRef?.NomorPraOrder ||
            moveRowRef?.Nama
          }}</b>
          akan dipindahkan ke:
        </p>
        <p class="mt-2">
          <template v-if="moveTargetInfo?.willCreateNew">
            Periode baru
            <b
              >({{ formatTanggal(moveTargetInfo.targetTgl1) }} s/d
              {{ formatTanggal(moveTargetInfo.targetTgl2) }})</b
            >
            — nomor akan dibuat otomatis.
          </template>
          <template v-else>
            Periode <b>{{ moveTargetInfo?.targetNomor }}</b> ({{
              formatTanggal(moveTargetInfo?.targetTgl1)
            }}
            s/d {{ formatTanggal(moveTargetInfo?.targetTgl2) }})
          </template>
        </p>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" :disabled="isMoving" @click="cancelMove"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn
          color="orange-darken-2"
          variant="elevated"
          :loading="isMoving"
          @click="confirmMove"
          >Ya, Pindahkan</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showPenawaranPicker" max-width="640" scrollable>
    <v-card class="rounded-lg">
      <v-card-title class="bg-purple-darken-2 text-white pa-3 text-subtitle-1">
        Pilih Baris — Penawaran {{ penawaranPickerNomor }}
      </v-card-title>
      <v-card-text class="pa-0" style="max-height: 420px">
        <table class="pen-picker-table">
          <thead>
            <tr>
              <th>Nama Barang</th>
              <th class="tc">Ukuran</th>
              <th class="tr">Qty</th>
              <th class="tc">Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in penawaranPickerItems"
              :key="item.PendId"
              :class="{
                'row-disabled': item.Status === 'BATAL' || item.SudahJadiSo,
              }"
            >
              <td>{{ item.Nama }}</td>
              <td class="tc">{{ item.Ukuran }}</td>
              <td class="tr">{{ fmt(item.Qty) }}</td>
              <td class="tc">
                <span v-if="item.SudahJadiSo" class="pen-status-badge done">
                  Sudah SO: {{ item.SudahJadiSo }}
                </span>
                <span
                  v-else-if="item.Status === 'BATAL'"
                  class="pen-status-badge batal"
                >
                  Batal
                </span>
                <span v-else class="pen-status-badge open">Open</span>
              </td>
              <td>
                <v-btn
                  size="x-small"
                  color="purple-darken-2"
                  variant="flat"
                  :disabled="
                    item.Status === 'BATAL' ||
                    !!item.SudahJadiSo ||
                    isManualLoading
                  "
                  @click="pilihBarisPenawaran(item)"
                >
                  Pilih
                </v-btn>
              </td>
            </tr>
          </tbody>
        </table>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="showPenawaranPicker = false">Batal</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <SpkPreviewModal v-model="showSpkPreview" :nomor="spkPreviewNomor" />
</template>

<style scoped>
.pjw-form {
  display: flex;
  flex-direction: column;
  height: 100%;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 12px;
}

.pjw-top-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  flex-shrink: 0;
}
.pjw-top-row .pjw-tab-switch {
  order: -1;
}
.pjw-top-row .pjw-presence-bar {
  flex: 1;
  min-width: 0;
  margin-bottom: 0;
}
.pjw-ctrl-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 4px;
  flex-shrink: 0;
}
.pjw-ctrl-row .pjw-toolbar,
.pjw-ctrl-row .pjw-filter {
  flex: 1 1 auto;
  margin-bottom: 0;
}
.pjw-tab-switch {
  display: flex;
  gap: 4px;
}
.pjw-tab-switch button {
  padding: 4px 12px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  background: white;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  color: #555;
}
.pjw-tab-switch button.active {
  background: #1565c0;
  color: white;
  border-color: #1565c0;
}
.pjw-tab-switch button:disabled {
  opacity: 0.5;
  cursor: default;
}

.pjw-hdr-section {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 6px 10px;
  margin-bottom: 4px;
  flex-shrink: 0;
}
.pjw-hdr-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.pjw-hdr-row .flex-1 {
  min-width: 200px;
}
.pjw-hdr-row:last-child {
  margin-bottom: 0;
}
.pjw-lbl {
  font-size: 11px;
  font-weight: 600;
  color: #333;
  white-space: nowrap;
}
.pjw-inp-ro {
  height: 28px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 0 8px;
  font-size: 12px;
  background: #f5f5f5;
  color: #555;
}
.pjw-inp {
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
}
.pjw-inp:focus {
  border-color: #1976d2;
}
.pjw-date {
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  outline: none;
  background: white;
}
.pjw-date:focus {
  border-color: #1976d2;
}
.pjw-date:disabled {
  background: #f5f5f5;
}
.pjw-sep {
  font-size: 11px;
  color: #757575;
}
.flex-1 {
  flex: 1;
  min-width: 0;
}

.pjw-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  margin-bottom: 4px;
  flex-shrink: 0;
  flex-wrap: wrap;
}
.pjw-tarik-btn {
  display: inline-flex;
  align-items: center;
  background: #1565c0;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.pjw-tarik-btn:hover:not(:disabled) {
  background: #0d47a1;
}
.pjw-tarik-btn:disabled {
  opacity: 0.6;
  cursor: default;
}
.pjw-tarik-btn.manual {
  background: #455a64;
}
.pjw-tarik-btn.manual:hover:not(:disabled) {
  background: #263238;
}
.sumber-badge.is-manual {
  background: #455a64;
}

.pjw-manual-add {
  display: flex;
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
}
.pjw-manual-inp {
  width: 220px;
  border: none;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
}
.pjw-manual-btn {
  width: 30px;
  background: #f0f0f0;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1565c0;
}
.pjw-manual-btn:hover {
  background: #e3f2fd;
}

.pjw-total-info {
  margin-left: auto;
  font-size: 11px;
  color: #555;
}

.pjw-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
}
.pjw-dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.pjw-dt thead th {
  padding: 6px 8px;
  font-size: 11px;
  font-weight: 700;
  color: #212121;
  text-align: left;
  background: #ffeb3b;
  border: 1px solid #e0d840;
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
}
.pjw-dt tbody td {
  padding: 4px 8px;
  border: 1px solid #eeeeee;
  vertical-align: top;
}
.tr {
  text-align: right !important;
}
.tc {
  text-align: center !important;
}
.fw {
  font-weight: 700;
}
.mono {
  font-weight: 700;
  font-size: 11px;
}

.row-done td {
  background: #e3f2fd;
}
.row-close td {
  background: #ffebee;
  opacity: 0.8;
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

.pjw-cell-date {
  width: 100%;
  height: 24px;
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 0 4px;
  font-size: 11px;
}
.pjw-cell-select {
  width: 100%;
  height: 24px;
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 0 4px;
  font-size: 11px;
  background: white;
}
.pjw-kesepakatan-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.pjw-kesepakatan-top {
  display: flex;
  gap: 3px;
}
.pjw-kesepakatan-top .pjw-cell-qty {
  width: 56px;
  min-width: 56px;
  max-width: 56px;
  flex: 0 0 56px;
  text-align: right;
}
.pjw-kesepakatan-top .pjw-cell-date {
  flex: 1 1 auto;
  min-width: 0;
}
.pjw-ket-rencana {
  margin-top: 3px;
  text-align: left !important;
  font-style: italic;
  font-size: 10px;
  border-color: #ffb74d;
}
.pjw-cell-text {
  width: 100%;
  height: 24px;
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 0 4px;
  font-size: 11px;
}

.pjw-row-del {
  background: transparent;
  border: none;
  color: #e53935;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pjw-row-del:hover {
  color: #b71c1c;
}

.pjw-empty {
  text-align: center;
  padding: 24px;
  color: #9e9e9e;
  font-style: italic;
  font-size: 12px;
}

.pjw-select {
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
}
.pjw-select:focus {
  border-color: #1976d2;
}

.pjw-tarik-btn.pra-order {
  background: #6a1b9a;
}
.pjw-tarik-btn.pra-order:hover:not(:disabled) {
  background: #4a148c;
}

.sumber-badge {
  display: inline-block;
  margin-top: 2px;
  font-size: 9px;
  padding: 1px 6px;
  border-radius: 8px;
  color: white;
}
.sumber-badge.is-so {
  background: #1565c0;
}
.sumber-badge.is-pra {
  background: #6a1b9a;
}
.sumber-badge.is-map {
  background: #ef6c00;
}
.pjw-tarik-btn.map {
  background: #ef6c00;
}
.pjw-tarik-btn.map:hover:not(:disabled) {
  background: #e65100;
}
.row-necessary td {
  background: #b71c1c !important;
  color: white;
  font-weight: 700;
}
.row-partial td {
  background: #fff3e0;
}
.pjw-cell-num {
  width: 100%;
  height: 24px;
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 0 4px;
  font-size: 11px;
  text-align: right;
}
.pjw-dt tfoot {
  position: sticky;
  bottom: 0;
  z-index: 2;
}
.pjw-footer-row td {
  background: #212121;
  color: white;
  font-weight: 700;
  padding: 6px 8px;
  border: 1px solid #424242;
}
.pjw-footer-label {
  text-align: right;
}
.pjw-footer-val {
  font-size: 13px;
}
.pjw-presence-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 3px 10px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  margin-bottom: 4px;
  flex-shrink: 0;
  font-size: 11px;
}
.presence-status {
  font-weight: 700;
  color: #9e9e9e;
}
.presence-status.on {
  color: #2e7d32;
}
.presence-users {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.presence-chip {
  background: #e3f2fd;
  color: #1565c0;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 600;
}
.presence-chip.me {
  background: #1565c0;
  color: white;
}
.presence-chip small {
  opacity: 0.75;
  font-weight: 400;
}
.field-focus-badge {
  position: absolute;
  top: -8px;
  left: 2px;
  font-size: 8px;
  font-weight: 700;
  background: #ff9800;
  color: white;
  padding: 1px 5px;
  border-radius: 6px;
  z-index: 3;
  white-space: nowrap;
  pointer-events: none;
}
.pjw-manual-wrap {
  position: relative;
}
.sumber-badge.is-mh {
  background: #00838f;
}
.sumber-badge.is-pen {
  background: #ad1457;
}

.pen-picker-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.pen-picker-table thead th {
  background: #f5f5f5;
  padding: 6px 8px;
  text-align: left;
  border-bottom: 1px solid #e0e0e0;
  position: sticky;
  top: 0;
}
.pen-picker-table tbody td {
  padding: 6px 8px;
  border-bottom: 1px solid #eee;
}
.pen-picker-table .row-disabled {
  opacity: 0.55;
}
.pen-status-badge {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 8px;
  white-space: nowrap;
}
.pen-status-badge.open {
  background: #e8f5e9;
  color: #2e7d32;
}
.pen-status-badge.done {
  background: #e3f2fd;
  color: #1565c0;
}
.pen-status-badge.batal {
  background: #ffebee;
  color: #c62828;
}
.pjw-bd-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
}
.pjw-bd-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border: 1px solid #1976d2;
  border-radius: 3px;
  background: white;
  color: #1976d2;
  font-size: 11px;
  cursor: pointer;
}
.pjw-bd-btn:hover {
  background: #e3f2fd;
}
.pjw-bd-chip {
  padding: 0 5px;
  border-radius: 3px;
  background: #fff3e0;
  color: #e65100;
  font-size: 11px;
  white-space: nowrap;
}
.bd-body {
  display: flex;
  gap: 16px;
}
.bd-col {
  flex: 1;
  min-width: 0;
}
.bd-title {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 11px;
  font-weight: 700;
}
.bd-sub {
  font-weight: 400;
  color: #666;
}
.bd-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.bd-tbl th,
.bd-tbl td {
  padding: 3px 6px;
  border-bottom: 1px solid #eee;
}
.bd-tbl th {
  background: #f5f5f5;
  text-align: left;
}
.bd-date {
  width: 120px;
  height: 24px;
  padding: 0 6px 0 8px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  font-size: 11px;
  background: #fff;
}
.bd-qty {
  width: 70px;
  height: 24px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 6px;
  font-size: 11px;
  text-align: right;
}
.bd-total {
  margin-top: 6px;
  font-size: 11px;
  font-weight: 700;
}
.bd-total.ok {
  color: #2e7d32;
}
.bd-total.err {
  color: #c62828;
}
.bd-err {
  font-size: 11px;
  color: #c62828;
}
.bd-note {
  font-size: 11px;
  color: #777;
}

.pjw-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 6px 12px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  margin-bottom: 8px;
  flex-shrink: 0;
  font-size: 11px;
}
.pjw-filter-cari {
  width: 220px;
}
.pjw-filter-chk {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: #333;
  cursor: pointer;
}
.pjw-filter-reset {
  border: 1px solid #bdbdbd;
  background: #f5f5f5;
  border-radius: 4px;
  padding: 3px 10px;
  font-size: 11px;
  cursor: pointer;
}
.spk-link {
  color: #1565c0;
  text-decoration: underline;
  cursor: pointer;
}
.spk-link:hover {
  color: #0d47a1;
}
/* Baris NECESSARY berlatar merah: link putih supaya terbaca */
.row-necessary .spk-link,
.row-necessary .spk-link:hover {
  color: #fff;
}
.pjw-kap-chip {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 22px;
  padding: 0 10px;
  border: 1px solid #d0d7de;
  border-radius: 11px;
  background: white;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.pjw-kap-chip:hover {
  background: #f5f7f9;
}
.pjw-kap-mini {
  width: 70px;
  height: 8px;
  background: #eceff1;
  border-radius: 4px;
  overflow: hidden;
}
.pjw-kap-fill {
  height: 100%;
}
.pjw-kap-fill.aman {
  background: #2e7d32;
}
.pjw-kap-fill.tinggi {
  background: #f9a825;
}
.pjw-kap-fill.over {
  background: #c62828;
}
.pjw-kap-ok {
  color: #2e7d32;
}
.pjw-kap-warn-inline {
  color: #b86500;
  font-weight: 600;
}

.pjw-kap-pop {
  width: 360px;
  padding: 10px 12px;
  background: white;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  font-size: 11px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
}
.pjw-kap-title {
  font-weight: 700;
  margin-bottom: 2px;
}
.pjw-kap-sub {
  color: #666;
  margin-bottom: 6px;
}
.pjw-kap-bar {
  height: 10px;
  background: #eceff1;
  border-radius: 5px;
  overflow: hidden;
  margin: 4px 0 6px;
}
.pjw-kap-row {
  margin-top: 3px;
}
.pjw-kap-warn {
  margin-top: 6px;
  color: #b86500;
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
