<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import * as lhkService from "@/services/spanduk/lhk/lhkTintaService";
import type {
  LhkTintaRow,
  LhkTintaDetailRow,
} from "@/services/spanduk/lhk/lhkTintaService";
import { IconPalette, IconPrinter, IconFileExport } from "@tabler/icons-vue";
import { formatTanggal } from "@/utils/dateFormat";

interface ExportDetailRow {
  Nomor: string;
  Tanggal: string;
  Nomor_Proof: string;
  Nomor_Cetak: string;
  Kode_Pabrik: string;
  Nama_Pabrik: string;
  Jml_SPK: number | null;
  Jml_Bahan: number | null;
  Nomor_SPK: string;
  Kode_Bahan: string;
  Nama_Bahan: string;
  Qty: number;
  Persen: number;
  Sisa_Obat: number;
  Aktual: number;
  Harga: number | null;
  Biaya: number | null;
  Satuan: string;
}

// Baris browse + Status (kolom tampil dan ikut pencarian/filter)
type BrowseRow = LhkTintaRow & { Status: string; Jenis_Teks: string };

const statusTeks = (r: LhkTintaRow): string => {
  if (r.Outstanding === 1) {
    return r.Lewat_Batas === 1 ? "Belum diinput · lewat h+7" : "Belum diinput";
  }
  return r.Lewat_Batas === 1 ? "Input terlambat" : "";
};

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
const detailMap = ref<Record<string, LhkTintaDetailRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<BrowseRow[]> => {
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

  const peta: Record<string, LhkTintaDetailRow[]> = {};
  for (const row of detail) {
    (peta[row.Nomor] ??= []).push(row);
  }
  detailMap.value = peta;
  expandedRows.value = [];
  return master.map((r) => ({
    ...r,
    Status: statusTeks(r),
    Jenis_Teks: r.Jenis === "PROOF" ? "Sampel/MAP" : "Massal",
  }));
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
} = useBrowse<BrowseRow>({
  menuId: "4",
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "170px" },
  { title: "Tanggal", key: "Tanggal", width: "110px", align: "center" },
  { title: "Jenis", key: "Jenis_Teks", width: "100px" },
  { title: "LHK Proof", key: "Nomor_Proof", width: "170px" },
  { title: "Tgl Proof", key: "Tanggal_Proof", width: "110px", align: "center" },
  { title: "LHK Cetak", key: "Nomor_Cetak", width: "170px" },
  { title: "Tgl Cetak", key: "Tanggal_Cetak", width: "110px", align: "center" },
  { title: "Status", key: "Status", width: "200px" },
  { title: "Kode Pabrik", key: "Kode_Pabrik", width: "120px" },
  { title: "Nama Pabrik", key: "Nama_Pabrik", width: "240px" },
  { title: "Jml SPK", key: "Jml_SPK", width: "90px", align: "end" },
  { title: "Jml Obat", key: "Jml_Bahan", width: "100px", align: "end" },
];

const INT = "#,##0";
const NUM = "#,##0.00";

const kolomMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Jenis", key: "Jenis_Teks", width: 14 },
  { header: "LHK Proof", key: "Nomor_Proof", width: 20 },
  { header: "Tgl Proof", key: "Tanggal_Proof", width: 14, align: "center" },
  { header: "LHK Cetak", key: "Nomor_Cetak", width: 20 },
  { header: "Tgl Cetak", key: "Tanggal_Cetak", width: 14, align: "center" },
  { header: "Status", key: "Status", width: 26 },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 30 },
  { header: "Jml SPK", key: "Jml_SPK", width: 10, align: "right", numFmt: INT },
  {
    header: "Jml Obat",
    key: "Jml_Bahan",
    width: 11,
    align: "right",
    numFmt: INT,
  },
];

const kolomDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "LHK Proof", key: "Nomor_Proof", width: 20 },
  { header: "LHK Cetak", key: "Nomor_Cetak", width: 20 },
  { header: "Kode Pabrik", key: "Kode_Pabrik", width: 14 },
  { header: "Nama Pabrik", key: "Nama_Pabrik", width: 28 },
  { header: "Jml SPK", key: "Jml_SPK", width: 10, align: "right", numFmt: INT },
  {
    header: "Jml Obat",
    key: "Jml_Bahan",
    width: 11,
    align: "right",
    numFmt: INT,
  },
  { header: "SPK/MAP", key: "Nomor_SPK", width: 20 },
  { header: "Kode Obat", key: "Kode_Bahan", width: 12 },
  { header: "Nama Obat", key: "Nama_Bahan", width: 36 },
  {
    header: "Qty",
    key: "Qty",
    width: 12,
    align: "right",
    numFmt: "#,##0.0000",
  },
  { header: "%", key: "Persen", width: 10, align: "right", numFmt: "0.00%" },
  {
    header: "Sisa Obat",
    key: "Sisa_Obat",
    width: 12,
    align: "right",
    numFmt: "#,##0.0000",
  },
  {
    header: "Aktual Pakai",
    key: "Aktual",
    width: 13,
    align: "right",
    numFmt: "#,##0.0000",
  },
  { header: "Satuan", key: "Satuan", width: 10 },
  {
    header: "Harga (Rp)",
    key: "Harga",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
  {
    header: "Biaya (Rp)",
    key: "Biaya",
    width: 14,
    align: "right",
    numFmt: NUM,
  },
];

// Data master yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): BrowseRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

onMounted(() => fetchData());

watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

// --- HELPER ---
// Detail LHK Tinta; baris merah (belum ada Nomor) tidak punya detail
const detailDari = (item: BrowseRow): LhkTintaDetailRow[] =>
  item.Nomor ? (detailMap.value[item.Nomor] ?? []) : [];

// Baris merah = LHK Cetak belum punya LHK Pemakaian Obat. Gaya inline karena
// scoped style tidak menjangkau baris di dalam BaseBrowse.
const rowPropsFn = ({ item }: { item: BrowseRow }) =>
  item.Outstanding === 1
    ? { style: "background-color: #ffebee; color: #b71c1c;" }
    : {};

// --- HANDLERS ---
const onAdd = () => {
  router.push({ name: "SpandukLhkTintaCreate" });
};

const onEdit = (item: BrowseRow) => {
  // Baris merah: buka form baru dengan LHK Cetak terisi
  if (item?.Outstanding === 1) {
    if (!canInsert.value) {
      toast.error(
        "Akses ditolak: Anda tidak memiliki izin untuk menambah data.",
      );
      return;
    }
    router.push({
      name: "SpandukLhkTintaCreate",
      query: { cetak: item.Nomor_Cetak ?? "" },
    });
    return;
  }
  if (!item?.Nomor) {
    return;
  }
  router.push({
    name: "SpandukLhkTintaEdit",
    params: { nomor: item.Nomor },
  });
};

