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
  { title: "Nomor SPK", key: "Nomor_SPK", width: "150px" },
  { title: "Nama SPK", key: "Nama_SPK", width: "260px" },
  { title: "Jml Order", key: "Jumlah_Order", width: "90px", align: "end" },
  {
    title: "Kebutuhan (Yd)",
    key: "Kebutuhan_Yard",
    width: "120px",
    align: "end",
  },
  {
    title: "Diterima (Yd)",
    key: "Total_Diterima",
    width: "110px",
    align: "end",
  },
  { title: "Pakai (Yd)", key: "Total_Pakai", width: "100px", align: "end" },
  { title: "Waste (Yd)", key: "Total_Waste", width: "100px", align: "end" },
  { title: "Sisa (Yd)", key: "Total_Sisa", width: "100px", align: "end" },
  { title: "Keterangan", key: "Keterangan", minWidth: "160px" },
  { title: "User", key: "User_Input", width: "90px" },
];

const NUM = "#,##0.000";

const kolomExportMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Nama SPK", key: "Nama_SPK", width: 36 },
  {
    header: "Jml Order",
    key: "Jumlah_Order",
    width: 12,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Kebutuhan (Yd)",
    key: "Kebutuhan_Yard",
    width: 16,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Diterima (Yd)",
    key: "Total_Diterima",
    width: 16,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Pakai (Yd)",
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
  {
    header: "Sisa (Yd)",
    key: "Total_Sisa",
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
  Nomor_SPK: string;
  Nama_SPK: string;
  Kode_Bahan: string;
  Nama_Bahan: string;
  Satuan: string;
  Kebutuhan_Yard: number | null;
  Diterima: number;
  Pakai: number;
  Waste: number;
  Sisa: number;
  Keterangan: string;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Nama SPK", key: "Nama_SPK", width: 36 },
  { header: "Kode Bahan", key: "Kode_Bahan", width: 14 },
  { header: "Nama Bahan", key: "Nama_Bahan", width: 36 },
  { header: "Sat", key: "Satuan", width: 8, align: "center" },
  {
    header: "Kebutuhan",
    key: "Kebutuhan_Yard",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Diterima",
    key: "Diterima",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "Pakai", key: "Pakai", width: 14, align: "right", numFmt: NUM },
  { header: "Waste", key: "Waste", width: 14, align: "right", numFmt: NUM },
  { header: "Sisa", key: "Sisa", width: 14, align: "right", numFmt: NUM },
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
        Nomor_SPK: pertama ? item.Nomor_SPK : "",
        Nama_SPK: pertama ? (item.Nama_SPK ?? "") : "",
        Kode_Bahan: r.Kode_Bahan,
        Nama_Bahan: r.Nama_Bahan ?? "",
        Satuan: r.Satuan ?? "",
        Kebutuhan_Yard:
          r.Kebutuhan_Yard === null ? null : Number(r.Kebutuhan_Yard),
        Diterima: Number(r.Diterima) || 0,
        Pakai: Number(r.Pakai) || 0,
        Waste: Number(r.Waste) || 0,
        Sisa: Number(r.Sisa) || 0,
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
    <template #item.Jumlah_Order="{ item }">
      {{ numFmt(item.Jumlah_Order) }}
    </template>
    <template #item.Kebutuhan_Yard="{ item }">
      {{ numFmt(item.Kebutuhan_Yard) }}
    </template>
    <template #item.Total_Diterima="{ item }">
      {{ numFmt(item.Total_Diterima) }}
    </template>
    <template #item.Total_Pakai="{ item }">
      {{ numFmt(item.Total_Pakai) }}
    </template>
    <template #item.Total_Waste="{ item }">
      {{ numFmt(item.Total_Waste) }}
    </template>
    <template #item.Total_Sisa="{ item }">
      <span :class="{ 'sisa-minus': Number(item.Total_Sisa) < 0 }">
        {{ numFmt(item.Total_Sisa) }}
      </span>
    </template>

    <!-- Detail Expand -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">Detail Bahan - {{ item.Nomor }}</div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="120">Kode Bahan</th>
              <th>Nama Bahan</th>
              <th width="60">Sat</th>
              <th width="110" class="tr">Kebutuhan</th>
              <th width="110" class="tr">Diterima</th>
              <th width="100" class="tr">Pakai</th>
              <th width="100" class="tr">Waste</th>
              <th width="100" class="tr">Sisa</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in detailMap[item.Nomor]" :key="r.Kode_Bahan">
              <td>{{ r.Kode_Bahan }}</td>
              <td class="font-weight-bold">{{ r.Nama_Bahan }}</td>
              <td>{{ r.Satuan }}</td>
              <td class="tr">{{ numFmt(r.Kebutuhan_Yard) }}</td>
              <td class="tr">{{ numFmt(r.Diterima) }}</td>
              <td class="tr">{{ numFmt(r.Pakai) }}</td>
              <td class="tr">{{ numFmt(r.Waste) }}</td>
              <td class="tr" :class="{ 'sisa-minus': Number(r.Sisa) < 0 }">
                {{ numFmt(r.Sisa) }}
              </td>
              <td>{{ r.Keterangan }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="9" class="text-center text-grey py-3 font-italic">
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
