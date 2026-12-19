<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import {
  IconBug,
  IconFileExport,
  IconPaperclip,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-vue";
import { exportExcelSingle } from "@/utils/excelExport";
import { formatTanggal } from "@/utils/dateFormat";
import {
  pengajuanSistemService,
  pesanError,
  type PengajuanSistemBrowseItem,
  type PengajuanSistemMeta,
  type StatusFilter,
  type StatusPengajuan,
} from "@/services/tools/pengajuanSistemService";

interface RowCtx {
  item: PengajuanSistemBrowseItem & { raw?: PengajuanSistemBrowseItem };
}

const router = useRouter();
const toast = useToast();
const browseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

// ─── Helpers ──────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "SEMUA", label: "Semua" },
  { value: "DRAFT", label: "Draft" },
  { value: "DIAJUKAN", label: "Perlu Audit" },
  { value: "ANTREAN_EDP", label: "Antrean EDP" },
  { value: "DITINDAKLANJUTI", label: "Ditindaklanjuti" },
  { value: "PROGRESS", label: "Progress" },
  { value: "SELESAI", label: "Selesai" },
  { value: "DITOLAK", label: "Ditolak" },
  { value: "BATAL", label: "Batal" },
];

const STATUS_ACTIVE = new Set<StatusPengajuan>([
  "DIAJUKAN",
  "DITINDAKLANJUTI",
  "PROGRESS",
]);

const WARNA_STATUS: Record<StatusPengajuan, string> = {
  DRAFT: "blue-grey",
  DIAJUKAN: "indigo",
  DITINDAKLANJUTI: "deep-purple",
  PROGRESS: "primary",
  SELESAI: "success",
  DITOLAK: "error",
  BATAL: "grey",
};

const tabColor = (val: StatusFilter): string => {
  if (val === "SEMUA") return "primary";
  if (val === "ANTREAN_EDP") return "deep-purple";
  return WARNA_STATUS[val];
};

const buatCountsKosong = (): Record<StatusFilter, number> => ({
  SEMUA: 0,
  DRAFT: 0,
  DIAJUKAN: 0,
  ANTREAN_EDP: 0,
  DITINDAKLANJUTI: 0,
  PROGRESS: 0,
  SELESAI: 0,
  DITOLAK: 0,
  BATAL: 0,
});