const onDelete = async (item: BrowseRow) => {
  if (!item.Nomor) {
    toast.warning(
      "Baris merah belum punya LHK Pemakaian Obat, tidak ada yang dihapus.",
    );
    return;
  }
  try {
    await lhkService.remove(item.Nomor);
    toast.success(`LHK Tinta ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(lhkService.pesanError(e, "Gagal menghapus data."));
  }
};

const onPrint = () => {
  const item = selectedItem.value;
  if (!item) {
    return toast.warning("Pilih data LHK Tinta terlebih dahulu.");
  }
  if (!item.Nomor) {
    return toast.warning(
      "Baris merah belum punya LHK Pemakaian Obat untuk dicetak.",
    );
  }
  const url = router.resolve({
    name: "SpandukLhkTintaPrint",
    params: { nomor: item.Nomor },
  }).href;
  window.open(url, "_blank");
};

// --- EXPORT ---
const exportMaster = () =>
  exportToExcel("LHK_Tinta_Header", {
    columns: kolomMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        Nomor: r.Nomor ?? "",
        Tanggal: r.Tanggal ? formatTanggal(r.Tanggal) : "",
        Tanggal_Proof: r.Tanggal_Proof ? formatTanggal(r.Tanggal_Proof) : "",
        Tanggal_Cetak: r.Tanggal_Cetak ? formatTanggal(r.Tanggal_Cetak) : "",
      })),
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
    detailDari(item).forEach((r, idx) => {
      // Data LHK (header) hanya di baris pertama tiap LHK
      const pertama = idx === 0;
      rows.push({
        Nomor: pertama ? (item.Nomor ?? "") : "",
        Tanggal: pertama && item.Tanggal ? formatTanggal(item.Tanggal) : "",
        Nomor_Proof: pertama ? (item.Nomor_Proof ?? "") : "",
        Nomor_Cetak: pertama ? (item.Nomor_Cetak ?? "") : "",
        Kode_Pabrik: pertama ? (item.Kode_Pabrik ?? "") : "",
        Nama_Pabrik: pertama ? (item.Nama_Pabrik ?? "") : "",
        Jml_SPK: pertama ? Number(item.Jml_SPK) || 0 : null,
        Jml_Bahan: pertama ? Number(item.Jml_Bahan) || 0 : null,
        Nomor_SPK: r.Nomor_SPK ?? "",
        Kode_Bahan: r.Kode_Bahan,
        Nama_Bahan: r.Nama_Bahan ?? "",
        Qty: Number(r.Qty) || 0,
        Persen: Number(r.Persen) || 0,
        Sisa_Obat: Number(r.Sisa_Obat) || 0,
        Aktual: Number(r.Aktual) || 0,
        Satuan: r.Satuan ?? "",
        Harga: r.Harga === null ? null : Number(r.Harga),
        Biaya: r.Biaya === null ? null : Number(r.Biaya),
      });
    });
  }

  if (rows.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }

  try {
    await exportExcelSingle(
      `Export_Detail_LHK_Tinta_${today}.xlsx`,
      "Detail LHK Tinta",
      kolomDetail,
      rows,
    );
    toast.success("Berhasil export detail LHK Tinta.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail LHK Tinta.");
  }
};

const numFmt = (v: number | null) =>
  v ? Number(v).toLocaleString("id-ID", { maximumFractionDigits: 4 }) : "0";

// Harga/biaya: "-" bila obat belum berharga (beda dengan biaya Rp 0)
const rupiah = (v: number | null): string =>
  v === null
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="LHK Pemakaian Obat"
    menu-id="4"
    storage-id="spanduk-lhk-tinta"
    :icon="IconPalette"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="Kunci"
    :row-props-fn="rowPropsFn"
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
        <span class="f-hint">
          Baris merah = LHK Cetak belum punya LHK Pemakaian Obat (tidak terikat
          periode)
        </span>
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ item.Tanggal ? formatTanggal(item.Tanggal) : "" }}
    </template>

    <template #item.Tanggal_Proof="{ item }">
      {{ item.Tanggal_Proof ? formatTanggal(item.Tanggal_Proof) : "" }}
    </template>

    <template #item.Tanggal_Cetak="{ item }">
      {{ item.Tanggal_Cetak ? formatTanggal(item.Tanggal_Cetak) : "" }}
    </template>

    <!-- Detail Expand -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div v-if="item.Outstanding === 1" class="expand-title">
          LHK Cetak {{ item.Nomor_Cetak }} belum punya LHK Pemakaian Obat. Klik
          Ubah untuk menginput.
        </div>
        <template v-else>
          <div class="expand-title mb-2">
            Pemakaian Obat - {{ item.Nomor }} ({{
              item.Nomor_Proof
                ? `LHK Proof ${item.Nomor_Proof}`
                : `LHK Cetak ${item.Nomor_Cetak}`
            }})
          </div>
          <table class="detail-table">
            <thead>
              <tr>
                <th width="150">SPK/MAP</th>
                <th width="80">Kode</th>
                <th>Obat</th>
                <th width="110" class="tr">Qty</th>
                <th width="70" class="tr">%</th>
                <th width="100" class="tr">Sisa Obat</th>
                <th width="100" class="tr">Aktual Pakai</th>
                <th width="80">Satuan</th>
                <th width="110" class="tr">Harga (Rp)</th>
                <th width="110" class="tr">Biaya (Rp)</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="r in detailDari(item)"
                :key="`${r.Nomor_SPK}|${r.Kode_Bahan}`"
              >
                <td>{{ r.Nomor_SPK }}</td>
                <td>{{ r.Kode_Bahan }}</td>
                <td class="font-weight-bold">{{ r.Nama_Bahan }}</td>
                <td class="tr">{{ numFmt(r.Qty) }}</td>
                <td class="tr">
                  {{
                    (Number(r.Persen) * 100).toLocaleString("id-ID", {
                      maximumFractionDigits: 2,
                    })
                  }}%
                </td>
                <td class="tr">{{ numFmt(r.Sisa_Obat) }}</td>
                <td class="tr">{{ numFmt(r.Aktual) }}</td>
                <td>{{ r.Satuan ?? "" }}</td>
                <td class="tr">{{ rupiah(r.Harga) }}</td>
                <td class="tr">{{ rupiah(r.Biaya) }}</td>
              </tr>
              <tr v-if="detailDari(item).length === 0">
                <td colspan="10" class="text-center text-grey py-3 font-italic">
                  Detail LHK Tinta tidak ditemukan.
                </td>
              </tr>
            </tbody>
          </table>
        </template>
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
.f-hint {
  margin-left: 8px;
  font-size: 11px;
  color: #b71c1c;
  white-space: nowrap;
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
