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
} from "@/services/ppic/penjadwalanPpicService";
import {
  IconCalendarWeek,
  IconArrowLeft,
  IconFileExport,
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
}
interface KolomHeader {
  title: string;
  key: string;
  width?: string;
  align?: "start" | "center" | "end";
}
interface RowCtx {
  item: KaosanRow | { raw: KaosanRow };
}

const emit = defineEmits<{ (e: "kembali"): void }>();
const toast = useToast();

const SUB_TAB: { key: KaosanSub; label: string }[] = [
  { key: "SEMUA", label: "Semua" },
  { key: "BELUM_PLANNING", label: "Belum Planning" },
  { key: "PERLU_RESCHEDULE", label: "Perlu Reschedule" },
  { key: "MONITORING_PRODUKSI", label: "Monitoring Produksi" },
  { key: "MONITORING_KONSELING", label: "Monitoring Konseling" },
  { key: "SELESAI", label: "Selesai" },
  { key: "SO_LAMA", label: "SO Lama" },
];
const SUB_BERPERIODE: KaosanSub[] = ["SEMUA", "SELESAI"];
const COUNT_KOSONG: KaosanCounts = {
  SEMUA: 0,
  BELUM_PLANNING: 0,
  PERLU_RESCHEDULE: 0,
  MONITORING_PRODUKSI: 0,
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
};
const STATUS_WARNA: Record<KaosanStatus, string> = {
  SELESAI: "success",
  BELUM_PLANNING: "grey",
  BERJALAN: "info",
  PERLU_RESCHEDULE: "warning",
  KONSELING: "error",
  SO_LAMA: "blue-grey",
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
const counts = ref<KaosanCounts>({ ...COUNT_KOSONG });
const pareto = ref<KaosanPareto[]>([]);
const hari = ref("");
const isLoading = ref(false);
const selected = ref<KaosanRowView[]>([]);
const dialogTanggal = ref(false);
const dialogMode = ref<"PLANNING" | "RESCHEDULE">("PLANNING");
const dialogRow = ref<KaosanRow | null>(null);

const periodeBerlaku = computed(() => SUB_BERPERIODE.includes(sub.value));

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
});

// ── Monitoring Produksi: baca per minggu ──
const isMonProduksi = computed(() => sub.value === "MONITORING_PRODUKSI");
const mingguFilter = ref("");

const nomorKk = (r: KaosanRow): string => {
  const v = (r as unknown as Record<string, unknown>).PjwNomor;
  return typeof v === "string" ? v : "";
};

const hasilCari = computed(() => {
  const q = cari.value.trim().toLowerCase();
  if (!q) return rows.value;
  return rows.value.filter((r) =>
    [r.Nomor, r.Nama, r.SpkRef ?? "", r.Warna, r.BahanKain].some((v) =>
      v.toLowerCase().includes(q),
    ),
  );
});

interface RingkasMinggu {
  kunci: string;
  judul: string;
  jumlah: number;
  pesan: number;
  jadi: number;
  sisa: number;
  persen: number;
}

const ringkasMinggu = computed<RingkasMinggu[]>(() => {
  if (!isMonProduksi.value) return [];
  const m = new Map<string, RingkasMinggu>();
  const jadiDipakai = new Map<string, number>();
  for (const r of hasilCari.value) {
    const kunci = r.PjwTgl1 ?? "";
    let w = m.get(kunci);
    if (!w) {
      const periode = fmtMinggu(r.PjwTgl1, r.PjwTgl2);
      const kk = nomorKk(r);
      w = {
        kunci,
        judul: kk ? `${kk} · ${periode}` : periode,
        jumlah: 0,
        pesan: 0,
        jadi: 0,
        sisa: 0,
        persen: 0,
      };
      m.set(kunci, w);
    }
    const pesan = Number(r.QtyPesan) || 0;
    const jadi = Number(r.QtyJadi) || 0;
    w.jumlah += 1;
    w.pesan += pesan;
    w.jadi += jadi;
    w.sisa += Number(r.SisaKurang) || 0;
    jadiDipakai.set(
      kunci,
      (jadiDipakai.get(kunci) ?? 0) + Math.min(jadi, pesan),
    );
  }
  for (const w of m.values()) {
    w.persen =
      w.pesan > 0 ? ((jadiDipakai.get(w.kunci) ?? 0) / w.pesan) * 100 : 0;
  }
  return [...m.values()].sort((a, b) => a.kunci.localeCompare(b.kunci));
});

