<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAxiosError } from "axios";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconClipboardCheck, IconFileExport } from "@tabler/icons-vue";
import {
  koreksiFgService,
  type KoreksiFgRow,
  type KoreksiFgDetail,
  type JenisKoreksiFilter,
  type StatusKoreksiFilter,
} from "@/services/gudang/koreksiFgService";
import { koreksiFgFormService } from "@/services/gudang/koreksiFgFormService";
import { formatTanggal } from "@/utils/dateFormat";

const MENU_ID = "575";

const toast = useToast();
const router = useRouter();

const pesanError = (e: unknown, fallback: string) =>
  isAxiosError(e)
    ? (e.response?.data?.message ?? fallback)
    : e instanceof Error
      ? e.message
      : fallback;

// --- STATE FILTER: default awal bulan s.d. hari ini ---
const toLocalDateStr = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const now = new Date();
const today = toLocalDateStr(now);

interface FilterState {
  dtAwal: string;
  dtAkhir: string;
  jenis: JenisKoreksiFilter;
  status: StatusKoreksiFilter;
}
const filterState = ref<FilterState>({
  dtAwal: toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1)),
  dtAkhir: today,
  jenis: "SEMUA",
  status: "SEMUA",
});

// --- DETAIL per dokumen: dimuat saat baris di-expand (di-cache) ---
const detailMap = ref<Record<string, KoreksiFgDetail>>({});
const detailLoading = ref<Record<string, boolean>>({});
const expandedRows = ref<unknown[]>([]);

const nomorDari = (v: unknown): string => {
  if (typeof v === "string") return v;
  const o = v as { Nomor?: string; raw?: { Nomor?: string } } | null;
  return o?.Nomor ?? o?.raw?.Nomor ?? "";
};

const muatDetail = async (nomor: string) => {
  if (!nomor || detailMap.value[nomor] || detailLoading.value[nomor]) return;
  detailLoading.value[nomor] = true;
  try {
    const res = await koreksiFgService.getDetail(nomor);
    detailMap.value[nomor] = res.data.data || { baris: [], koli: [] };
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat detail."));
  } finally {
    detailLoading.value[nomor] = false;
  }
};

watch(expandedRows, (rows) => {
  rows.map(nomorDari).forEach((n) => muatDetail(n));
});

// --- BROWSE SETUP ---
const muatData = async (): Promise<KoreksiFgRow[]> => {
  const { dtAwal, dtAkhir, jenis, status } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }
  const res = await koreksiFgService.getBrowse({
    tglAwal: dtAwal,
    tglAkhir: dtAkhir,
    jenis,
    status,
  });
  detailMap.value = {};
  expandedRows.value = [];
  return res.data.data || [];
};

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  fetchData,
  exportToExcel,
} = useBrowse<KoreksiFgRow>({
  menuId: MENU_ID,
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

interface HeaderDef {
  title: string;
  key: keyof KoreksiFgRow;
  width: string;
  align?: "center" | "end";
  fixed?: boolean;
}

const headers: HeaderDef[] = [
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "No Koreksi", key: "Nomor", width: "140px", fixed: true },
  { title: "Jenis", key: "Jenis", width: "130px" },
  { title: "Status", key: "Status", width: "95px", align: "center" },
  { title: "Koli", key: "JumlahKoli", width: "60px", align: "end" },
  { title: "Jml SPK", key: "JumlahSpk", width: "70px", align: "end" },
  { title: "Pcs Masuk", key: "PcsMasuk", width: "90px", align: "end" },
  { title: "Pcs Keluar", key: "PcsKeluar", width: "90px", align: "end" },
  { title: "Nilai (HPP)", key: "Nilai", width: "100px", align: "end" },
  { title: "Keterangan", key: "Keterangan", width: "220px" },
  { title: "User", key: "UserNama", width: "120px" },
  { title: "Disetujui", key: "UserSetuju", width: "120px" },
  { title: "Tgl Setuju", key: "TglSetuju", width: "100px", align: "center" },
];

const tglOnly = (v: string | null | undefined) =>
  v ? formatTanggal(String(v).slice(0, 10)) : "";

const numFmt = (v: number | null | undefined) =>
  v === null || v === undefined
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });

