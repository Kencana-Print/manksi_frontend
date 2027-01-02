<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconFileExport, IconReportMoney } from "@tabler/icons-vue";
import * as svc from "@/services/spanduk/pengajuanGajiBoronganService";
import type {
  PengajuanRow,
  PengajuanDetailRow,
  StatusPengajuan,
} from "@/services/spanduk/pengajuanGajiBoronganService";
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

// Rincian per divisi dimuat sekali untuk seluruh rentang, dikelompokkan per nomor
const detailMap = ref<Record<string, PengajuanDetailRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<PengajuanRow[]> => {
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
    const peta: Record<string, PengajuanDetailRow[]> = {};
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
} = useBrowse<PengajuanRow>({
  menuId: "2005",
  fetchApi: muatData,
  immediate: false,
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "140px" },
  { title: "Periode", key: "TglAwal", width: "190px" },
  { title: "Tgl. Surat", key: "Tanggal", width: "100px", align: "center" },
  { title: "Status", key: "Status", width: "100px", align: "center" },
  { title: "Jumlah Upah", key: "TotalJumlah", width: "120px", align: "end" },
  { title: "BPJS", key: "TotalBpjs", width: "100px", align: "end" },
  { title: "Pembulatan", key: "TotalPembulatan", width: "110px", align: "end" },
  { title: "Kas BS", key: "TotalKasBs", width: "90px", align: "end" },
  { title: "Ditransfer", key: "TotalTransfer", width: "120px", align: "end" },
  { title: "Adm Produksi", key: "AdmProduksi", width: "150px" },
  { title: "Manager", key: "Manager", width: "150px" },
  { title: "Keterangan", key: "Keterangan", minWidth: "160px" },
];

const warnaStatus = (s: StatusPengajuan): string => {
  if (s === "DISETUJUI") return "blue-darken-1";
  if (s === "DIKIRIM") return "green-darken-1";
  if (s === "MENUNGGU") return "orange-darken-2";
  if (s === "BATAL") return "red-darken-1";
  return "grey-darken-1";
};

const RP = "#,##0";

const periodeTeks = (r: { TglAwal: string; TglAkhir: string }) =>
  `${formatTanggal(r.TglAwal)} s/d ${formatTanggal(r.TglAkhir)}`;

const angka = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });

const LABEL_DIVISI: Record<string, string> = {
  CETAK: "CETAK P2",
  JAHIT: "JAHIT P2",
  LIPAT: "LIPAT P2",
  QUIRING: "CUIRING P2",
};

const labelDivisi = (kode: string): string => LABEL_DIVISI[kode] ?? kode;

const kolomExportMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 18 },
  { header: "Tgl. Surat", key: "Tanggal", width: 14, align: "center" },
  { header: "Tgl Awal", key: "TglAwal", width: 14, align: "center" },
  { header: "Tgl Akhir", key: "TglAkhir", width: 14, align: "center" },
  { header: "Status", key: "Status", width: 12, align: "center" },
  {
    header: "Jumlah Upah",
    key: "TotalJumlah",
    width: 16,
    align: "right",
    numFmt: RP,
  },
  { header: "BPJS", key: "TotalBpjs", width: 14, align: "right", numFmt: RP },
  {
    header: "Pembulatan",
    key: "TotalPembulatan",
    width: 16,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Kas BS",
    key: "TotalKasBs",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Ditransfer",
    key: "TotalTransfer",
    width: 16,
    align: "right",
    numFmt: RP,
  },
  { header: "Adm Produksi", key: "AdmProduksi", width: 26 },
  { header: "Manager", key: "Manager", width: 26 },
  { header: "Keterangan", key: "Keterangan", width: 30 },
];

const dataTampil = (): PengajuanRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Pengajuan_Gaji_Borongan", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        Tanggal: formatTanggal(r.Tanggal),
        TglAwal: formatTanggal(r.TglAwal),
        TglAkhir: formatTanggal(r.TglAkhir),
      })),
  });

interface ExportDetailRow {
  Nomor: string;
  Status: string;
  Bagian: string;
  NomorPeriode: string;
  Periode: string;
  Jumlah: number;
  Lain: number;
  Kantor: number;
  Bpjs: number;
  Diterima: number;
  Pembulatan: number;
  KasBs: number;
  Transfer: number;
  Keterangan: string;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 18 },
  { header: "Status", key: "Status", width: 12, align: "center" },
  { header: "Bagian", key: "Bagian", width: 14 },
  { header: "No. Periode", key: "NomorPeriode", width: 20 },
  { header: "Periode", key: "Periode", width: 26 },
  { header: "Jumlah", key: "Jumlah", width: 14, align: "right", numFmt: RP },
  { header: "Lain-lain", key: "Lain", width: 12, align: "right", numFmt: RP },
  {
    header: "Pot. Kantor",
    key: "Kantor",
    width: 12,
    align: "right",
    numFmt: RP,
  },
  { header: "BPJS", key: "Bpjs", width: 12, align: "right", numFmt: RP },
  {
    header: "Diterima",
    key: "Diterima",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Pembulatan",
    key: "Pembulatan",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  { header: "Kas BS", key: "KasBs", width: 12, align: "right", numFmt: RP },
  {
    header: "Ditransfer",
    key: "Transfer",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  { header: "Keterangan", key: "Keterangan", width: 16 },
];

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
        Status: pertama ? item.Status : "",
        Bagian: labelDivisi(r.Divisi),
        NomorPeriode: r.NomorPeriode,
        Periode: periodeTeks({
          TglAwal: r.PeriodeAwal,
          TglAkhir: r.PeriodeAkhir,
        }),
        Jumlah: Number(r.Jumlah) || 0,
        Lain: Number(r.Lain) || 0,
        Kantor: Number(r.Kantor) || 0,
        Bpjs: Number(r.Bpjs) || 0,
        Diterima: Number(r.Diterima) || 0,
        Pembulatan: Number(r.Pembulatan) || 0,
        KasBs: Number(r.KasBs) || 0,
        Transfer: Number(r.Transfer) || 0,
        Keterangan: r.Keterangan,
      });
    });
  }
  if (rows.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }
  try {
    await exportExcelSingle(
      `Export_Detail_Pengajuan_Gaji_Borongan_${today}.xlsx`,
      "Detail Pengajuan",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Pengajuan Gaji Borongan.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail pengajuan.");
  }
};