// Minggu yang dipilih hilang dari data (ganti tab/periode/cari) -> kembali ke semua minggu
watch(ringkasMinggu, (list) => {
  if (mingguFilter.value && !list.some((w) => w.kunci === mingguFilter.value)) {
    mingguFilter.value = "";
  }
});

const tampil = computed(() => {
  if (!isMonProduksi.value) return hasilCari.value;
  const data = mingguFilter.value
    ? hasilCari.value.filter((r) => (r.PjwTgl1 ?? "") === mingguFilter.value)
    : hasilCari.value;
  return [...data].sort(
    (a, b) =>
      (a.PjwTgl1 ?? "").localeCompare(b.PjwTgl1 ?? "") ||
      a.Nomor.localeCompare(b.Nomor),
  );
});

const indeksMinggu = computed(() => {
  const m = new Map<string, number>();
  ringkasMinggu.value.forEach((w, i) => m.set(w.kunci, i));
  return m;
});

// Nomor baris pertama tiap minggu (untuk garis pemisah)
const barisPertamaMinggu = computed(() => {
  const s = new Set<string>();
  let sebelumnya: string | null = null;
  for (const r of tampil.value) {
    const k = r.PjwTgl1 ?? "";
    if (k !== sebelumnya) s.add(r.Nomor);
    sebelumnya = k;
  }
  return s;
});

const headers = computed<KolomHeader[]>(() => {
  const isDc = tab.value === "DC";
  const lama = sub.value === "SO_LAMA";
  const h: KolomHeader[] = [
    { title: "NOMOR", key: "Nomor", width: "150px" },
    { title: "AKSI", key: "Aksi", width: "150px", align: "center" },
    { title: "NAMA", key: "Nama", width: "220px" },
  ];
  if (isDc) {
    h.push(
      { title: "WARNA", key: "Warna", width: "120px" },
      { title: "BAHAN KAIN", key: "BahanKain", width: "130px" },
    );
  }
  if (!lama) {
    h.push({
      title: "MINGGU",
      key: "PjwTgl1",
      width: "130px",
      align: "center",
    });
  }
  h.push(
    { title: "TGL SO", key: "Tanggal", width: "90px", align: "center" },
    { title: "DATELINE", key: "Dateline", width: "90px", align: "center" },
  );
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
  isLoading.value = true;
  selected.value = [];
  try {
    const res = await penjadwalanPpicService.getKaosanBrowse({
      tab: tab.value,
      sub: sub.value,
      startDate: startDate.value,
      endDate: endDate.value,
    });
    if (seq !== reqSeq) return; // respons basi dari pilihan sebelumnya
    const d = res.data.data;
    hari.value = d.Hari;
    counts.value = d.Counts;
    pareto.value = d.Pareto;
    rows.value = d.Rows.map(toView);
  } catch (e) {
    if (seq !== reqSeq) return;
    rows.value = [];
    const msg = (e as { response?: { data?: { message?: string } } }).response
      ?.data?.message;
    toast.error(msg || "Gagal memuat data Komitmen Kirim Kaosan");
  } finally {
    if (seq === reqSeq) isLoading.value = false;
  }
};

let timer: ReturnType<typeof setTimeout> | null = null;
watch([tab, sub, startDate, endDate], () => {
  mingguFilter.value = "";
  if (timer) clearTimeout(timer);
  timer = setTimeout(fetchData, 300);
});
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  reqSeq++; // abaikan respons yang masih di jalan
});

const rowPropsFn = (data: RowCtx) => {
  const r = "raw" in data.item ? data.item.raw : data.item;
  if (r.Status === "KONSELING") return { class: "row-konseling" };
  if (r.Pareto) return { class: "row-pareto" };
  if (r.Closed) return { class: "text-grey-darken-1" };
  return {};
};

