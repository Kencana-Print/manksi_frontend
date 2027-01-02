<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useToast } from "vue-toastification";
import { IconCalendarStats } from "@tabler/icons-vue";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
  LaporanKolom,
  LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import { useBrowse } from "@/composables/useBrowse";
import {
  monitoringPenggajianService,
  type DivisiPenggajian,
  type MonitoringPenggajianRow,
  type PeriodeMinggu,
} from "@/services/laporan/spanduk/monitoringPenggajianService";
import { formatTanggal } from "@/utils/dateFormat";

const toast = useToast();

interface FilterState {
  dtAwal: string;
  dtAkhir: string;
}

// Satu baris tabel = satu minggu, diratakan dari data bersarang API
interface BarisTabel {
  Minggu: string;
  Sampai: string;
  Status: string;
  Belum: string;
  Cetak_Periode: string;
  Cetak_Status: string;
  Cetak_Netto: number;
  Jahit_Periode: string;
  Jahit_Status: string;
  Jahit_Netto: number;
  Lipat_Periode: string;
  Lipat_Status: string;
  Lipat_Netto: number;
  Quiring_Periode: string;
  Quiring_Status: string;
  Quiring_Netto: number;
  Netto_Final: number;
  Ins_Status: string;
  Ins_Dok: string;
  Ins_Terima: number;
  Peng_Status: string;
  Peng_Nomor: string;
  Peng_Transfer: number;
  Peng_Selisih: number;
}

const pad = (n: number): string => String(n).padStart(2, "0");
const ymd = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filter = ref<FilterState>({
  dtAwal: ymd(new Date(sekarang.getTime() - 56 * 86400000)),
  dtAkhir: ymd(sekarang),
});
const tabel = ref<LaporanTableApi<BarisTabel> | null>(null);

// Parameter yang dipakai saat data diambil (bukan nilai input yang sedang diubah)
const periodeTampil = ref({
  awal: filter.value.dtAwal,
  akhir: filter.value.dtAkhir,
});

const ddmm = (tgl: string): string => `${tgl.slice(8, 10)}/${tgl.slice(5, 7)}`;

const teksPeriode = (p: PeriodeMinggu | null): string =>
  p ? `${ddmm(p.TglAwal)} - ${ddmm(p.TglAkhir)}` : "-";

const statusPeriode = (p: PeriodeMinggu | null): string => (p ? p.Status : "-");

const DIVISI: DivisiPenggajian[] = ["CETAK", "JAHIT", "LIPAT", "QUIRING"];

const ratakan = (r: MonitoringPenggajianRow): BarisTabel => {
  const d = r.Divisi;
  const peng = r.Pengajuan;
  return {
    Minggu: r.Minggu,
    Sampai: r.MingguAkhir,
    Status: r.Selesai ? "SELESAI" : "BERJALAN",
    Belum: r.Kurang.join("; "),
    Cetak_Periode: teksPeriode(d.CETAK),
    Cetak_Status: statusPeriode(d.CETAK),
    Cetak_Netto: d.CETAK?.Netto ?? 0,
    Jahit_Periode: teksPeriode(d.JAHIT),
    Jahit_Status: statusPeriode(d.JAHIT),
    Jahit_Netto: d.JAHIT?.Netto ?? 0,
    Lipat_Periode: teksPeriode(d.LIPAT),
    Lipat_Status: statusPeriode(d.LIPAT),
    Lipat_Netto: d.LIPAT?.Netto ?? 0,
    Quiring_Periode: teksPeriode(d.QUIRING),
    Quiring_Status: statusPeriode(d.QUIRING),
    Quiring_Netto: d.QUIRING?.Netto ?? 0,
    Netto_Final: r.NettoFinal,
    Ins_Status:
      r.Insentif.Jumlah === 0
        ? "-"
        : r.Insentif.Final === r.Insentif.Jumlah
          ? "FINAL"
          : "BELUM FINAL",
    Ins_Dok:
      r.Insentif.Jumlah === 0
        ? "-"
        : `${r.Insentif.Final}/${r.Insentif.Jumlah}`,
    Ins_Terima: r.Insentif.Terima,
    Peng_Status: peng ? peng.Status : "-",
    Peng_Nomor: peng ? peng.Nomor : "-",
    Peng_Transfer: peng ? peng.Transfer : 0,
    Peng_Selisih: peng?.Selisih ?? 0,
  };
};

const { items, isLoading, canExport, fetchData } = useBrowse<BarisTabel>({
  menuId: "2006",
  fetchApi: async () => {
    const res = await monitoringPenggajianService.getBrowse({
      tglAwal: periodeTampil.value.awal,
      tglAkhir: periodeTampil.value.akhir,
    });
    return (res.data?.data ?? []).map(ratakan);
  },
  immediate: false,
});

const itemsTampil = computed<BarisTabel[]>(() => items.value ?? []);

const muatData = async () => {
  const f = filter.value;
  if (!f.dtAwal || !f.dtAkhir) {
    toast.warning("Periode wajib diisi.");
    return;
  }
  if (f.dtAwal > f.dtAkhir) {
    toast.warning("Tanggal awal tidak boleh melebihi tanggal akhir.");
    return;
  }
  periodeTampil.value = { awal: f.dtAwal, akhir: f.dtAkhir };
  await fetchData();
};