const JENIS_LABEL: Record<KoreksiFgRow["Jenis"], string> = {
  KOLI: "Koli Hilang/Rusak",
  OPNAME: "Opname Pcs",
};
const STATUS_LABEL: Record<KoreksiFgRow["Status"], string> = {
  DRAFT: "Draft",
  DISETUJUI: "Disetujui",
  BATAL: "Batal",
};

const labelJenis = (v: string): string =>
  JENIS_LABEL[v as KoreksiFgRow["Jenis"]] ?? v;
const labelStatus = (v: string): string =>
  STATUS_LABEL[v as KoreksiFgRow["Status"]] ?? v;

// --- EXPORT MASTER ---
const kolomExportMaster: ExcelColumn[] = [
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "No Koreksi", key: "Nomor", width: 18 },
  { header: "Jenis", key: "Jenis", width: 20 },
  { header: "Status", key: "Status", width: 12, align: "center" },
  {
    header: "Koli",
    key: "JumlahKoli",
    width: 8,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Jml SPK",
    key: "JumlahSpk",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Pcs Masuk",
    key: "PcsMasuk",
    width: 12,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "Pcs Keluar",
    key: "PcsKeluar",
    width: 12,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "Nilai (HPP)",
    key: "Nilai",
    width: 14,
    align: "right",
    numFmt: "#,##0.00",
  },
  { header: "Keterangan", key: "Keterangan", width: 40 },
  { header: "User", key: "UserNama", width: 18 },
  { header: "Disetujui", key: "UserSetuju", width: 18 },
  { header: "Tgl Setuju", key: "TglSetuju", width: 14, align: "center" },
  { header: "Alasan Batal", key: "AlasanBatal", width: 30 },
];

// Data yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): KoreksiFgRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Koreksi_FG", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        Tanggal: tglOnly(r.Tanggal),
        Jenis: labelJenis(r.Jenis),
        Status: labelStatus(r.Status),
        TglSetuju: tglOnly(r.TglSetuju),
      })) as unknown as KoreksiFgRow[],
  });

// --- EXPORT DETAIL (hanya dokumen yang sedang tampil) ---
interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  Jenis: string;
  Status: string;
  SpkNomor: string;
  Size: string;
  StokSebelum: number | null;
  Pcs: number;
  Hpp: number;
  Nilai: number;
  Alasan: string;
  KoliId: string;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "No Koreksi", key: "Nomor", width: 18 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Jenis", key: "Jenis", width: 20 },
  { header: "Status", key: "Status", width: 12, align: "center" },
  { header: "No SPK", key: "SpkNomor", width: 20 },
  { header: "Size", key: "Size", width: 14 },
  {
    header: "Stok Sebelum",
    key: "StokSebelum",
    width: 14,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "Pcs Koreksi",
    key: "Pcs",
    width: 14,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "HPP",
    key: "Hpp",
    width: 12,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "Nilai",
    key: "Nilai",
    width: 14,
    align: "right",
    numFmt: "#,##0.00",
  },
  { header: "Alasan", key: "Alasan", width: 36 },
  { header: "ID Koli", key: "KoliId", width: 16 },
];

const isExporting = ref(false);

// Muat detail dokumen yang belum ada di cache, 5 permintaan sekaligus
const muatDetailBanyak = async (daftar: string[]) => {
  const belum = daftar.filter((n) => !detailMap.value[n]);
  for (let i = 0; i < belum.length; i += 5) {
    await Promise.all(belum.slice(i, i + 5).map((n) => muatDetail(n)));
  }
};

