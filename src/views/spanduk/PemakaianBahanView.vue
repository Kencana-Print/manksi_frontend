<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconBoxMultiple, IconFileExport } from "@tabler/icons-vue";
import * as pemakaianService from "@/services/spanduk/pemakaianBahanService";
import type {
  PemakaianBahanRow,
  PemakaianBahanDetailRow,
} from "@/services/spanduk/pemakaianBahanService";
import * as formService from "@/services/spanduk/pemakaianBahanFormService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();
const router = useRouter();

// --- STATE FILTER: default awal bulan s.d. hari ini ---
const d = new Date();

const toLocalDateStr = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const filterState = ref({
  dtAwal: toLocalDateStr(new Date(d.getFullYear(), d.getMonth(), 1)),
  dtAkhir: toLocalDateStr(d),
});

const today = toLocalDateStr(d);

// --- DETAIL: dimuat sekali untuk seluruh periode, dikelompokkan per nomor ---
const detailMap = ref<Record<string, PemakaianBahanDetailRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<PemakaianBahanRow[]> => {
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
      pemakaianService.getBrowse(dtAwal, dtAkhir),
      pemakaianService.getDetail(dtAwal, dtAkhir),
    ]);

    const peta: Record<string, PemakaianBahanDetailRow[]> = {};
    for (const row of detail) {
      (peta[row.Nomor] ??= []).push(row);
    }
    detailMap.value = peta;
    expandedRows.value = [];
    return master;
  } catch (e) {
    toast.error(pemakaianService.pesanError(e, "Gagal memuat data."));
    return [];
  }
};

// --- BROWSE SETUP ---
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
} = useBrowse<PemakaianBahanRow>({
  menuId: "2001",
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "150px" },
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "LHK Cetak", key: "Nomor_LHK", width: "140px" },
  { title: "SPK / MAP", key: "Daftar_SPK", minWidth: "260px" },
  { title: "Jml SPK", key: "Jumlah_SPK", width: "80px", align: "end" },
  { title: "Jml Roll", key: "Jumlah_Roll", width: "80px", align: "end" },
  { title: "Roll Retur", key: "Jumlah_Retur", width: "90px", align: "end" },
  { title: "Yard Retur", key: "Yard_Retur", width: "100px", align: "end" },
  { title: "No. Retur", key: "No_Retur", width: "130px" },
  { title: "No. Approve", key: "No_Approve", width: "130px" },
  { title: "Aktual (Yd)", key: "Total_Pakai", width: "110px", align: "end" },
  { title: "Waste (Yd)", key: "Total_Waste", width: "110px", align: "end" },
  { title: "Keterangan", key: "Keterangan", minWidth: "160px" },
  { title: "User", key: "User_Input", width: "90px" },
];

const NUM = "#,##0.000";

const kolomExportMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "LHK Cetak", key: "Nomor_LHK", width: 20 },
  { header: "SPK / MAP", key: "Daftar_SPK", width: 40 },
  {
    header: "Jml SPK",
    key: "Jumlah_SPK",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Jml Roll",
    key: "Jumlah_Roll",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Roll Retur",
    key: "Jumlah_Retur",
    width: 12,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Yard Retur",
    key: "Yard_Retur",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "No. Retur", key: "No_Retur", width: 20 },
  { header: "No. Approve", key: "No_Approve", width: 20 },
  {
    header: "Aktual (Yd)",
    key: "Total_Pakai",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Waste (Yd)",
    key: "Total_Waste",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "Keterangan", key: "Keterangan", width: 30 },
  { header: "User", key: "User_Input", width: 12 },
];

// Data master yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): PemakaianBahanRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Pemakaian_Bahan", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({ ...r, Tanggal: formatTanggal(r.Tanggal) })),
  });

interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  Nomor_LHK: string;
  Nomor_SPK: string;
  Nama_SPK: string;
  Kode_Bahan: string;
  Nama_Bahan: string;
  Satuan: string;
  Kebutuhan_Yard: number | null;
  Minta: number;
  Diterima: number;
  Pakai: number;
  Waste: number;
  Sisa: number;
  Jumlah_Roll: number;
  Jumlah_Retur: number;
  Info_Retur: string;
  Keterangan: string;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "LHK Cetak", key: "Nomor_LHK", width: 20 },
  { header: "Nomor SPK/MAP", key: "Nomor_SPK", width: 20 },
  { header: "Nama SPK", key: "Nama_SPK", width: 36 },
  { header: "Kode Bahan", key: "Kode_Bahan", width: 14 },
  { header: "Nama Bahan", key: "Nama_Bahan", width: 36 },
  { header: "Sat", key: "Satuan", width: 8, align: "center" },
  {
    header: "Butuh",
    key: "Kebutuhan_Yard",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "Minta", key: "Minta", width: 14, align: "right", numFmt: NUM },
  {
    header: "Diterima",
    key: "Diterima",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "Aktual", key: "Pakai", width: 14, align: "right", numFmt: NUM },
  { header: "Waste", key: "Waste", width: 14, align: "right", numFmt: NUM },
  { header: "Sisa", key: "Sisa", width: 14, align: "right", numFmt: NUM },
  {
    header: "Jml Roll",
    key: "Jumlah_Roll",
    width: 10,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Roll Retur",
    key: "Jumlah_Retur",
    width: 12,
    align: "right",
    numFmt: "#,##0",
  },
  { header: "Roll yang diretur", key: "Info_Retur", width: 40 },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