onMounted(fetchData);
watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

const onAdd = () => {
  router.push({ name: "PengajuanGajiBoronganCreate" });
};

const onEdit = (item: PengajuanRow) => {
  if (!item?.Id) {
    return;
  }
  router.push({
    name: "PengajuanGajiBoronganEdit",
    params: { kode: String(item.Id) },
  });
};

// Cetak pengajuan di tab baru
const onCetak = (item: PengajuanRow) => {
  const { href } = router.resolve({
    name: "PengajuanGajiBoronganLaporan",
    params: { kode: String(item.Id) },
  });
  window.open(href, "_blank");
};

const cegahHapus = (item: PengajuanRow): boolean => {
  if (item.Status !== "DRAFT") {
    toast.warning(
      `Pengajuan ${item.Nomor} berstatus ${item.Status}, hanya DRAFT yang bisa dihapus.`,
    );
    return false;
  }
  return true;
};

const onDelete = async (item: PengajuanRow) => {
  try {
    await svc.remove(item.Id);
    toast.success(`Pengajuan ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(svc.pesanError(e, "Gagal menghapus data."));
  }
};
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Pengajuan Gaji Borongan"
    menu-id="2005"
    storage-id="spanduk-pengajuan-gaji-borongan"
    :icon="IconReportMoney"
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
    <template #item.Tanggal="{ item }">
      {{ formatTanggal(item.Tanggal) }}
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
    <template #item.TotalJumlah="{ item }">
      {{ angka(item.TotalJumlah) }}
    </template>
    <template #item.TotalBpjs="{ item }">
      {{ angka(item.TotalBpjs) }}
    </template>
    <template #item.TotalPembulatan="{ item }">
      {{ angka(item.TotalPembulatan) }}
    </template>
    <template #item.TotalKasBs="{ item }">
      {{ angka(item.TotalKasBs) }}
    </template>
    <template #item.TotalTransfer="{ item }">
      <b>{{ angka(item.TotalTransfer) }}</b>
    </template>

    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">
          Rincian per bagian - {{ item.Nomor }} ({{ periodeTeks(item) }})
        </div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="100">Bagian</th>
              <th width="170">Periode Upah Borongan</th>
              <th width="110" class="tr">Jumlah</th>
              <th width="90" class="tr">Lain-lain</th>
              <th width="90" class="tr">Pot. Kantor</th>
              <th width="90" class="tr">BPJS</th>
              <th width="110" class="tr">Diterima</th>
              <th width="100" class="tr">Pembulatan</th>
              <th width="90" class="tr">Kas BS</th>
              <th width="110" class="tr">Ditransfer</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in detailMap[item.Nomor]" :key="r.Divisi">
              <td>{{ labelDivisi(r.Divisi) }}</td>
              <td>
                {{ r.NomorPeriode }}
                <div class="sub">
                  {{
                    periodeTeks({
                      TglAwal: r.PeriodeAwal,
                      TglAkhir: r.PeriodeAkhir,
                    })
                  }}
                </div>
              </td>
              <td class="tr">{{ angka(r.Jumlah) }}</td>
              <td class="tr">{{ angka(r.Lain) }}</td>
              <td class="tr">{{ angka(r.Kantor) }}</td>
              <td class="tr">{{ angka(r.Bpjs) }}</td>
              <td class="tr">{{ angka(r.Diterima) }}</td>
              <td class="tr">{{ angka(r.Pembulatan) }}</td>
              <td class="tr">{{ angka(r.KasBs) }}</td>
              <td class="tr">
                <b>{{ angka(r.Transfer) }}</b>
              </td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="10" class="text-center text-grey py-3 font-italic">
                Belum ada rincian.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #delete-warning>
      <div class="hapus-info">
        Hanya pengajuan berstatus DRAFT yang bisa dihapus, beserta rincian per
        bagiannya.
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
  font-size: 12px;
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
  font-size: 12px;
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
  max-width: 1100px;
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
.sub {
  font-size: 10px;
  color: #78909c;
}
.tr {
  text-align: right !important;
}
</style>