const exportDetail = async () => {
  if (!canExport.value) {
    return toast.error("Akses ditolak: Anda tidak memiliki izin untuk export.");
  }
  const master = dataTampil();
  if (master.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }

  isExporting.value = true;
  try {
    await muatDetailBanyak(master.map((m) => m.Nomor));

    const rows: ExportDetailRow[] = [];
    for (const item of master) {
      const det = detailMap.value[item.Nomor];
      const baris = det?.baris ?? [];
      // ID koli per SPK digabung ke baris SPK pertama yang cocok (koli tidak
      // punya size): satu sel berisi daftar ID.
      const koliPerSpk = new Map<string, string[]>();
      (det?.koli ?? []).forEach((k) => {
        const arr = koliPerSpk.get(k.SpkNomor) ?? [];
        arr.push(k.KoliId);
        koliPerSpk.set(k.SpkNomor, arr);
      });
      const sudahKoli = new Set<string>();

      baris.forEach((r, idx) => {
        // Data dokumen (header) hanya di baris pertama tiap dokumen
        const pertama = idx === 0;
        const pertamaSpk = !sudahKoli.has(r.SpkNomor);
        sudahKoli.add(r.SpkNomor);
        rows.push({
          Nomor: pertama ? item.Nomor : "",
          Tanggal: pertama ? tglOnly(item.Tanggal) : "",
          Jenis: pertama ? JENIS_LABEL[item.Jenis] : "",
          Status: pertama ? STATUS_LABEL[item.Status] : "",
          SpkNomor: r.SpkNomor,
          Size: r.Size,
          StokSebelum: r.StokSebelum,
          Pcs: Number(r.Pcs) || 0,
          Hpp: Number(r.Hpp) || 0,
          Nilai: Number(r.Nilai) || 0,
          Alasan: r.Alasan ?? "",
          KoliId: pertamaSpk
            ? (koliPerSpk.get(r.SpkNomor) ?? []).join(", ")
            : "",
        });
      });
    }

    if (rows.length === 0) {
      return toast.warning("Tidak ada detail pada data yang tampil.");
    }
    await exportExcelSingle(
      `Export_Detail_Koreksi_FG_${today}.xlsx`,
      "Detail Koreksi FG",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Koreksi FG.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail.");
  } finally {
    isExporting.value = false;
  }
};

// --- TAMBAH / UBAH ---
const onAdd = () => {
  router.push({ name: "GudangKoreksiFgForm" });
};
const onEdit = (item: KoreksiFgRow) => {
  if (!item?.Nomor) return;
  router.push({
    name: "GudangKoreksiFgFormEdit",
    params: { nomor: item.Nomor },
  });
};

// --- HAPUS = BATAL DOKUMEN: alasan wajib, dialog konfirmasi bawaan BaseBrowse dilewati ---
const dialogHapus = ref(false);
const itemHapus = ref<KoreksiFgRow | null>(null);
const alasanHapus = ref("");
const isDeleting = ref(false);

const sebelumHapus = (item: KoreksiFgRow): boolean => {
  if (item.Status === "BATAL") {
    toast.info(`Dokumen ${item.Nomor} sudah BATAL.`);
    return false;
  }
  itemHapus.value = item;
  alasanHapus.value = "";
  dialogHapus.value = true;
  return false; // false = dialog konfirmasi bawaan BaseBrowse tidak dibuka
};

const konfirmasiHapus = async () => {
  const item = itemHapus.value;
  if (!item || isDeleting.value) return;
  isDeleting.value = true;
  try {
    await koreksiFgFormService.batal({
      nomor: item.Nomor,
      alasan: alasanHapus.value,
    });
    toast.success(`Dokumen ${item.Nomor} dibatalkan.`);
    dialogHapus.value = false;
    itemHapus.value = null;
    delete detailMap.value[item.Nomor]; // detail ter-cache sudah usang
    fetchData();
  } catch (e) {
    toast.error(pesanError(e, "Gagal membatalkan dokumen."));
  } finally {
    isDeleting.value = false;
  }
};

onMounted(fetchData);
watch(
  () => [
    filterState.value.dtAwal,
    filterState.value.dtAkhir,
    filterState.value.jenis,
    filterState.value.status,
  ],
  fetchData,
);
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Koreksi FG"
    :menu-id="MENU_ID"
    storage-id="gudang-koreksi-fg"
    :icon="IconClipboardCheck"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :before-delete="sebelumHapus"
    item-value="Nomor"
    @add="onAdd"
    @edit="onEdit"
    @refresh="fetchData"
    @export="exportMaster"
    show-expand
    v-model:expanded="expandedRows"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tanggal</span>
        <input type="date" v-model="filterState.dtAwal" class="f-date" />
        <span class="f-sep">s/d</span>
        <input type="date" v-model="filterState.dtAkhir" class="f-date" />
      </div>
      <div class="f-divider" />
      <div class="f-group">
        <span class="f-label">Jenis</span>
        <select v-model="filterState.jenis" class="f-select">
          <option value="SEMUA">Semua</option>
          <option value="KOLI">Koli Hilang/Rusak</option>
          <option value="OPNAME">Opname Pcs</option>
        </select>
      </div>
      <div class="f-divider" />
      <div class="f-group">
        <span class="f-label">Status</span>
        <select v-model="filterState.status" class="f-select">
          <option value="SEMUA">Semua</option>
          <option value="DRAFT">Draft</option>
          <option value="DISETUJUI">Disetujui</option>
          <option value="BATAL">Batal</option>
        </select>
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ tglOnly(item.Tanggal) }}
    </template>
    <template #item.Jenis="{ item }">
      {{ labelJenis(item.Jenis) }}
    </template>
    <template #item.Status="{ item }">
      <span class="badge" :class="'st-' + item.Status">{{
        labelStatus(item.Status)
      }}</span>
    </template>
    <template #item.PcsMasuk="{ item }">
      <span class="num-cell">{{ numFmt(item.PcsMasuk) }}</span>
    </template>
    <template #item.PcsKeluar="{ item }">
      <span class="num-cell" :class="{ kurang: item.PcsKeluar > 0 }">{{
        numFmt(item.PcsKeluar)
      }}</span>
    </template>
    <template #item.Nilai="{ item }">
      <span class="num-cell">{{ numFmt(item.Nilai) }}</span>
    </template>
    <template #item.TglSetuju="{ item }">
      {{ tglOnly(item.TglSetuju) }}
    </template>

    <!-- Detail Expand: baris SPK + size, lalu koli yang terkena -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">Detail - {{ item.Nomor }}</div>
        <div v-if="detailLoading[item.Nomor]" class="expand-info">
          Memuat...
        </div>
        <template v-else>
          <table class="detail-table">
            <thead>
              <tr>
                <th width="150">No SPK</th>
                <th width="120">Size</th>
                <th width="100" class="tr">Stok Sebelum</th>
                <th width="100" class="tr">Pcs Koreksi</th>
                <th width="90" class="tr">HPP</th>
                <th width="100" class="tr">Nilai</th>
                <th>Alasan</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="d in detailMap[item.Nomor]?.baris"
                :key="d.SpkNomor + '|' + d.Size"
              >
                <td>{{ d.SpkNomor }}</td>
                <td>{{ d.Size }}</td>
                <td class="tr">{{ numFmt(d.StokSebelum) }}</td>
                <td class="tr" :class="{ kurang: d.Pcs < 0 }">
                  {{ numFmt(d.Pcs) }}
                </td>
                <td class="tr">{{ numFmt(d.Hpp) }}</td>
                <td class="tr">{{ numFmt(d.Nilai) }}</td>
                <td>{{ d.Alasan }}</td>
              </tr>
              <tr v-if="!detailMap[item.Nomor]?.baris.length">
                <td colspan="7" class="text-center text-grey py-3 font-italic">
                  Detail tidak ditemukan.
                </td>
              </tr>
            </tbody>
          </table>

          <template v-if="detailMap[item.Nomor]?.koli.length">
            <div class="expand-title mt-3 mb-2">
              Koli terkena ({{ detailMap[item.Nomor]?.koli.length }})
            </div>
            <table class="detail-table">
              <thead>
                <tr>
                  <th width="160">ID Koli</th>
                  <th width="200">No SPK</th>
                  <th width="120">Status Lama</th>
                  <th width="120">Status Baru</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="k in detailMap[item.Nomor]?.koli" :key="k.KoliId">
                  <td>{{ k.KoliId }}</td>
                  <td>{{ k.SpkNomor }}</td>
                  <td>{{ k.StatusLama }}</td>
                  <td>{{ k.StatusBaru }}</td>
                </tr>
              </tbody>
            </table>
          </template>

          <div v-if="item.Status === 'BATAL'" class="expand-info">
            Dibatalkan oleh {{ item.UserBatal ?? "-" }} pada
            {{ tglOnly(item.TglBatal) }}: {{ item.AlasanBatal ?? "-" }}
          </div>
        </template>
      </div>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        color="deep-purple-darken-1"
        :loading="isExporting"
        :disabled="!canExport"
        @click="exportDetail"
      >
        <template #prepend><IconFileExport :size="15" /></template>Export Detail
      </v-btn>
    </template>
  </BaseBrowse>

  <!-- Dialog batal dokumen (alasan wajib) -->
  <v-dialog v-model="dialogHapus" max-width="420px" persistent>
    <v-card class="rounded-lg pa-4 hapus-card">
      <div class="hapus-title">Batalkan dokumen {{ itemHapus?.Nomor }}</div>
      <div class="hapus-info">
        <template v-if="itemHapus?.Status === 'DISETUJUI'">
          Stok Gudang FG dikembalikan dan koli kembali ke status semula. Ditolak
          bila stok sudah terpakai.
        </template>
        <template v-else>Dokumen DRAFT ditandai BATAL.</template>
      </div>
      <input
        v-model="alasanHapus"
        class="hapus-input"
        maxlength="200"
        placeholder="Alasan (minimal 5 karakter)"
      />
      <div class="d-flex justify-end ga-2 mt-3">
        <v-btn size="small" variant="text" @click="dialogHapus = false"
          >Tutup</v-btn
        >
        <v-btn
          size="small"
          color="error"
          variant="elevated"
          :loading="isDeleting"
          :disabled="alasanHapus.trim().length < 5"
          @click="konfirmasiHapus"
        >
          Ya, Batalkan
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.hapus-card {
  font-size: 11px;
}
.hapus-title {
  font-size: 12px;
  font-weight: 700;
  margin-bottom: 6px;
}
.hapus-info {
  color: #757575;
  margin-bottom: 8px;
}
.hapus-input {
  width: 100%;
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 6px;
  font-size: 11px;
  outline: none;
}
.hapus-input:focus {
  border-color: #1976d2;
}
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
.f-sep {
  font-size: 11px;
  color: #777;
}
.f-date,
.f-select {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 11px;
  outline: none;
  background: white;
  color: #212121;
}
.f-date:focus,
.f-select:focus {
  border-color: #1565c0;
}
.f-divider {
  width: 1px;
  height: 20px;
  background: #ddd;
  margin: 0 8px;
}

.num-cell {
  font-variant-numeric: tabular-nums;
}
.kurang {
  color: #cc0000;
  font-weight: 700;
}

.badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  background: #eceff1;
  color: #455a64;
}
.st-DISETUJUI {
  background: #e8f5e9;
  color: #2e7d32;
}
.st-DRAFT {
  background: #fff8e1;
  color: #ef6c00;
}
.st-BATAL {
  background: #ffebee;
  color: #c62828;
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
.expand-info {
  font-size: 11px;
  color: #777;
  padding: 8px 0;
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
</style>
