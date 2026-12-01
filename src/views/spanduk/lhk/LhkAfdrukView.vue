<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import * as lhkService from "@/services/spanduk/lhk/lhkAfdrukService";
import { getLookupBahan } from "@/services/spanduk/lhk/lhkAfdrukFormService";
import type { BahanOption } from "@/services/spanduk/lhk/lhkAfdrukFormService";
import {
  SLOT_BAHAN,
  type SlotBahan,
} from "@/services/spanduk/lhk/lhkAfdrukBahan";
import type {
  LhkAfdrukRow,
  LhkAfdrukDetailRow,
} from "@/services/spanduk/lhk/lhkAfdrukService";
import { IconBulb, IconPrinter, IconFileExport } from "@tabler/icons-vue";
import { formatTanggal } from "@/utils/dateFormat";

type BahanExport = Record<SlotBahan["kolom"], number | null>;

interface ExportDetailRow extends BahanExport {
  Nomor: string;
  Tanggal: string;
  Kode_Pabrik: string;
  Nama_Pabrik: string;
  Nomor_SPK: string;
  Nama_SPK: string;
  Jumlah_Order: number;
  Panjang: number;
  Lebar: number;
  J_Plangkan: number;
  J_Plangkan_BS: number;
  J_Meter: number;
  J_Meter_BS: number;
  Keterangan: string;
}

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

const firstDay = toLocalDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
const today = toLocalDateStr(d);

const filterState = ref({
  dtAwal: firstDay,
  dtAkhir: today,
});

// --- DETAIL: dimuat sekali untuk seluruh periode, dikelompokkan per nomor ---
const detailMap = ref<Record<string, LhkAfdrukDetailRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<LhkAfdrukRow[]> => {
  const { dtAwal, dtAkhir } = filterState.value;
  if (!dtAwal || !dtAkhir) {
    toast.warning("Periode tanggal harus diisi.");
    return [];
  }
  if (dtAwal > dtAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return [];
  }

  const [master, detail] = await Promise.all([
    lhkService.getBrowse(dtAwal, dtAkhir),
    lhkService.getDetail(dtAwal, dtAkhir),
  ]);

  const peta: Record<string, LhkAfdrukDetailRow[]> = {};
  for (const row of detail) {
    (peta[row.Nomor] ??= []).push(row);
  }
  detailMap.value = peta;
  expandedRows.value = [];
  return master;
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
  selectedItem,
  fetchData,
  exportToExcel,
} = useBrowse<LhkAfdrukRow>({
  menuId: "4",
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

// Judul kolom bahan = nama + satuan dari master; label slot sebagai cadangan
const bahanMaster = ref<BahanOption[]>([]);

const judulBahan = (s: SlotBahan): string => {
  const m =
    s.kode === null
      ? undefined
      : bahanMaster.value.find((o) => o.Kode === s.kode);
  if (!m) {
    return s.label;
  }
  return m.Satuan ? `${m.Nama} (${m.Satuan})` : m.Nama;
};

const headersTetap = [
  { title: "Nomor", key: "Nomor", width: "170px" },
  { title: "Tanggal", key: "Tanggal", width: "110px", align: "center" },
  { title: "Kode Pabrik", key: "Kode_Pabrik", width: "120px" },
  { title: "Nama Pabrik", key: "Nama_Pabrik", width: "260px" },
];

const headers = computed(() => [
  ...headersTetap,
  ...SLOT_BAHAN.map((s) => ({
    title: judulBahan(s),
    key: s.kolom,
    width: "170px",
    align: "end",
  })),
]);

const INT = "#,##0";
const NUM = "#,##0.00";

const kolomMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 30 },
];

const kolomExportMaster = computed<ExcelColumn[]>(() => [
  ...kolomMaster,
  ...SLOT_BAHAN.map(
    (s): ExcelColumn => ({
      header: judulBahan(s),
      key: s.kolom,
      width: 22,
      align: "right",
      numFmt: NUM,
    }),
  ),
]);

const kolomDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 28 },
  { header: "Nomor SPK", key: "Nomor_SPK", width: 20 },
  { header: "Nama SPK", key: "Nama_SPK", width: 36 },
  {
    header: "Jumlah Order",
    key: "Jumlah_Order",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "Panjang", key: "Panjang", width: 10, align: "right", numFmt: NUM },
  { header: "Lebar", key: "Lebar", width: 10, align: "right", numFmt: NUM },
  {
    header: "J Plangkan Baik",
    key: "J_Plangkan",
    width: 14,
    align: "right",
    numFmt: INT,
  },
  {
    header: "J Plangkan BS",
    key: "J_Plangkan_BS",
    width: 14,
    align: "right",
    numFmt: INT,
  },
  {
    header: "J Meter Baik",
    key: "J_Meter",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "J Meter BS",
    key: "J_Meter_BS",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

// Bahan di Export Detail: kolom di paling kanan, judul dari master
const kolomExportDetail = computed<ExcelColumn[]>(() => [
  ...kolomDetail,
  ...SLOT_BAHAN.map(
    (s): ExcelColumn => ({
      header: judulBahan(s),
      key: s.kolom,
      width: 22,
      align: "right",
      numFmt: NUM,
    }),
  ),
]);

const bahanExport = (item: LhkAfdrukRow, tampil: boolean): BahanExport => ({
  Rinso: tampil ? item.Rinso : null,
  Porstek: tampil ? item.Porstek : null,
  M46: tampil ? item.M46 : null,
  Kaporit: tampil ? item.Kaporit : null,
  Caustik: tampil ? item.Caustik : null,
  Ulano: tampil ? item.Ulano : null,
  FotoEmulsi: tampil ? item.FotoEmulsi : null,
  Screen: tampil ? item.Screen : null,
  Lem: tampil ? item.Lem : null,
  Katalis: tampil ? item.Katalis : null,
});

// Data master yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): LhkAfdrukRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

onMounted(async () => {
  fetchData();
  try {
    bahanMaster.value = await getLookupBahan();
  } catch (e) {
    // judul kolom bahan memakai label slot
    console.error(e);
  }
});

watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

// --- HANDLERS ---
const onAdd = () => {
  router.push({ name: "SpandukLhkAfdrukCreate" });
};

const onEdit = (item: LhkAfdrukRow) => {
  if (!item?.Nomor) {
    return;
  }
  router.push({
    name: "SpandukLhkAfdrukEdit",
    params: { nomor: item.Nomor },
  });
};

const onDelete = async (item: LhkAfdrukRow) => {
  try {
    await lhkService.remove(item.Nomor);
    toast.success(`LHK Afdruk ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(lhkService.pesanError(e, "Gagal menghapus data."));
  }
};

const onPrint = () => {
  const item = selectedItem.value;
  if (!item) {
    return toast.warning("Pilih data LHK Afdruk terlebih dahulu.");
  }
  const url = router.resolve({
    name: "SpandukLhkAfdrukPrint",
    params: { nomor: item.Nomor },
  }).href;
  window.open(url, "_blank");
};

// --- EXPORT ---
const exportMaster = () =>
  exportToExcel("LHK_Afdruk_Header", {
    columns: kolomExportMaster.value,
    getData: () =>
      dataTampil().map((r) => ({ ...r, Tanggal: formatTanggal(r.Tanggal) })),
  });

// Hanya detail dari LHK yang sedang tampil di grid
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
      // Data LHK (header) dan bahan hanya di baris pertama tiap LHK
      const pertama = idx === 0;
      rows.push({
        Nomor: pertama ? item.Nomor : "",
        Tanggal: pertama ? formatTanggal(item.Tanggal) : "",
        Kode_Pabrik: pertama ? (item.Kode_Pabrik ?? "") : "",
        Nama_Pabrik: pertama ? (item.Nama_Pabrik ?? "") : "",
        Nomor_SPK: r.Nomor_SPK,
        Nama_SPK: r.Nama_SPK ?? "",
        Jumlah_Order: Number(r.Jumlah_Order) || 0,
        Panjang: Number(r.Panjang) || 0,
        Lebar: Number(r.Lebar) || 0,
        J_Plangkan: Number(r.J_Plangkan) || 0,
        J_Meter: Number(r.J_Meter) || 0,
        J_Plangkan_BS: Number(r.J_Plangkan_BS) || 0,
        J_Meter_BS: Number(r.J_Meter_BS) || 0,
        Keterangan: r.Keterangan ?? "",
        ...bahanExport(item, pertama),
      });
    });
  }

  if (rows.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }

  try {
    await exportExcelSingle(
      `Export_Detail_LHK_Afdruk_${today}.xlsx`,
      "Detail LHK Afdruk",
      kolomExportDetail.value,
      rows,
    );
    toast.success("Berhasil export detail LHK Afdruk.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail LHK Afdruk.");
  }
};

const numFmt = (v: number | null) =>
  v ? Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "0";
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="LHK Afdruk"
    menu-id="4"
    storage-id="spanduk-lhk-afdruk"
    :icon="IconBulb"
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

    <!-- Detail Expand -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">Detail SPK - {{ item.Nomor }}</div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="130">Nomor SPK</th>
              <th>Nama SPK</th>
              <th width="90" class="tr">Jml Order</th>
              <th width="80" class="tr">Panjang</th>
              <th width="80" class="tr">Lebar</th>
              <th width="90" class="tr">J Plangkan Baik</th>
              <th width="90" class="tr">J Plangkan BS</th>
              <th width="90" class="tr">J Meter Baik</th>
              <th width="90" class="tr">J Meter BS</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in detailMap[item.Nomor]" :key="r.Nomor_SPK">
              <td>{{ r.Nomor_SPK }}</td>
              <td class="font-weight-bold">{{ r.Nama_SPK }}</td>
              <td class="tr">{{ numFmt(r.Jumlah_Order) }}</td>
              <td class="tr">{{ numFmt(r.Panjang) }}</td>
              <td class="tr">{{ numFmt(r.Lebar) }}</td>
              <td class="tr">{{ numFmt(r.J_Plangkan) }}</td>
              <td class="tr">{{ numFmt(r.J_Plangkan_BS) }}</td>
              <td class="tr">{{ numFmt(r.J_Meter) }}</td>
              <td class="tr">{{ numFmt(r.J_Meter_BS) }}</td>
              <td>{{ r.Keterangan }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="10" class="text-center text-grey py-3 font-italic">
                Detail LHK Afdruk tidak ditemukan.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="grey-darken-3"
        :disabled="selected.length === 0"
        @click="onPrint"
      >
        <template #prepend><IconPrinter :size="15" /></template>Cetak
      </v-btn>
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
</style>
