<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import UpahBoronganCetakModal from "@/components/UpahBoronganCetakModal.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { IconCash, IconFileExport } from "@tabler/icons-vue";
import * as upahService from "@/services/spanduk/upahBoronganService";
import type {
  UpahBoronganRow,
  UpahBoronganDetailRow,
  StatusPeriode,
} from "@/services/spanduk/upahBoronganService";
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

// --- DETAIL: dimuat sekali untuk seluruh rentang, dikelompokkan per nomor ---
const detailMap = ref<Record<string, UpahBoronganDetailRow[]>>({});
const expandedRows = ref<unknown[]>([]);

const muatData = async (): Promise<UpahBoronganRow[]> => {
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
      upahService.getBrowse(dtAwal, dtAkhir),
      upahService.getDetail(dtAwal, dtAkhir),
    ]);

    const peta: Record<string, UpahBoronganDetailRow[]> = {};
    for (const row of detail) {
      (peta[row.Nomor] ??= []).push(row);
    }
    detailMap.value = peta;
    expandedRows.value = [];
    return master;
  } catch (e) {
    toast.error(upahService.pesanError(e, "Gagal memuat data."));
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
} = useBrowse<UpahBoronganRow>({
  menuId: "2003",
  fetchApi: muatData,
  immediate: false, // dipanggil manual setelah mount
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Nomor", key: "Nomor", width: "150px" },
  { title: "Divisi", key: "Divisi", width: "80px" },
  { title: "Cabang", key: "Cabang", width: "70px" },
  { title: "Periode", key: "TglAwal", width: "190px" },
  { title: "Status", key: "Status", width: "190px", align: "center" },
  { title: "Hari Kerja", key: "HariKerja", width: "80px", align: "end" },
  { title: "Orang", key: "JmlOrang", width: "70px", align: "end" },
  { title: "LHK", key: "JmlLhk", width: "60px", align: "end" },
  { title: "Total Meter", key: "TotalMeter", width: "110px", align: "end" },
  { title: "Bruto", key: "TotalBruto", width: "120px", align: "end" },
  { title: "Potongan", key: "TotalPotongan", width: "110px", align: "end" },
  { title: "Netto", key: "TotalNetto", width: "120px", align: "end" },
  { title: "Keterangan", key: "Keterangan", minWidth: "160px" },
  { title: "User", key: "UserCreate", width: "90px" },
];

const WARNA_STATUS: Record<StatusPeriode, string> = {
  DRAFT: "grey-darken-1",
  POTONGAN: "blue-darken-1",
  FINAL: "green-darken-1",
};

const warnaStatus = (status: StatusPeriode): string => WARNA_STATUS[status];

const RP = "#,##0";
const METER = "#,##0.00";

const periodeTeks = (r: { TglAwal: string; TglAkhir: string }) =>
  `${formatTanggal(r.TglAwal)} s/d ${formatTanggal(r.TglAkhir)}`;

const kolomExportMaster: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Divisi", key: "Divisi", width: 10 },
  { header: "Cabang", key: "Cabang", width: 10 },
  { header: "Tgl Awal", key: "TglAwal", width: 14, align: "center" },
  { header: "Tgl Akhir", key: "TglAkhir", width: 14, align: "center" },
  { header: "Status", key: "Status", width: 12, align: "center" },
  { header: "Perlu Hitung Ulang", key: "HitungUlang", width: 18 },
  { header: "Hari Kerja", key: "HariKerja", width: 10, align: "right" },
  { header: "Orang", key: "JmlOrang", width: 10, align: "right", numFmt: RP },
  { header: "LHK", key: "JmlLhk", width: 10, align: "right", numFmt: RP },
  {
    header: "Total Meter",
    key: "TotalMeter",
    width: 14,
    align: "right",
    numFmt: METER,
  },
  { header: "Bruto", key: "TotalBruto", width: 16, align: "right", numFmt: RP },
  {
    header: "Potongan",
    key: "TotalPotongan",
    width: 16,
    align: "right",
    numFmt: RP,
  },
  { header: "Netto", key: "TotalNetto", width: 16, align: "right", numFmt: RP },
  { header: "Keterangan", key: "Keterangan", width: 30 },
  { header: "User", key: "UserCreate", width: 12 },
];

// Data master yang sedang tampil (ikut search + filter kolom BaseBrowse)
const dataTampil = (): UpahBoronganRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Upah_Borongan", {
    columns: kolomExportMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        TglAwal: formatTanggal(r.TglAwal),
        TglAkhir: formatTanggal(r.TglAkhir),
        HitungUlang: r.PerluHitungUlang ? "Ya" : "",
        TotalMeter: r.TotalMeter === null ? null : Number(r.TotalMeter),
      })),
  });

