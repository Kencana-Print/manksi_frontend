<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconAward, IconFileExport } from "@tabler/icons-vue";
import * as svc from "@/services/spanduk/insentifSpvService";
import type {
  InsentifSpvRow,
  InsentifSpvHariRow,
  StatusInsentif,
} from "@/services/spanduk/insentifSpvService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();
const router = useRouter();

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

// Rincian harian dimuat sekali untuk seluruh rentang, dikelompokkan per nomor
const detailMap = ref<Record<string, InsentifSpvHariRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<InsentifSpvRow[]> => {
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
      svc.getBrowse(dtAwal, dtAkhir),
      svc.getDetail(dtAwal, dtAkhir),
    ]);
    const peta: Record<string, InsentifSpvHariRow[]> = {};
    for (const row of detail) {
      (peta[row.Nomor] ??= []).push(row);
    }
    detailMap.value = peta;
    expandedRows.value = [];
    return master;
  } catch (e) {
    toast.error(svc.pesanError(e, "Gagal memuat data."));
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
} = useBrowse<InsentifSpvRow>({
  menuId: "2004",
  fetchApi: muatData,
  immediate: false,
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "140px" },
  { title: "Periode", key: "TglAwal", width: "190px" },
  { title: "SPV", key: "Nama", width: "170px" },
  { title: "Status", key: "Status", width: "90px", align: "center" },
  { title: "Output (m)", key: "OutputMeter", width: "100px", align: "end" },
  { title: "Dasar Biaya", key: "DasarBiaya", width: "120px", align: "end" },
  { title: "%", key: "Persen", width: "60px", align: "end" },
  { title: "Insentif", key: "Insentif", width: "100px", align: "end" },
  { title: "Pot. Koperasi", key: "PotKoperasi", width: "100px", align: "end" },
  { title: "Terima", key: "Terima", width: "110px", align: "end" },
  { title: "Adm Produksi", key: "AdmProduksi", width: "150px" },
  { title: "Keterangan", key: "Keterangan", minWidth: "160px" },
];

const warnaStatus = (s: StatusInsentif): string =>
  s === "FINAL" ? "green-darken-1" : "grey-darken-1";

const RP = "#,##0";
const METER = "#,##0.00";

const periodeTeks = (r: { TglAwal: string; TglAkhir: string }) =>
  `${formatTanggal(r.TglAwal)} s/d ${formatTanggal(r.TglAkhir)}`;

const angka = (v: number | string | null | undefined, desimal = 0) =>
  v === null || v === undefined || v === ""
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: desimal });

const kolomExportMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 18 },
  { header: "Tgl Awal", key: "TglAwal", width: 14, align: "center" },
  { header: "Tgl Akhir", key: "TglAkhir", width: 14, align: "center" },
  { header: "NIK", key: "Nik", width: 14 },
  { header: "SPV", key: "Nama", width: 26 },
  { header: "Status", key: "Status", width: 10, align: "center" },
  {
    header: "Output (m)",
    key: "OutputMeter",
    width: 14,
    align: "right",
    numFmt: METER,
  },
  {
    header: "Dasar Biaya",
    key: "DasarBiaya",
    width: 16,
    align: "right",
    numFmt: RP,
  },
  { header: "Persen", key: "Persen", width: 10, align: "right" },
  {
    header: "Insentif",
    key: "Insentif",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Pot. Koperasi",
    key: "PotKoperasi",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  { header: "Terima", key: "Terima", width: 14, align: "right", numFmt: RP },
  { header: "Adm Produksi", key: "AdmProduksi", width: 26 },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

const dataTampil = (): InsentifSpvRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Insentif_SPV", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        TglAwal: formatTanggal(r.TglAwal),
        TglAkhir: formatTanggal(r.TglAkhir),
      })),
  });

interface ExportDetailRow {
  Nomor: string;
  Nama: string;
  Status: string;
  Tanggal: string;
  Keterangan: string;
  Meter: number;
  Biaya: number;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 18 },
  { header: "SPV", key: "Nama", width: 26 },
  { header: "Status", key: "Status", width: 10, align: "center" },
  { header: "Tanggal", key: "Tanggal", width: 14, align: "center" },
  { header: "Keterangan", key: "Keterangan", width: 24 },
  { header: "Meter", key: "Meter", width: 14, align: "right", numFmt: METER },
  {
    header: "Biaya Cetak",
    key: "Biaya",
    width: 16,
    align: "right",
    numFmt: RP,
  },
];

