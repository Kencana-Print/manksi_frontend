<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAxiosError } from "axios";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconScan, IconFileExport } from "@tabler/icons-vue";
import {
  validasiTerimaStbjService,
  type TerimaFgRow,
  type TerimaFgDetailRow,
  type StatusTerimaFilter,
  type StatusSpk,
  type StatusPcs,
} from "@/services/gudang/validasiTerimaStbjService";
import { validasiTerimaStbjFormService } from "@/services/gudang/validasiTerimaStbjFormService";
import { formatTanggal } from "@/utils/dateFormat";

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
  status: StatusTerimaFilter;
  cab: string;
}
const filterState = ref<FilterState>({
  dtAwal: toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1)),
  dtAkhir: today,
  status: "SEMUA",
  cab: "",
});

// --- DETAIL per dokumen: dimuat saat baris di-expand (di-cache) ---
const detailMap = ref<Record<string, TerimaFgDetailRow[]>>({});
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
    const res = await validasiTerimaStbjService.getDetail(nomor);
    detailMap.value[nomor] = res.data.data || [];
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
const muatData = async (): Promise<TerimaFgRow[]> => {
  const { dtAwal, dtAkhir, status, cab } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }
  const res = await validasiTerimaStbjService.getBrowse({
    tglAwal: dtAwal,
    tglAkhir: dtAkhir,
    status,
    cab,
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
} = useBrowse<TerimaFgRow>({
  menuId: "573",
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

interface HeaderDef {
  title: string;
  key: keyof TerimaFgRow;
  width: string;
  align?: "center" | "end";
  fixed?: boolean;
}

const headers: HeaderDef[] = [
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "No Terima FG", key: "Nomor", width: "140px", fixed: true },
  { title: "No STBJ", key: "StbjNomor", width: "150px" },
  { title: "No CBK", key: "CbkNomor", width: "130px" },
  { title: "Cab", key: "Cab", width: "60px", align: "center" },
  { title: "Status", key: "Status", width: "80px", align: "center" },
  { title: "Koli Aktif", key: "KoliAktif", width: "80px", align: "end" },
  { title: "Koli Diterima", key: "KoliDiterima", width: "100px", align: "end" },
  { title: "Jml SPK", key: "JumlahSpk", width: "70px", align: "end" },
  { title: "SPK Lapor Pcs", key: "SpkPcsDiisi", width: "100px", align: "end" },
  { title: "SPK Selisih", key: "SpkPcsSelisih", width: "85px", align: "end" },
  { title: "User", key: "UserNama", width: "120px" },
  { title: "Selesai", key: "TglSelesai", width: "100px", align: "center" },
];

const tglOnly = (v: string | null | undefined) =>
  v ? formatTanggal(String(v).slice(0, 10)) : "";

const numFmt = (v: number | null | undefined) =>
  v === null || v === undefined
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });

const STATUS_SPK_LABEL: Record<StatusSpk, string> = {
  BELUM: "Belum",
  SEBAGIAN: "Sebagian",
  LENGKAP: "Lengkap",
  VOID: "Void",
};
const STATUS_PCS_LABEL: Record<StatusPcs, string> = {
  BELUM_ISI: "Ikut STBJ",
  SESUAI: "Sesuai",
  SELISIH: "Selisih",
  STBJ_BERUBAH: "STBJ berubah",
};

// --- EXPORT MASTER ---
const kolomExportMaster: ExcelColumn[] = [
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "No Terima FG", key: "Nomor", width: 18 },
  { header: "No STBJ", key: "StbjNomor", width: 22 },
  { header: "No CBK", key: "CbkNomor", width: 16 },
  { header: "Cab", key: "Cab", width: 8, align: "center" },
  { header: "Status", key: "Status", width: 10, align: "center" },
  {
    header: "Koli Aktif",
    key: "KoliAktif",
    width: 11,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Koli Diterima",
    key: "KoliDiterima",
    width: 13,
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
    header: "Pcs Terisi",
    key: "SpkPcsDiisi",
    width: 11,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Pcs Selisih",
    key: "SpkPcsSelisih",
    width: 11,
    align: "right",
    numFmt: "#,##0",
  },
  { header: "User", key: "UserNama", width: 18 },
  { header: "Selesai", key: "TglSelesai", width: 14, align: "center" },
];

// Data yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): TerimaFgRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Validasi_Terima_STBJ", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        Tanggal: tglOnly(r.Tanggal),
        TglSelesai: tglOnly(r.TglSelesai),
      })),
  });