const formatDateTimeSingkat = (val: string | null) => {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return formatTanggal(val);
  return `${formatTanggal(val)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const warnaStatus = (s: StatusPengajuan | string): string =>
  WARNA_STATUS[s as StatusPengajuan] ?? "grey";

// ─── Filter State ─────────────────────────────────────────
const now = new Date();
const filterState = ref({
  start: toLocalDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
  end: toLocalDate(now),
  jenis: "SEMUA",
  bagian: "SEMUA",
  status: "SEMUA" as StatusFilter,
});

let statusRestored = false;
const isReady = ref(false);

const onFilterStateRestored = (state: Record<string, unknown>) => {
  if (typeof state.start === "string") filterState.value.start = state.start;
  if (typeof state.end === "string") filterState.value.end = state.end;
  if (typeof state.jenis === "string") filterState.value.jenis = state.jenis;
  if (typeof state.bagian === "string") filterState.value.bagian = state.bagian;
  if (typeof state.status === "string") {
    filterState.value.status = state.status as StatusFilter;
    statusRestored = true;
  }
};

// ─── State ────────────────────────────────────────────────
const meta = ref<PengajuanSistemMeta | null>(null);
const items = ref<PengajuanSistemBrowseItem[]>([]);
const counts = ref<Record<StatusFilter, number>>(buatCountsKosong());
const total = ref(0);
const page = ref(1);
const itemsPerPage = 100;

const isLoading = ref(false);
const isExportingDetail = ref(false);
const selected = ref<PengajuanSistemBrowseItem[]>([]);
const expandedRows = ref<PengajuanSistemBrowseItem[]>([]);

const bisaFilterBagian = computed(() => {
  const u = meta.value?.user;
  return Boolean(u?.isAdmin || u?.isAudit || u?.isEdp);
});

const totalPages = computed(() =>
  Math.max(1, Math.ceil(total.value / itemsPerPage)),
);

// ─── Headers ──────────────────────────────────────────────
const headers = [
  { title: "NOMOR", key: "Nomor", width: "145px" },
  { title: "TANGGAL", key: "Tanggal", width: "95px", align: "center" as const },
  { title: "JENIS", key: "Jenis", width: "95px", align: "center" as const },
  { title: "RINGKASAN", key: "RingkasanJudul", width: "260px" },
  {
    title: "KEPARAHAN",
    key: "KeparahanTertinggi",
    width: "110px",
    align: "center" as const,
  },
  { title: "BAGIAN", key: "Bagian", width: "110px", align: "center" as const },
  { title: "PENGAJU", key: "UserNama", width: "130px" },
  { title: "STATUS", key: "Status", width: "135px", align: "center" as const },
  {
    title: "PROGRESS",
    key: "AvgProgressPct",
    width: "85px",
    align: "center" as const,
  },
  { title: "PIC EDP", key: "PicEdpList", width: "120px" },
  { title: "UMUR", key: "UmurHari", width: "70px", align: "center" as const },
];

// ─── Fetch ────────────────────────────────────────────────
const buildParams = (withPagination = true) => ({
  startDate: filterState.value.start,
  endDate: filterState.value.end,
  jenis:
    filterState.value.jenis !== "SEMUA" ? filterState.value.jenis : undefined,
  bagian:
    bisaFilterBagian.value && filterState.value.bagian !== "SEMUA"
      ? filterState.value.bagian
      : undefined,
  status:
    filterState.value.status !== "SEMUA" ? filterState.value.status : undefined,
  ...(withPagination ? { page: page.value, itemsPerPage } : {}),
});

const fetchData = async () => {
  isLoading.value = true;
  selected.value = [];
  expandedRows.value = [];
  try {
    const res = await pengajuanSistemService.getBrowse(buildParams(true));
    items.value = res.data.items ?? [];
    total.value = Number(res.data.total ?? 0);
    counts.value = { ...buatCountsKosong(), ...(res.data.counts ?? {}) };
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat data pengajuan sistem."));
  } finally {
    isLoading.value = false;
  }
};

let filterTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  filterState,
  () => {
    if (!isReady.value) return;
    page.value = 1;
    if (filterTimer) clearTimeout(filterTimer);
    filterTimer = setTimeout(fetchData, 350);
  },
  { deep: true },
);

onBeforeUnmount(() => {
  if (filterTimer) clearTimeout(filterTimer);
});

const setStatusTab = (val: StatusFilter) => {
  if (filterState.value.status === val) return;
  filterState.value = { ...filterState.value, status: val };
};

const applyFilterNow = () => {
  if (filterTimer) clearTimeout(filterTimer);
  page.value = 1;
  fetchData();
};

const gantiHalaman = (delta: number) => {
  const next = page.value + delta;
  if (next < 1 || next > totalPages.value) return;
  page.value = next;
  fetchData();
};

// ─── Expand (Items sudah ikut di payload browse) ─────────
const handleExpand = (newExpanded: PengajuanSistemBrowseItem[]) => {
  expandedRows.value = newExpanded;
};

// ─── Row props: warnai TEKS (bukan latar) untuk tiket aktif prioritas tinggi ─
const rowPropsFn = (data: RowCtx) => {
  const item = data.item.raw ?? data.item;
  if (!STATUS_ACTIVE.has(item.Status)) return {};
  if (item.UmurHari >= 7) {
    return {
      class: "font-weight-bold",
      style: "color: #c62828 !important;",
    };
  }
  if (item.UmurHari >= 3) {
    return {
      style: "color: #e65100 !important;",
    };
  }
  return {};
};

const ringkasanBreakdown = (item: PengajuanSistemBrowseItem) => {
  const bagian: string[] = [];
  if (item.JmlDraft > 0) bagian.push(`Draft: ${item.JmlDraft}`);
  if (item.JmlDiajukan > 0) bagian.push(`Diajukan: ${item.JmlDiajukan}`);
  if (item.JmlDitindaklanjuti > 0)
    bagian.push(`Ditindaklanjuti: ${item.JmlDitindaklanjuti}`);
  if (item.JmlProgress > 0) bagian.push(`Progress: ${item.JmlProgress}`);
  if (item.JmlSelesai > 0) bagian.push(`Selesai: ${item.JmlSelesai}`);
  if (item.JmlDitolak > 0) bagian.push(`Ditolak: ${item.JmlDitolak}`);
  if (item.JmlBatal > 0) bagian.push(`Batal: ${item.JmlBatal}`);
  return bagian.join(" | ");
};

// ─── Actions (form create/edit dibuat pada tahap berikutnya) ─
const handleAdd = () => router.push("/tools/pengajuan-sistem/create");

const handleEdit = (item: PengajuanSistemBrowseItem) => {
  router.push(`/tools/pengajuan-sistem/edit/${encodeURIComponent(item.Nomor)}`);
};

// ─── Export ───────────────────────────────────────────────
const dataTampil = (): PengajuanSistemBrowseItem[] =>
  (browseRef.value?.getFilteredItems() as
    | PengajuanSistemBrowseItem[]
    | undefined) ?? items.value;

const doExportMaster = async () => {
  const rows = dataTampil();
  if (!rows.length) {
    toast.warning("Tidak ada data untuk diekspor.");
    return;
  }
  if (total.value > items.value.length) {
    toast.info(
      `Export Header hanya memuat halaman aktif (${items.value.length} dari ${total.value} dokumen). Gunakan Export Detail untuk menarik seluruh data.`,
    );
  }
  try {
    await exportExcelSingle(
      `PengajuanSistem_${filterState.value.start}_${filterState.value.end}.xlsx`,
      "Pengajuan Sistem",
      [
        { header: "Nomor", key: "Nomor", width: 16 },
        { header: "Tanggal", key: "Tanggal", width: 12 },
        { header: "Jenis", key: "Jenis", width: 12 },
        { header: "Ringkasan", key: "RingkasanJudul", width: 38 },
        { header: "Bagian", key: "Bagian", width: 16 },
        { header: "Pengaju", key: "UserNama", width: 22 },
        { header: "Status", key: "Status", width: 16 },
        { header: "Jml Item", key: "JmlItem", align: "right", numFmt: "#,##0" },
        {
          header: "Selesai",
          key: "JmlSelesai",
          align: "right",
          numFmt: "#,##0",
        },
        {
          header: "Ditolak",
          key: "JmlDitolak",
          align: "right",
          numFmt: "#,##0",
        },
        {
          header: "Progress %",
          key: "AvgProgressPct",
          align: "right",
          numFmt: "#,##0",
        },
        { header: "PIC EDP", key: "PicEdpList", width: 22 },
        {
          header: "Umur (Hari)",
          key: "UmurHari",
          align: "right",
          numFmt: "#,##0",
        },
      ],
      rows.map((r) => ({
        Nomor: r.Nomor,
        Tanggal: formatTanggal(r.Tanggal),
        Jenis: r.Jenis,
        RingkasanJudul: r.RingkasanJudul,
        Bagian: r.Bagian,
        UserNama: r.UserNama,
        Status: r.Status,
        JmlItem: r.JmlItem,
        JmlSelesai: r.JmlSelesai,
        JmlDitolak: r.JmlDitolak,
        AvgProgressPct: r.AvgProgressPct,
        PicEdpList: r.PicEdpList || "",
        UmurHari: r.UmurHari,
      })),
    );
  } catch (e) {
    toast.error(pesanError(e, "Gagal export header."));
  }
};

const doExportDetail = async () => {
  isExportingDetail.value = true;
  try {
    const res = await pengajuanSistemService.getExportDetail(
      buildParams(false),
    );
    const rows = res.data ?? [];
    if (!rows.length) {
      toast.warning("Tidak ada item pengajuan untuk diekspor.");
      return;
    }
    await exportExcelSingle(
      `PengajuanSistemDetail_${filterState.value.start}_${filterState.value.end}.xlsx`,
      "Detail Pengajuan",
      [
        { header: "Nomor", key: "Nomor", width: 16 },
        { header: "Tanggal", key: "Tanggal", width: 12 },
        { header: "Jenis", key: "Jenis", width: 12 },
        { header: "Bagian", key: "Bagian", width: 14 },
        { header: "Pengaju", key: "UserNama", width: 20 },
        { header: "No", key: "Urut", align: "right", numFmt: "#,##0" },
        { header: "Judul", key: "Judul", width: 32 },
        { header: "Modul", key: "Modul", width: 24 },
        { header: "Isi Pengajuan", key: "Isi", width: 45 },
        { header: "No. Ref Transaksi", key: "NoRefTransaksi", width: 20 },
        { header: "Harapan / Manfaat", key: "HarapanManfaat", width: 32 },
        { header: "Status Item", key: "StatusItem", width: 16 },
        { header: "Catatan Audit", key: "CatatanAudit", width: 30 },
        { header: "Alasan Tolak", key: "AlasanTolak", width: 30 },
        { header: "Alasan Batal", key: "AlasanBatal", width: 30 },
        { header: "PIC EDP", key: "PicEdpNama", width: 18 },
        { header: "Tahap EDP", key: "TahapEdp", width: 14 },
        {
          header: "Progress %",
          key: "ProgressPct",
          align: "right",
          numFmt: "#,##0",
        },
        { header: "Catatan EDP", key: "CatatanEdp", width: 34 },
        { header: "Estimasi Selesai", key: "EstimasiSelesai", width: 14 },
        { header: "Tgl Selesai", key: "TglSelesai", width: 18 },
        {
          header: "Jml Lampiran",
          key: "JmlLampiran",
          align: "right",
          numFmt: "#,##0",
        },
      ],
      rows.map((r) => ({
        Nomor: r.Nomor,
        Tanggal: formatTanggal(r.Tanggal),
        Jenis: r.Jenis,
        Bagian: r.Bagian,
        UserNama: r.UserNama,
        Urut: r.Urut,
        Judul: r.Judul,
        Modul: r.Modul,
        Isi: r.Isi,
        NoRefTransaksi: r.NoRefTransaksi ?? "",
        HarapanManfaat: r.HarapanManfaat ?? "",
        StatusItem: r.StatusItem,
        CatatanAudit: r.CatatanAudit ?? "",
        AlasanTolak: r.AlasanTolak ?? "",
        AlasanBatal: r.AlasanBatal ?? "",
        PicEdpNama: r.PicEdpNama ?? "",
        TahapEdp: r.TahapEdp ?? "",
        ProgressPct: r.ProgressPct,
        CatatanEdp: r.CatatanEdp ?? "",
        EstimasiSelesai: r.EstimasiSelesai
          ? formatTanggal(r.EstimasiSelesai)
          : "",
        TglSelesai: r.TglSelesai ? formatDateTimeSingkat(r.TglSelesai) : "",
        JmlLampiran: r.JmlLampiran,
      })),
    );
  } catch (e) {
    toast.error(pesanError(e, "Gagal export detail."));
  } finally {
    isExportingDetail.value = false;
  }
};

// ─── Init: load meta dulu agar tab default ikut role ──────
const init = async () => {
  isLoading.value = true;
  try {
    const res = await pengajuanSistemService.getMeta();
    meta.value = res.data;
    if (!statusRestored) {
      filterState.value = {
        ...filterState.value,
        status: res.data.defaultStatus,
      };
    }
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat konfigurasi role."));
  } finally {
    isReady.value = true;
    await fetchData();
  }
};

init();
</script>

<template>
  <BaseBrowse
    ref="browseRef"
    title="Pengajuan Update & Komplain Sistem"
    menu-id="1333"
    :icon="IconBug"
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
    <!-- ─── Filter + Tab Status (item-based counters) ─── -->
    <template #filter-left>
      <div class="filter-stack">
        <div class="date-filter">
          <span class="f-label">Tanggal</span>
          <input type="date" v-model="filterState.start" class="f-date" />
          <span class="f-sep">sd</span>
          <input type="date" v-model="filterState.end" class="f-date" />

          <select v-model="filterState.jenis" class="f-select">
            <option value="SEMUA">Semua Jenis</option>
            <option value="KOMPLAIN">KOMPLAIN</option>
            <option value="UPDATE">UPDATE</option>
          </select>

          <select
            v-if="bisaFilterBagian"
            v-model="filterState.bagian"
            class="f-select"
          >
            <option value="SEMUA">Semua Bagian</option>
            <option v-for="b in meta?.bagianOptions ?? []" :key="b" :value="b">
              {{ b }}
            </option>
          </select>

          <v-btn
            color="primary"
            variant="tonal"
            size="small"
            height="26"
            class="px-2"
            @click="applyFilterNow"
            >Filter</v-btn
          >

          <div v-if="totalPages > 1" class="page-nav">
            <v-btn
              icon
              size="x-small"
              variant="text"
              :disabled="page <= 1 || isLoading"
              @click="gantiHalaman(-1)"
            >
              <IconChevronLeft :size="14" />
            </v-btn>
            <span class="page-info"
              >{{ page }}/{{ totalPages }} ({{ total }})</span
            >
            <v-btn
              icon
              size="x-small"
              variant="text"
              :disabled="page >= totalPages || isLoading"
              @click="gantiHalaman(1)"
            >
              <IconChevronRight :size="14" />
            </v-btn>
          </div>
        </div>

        <div class="status-tabs">
          <v-chip
            v-for="tab in STATUS_TABS"
            :key="tab.value"
            size="x-small"
            label
            :color="
              filterState.status === tab.value ? tabColor(tab.value) : 'default'
            "
            :variant="filterState.status === tab.value ? 'flat' : 'outlined'"
            class="status-chip"
            @click="setStatusTab(tab.value)"
          >
            {{ tab.label }}
            <span class="chip-count">{{ counts[tab.value] ?? 0 }}</span>
          </v-chip>
        </div>
      </div>
    </template>

    <!-- ─── Extra actions ─── -->
    <template #extra-actions>
      <v-btn
        size="small"
        color="green-darken-2"
        :loading="isExportingDetail"
        @click="doExportDetail"
      >
        <template #prepend><IconFileExport :size="14" /></template>Export Detail
      </v-btn>
    </template>

    <!-- ─── Custom cells ─── -->
    <template #item.Tanggal="{ item }">
      {{ formatTanggal(item.Tanggal) }}
    </template>

    <template #item.Jenis="{ item }">
      <v-chip
        size="x-small"
        :color="item.Jenis === 'KOMPLAIN' ? 'error' : 'info'"
        variant="tonal"
        class="font-weight-bold"
      >
        {{ item.Jenis }}
      </v-chip>
    </template>

    <template #item.RingkasanJudul="{ item }">
      <div class="ringkasan-cell">
        <span class="ringkasan-text" :title="item.RingkasanJudul">
          {{ item.RingkasanJudul || "-" }}
        </span>
        <v-chip
          v-if="item.JmlItem > 1"
          size="x-small"
          variant="tonal"
          color="blue-grey"
          class="ml-1 flex-shrink-0"
        >
          {{ item.JmlItem }} item
        </v-chip>
        <span
          v-if="item.JmlLampiran > 0"
          class="lamp-badge ml-1 flex-shrink-0"
          :title="`${item.JmlLampiran} lampiran gambar`"
        >
          <IconPaperclip :size="12" />{{ item.JmlLampiran }}
        </span>
      </div>
    </template>

    <template #item.Status="{ item }">
      <v-chip
        size="x-small"
        :color="warnaStatus(item.Status)"
        variant="flat"
        class="font-weight-bold"
        :title="ringkasanBreakdown(item)"
      >
        {{ item.Status }}
      </v-chip>
    </template>

    <template #item.AvgProgressPct="{ item }">
      {{ item.AvgProgressPct }}%
    </template>

    <template #item.PicEdpList="{ item }">
      {{ item.PicEdpList || "-" }}
    </template>

    <template #item.UmurHari="{ item }"> {{ item.UmurHari }} hr </template>

    <!-- ─── Expand: keterangan header + daftar item detail ─── -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div v-if="item.Keterangan || item.RefNomor" class="expand-meta">
          <span v-if="item.RefNomor" class="mr-4">
            <b>Ref Sebelumnya:</b> {{ item.RefNomor }}
          </span>
          <span v-if="item.Keterangan">
            <b>Keterangan:</b> {{ item.Keterangan }}
          </span>
        </div>

        <table class="dt">
          <colgroup>
            <col style="width: 36px" />
            <col style="width: 190px" />
            <col />
            <col style="width: 170px" />
            <col style="width: 125px" />
            <col style="width: 72px" />
            <col style="width: 220px" />
          </colgroup>
          <thead>
            <tr>
              <th>NO</th>
              <th>JUDUL &amp; MODUL</th>
              <th>URAIAN PENGAJUAN</th>
              <th>NO. REF / HARAPAN</th>
              <th>STATUS ITEM</th>
              <th>GAMBAR</th>
              <th>TINDAK LANJUT (AUDIT / EDP)</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="d in item.Items"
              :key="d.Id"
              :class="{
                'row-dimmed':
                  filterState.status !== 'SEMUA' && !d.SesuaiStatusTab,
              }"
            >
              <td>{{ d.Urut }}</td>
              <td class="cell-wrap">
                <div class="font-weight-bold">{{ d.Judul }}</div>
                <div class="sub-muted">Modul: {{ d.Modul || "-" }}</div>
              </td>
              <td class="cell-wrap">{{ d.Isi }}</td>
              <td class="cell-wrap">
                <div v-if="d.NoRefTransaksi">
                  <b>Ref:</b> {{ d.NoRefTransaksi }}
                </div>
                <div v-if="d.HarapanManfaat">
                  <b>Harapan:</b> {{ d.HarapanManfaat }}
                </div>
                <div v-if="d.WaktuKejadian" class="sub-muted">
                  Kejadian: {{ formatDateTimeSingkat(d.WaktuKejadian) }}
                </div>
                <div v-if="d.TargetTgl" class="sub-muted">
                  Target: {{ formatTanggal(d.TargetTgl) }}
                </div>
                <span
                  v-if="
                    !d.NoRefTransaksi &&
                    !d.HarapanManfaat &&
                    !d.WaktuKejadian &&
                    !d.TargetTgl
                  "
                  >-</span
                >
              </td>

              <td>
                <v-chip
                  size="x-small"
                  :color="warnaStatus(d.StatusItem)"
                  variant="flat"
                  class="font-weight-bold"
                >
                  {{ d.StatusItem }}
                </v-chip>
                <div
                  v-if="d.StatusItem === 'PROGRESS' || d.ProgressPct > 0"
                  class="sub-muted mt-1"
                >
                  {{ d.ProgressPct }}%<span v-if="d.TahapEdp">
                    · {{ d.TahapEdp }}</span
                  >
                </div>
              </td>
              <td class="text-center">
                <span v-if="(d.JmlLampiran ?? 0) > 0" class="lamp-badge">
                  <IconPaperclip :size="12" />
                  {{ d.JmlLampiranPengaju ?? 0 }}
                  <span v-if="(d.JmlLampiranEdp ?? 0) > 0" class="sub-muted">
                    +{{ d.JmlLampiranEdp }}
                  </span>
                </span>
                <span v-else>-</span>
              </td>
              <td class="cell-wrap">
                <div v-if="d.AlasanTolak" class="txt-danger">
                  <b>Ditolak Audit:</b> {{ d.AlasanTolak }}
                </div>
                <div v-else-if="d.AlasanBatal" class="sub-muted">
                  <b>Batal ({{ d.UserBatal || "-" }}):</b> {{ d.AlasanBatal }}
                </div>
                <div v-if="d.CatatanAudit">
                  <b>Audit:</b> {{ d.CatatanAudit }}
                </div>
                <div v-if="d.PicEdpNama || d.PicEdp">
                  <b>PIC:</b> {{ d.PicEdpNama || d.PicEdp }}
                </div>
                <div v-if="d.EstimasiSelesai" class="sub-muted">
                  Estimasi: {{ formatTanggal(d.EstimasiSelesai) }}
                </div>
                <div v-if="d.CatatanEdp"><b>EDP:</b> {{ d.CatatanEdp }}</div>
                <span
                  v-if="
                    !d.AlasanTolak &&
                    !d.AlasanBatal &&
                    !d.CatatanAudit &&
                    !d.PicEdpNama &&
                    !d.PicEdp &&
                    !d.CatatanEdp
                  "
                  >-</span
                >
              </td>
            </tr>
            <tr v-if="!item.Items?.length">
              <td colspan="7" class="empty-row">
                &lt;Tidak ada item detail&gt;
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </BaseBrowse>
</template>

<style scoped>
/* ─── Filter ─── */
.filter-stack {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.date-filter {
  display: flex;
  flex-wrap: wrap;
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
.f-date,
.f-select {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 5px;
  font-size: 11px;
  outline: none;
  background: white;
}
.f-date:focus,
.f-select:focus {
  border-color: #1976d2;
}
.f-sep {
  font-size: 11px;
  color: #757575;
}
.page-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-left: 4px;
  padding-left: 6px;
  border-left: 1px solid #e0e0e0;
}
.page-info {
  font-size: 11px;
  color: #424242;
  white-space: nowrap;
}

/* ─── Status tabs ─── */
.status-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.status-chip {
  cursor: pointer;
  font-weight: 600;
}
.chip-count {
  margin-left: 5px;
  font-weight: 700;
  opacity: 0.9;
}

/* ─── Cell helpers ─── */
.ringkasan-cell {
  display: flex;
  align-items: center;
  min-width: 0;
}
.ringkasan-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lamp-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  color: #37474f;
  font-weight: 600;
}

/* ─── Expand ─── */
.expand-wrap {
  padding: 6px 6px 6px 48px;
  background: #eceff1;
  min-width: 0;
}
.expand-meta {
  font-size: 11px;
  color: #37474f;
  padding: 2px 2px 6px;
  white-space: pre-wrap;
}

/* ─── Detail table ─── */
.dt {
  table-layout: fixed;
  width: 100%;
  min-width: 1080px;
}
.expand-wrap .dt tbody td.cell-wrap {
  white-space: pre-wrap !important;
  overflow: visible !important;
  text-overflow: clip !important;
  max-width: none !important;
  height: auto !important;
  word-break: break-word;
  line-height: 1.4;
}
.expand-wrap .dt tbody td {
  height: auto !important;
  vertical-align: top;
  padding: 4px 8px;
  border-bottom: 1px solid #eee;
}
.dt thead th {
  padding: 4px 8px;
  font-weight: 700;
  font-size: 10px;
  text-align: left;
  white-space: nowrap;
  background: #546e7a;
  color: white;
}
.dt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
.dt tbody tr:hover td {
  background: #e8f5e9 !important;
}
.dt tbody tr.row-dimmed td {
  opacity: 0.55;
}
.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 10px;
  font-size: 11px;
}
.sub-muted {
  font-size: 10px;
  color: #607d8b;
  margin-top: 2px;
}
.txt-danger {
  color: #c62828;
}
</style>