const keteranganHari = (r: InsentifSpvHariRow): string => {
  if (r.Kurang) return "Tidak masuk (dikurangkan)";
  if (r.Libur) return "Libur";
  return "Hadir";
};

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
      const pertama = idx === 0;
      rows.push({
        Nomor: pertama ? item.Nomor : "",
        Nama: pertama ? item.Nama : "",
        Status: pertama ? item.Status : "",
        Tanggal: formatTanggal(r.Tanggal),
        Keterangan: keteranganHari(r),
        Meter: Number(r.Meter) || 0,
        Biaya: Number(r.Biaya) || 0,
      });
    });
  }
  if (rows.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }
  try {
    await exportExcelSingle(
      `Export_Detail_Insentif_SPV_${today}.xlsx`,
      "Detail Insentif SPV",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Insentif SPV.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail Insentif SPV.");
  }
};

onMounted(fetchData);
watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

const onAdd = () => {
  router.push({ name: "InsentifSpvCreate" });
};

const onEdit = (item: InsentifSpvRow) => {
  if (!item?.Id) {
    return;
  }
  router.push({ name: "InsentifSpvEdit", params: { kode: String(item.Id) } });
};

// Cetak laporan di tab baru
const onCetak = (item: InsentifSpvRow) => {
  const { href } = router.resolve({
    name: "InsentifSpvLaporan",
    params: { kode: String(item.Id) },
  });
  window.open(href, "_blank");
};

const cegahHapus = (item: InsentifSpvRow): boolean => {
  if (item.Status !== "DRAFT") {
    toast.warning(
      `Periode ${item.Nomor} berstatus ${item.Status}, hanya DRAFT yang bisa dihapus.`,
    );
    return false;
  }
  return true;
};

const onDelete = async (item: InsentifSpvRow) => {
  try {
    await svc.remove(item.Id);
    toast.success(`Insentif ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(svc.pesanError(e, "Gagal menghapus data."));
  }
};
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Insentif SPV"
    menu-id="2004"
    storage-id="spanduk-insentif-spv"
    :icon="IconAward"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :before-delete="cegahHapus"
    item-value="Id"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @refresh="fetchData"
    @export="exportMaster"
    has-print
    @print="onCetak"
    show-expand
    v-model:expanded="expandedRows"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Periode</span>
        <input type="date" v-model="filterState.dtAwal" class="f-date" />
        <span class="f-sep">s/d</span>
        <input type="date" v-model="filterState.dtAkhir" class="f-date" />
      </div>
    </template>

    <template #item.TglAwal="{ item }">
      {{ periodeTeks(item) }}
    </template>
    <template #item.Status="{ item }">
      <v-chip
        size="x-small"
        label
        variant="flat"
        :color="warnaStatus(item.Status)"
      >
        {{ item.Status }}
      </v-chip>
    </template>
    <template #item.OutputMeter="{ item }">
      {{ angka(item.OutputMeter, 2) }}
    </template>
    <template #item.DasarBiaya="{ item }">
      {{ angka(item.DasarBiaya) }}
    </template>
    <template #item.Persen="{ item }">
      {{ angka(item.Persen, 3) }}
    </template>
    <template #item.Insentif="{ item }">
      {{ angka(item.Insentif) }}
    </template>
    <template #item.PotKoperasi="{ item }">
      {{ angka(item.PotKoperasi) }}
    </template>
    <template #item.Terima="{ item }">
      <b>{{ angka(item.Terima) }}</b>
    </template>

    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">
          Rincian harian - {{ item.Nomor }} ({{ periodeTeks(item) }})
        </div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="120">Tanggal</th>
              <th>Keterangan</th>
              <th width="120" class="tr">Meter</th>
              <th width="140" class="tr">Biaya Cetak</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in detailMap[item.Nomor]"
              :key="r.Tanggal"
              :class="{ kurang: r.Kurang }"
            >
              <td>{{ formatTanggal(r.Tanggal) }}</td>
              <td>{{ keteranganHari(r) }}</td>
              <td class="tr">{{ angka(r.Meter, 2) }}</td>
              <td class="tr">{{ angka(r.Biaya) }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="4" class="text-center text-grey py-3 font-italic">
                Belum ada rincian harian.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #delete-warning>
      <div class="hapus-info">
        Hanya insentif berstatus DRAFT yang bisa dihapus, beserta rincian
        hariannya.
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
.hapus-info {
  font-size: 12px;
  color: #555;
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
  max-width: 640px;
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
.detail-table tr.kurang td {
  background: #ffebee;
  color: #c62828;
}
.tr {
  text-align: right !important;
}
</style>