const fmt = (n: number | string | null | undefined) =>
  (Number(n) || 0).toLocaleString("id-ID");
const fmtTgl = (v: string | null | undefined) => (v ? formatTanggal(v) : "-");
const fmtMinggu = (a?: string, b?: string) =>
  a ? `${formatTanggal(a)} – ${formatTanggal(b ?? a)}` : "-";

// Tombol aksi hanya tampil bila secara status masih bisa diubah.
// Aturan akhir tetap di backend (otorisasi bagian, Konseling, selesai).
const bisaUbah = (r: KaosanRow) =>
  !r.Closed &&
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

const dialogCatatan = ref(false);
const rowCatatan = ref<KaosanRowView | null>(null);
const bukaCatatan = (r: KaosanRowView) => {
  rowCatatan.value = r;
  dialogCatatan.value = true;
};

// ── Export Excel: isi grid yang sedang tampil ──
const isExporting = ref(false);

const KOLOM_TANGGAL = new Set([
  "Tanggal",
  "Dateline",
  "TglPlanning",
  "TglReschedule",
  "KnsTglMasuk",
  "KnsTglClose",
]);
const KOLOM_ANGKA = new Set([
  "QtyPesan",
  "QtyJadi",
  "SisaKurang",
  "Rencana",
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
    // Sumber (SO / SPK) tampil sebagai chip di grid; di Excel jadi kolom sendiri
    if (h.key === "Nomor")
      cols.push({ header: "SUMBER", key: "Sumber", width: 9, align: "center" });
  }
  return cols;
});

