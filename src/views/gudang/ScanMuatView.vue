<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { isAxiosError } from "axios";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconScan, IconFileExport } from "@tabler/icons-vue";
import {
  approvalSjService,
  type ScanMuatRow,
  type ScanMuatSpk,
} from "@/services/penjualan/approvalSjService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();
const router = useRouter();

const pesanError = (e: unknown, fallback: string) =>
  isAxiosError(e)
    ? (e.response?.data?.message ?? fallback)
    : e instanceof Error
      ? e.message
      : fallback;

const toLocalDateStr = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const now = new Date();
const today = toLocalDateStr(now);

type StatusFilter = "SEMUA" | "BELUM" | "SUDAH";
interface FilterState {
  dtAwal: string;
  dtAkhir: string;
  status: StatusFilter;
}
const filterState = ref<FilterState>({
  dtAwal: toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1)),
  dtAkhir: today,
  status: "BELUM",
});

// --- DETAIL per SJ: dimuat saat baris di-expand (di-cache) ---
const detailMap = ref<Record<string, ScanMuatSpk[]>>({});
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
    const res = await approvalSjService.muatScanMuat(nomor);
    detailMap.value[nomor] = res.data.data?.spk || [];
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
const muatData = async (): Promise<ScanMuatRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }
  const res = await approvalSjService.getBrowseScanMuat(dtAwal, dtAkhir);
  detailMap.value = {};
  expandedRows.value = [];
  return res.data.data || [];
};

const {
  items,
  isLoading,
  selected,
  canEdit,
  canExport,
  fetchData,
  exportToExcel,
} = useBrowse<ScanMuatRow>({
  menuId: "574",
  fetchApi: muatData,
  immediate: false,
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

// Filter status dilakukan di sisi klien (backend hanya filter tanggal)
const itemsTampil = computed(() => {
  const semua = items.value ?? [];
  const s = filterState.value.status;
  if (s === "BELUM") return semua.filter((r) => Number(r.Approved) === 0);
  if (s === "SUDAH") return semua.filter((r) => Number(r.Approved) !== 0);
  return semua;
});

interface HeaderDef {
  title: string;
  key: keyof ScanMuatRow;
  width: string;
  align?: "center" | "end";
  fixed?: boolean;
}

const headers: HeaderDef[] = [
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "No Surat Jalan", key: "Nomor", width: "170px", fixed: true },
  { title: "Status", key: "Approved", width: "90px", align: "center" },
  { title: "Divisi", key: "Divisi", width: "100px" },
  { title: "Customer", key: "Customer", width: "220px" },
  { title: "Kota", key: "Kota", width: "130px" },
  { title: "Koli SJ", key: "KoliSj", width: "70px", align: "end" },
  { title: "Koli Scan", key: "KoliScan", width: "80px", align: "end" },
  { title: "Keterangan", key: "Keterangan", width: "200px" },
];

const tglOnly = (v: string | null | undefined) =>
  v ? formatTanggal(String(v).slice(0, 10)) : "";

const labelStatus = (a: number) =>
  Number(a) === 0 ? "Belum Muat" : Number(a) === 1 ? "Sudah Muat" : "Terkunci";

// --- EXPORT MASTER ---
const kolomExportMaster: ExcelColumn[] = [
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "No Surat Jalan", key: "Nomor", width: 22 },
  { header: "Status", key: "Status", width: 14, align: "center" },
  { header: "Divisi", key: "Divisi", width: 14 },
  { header: "Customer", key: "Customer", width: 32 },
  { header: "Kota", key: "Kota", width: 18 },
  { header: "Alamat", key: "Alamat", width: 40 },
  {
    header: "Koli SJ",
    key: "KoliSj",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Koli Scan",
    key: "KoliScan",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

const dataTampil = (): ScanMuatRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? itemsTampil.value;

const exportMaster = () =>
  exportToExcel("Scan_Muat", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        Tanggal: tglOnly(r.Tanggal),
        Status: labelStatus(r.Approved),
      })),
  });