const WARNA_STATUS: Record<string, string> = {
  FINAL: "#2e7d32",
  DIKIRIM: "#2e7d32",
  SELESAI: "#2e7d32",
  DISETUJUI: "#1565c0",
  MENUNGGU: "#e65100",
  POTONGAN: "#e65100",
  DRAFT: "#e65100",
  "BELUM FINAL": "#e65100",
  BERJALAN: "#e65100",
  BATAL: "#c62828",
  "-": "#9e9e9e",
};

const kolomDivisi = (kode: DivisiPenggajian, judul: string): LaporanKolom[] => {
  const awal = kode.charAt(0) + kode.slice(1).toLowerCase();
  return [
    {
      key: `${awal}_Periode`,
      title: "Periode",
      group: judul,
      width: 100,
      align: "center",
      excelWidth: 14,
    },
    {
      key: `${awal}_Status`,
      title: "Status",
      group: judul,
      width: 85,
      align: "center",
      warna: WARNA_STATUS,
      excelWidth: 12,
    },
    {
      key: `${awal}_Netto`,
      title: "Netto",
      group: judul,
      width: 100,
      tipe: "number",
      total: true,
      align: "right",
      excelWidth: 14,
    },
  ];
};

const columns: LaporanKolom[] = [
  {
    key: "Minggu",
    title: "Minggu (Senin)",
    width: 100,
    tipe: "date",
    sticky: "left",
    excelWidth: 14,
  },
  { key: "Sampai", title: "s.d (Minggu)", width: 100, tipe: "date" },
  {
    key: "Status",
    title: "Status",
    width: 90,
    align: "center",
    warna: WARNA_STATUS,
    excelWidth: 12,
  },
  ...DIVISI.flatMap((k) =>
    kolomDivisi(
      k,
      k === "QUIRING" ? "Cuiring" : k.charAt(0) + k.slice(1).toLowerCase(),
    ),
  ),
  {
    key: "Netto_Final",
    title: "Netto FINAL (4 bagian)",
    width: 130,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 18,
  },
  {
    key: "Ins_Status",
    title: "Status",
    group: "Insentif SPV",
    width: 95,
    align: "center",
    warna: WARNA_STATUS,
    excelWidth: 12,
  },
  {
    key: "Ins_Dok",
    title: "FINAL/Dok",
    group: "Insentif SPV",
    width: 75,
    align: "center",
    excelWidth: 10,
  },
  {
    key: "Ins_Terima",
    title: "Diterima",
    group: "Insentif SPV",
    width: 100,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 14,
  },
  {
    key: "Peng_Status",
    title: "Status",
    group: "Pengajuan Gaji",
    width: 95,
    align: "center",
    warna: WARNA_STATUS,
    excelWidth: 12,
  },
  {
    key: "Peng_Nomor",
    title: "Nomor",
    group: "Pengajuan Gaji",
    width: 120,
    excelWidth: 16,
  },
  {
    key: "Peng_Transfer",
    title: "Ditransfer",
    group: "Pengajuan Gaji",
    width: 110,
    tipe: "number",
    total: true,
    align: "right",
    excelWidth: 14,
  },
  {
    key: "Peng_Selisih",
    title: "Selisih vs Netto",
    group: "Pengajuan Gaji",
    width: 110,
    tipe: "number",
    align: "right",
    negativeRed: true,
    warnaPositif: { latar: "#ffebee", teks: "#c62828" },
    excelWidth: 14,
  },
  { key: "Belum", title: "Yang Belum Selesai", width: 420, excelWidth: 70 },
];

const onExport = () => {
  const p = periodeTampil.value;
  tabel.value?.exportToExcel({
    fileName: `Monitoring_Penggajian_Mingguan_${p.awal}_${p.akhir}`,
    sheetName: "monitoringpenggajian",
    judul: "MONITORING PENGGAJIAN MINGGUAN P02",
    periode: `Periode tanggal akhir dokumen: ${formatTanggal(p.awal)} s.d ${formatTanggal(p.akhir)}`,
  });
};

onMounted(() => muatData());
</script>

<template>
  <LaporanTable
    ref="tabel"
    v-model:filter-state="filter"
    title="Monitoring Penggajian Mingguan"
    menu-id="2006"
    storage-id="spanduk-monitoring-penggajian"
    :icon="IconCalendarStats"
    :columns="columns"
    :items="itemsTampil"
    row-key="Minggu"
    satuan="minggu"
    search-placeholder="Cari minggu / nomor pengajuan..."
    :is-loading="isLoading"
    :can-export="canExport"
    @refresh="muatData"
    @export="onExport"
  >
    <template #filter-left>
      <span class="mp-lbl">Tgl. akhir dokumen</span>
      <input v-model="filter.dtAwal" type="date" class="mp-inp" />
      <span class="mp-lbl">s.d</span>
      <input v-model="filter.dtAkhir" type="date" class="mp-inp" />
    </template>
  </LaporanTable>
</template>

<style scoped>
.mp-lbl {
  font-size: 11px;
  font-weight: 500;
}
.mp-inp {
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  outline: none;
}
.mp-inp:focus {
  border-color: rgb(var(--v-theme-primary));
}
</style>