const onExport = async () => {
  const data = tampil.value;
  if (!data.length) {
    toast.warning("Tidak ada data untuk diekspor.");
    return;
  }
  isExporting.value = true;
  try {
    const kolom = kolomExport.value;
    const exportRows = data.map((r) => {
      const o: Record<string, string | number> = {};
      for (const k of kolom) o[k.key] = nilaiExport(r, k.key);
      return o;
    });
    const label = SUB_TAB.find((s) => s.key === sub.value)?.label ?? sub.value;
    await exportExcelSingle(
      `Komitmen_Kirim_Kaosan_${tab.value}_${sub.value}_${hari.value || toLocalDate(now)}.xlsx`,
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
    class="kk-browse"
    title="Komitmen Kirim Kaosan"
    menu-id="176"
    :icon="IconCalendarWeek"
    :headers="headers"
    :items="tampil"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="false"
    :can-edit="false"
    :can-delete="false"
    :can-export="false"
    item-value="Nomor"
    :row-props-fn="rowPropsFn"
    @refresh="fetchData"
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
          <input
            v-model="cari"
            type="text"
            class="f-search"
            placeholder="Cari nomor / nama / warna / bahan..."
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

        <div
          v-if="isMonProduksi && ringkasMinggu.length"
          class="kk-row minggu-bar"
        >
          <span class="f-label">Minggu:</span>
          <button
            type="button"
            class="minggu-item"
            :class="{ active: !mingguFilter }"
            @click="mingguFilter = ''"
          >
            <div class="minggu-judul">Semua minggu</div>
            <div class="minggu-sub">
              <span>{{ fmt(hasilCari.length) }} SO</span>
            </div>
          </button>
          <button
            v-for="w in ringkasMinggu"
            :key="w.kunci"
            type="button"
            class="minggu-item"
            :class="{ active: mingguFilter === w.kunci }"
            @click="mingguFilter = mingguFilter === w.kunci ? '' : w.kunci"
          >
            <div class="minggu-judul">{{ w.judul }}</div>
            <div class="minggu-sub">
              <span>{{ fmt(w.jumlah) }} SO</span>
              <span>Pesan {{ fmt(w.pesan) }}</span>
              <span>Jadi {{ fmt(w.jadi) }}</span>
              <span :class="{ 'text-red fw': w.sisa > 0 }"
                >Sisa {{ fmt(w.sisa) }}</span
              >
              <b
                >{{
                  w.persen.toLocaleString("id-ID", {
                    maximumFractionDigits: 1,
                  })
                }}%</b
              >
            </div>
            <div class="minggu-progres">
              <div
                class="minggu-progres-isi"
                :style="{ width: Math.min(w.persen, 100) + '%' }"
              />
            </div>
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
    <template #item.PjwTgl1="{ item }">
      <div v-if="isMonProduksi && nomorKk(item)" class="mono">
        {{ nomorKk(item) }}
      </div>
      <div>{{ fmtMinggu(item.PjwTgl1, item.PjwTgl2) }}</div>
    </template>
    <template #item.Tanggal="{ item }">{{ fmtTgl(item.Tanggal) }}</template>
    <template #item.Dateline="{ item }">{{ fmtTgl(item.Dateline) }}</template>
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
      >
        {{ STATUS_LABEL[item.Status as KaosanStatus] }}
      </v-chip>
    </template>

    <template #item.KnsTglMasuk="{ item }">
      {{ fmtTgl(item.KnsTglMasuk) }}
    </template>
    <template #item.KnsQtyJadi="{ item }">{{ fmt(item.KnsQtyJadi) }}</template>
    <template #item.KnsUmurSo="{ item }"
      >{{ item.KnsUmurSo ?? "-" }} hr</template
    >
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
    <template #item.KnsTglClose="{ item }">
      {{ fmtTgl(item.KnsTglClose) }}
    </template>
    <template #item.KnsCatatan="{ item }">
      <span :class="{ 'text-grey': !item.KnsCatatan }">{{
        item.KnsCatatan
      }}</span>
    </template>

    <template #item.Aksi="{ item }">
      <span class="aksi">
        <button
          v-if="bisaUbah(item)"
          type="button"
          class="btn-item"
          @click="bukaDialog(item, 'PLANNING')"
        >
          {{ item.TglPlanning ? "Ubah Planning" : "Planning" }}
        </button>
        <button
          v-if="bisaReschedule(item)"
          type="button"
          class="btn-item"
          @click="bukaDialog(item, 'RESCHEDULE')"
        >
          {{ item.TglReschedule ? "Ubah Resch." : "Reschedule" }}
        </button>
      </span>
      <button
        v-if="item.Konseling"
        type="button"
        class="btn-item"
        @click.stop="bukaCatatan(item)"
      >
        Catatan ({{ item.KnsCatatan }})
      </button>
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
.btn-item {
  padding: 1px 8px;
  border: 1px solid #90caf9;
  border-radius: 3px;
  background: #fff;
  color: #1565c0;
  font-size: 11px;
  line-height: 18px;
  cursor: pointer;
}
.btn-item:hover {
  background: #e3f2fd;
}
.btn-item.stok-nol {
  border-color: #ef9a9a;
  color: #c62828;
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
.dt-scroll {
  max-height: 320px;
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
/* ── Monitoring Produksi: strip ringkasan & pita per minggu ── */
.minggu-bar {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 6px;
}
.minggu-bar .f-label {
  align-self: center;
}
.minggu-item {
  flex: 0 1 auto;
  min-width: 190px;
  padding: 3px 8px;
  border: 1px solid #bdbdbd;
  border-left: 3px solid #1565c0;
  border-radius: 4px;
  background: white;
  font-size: 11px;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
}
.minggu-item:hover {
  background: #e3f2fd;
}
.minggu-item.active {
  background: #e3f2fd;
  border-color: #1565c0;
  box-shadow: inset 0 0 0 1px #1565c0;
}
.minggu-judul {
  font-weight: 700;
  color: #0d47a1;
  white-space: nowrap;
}
.minggu-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  font-size: 10px;
  color: #616161;
}
.minggu-progres {
  height: 4px;
  margin-top: 2px;
  border-radius: 2px;
  background: #e0e0e0;
  overflow: hidden;
}
.minggu-progres-isi {
  height: 100%;
  background: #43a047;
}
.kk-browse :deep(tr.minggu-b > td) {
  background: #f1f6fc;
}
.kk-browse :deep(tr.minggu-awal > td) {
  border-top: 2px solid #1565c0 !important;
}
.kk-browse :deep(tr.row-konseling > td) {
  background: #ffebee;
}
.kk-browse :deep(tr.row-pareto > td) {
  background: #fff8e1;
}
</style>