// --- EXPORT DETAIL ---
interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  Customer: string;
  Spk: string;
  Nama: string;
  Pcs: number;
  KoliSj: number;
  KoliScan: number;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "No Surat Jalan", key: "Nomor", width: 22 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Customer", key: "Customer", width: 32 },
  { header: "No SPK", key: "Spk", width: 20 },
  { header: "Nama SPK", key: "Nama", width: 36 },
  { header: "Pcs", key: "Pcs", width: 10, align: "right", numFmt: "#,##0" },
  {
    header: "Koli SJ",
    key: "KoliSj",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Koli Scan",
    key: "KoliScan",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
];

const isExporting = ref(false);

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
        const pertama = idx === 0;
        rows.push({
          Nomor: pertama ? item.Nomor : "",
          Tanggal: pertama ? tglOnly(item.Tanggal) : "",
          Customer: pertama ? item.Customer : "",
          Spk: r.spk,
          Nama: r.nama ?? "",
          Pcs: Number(r.pcs) || 0,
          KoliSj: Number(r.koliSj) || 0,
          KoliScan: Number(r.koliScan) || 0,
        });
      });
    }
    if (rows.length === 0) {
      return toast.warning("Tidak ada detail pada data yang tampil.");
    }
    await exportExcelSingle(
      `Export_Detail_Scan_Muat_${today}.xlsx`,
      "Detail Scan Muat",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Scan Muat.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail.");
  } finally {
    isExporting.value = false;
  }
};

// --- BUKA FORM SCAN ---
const onEdit = (item: ScanMuatRow) => {
  if (!item?.Nomor) return;
  router.push({
    name: "GudangScanMuatForm",
    params: { nomor: item.Nomor },
  });
};

onMounted(fetchData);
watch(() => [filterState.value.dtAwal, filterState.value.dtAkhir], fetchData);
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Scan Muat"
    menu-id="574"
    storage-id="gudang-scan-muat"
    :icon="IconScan"
    :headers="headers"
    :items="itemsTampil"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="false"
    :can-edit="canEdit"
    :can-delete="false"
    :can-export="canExport"
    item-value="Nomor"
    edit-text="Scan / Buka"
    @edit="onEdit"
    @refresh="fetchData"
    @export="exportMaster"
    show-expand
    v-model:expanded="expandedRows"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tanggal SJ</span>
        <input type="date" v-model="filterState.dtAwal" class="f-date" />
        <span class="f-sep">s/d</span>
        <input type="date" v-model="filterState.dtAkhir" class="f-date" />
      </div>
      <div class="f-divider" />
      <div class="f-group">
        <span class="f-label">Status</span>
        <select v-model="filterState.status" class="f-select">
          <option value="SEMUA">Semua</option>
          <option value="BELUM">Belum Muat</option>
          <option value="SUDAH">Sudah Muat</option>
        </select>
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ tglOnly(item.Tanggal) }}
    </template>
    <template #item.Approved="{ item }">
      <span
        class="badge"
        :class="Number(item.Approved) === 0 ? 'b-proses' : 'b-ok'"
        >{{ labelStatus(item.Approved) }}</span
      >
    </template>
    <template #item.KoliScan="{ item }">
      <span
        class="num-cell"
        :class="{ kurang: Number(item.KoliScan) < Number(item.KoliSj) }"
        >{{ item.KoliScan }}</span
      >
    </template>

    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">Detail per SPK - {{ item.Nomor }}</div>
        <div v-if="detailLoading[item.Nomor]" class="expand-info">
          Memuat...
        </div>
        <table v-else class="detail-table">
          <thead>
            <tr>
              <th width="170">No SPK</th>
              <th>Nama</th>
              <th width="90" class="tr">Pcs</th>
              <th width="80" class="tr">Koli SJ</th>
              <th width="80" class="tr">Koli Scan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in detailMap[item.Nomor]" :key="d.spk">
              <td>{{ d.spk }}</td>
              <td class="font-weight-bold">{{ d.nama }}</td>
              <td class="tr">{{ Number(d.pcs).toLocaleString("id-ID") }}</td>
              <td class="tr">{{ d.koliSj }}</td>
              <td class="tr" :class="{ kurang: d.koliScan < d.koliSj }">
                {{ d.koliScan }}
              </td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="5" class="text-center text-grey py-3 font-italic">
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
.b-ok {
  background: #e8f5e9;
  color: #2e7d32;
}
.b-proses {
  background: #fff8e1;
  color: #ef6c00;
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
