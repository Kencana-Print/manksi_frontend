<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { IconClipboardCheck, IconFileExport } from "@tabler/icons-vue";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { formatTanggal } from "@/utils/dateFormat";
import * as qcService from "@/services/spanduk/inputQcService";
import * as formService from "@/services/spanduk/inputQcFormService";
import type {
  InputQcRow,
  InputQcDetailRow,
} from "@/services/spanduk/inputQcService";

const MENU_ID = "2008";

const toast = useToast();
const router = useRouter();

// ── Filter periode: default awal bulan s.d. hari ini ──
const toLocalDateStr = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const sekarang = new Date();
const today = toLocalDateStr(sekarang);

const filterState = ref({
  dtAwal: toLocalDateStr(
    new Date(sekarang.getFullYear(), sekarang.getMonth(), 1),
  ),
  dtAkhir: today,
});

// ── Detail: dimuat sekali untuk seluruh periode, dikelompokkan per nomor ──
const detailMap = ref<Record<string, InputQcDetailRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<InputQcRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  try {
    const [master, detail] = await Promise.all([
      qcService.getBrowse(dtAwal, dtAkhir),
      qcService.getDetail(dtAwal, dtAkhir),
    ]);
    const peta: Record<string, InputQcDetailRow[]> = {};
    for (const row of detail) {
      (peta[row.Nomor] ??= []).push(row);
    }
    detailMap.value = peta;
    expandedRows.value = [];
    return master;
  } catch (e: unknown) {
    toast.error(qcService.pesanError(e, "Gagal memuat data."));
    return [];
  }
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
} = useBrowse<InputQcRow>({
  menuId: MENU_ID,
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "150px" },
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "Cabang", key: "Cabang", width: "80px", align: "center" },
  { title: "Nomor SPK", key: "Nomor_SPK", width: "150px" },
  { title: "Nama Order", key: "Nama_SPK", minWidth: "240px" },
  { title: "Butir", key: "Jumlah_Butir", width: "70px", align: "end" },
  { title: "Dinilai", key: "Jumlah_Dinilai", width: "70px", align: "end" },
  { title: "Ganda", key: "Ganda", width: "70px", align: "center" },
  { title: "Diinput Oleh", key: "User_Input", width: "110px" },
  { title: "Tgl Input", key: "Tgl_Input", width: "140px" },
];

const fmtNilai = (v: number): string =>
  Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });

// ── Export ──
const kolomExportMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Cabang", key: "Cabang", width: 10, align: "center" },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Nama Order", key: "Nama_SPK", width: 40 },
  {
    header: "Butir",
    key: "Jumlah_Butir",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Dinilai",
    key: "Jumlah_Dinilai",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  { header: "Ganda", key: "Ganda", width: 10, align: "center" },
  { header: "Diinput Oleh", key: "User_Input", width: 14 },
  { header: "Tgl Input", key: "Tgl_Input", width: 18 },
];

// Data yang sedang tampil (ikut pencarian dan filter kolom)
const dataTampil = (): InputQcRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Input_QC_Spanduk", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({ ...r, Tanggal: formatTanggal(r.Tanggal) })),
  });

interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  Cabang: string;
  Nomor_SPK: string;
  Nama_SPK: string;
  No_Butir: number;
  Butir: string;
  Nilai: number;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Cabang", key: "Cabang", width: 10, align: "center" },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Nama Order", key: "Nama_SPK", width: 40 },
  { header: "No", key: "No_Butir", width: 6, align: "center" },
  { header: "Butir", key: "Butir", width: 30 },
  { header: "Nilai", key: "Nilai", width: 10, align: "right", numFmt: "0.00" },
];

// Hanya detail dari penilaian yang sedang tampil di grid
const exportDetail = async () => {
  if (!canExport.value) {
    toast.error("Akses ditolak: Anda tidak memiliki izin untuk export.");
    return;
  }
  const master = dataTampil();
  if (master.length === 0) {
    toast.warning("Tidak ada data untuk diexport.");
    return;
  }

  const rows: ExportDetailRow[] = [];
  for (const item of master) {
    for (const r of detailMap.value[item.Nomor] ?? []) {
      rows.push({
        Nomor: item.Nomor,
        Tanggal: formatTanggal(item.Tanggal),
        Cabang: item.Cabang,
        Nomor_SPK: item.Nomor_SPK,
        Nama_SPK: item.Nama_SPK,
        No_Butir: r.No_Butir,
        Butir: r.Butir,
        Nilai: Number(r.Nilai),
      });
    }
  }
  if (rows.length === 0) {
    toast.warning("Tidak ada detail pada data yang tampil.");
    return;
  }

  try {
    await exportExcelSingle(
      `Export_Detail_Input_QC_${today}.xlsx`,
      "Detail Input QC",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Input QC.");
  } catch (e: unknown) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail Input QC.");
  }
};

const onAdd = () => {
  router.push({ name: "SpandukInputQcCreate" });
};

const onEdit = (item: InputQcRow) => {
  if (!item?.Nomor) {
    return;
  }
  router.push({
    name: "SpandukInputQcEdit",
    params: { nomor: item.Nomor },
  });
};

const onDelete = async (item: InputQcRow) => {
  try {
    await formService.remove(item.Nomor);
    toast.success(`Input QC ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(formService.pesanError(e, "Gagal menghapus data."));
  }
};

onMounted(fetchData);
watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Input QC Spanduk"
    :menu-id="MENU_ID"
    storage-id="spanduk-input-qc"
    :icon="IconClipboardCheck"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    v-model:expanded="expandedRows"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="Nomor"
    show-expand
    @refresh="fetchData"
    @export="exportMaster"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tanggal</span>
        <input v-model="filterState.dtAwal" type="date" class="f-date" />
        <span class="f-sep">s/d</span>
        <input v-model="filterState.dtAkhir" type="date" class="f-date" />
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ formatTanggal(item.Tanggal) }}
    </template>
    <template #item.Ganda="{ item }">
      <v-chip
        v-if="item.Ganda === 'Y'"
        size="x-small"
        color="warning"
        variant="flat"
        >Ganda</v-chip
      >
    </template>

    <!-- Detail expand: butir dan nilai -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">Nilai per butir - {{ item.Nomor }}</div>
        <table class="detail-table">
          <thead>
            <tr>
              <th class="col-no">No</th>
              <th>Butir Penilaian</th>
              <th class="col-nilai tr">Nilai</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in detailMap[item.Nomor]" :key="r.No_Butir">
              <td class="col-no">{{ r.No_Butir }}</td>
              <td>{{ r.Butir }}</td>
              <td class="tr">{{ fmtNilai(r.Nilai) }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="3" class="text-center text-grey py-3 font-italic">
                Nilai butir tidak ditemukan.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #extra-actions>
      <v-btn size="small" color="deep-purple-darken-1" @click="exportDetail">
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
.f-date {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  outline: none;
}
.f-sep {
  font-size: 11px;
  color: #777;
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
.detail-table {
  width: 420px;
  max-width: 100%;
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
.col-no {
  width: 50px;
  text-align: center !important;
}
.col-nilai {
  width: 90px;
}
.tr {
  text-align: right !important;
}
</style>