// Hanya detail dari dokumen yang sedang tampil di grid
const exportDetail = async () => {
  if (!canExport.value) {
    return toast.error("Akses ditolak: Anda tidak memiliki izin untuk export.");
  }

  const master = dataTampil();
  if (master.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }

  const rows: ExportDetailRow[] = [];
  for (const item of master) {
    (detailMap.value[item.Nomor] ?? []).forEach((r, idx) => {
      // Data dokumen (header) hanya di baris pertama tiap dokumen
      const pertama = idx === 0;
      rows.push({
        Nomor: pertama ? item.Nomor : "",
        Tanggal: pertama ? formatTanggal(item.Tanggal) : "",
        Nomor_LHK: pertama ? item.Nomor_LHK : "",
        Nomor_SPK: r.Nomor_SPK,
        Nama_SPK: r.Nama_SPK ?? "",
        Kode_Bahan: r.Kode_Bahan,
        Nama_Bahan: r.Nama_Bahan ?? "",
        Satuan: r.Satuan ?? "",
        Kebutuhan_Yard:
          r.Kebutuhan_Yard === null ? null : Number(r.Kebutuhan_Yard),
        Minta: Number(r.Minta) || 0,
        Diterima: Number(r.Diterima) || 0,
        Pakai: Number(r.Pakai) || 0,
        Waste: Number(r.Waste) || 0,
        Sisa: Number(r.Sisa) || 0,
        Jumlah_Roll: Number(r.Jumlah_Roll) || 0,
        Jumlah_Retur: Number(r.Jumlah_Retur) || 0,
        Info_Retur: r.Info_Retur ?? "",
        Keterangan: r.Keterangan ?? "",
      });
    });
  }

  if (rows.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }

  try {
    await exportExcelSingle(
      `Export_Detail_Pemakaian_Bahan_${today}.xlsx`,
      "Detail Pemakaian Bahan",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Pemakaian Bahan.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail Pemakaian Bahan.");
  }
};

onMounted(fetchData);
watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

const onAdd = () => {
  router.push({ name: "SpandukPemakaianBahanCreate" });
};

const onEdit = (item: PemakaianBahanRow) => {
  if (!item?.Nomor) {
    return;
  }
  router.push({
    name: "SpandukPemakaianBahanEdit",
    params: { nomor: item.Nomor },
  });
};

const onDelete = async (item: PemakaianBahanRow) => {
  try {
    await formService.remove(item.Nomor);
    toast.success(`Pemakaian Bahan ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(formService.pesanError(e, "Gagal menghapus data."));
  }
};

const numFmt = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 3 });
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Pemakaian Bahan"
    menu-id="2001"
    storage-id="spanduk-pemakaian-bahan"
    :icon="IconBoxMultiple"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="Nomor"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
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
    </template>

    <template #item.Tanggal="{ item }">
      {{ formatTanggal(item.Tanggal) }}
    </template>
    <template #item.Total_Pakai="{ item }">
      {{ numFmt(item.Total_Pakai) }}
    </template>
    <template #item.Total_Waste="{ item }">
      {{ numFmt(item.Total_Waste) }}
    </template>
    <template #item.Yard_Retur="{ item }">
      {{ numFmt(item.Yard_Retur) }}
    </template>

    <!-- Detail Expand -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">
          Detail SPK / MAP dan Bahan - {{ item.Nomor }}
        </div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="140">SPK / MAP</th>
              <th>Nama SPK</th>
              <th width="100">Kode Bahan</th>
              <th>Nama Bahan</th>
              <th width="50">Sat</th>
              <th width="90" class="tr">Butuh</th>
              <th width="90" class="tr">Minta</th>
              <th width="90" class="tr">Diterima</th>
              <th width="90" class="tr">Aktual</th>
              <th width="90" class="tr">Waste</th>
              <th width="90" class="tr">Sisa</th>
              <th width="60" class="tr">Roll</th>
              <th width="70" class="tr">Roll Retur</th>
              <th width="240">Roll yang diretur</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in detailMap[item.Nomor]"
              :key="`${r.Nomor_SPK}|${r.Kode_Bahan}`"
            >
              <td>{{ r.Nomor_SPK }}</td>
              <td>{{ r.Nama_SPK }}</td>
              <td>{{ r.Kode_Bahan }}</td>
              <td class="font-weight-bold">{{ r.Nama_Bahan }}</td>
              <td>{{ r.Satuan }}</td>
              <td class="tr">{{ numFmt(r.Kebutuhan_Yard) }}</td>
              <td class="tr">{{ numFmt(r.Minta) }}</td>
              <td class="tr">{{ numFmt(r.Diterima) }}</td>
              <td class="tr">{{ numFmt(r.Pakai) }}</td>
              <td class="tr">{{ numFmt(r.Waste) }}</td>
              <td class="tr" :class="{ 'sisa-minus': Number(r.Sisa) < 0 }">
                {{ numFmt(r.Sisa) }}
              </td>
              <td class="tr">{{ numFmt(r.Jumlah_Roll) }}</td>
              <td class="tr">{{ numFmt(r.Jumlah_Retur) }}</td>
              <td>{{ r.Info_Retur }}</td>
              <td>{{ r.Keterangan }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="15" class="text-center text-grey py-3 font-italic">
                Detail pemakaian bahan tidak ditemukan.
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
.sisa-minus {
  color: #d32f2f;
  font-weight: bold;
}
</style>