// --- EXPORT DETAIL (hanya dokumen yang sedang tampil) ---
interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  StbjNomor: string;
  SpkNomor: string;
  SpkNama: string;
  KoliAktif: number;
  KoliDiterima: number;
  KoliVoid: number;
  StatusSpk: string;
  PcsStbj: number;
  PcsFisik: number | null;
  StatusPcs: string;
  Alasan: string;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "No Terima FG", key: "Nomor", width: 18 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "No STBJ", key: "StbjNomor", width: 22 },
  { header: "No SPK", key: "SpkNomor", width: 20 },
  { header: "Nama SPK", key: "SpkNama", width: 36 },
  {
    header: "Koli Aktif",
    key: "KoliAktif",
    width: 11,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Diterima",
    key: "KoliDiterima",
    width: 11,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Void",
    key: "KoliVoid",
    width: 8,
    align: "right",
    numFmt: "#,##0",
  },
  { header: "Status SPK", key: "StatusSpk", width: 12, align: "center" },
  {
    header: "Pcs STBJ",
    key: "PcsStbj",
    width: 12,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "Pcs Fisik",
    key: "PcsFisik",
    width: 12,
    align: "right",
    numFmt: "#,##0.00",
  },
  { header: "Status Pcs", key: "StatusPcs", width: 14, align: "center" },
  { header: "Alasan", key: "Alasan", width: 30 },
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
      (detailMap.value[item.Nomor] ?? []).forEach((r, idx) => {
        // Data dokumen (header) hanya di baris pertama tiap dokumen
        const pertama = idx === 0;
        rows.push({
          Nomor: pertama ? item.Nomor : "",
          Tanggal: pertama ? tglOnly(item.Tanggal) : "",
          StbjNomor: pertama ? item.StbjNomor : "",
          SpkNomor: r.SpkNomor,
          SpkNama: r.SpkNama ?? "",
          KoliAktif: Number(r.KoliAktif) || 0,
          KoliDiterima: Number(r.KoliDiterima) || 0,
          KoliVoid: Number(r.KoliVoid) || 0,
          StatusSpk: STATUS_SPK_LABEL[r.StatusSpk],
          PcsStbj: Number(r.PcsStbj) || 0,
          PcsFisik: r.PcsFisik === null ? null : Number(r.PcsFisik),
          StatusPcs: STATUS_PCS_LABEL[r.StatusPcs],
          Alasan: r.Alasan ?? "",
        });
      });
    }

    if (rows.length === 0) {
      return toast.warning("Tidak ada detail pada data yang tampil.");
    }
    await exportExcelSingle(
      `Export_Detail_Validasi_Terima_STBJ_${today}.xlsx`,
      "Detail Terima FG",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Validasi Terima STBJ.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail.");
  } finally {
    isExporting.value = false;
  }
};

// --- TAMBAH / UBAH ---
const onAdd = () => {
  router.push({ name: "GudangValidasiTerimaStbjForm" });
};

const onEdit = (item: TerimaFgRow) => {
  if (!item?.Nomor) return;
  router.push({
    name: "GudangValidasiTerimaStbjFormEdit",
    params: { nomor: item.Nomor },
  });
};

// --- HAPUS: alasan wajib, jadi dialog konfirmasi bawaan BaseBrowse dilewati ---
const dialogHapus = ref(false);
const itemHapus = ref<TerimaFgRow | null>(null);
const alasanHapus = ref("");
const isDeleting = ref(false);

const mintaAlasanHapus = (item: TerimaFgRow): boolean => {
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
    await validasiTerimaStbjFormService.hapus({
      ktrNomor: item.Nomor,
      alasan: alasanHapus.value,
    });
    toast.success(
      `Dokumen ${item.Nomor} dihapus, koli kembali berstatus DIBUAT.`,
    );
    dialogHapus.value = false;
    itemHapus.value = null;
    fetchData();
  } catch (e) {
    toast.error(pesanError(e, "Gagal menghapus dokumen."));
  } finally {
    isDeleting.value = false;
  }
};