interface ExportDetailRow {
  Nomor: string;
  Divisi: string;
  Periode: string;
  Status: string;
  Nik: string;
  Nama: string;
  StatusKaryawan: string;
  HariHadir: number;
  UpahBorong: number;
  UpahSisa: number;
  UpahSubsidi: number;
  Bonus: number;
  LemburJamBiasa: number;
  LemburJamLibur: number;
  UpahLembur: number;
  UangMakan: number;
  Premi: number;
  TotalBruto: number;
  TotalPotongan: number;
  Netto: number;
  Catatan: string;
}

const kolomExportDetail: ExcelColumn[] = [
  { header: "Nomor", key: "Nomor", width: 20 },
  { header: "Divisi", key: "Divisi", width: 10 },
  { header: "Periode", key: "Periode", width: 26 },
  { header: "Status", key: "Status", width: 12, align: "center" },
  { header: "NIK", key: "Nik", width: 14 },
  { header: "Nama", key: "Nama", width: 28 },
  { header: "Status Karyawan", key: "StatusKaryawan", width: 16 },
  { header: "Hari Hadir", key: "HariHadir", width: 10, align: "right" },
  {
    header: "Upah Borong",
    key: "UpahBorong",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Sisa Upah",
    key: "UpahSisa",
    width: 12,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Subsidi",
    key: "UpahSubsidi",
    width: 12,
    align: "right",
    numFmt: RP,
  },
  { header: "Bonus", key: "Bonus", width: 12, align: "right", numFmt: RP },
  {
    header: "Lembur (jam)",
    key: "LemburJamBiasa",
    width: 12,
    align: "right",
  },
  {
    header: "Lembur Libur (jam)",
    key: "LemburJamLibur",
    width: 16,
    align: "right",
  },
  {
    header: "Upah Lembur",
    key: "UpahLembur",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  {
    header: "Uang Makan",
    key: "UangMakan",
    width: 12,
    align: "right",
    numFmt: RP,
  },
  { header: "Premi", key: "Premi", width: 12, align: "right", numFmt: RP },
  { header: "Bruto", key: "TotalBruto", width: 14, align: "right", numFmt: RP },
  {
    header: "Potongan",
    key: "TotalPotongan",
    width: 14,
    align: "right",
    numFmt: RP,
  },
  { header: "Netto", key: "Netto", width: 14, align: "right", numFmt: RP },
  { header: "Catatan", key: "Catatan", width: 36 },
];

// Hanya detail dari periode yang sedang tampil di grid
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
      // Data periode (header) hanya di baris pertama tiap periode
      const pertama = idx === 0;
      rows.push({
        Nomor: pertama ? item.Nomor : "",
        Divisi: pertama ? item.Divisi : "",
        Periode: pertama ? periodeTeks(item) : "",
        Status: pertama ? item.Status : "",
        Nik: r.Nik,
        Nama: r.Nama,
        StatusKaryawan: r.StatusKaryawan,
        HariHadir: Number(r.HariHadir) || 0,
        UpahBorong: Number(r.UpahBorong) || 0,
        UpahSisa: Number(r.UpahSisa) || 0,
        UpahSubsidi: Number(r.UpahSubsidi) || 0,
        Bonus: Number(r.Bonus) || 0,
        LemburJamBiasa: Number(r.LemburJamBiasa) || 0,
        LemburJamLibur: Number(r.LemburJamLibur) || 0,
        UpahLembur: Number(r.UpahLembur) || 0,
        UangMakan: Number(r.UangMakan) || 0,
        Premi: Number(r.Premi) || 0,
        TotalBruto: Number(r.TotalBruto) || 0,
        TotalPotongan: Number(r.TotalPotongan) || 0,
        Netto: Number(r.Netto) || 0,
        Catatan: r.Catatan ?? "",
      });
    });
  }

  if (rows.length === 0) {
    return toast.warning("Tidak ada detail pada data yang tampil.");
  }

  try {
    await exportExcelSingle(
      `Export_Detail_Upah_Borongan_${today}.xlsx`,
      "Detail Upah Borongan",
      kolomExportDetail,
      rows,
    );
    toast.success("Berhasil export detail Upah Borongan.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat mengekspor detail Upah Borongan.");
  }
};

onMounted(fetchData);
watch(() => filterState.value.dtAwal, fetchData);
watch(() => filterState.value.dtAkhir, fetchData);

const onAdd = () => {
  router.push({ name: "UpahBoronganCreate" });
};

// --- CETAK (laporan, rekap, slip) ---
const showCetak = ref(false);
const periodeCetak = ref<UpahBoronganRow | null>(null);

const onCetak = (item: UpahBoronganRow) => {
  periodeCetak.value = item;
  showCetak.value = true;
};

const onEdit = (item: UpahBoronganRow) => {
  if (!item?.Id) {
    return;
  }
  router.push({ name: "UpahBoronganEdit", params: { kode: String(item.Id) } });
};

// Hanya periode DRAFT yang bisa dihapus (server juga memeriksa)
const cegahHapus = (item: UpahBoronganRow): boolean => {
  if (item.Status !== "DRAFT") {
    toast.warning(
      `Periode ${item.Nomor} berstatus ${item.Status}, hanya DRAFT yang bisa dihapus.`,
    );
    return false;
  }
  return true;
};

const onDelete = async (item: UpahBoronganRow) => {
  try {
    await upahService.remove(item.Id);
    toast.success(`Periode ${item.Nomor} berhasil dihapus.`);
    fetchData();
  } catch (e) {
    toast.error(upahService.pesanError(e, "Gagal menghapus data."));
  }
};

const angka = (v: number | string | null | undefined, desimal = 0) =>
  v === null || v === undefined || v === ""
    ? "-"
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: desimal });
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Upah Borongan"
    menu-id="2003"
    storage-id="spanduk-upah-borongan"
    :icon="IconCash"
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
      <div class="status-wrap">
        <v-chip
          size="x-small"
          label
          variant="flat"
          :color="warnaStatus(item.Status)"
        >
          {{ item.Status }}
        </v-chip>
        <v-chip
          v-if="item.PerluHitungUlang"
          size="x-small"
          label
          variant="flat"
          color="red-darken-1"
        >
          Hitung ulang
        </v-chip>
      </div>
    </template>
    <template #item.TotalMeter="{ item }">
      {{ angka(item.TotalMeter, 2) }}
    </template>
    <template #item.TotalBruto="{ item }">
      {{ angka(item.TotalBruto) }}
    </template>
    <template #item.TotalPotongan="{ item }">
      {{ angka(item.TotalPotongan) }}
    </template>
    <template #item.TotalNetto="{ item }">
      {{ angka(item.TotalNetto) }}
    </template>

    <!-- Detail Expand: hasil per orang -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <div class="expand-title mb-2">
          Hasil per orang - {{ item.Nomor }} ({{ periodeTeks(item) }})
        </div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="110">NIK</th>
              <th>Nama</th>
              <th width="70">Status</th>
              <th width="50" class="tr">Hadir</th>
              <th width="100" class="tr">Upah Borong</th>
              <th width="80" class="tr">Sisa</th>
              <th width="90" class="tr">Bonus</th>
              <th width="90" class="tr">Lembur</th>
              <th width="90" class="tr">Uang Makan</th>
              <th width="90" class="tr">Premi</th>
              <th width="100" class="tr">Bruto</th>
              <th width="90" class="tr">Potongan</th>
              <th width="100" class="tr">Netto</th>
              <th>Catatan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in detailMap[item.Nomor]" :key="r.Nik">
              <td>{{ r.Nik }}</td>
              <td class="font-weight-bold">{{ r.Nama }}</td>
              <td>{{ r.StatusKaryawan }}</td>
              <td class="tr">{{ angka(r.HariHadir) }}</td>
              <td class="tr">{{ angka(r.UpahBorong) }}</td>
              <td class="tr">{{ angka(r.UpahSisa) }}</td>
              <td class="tr">{{ angka(r.Bonus) }}</td>
              <td class="tr">{{ angka(r.UpahLembur) }}</td>
              <td class="tr">{{ angka(r.UangMakan) }}</td>
              <td class="tr">{{ angka(r.Premi) }}</td>
              <td class="tr">{{ angka(r.TotalBruto) }}</td>
              <td class="tr">{{ angka(r.TotalPotongan) }}</td>
              <td class="tr font-weight-bold">{{ angka(r.Netto) }}</td>
              <td>{{ r.Catatan }}</td>
            </tr>
            <tr v-if="!detailMap[item.Nomor]?.length">
              <td colspan="14" class="text-center text-grey py-3 font-italic">
                Belum ada hasil per orang. Periode ini belum dihitung.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template #delete-warning>
      <div class="hapus-info">
        Periode DRAFT dihapus beserta hasil hitung per orang. LHK yang sudah
        ditarik bebas dipakai periode lain.
      </div>
    </template>

    <template #extra-actions>
      <v-btn size="small" color="deep-purple-darken-1" @click="exportDetail">
        <template #prepend><IconFileExport :size="15" /></template>Export Detail
      </v-btn>
    </template>
  </BaseBrowse>

  <UpahBoronganCetakModal
    v-model="showCetak"
    :id-periode="periodeCetak?.Id ?? 0"
    :nomor="periodeCetak?.Nomor ?? ''"
    :status="periodeCetak?.Status ?? ''"
    :divisi="periodeCetak?.Divisi"
  />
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

.status-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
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