onMounted(fetchData);
watch(
  () => [
    filterState.value.dtAwal,
    filterState.value.dtAkhir,
    filterState.value.status,
    filterState.value.cab,
  ],
  fetchData,
);
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Validasi Terima STBJ"
    menu-id="573"
    storage-id="gudang-validasi-terima-stbj"
    :icon="IconScan"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :before-delete="mintaAlasanHapus"
    item-value="Nomor"
    edit-text="Lanjut / Ubah"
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
        <span class="f-label">Status</span>
        <select v-model="filterState.status" class="f-select">
          <option value="SEMUA">Semua</option>
          <option value="PROSES">Proses</option>
          <option value="SELESAI">Selesai</option>
        </select>
      </div>
      <div class="f-divider" />
      <div class="f-group">
        <span class="f-label">Cabang</span>
        <select v-model="filterState.cab" class="f-select">
          <option value="">Semua</option>
          <option value="P01">P01</option>
          <option value="P02">P02</option>
          <option value="P04">P04</option>
          <option value="P05">P05</option>
        </select>
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ tglOnly(item.Tanggal) }}
    </template>
    <template #item.Status="{ item }">
      <span
        class="badge"
        :class="item.Status === 'SELESAI' ? 'b-ok' : 'b-proses'"
        >{{ item.Status === "SELESAI" ? "Selesai" : "Proses" }}</span
      >
    </template>
    <template #item.KoliDiterima="{ item }">
      <span
        class="num-cell"
        :class="{ kurang: item.KoliDiterima < item.KoliAktif }"
        >{{ item.KoliDiterima }}</span
      >
    </template>
    <template #item.SpkPcsSelisih="{ item }">
      <span class="num-cell" :class="{ kurang: item.SpkPcsSelisih > 0 }">{{
        item.SpkPcsSelisih
      }}</span>
    </template>
    <template #item.TglSelesai="{ item }">
      {{ tglOnly(item.TglSelesai) }}
    </template>

    <!-- Detail Expand: per SPK -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">Detail per SPK - {{ item.Nomor }}</div>
        <div v-if="detailLoading[item.Nomor]" class="expand-info">
          Memuat...
        </div>
        <table v-else class="detail-table">
          <thead>
            <tr>
              <th width="150">No SPK</th>
              <th>Nama</th>
              <th width="80" class="tr">Koli Aktif</th>
              <th width="80" class="tr">Diterima</th>
              <th width="60" class="tr">Void</th>
              <th width="90" class="tc">Status SPK</th>
              <th width="90" class="tr">Pcs STBJ</th>
              <th width="90" class="tr">Pcs Snapshot</th>
              <th width="90" class="tr">Pcs Fisik</th>
              <th width="100" class="tc">Status Pcs</th>
              <th>Alasan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in detailMap[item.Nomor]" :key="d.SpkNomor">
              <td>{{ d.SpkNomor }}</td>
              <td class="font-weight-bold">{{ d.SpkNama }}</td>
              <td class="tr">{{ d.KoliAktif }}</td>
              <td class="tr" :class="{ kurang: d.KoliDiterima < d.KoliAktif }">
                {{ d.KoliDiterima }}
              </td>
              <td class="tr">{{ d.KoliVoid }}</td>
              <td class="tc">
                <span class="badge" :class="'s-' + d.StatusSpk">{{
                  STATUS_SPK_LABEL[d.StatusSpk]
                }}</span>
              </td>
              <td class="tr">{{ numFmt(d.PcsStbj) }}</td>
              <td class="tr">{{ numFmt(d.PcsSnapshot) }}</td>
              <td class="tr">{{ numFmt(d.PcsFisik) }}</td>
              <td class="tc">
                <span class="badge" :class="'p-' + d.StatusPcs">{{
                  STATUS_PCS_LABEL[d.StatusPcs]
                }}</span>
              </td>
              <td>{{ d.Alasan }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="11" class="text-center text-grey py-3 font-italic">
                Detail tidak ditemukan.
              </td>
            </tr>
          </tbody>
        </table>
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

  <!-- Dialog hapus dokumen (alasan wajib) -->
  <v-dialog v-model="dialogHapus" max-width="420px" persistent>
    <v-card class="rounded-lg pa-4 hapus-card">
      <div class="hapus-title">Hapus dokumen {{ itemHapus?.Nomor }}</div>
      <div class="hapus-info">
        Semua koli dokumen ini kembali berstatus DIBUAT dan pcs fisik dihapus.
        Riwayat tetap tercatat di log.
      </div>
      <input
        v-model="alasanHapus"
        class="hapus-input"
        maxlength="150"
        placeholder="Alasan (minimal 5 karakter)"
      />
      <div class="d-flex justify-end ga-2 mt-3">
        <v-btn size="small" variant="text" @click="dialogHapus = false"
          >Batal</v-btn
        >
        <v-btn
          size="small"
          color="error"
          variant="elevated"
          :loading="isDeleting"
          :disabled="alasanHapus.trim().length < 5"
          @click="konfirmasiHapus"
        >
          Ya, Hapus
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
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
.b-ok,
.s-LENGKAP,
.p-SESUAI {
  background: #e8f5e9;
  color: #2e7d32;
}
.b-proses,
.s-SEBAGIAN,
.p-STBJ_BERUBAH {
  background: #fff8e1;
  color: #ef6c00;
}
.s-VOID,
.p-SELISIH {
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
.tc {
  text-align: center !important;
}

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
</style>
