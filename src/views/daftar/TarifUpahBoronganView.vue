<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { IconCoin, IconFileExport } from "@tabler/icons-vue";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";
import { formatTanggal, formatTanggalJam } from "@/utils/dateFormat";
import {
  getList,
  remove,
  pesanError,
  type TarifUpahRow,
} from "@/services/master/tarifUpahService";
import { muat } from "@/services/master/tarifUpahFormService";

const toast = useToast();
const router = useRouter();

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
} = useBrowse<TarifUpahRow>({
  menuId: "2002",
  fetchApi: () => getList(),
  immediate: true,
});

const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

const headers = [
  { title: "Divisi", key: "Divisi", width: "90px" },
  {
    title: "Berlaku Mulai",
    key: "BerlakuMulai",
    width: "110px",
    align: "center",
  },
  { title: "Status", key: "Status", width: "80px", align: "center" },
  { title: "Keterangan", key: "Keterangan", minWidth: "200px" },
  { title: "Target (m)", key: "TargetM", width: "100px", align: "end" },
  { title: "Lembur/Jam", key: "LemburPerJam", width: "100px", align: "end" },
  { title: "Uang Makan", key: "UangMakan", width: "100px", align: "end" },
  {
    title: "Min. Hadir Premi",
    key: "MinHadirPremi",
    width: "110px",
    align: "end",
  },
  {
    title: "Jml Plangkan",
    key: "JumlahPlangkan",
    width: "100px",
    align: "end",
  },
  { title: "Dibuat Oleh", key: "UserCreate", width: "100px" },
  { title: "Tgl Buat", key: "DateCreate", width: "140px" },
  { title: "Diubah Oleh", key: "UserModified", width: "100px" },
  { title: "Tgl Ubah", key: "DateModified", width: "140px" },
];

const fmt = (v: number | string | null, desimal = 0): string => {
  if (v === null || v === "") return "—";
  return Number(v).toLocaleString("id-ID", {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });
};

// ── Export ──
const kolomMaster: ExcelColumn[] = [
  { header: "Divisi", key: "Divisi", width: 12 },
  { header: "Berlaku Mulai", key: "BerlakuMulai", width: 16, align: "center" },
  { header: "Status", key: "Status", width: 10, align: "center" },
  { header: "Keterangan", key: "Keterangan", width: 36 },
  {
    header: "Target (m)",
    key: "TargetM",
    width: 14,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Lembur/Jam",
    key: "LemburPerJam",
    width: 14,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Uang Makan",
    key: "UangMakan",
    width: 14,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Min. Hadir Premi",
    key: "MinHadirPremi",
    width: 16,
    align: "right",
    numFmt: "#,##0",
  },
  {
    header: "Jml Plangkan",
    key: "JumlahPlangkan",
    width: 14,
    align: "right",
    numFmt: "#,##0",
  },
];

// Data yang sedang tampil (ikut pencarian dan filter kolom)
const dataTampil = (): TarifUpahRow[] =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const exportMaster = () =>
  exportToExcel("Tarif_Upah_Borongan", {
    columns: kolomMaster,
    getData: () =>
      dataTampil().map((r) => ({
        ...r,
        BerlakuMulai: formatTanggal(r.BerlakuMulai),
        TargetM: r.TargetM === null ? null : Number(r.TargetM),
        LemburPerJam: Number(r.LemburPerJam),
        UangMakan: Number(r.UangMakan),
      })),
  });

interface ExportDetailRow {
  Divisi: string;
  BerlakuMulai: string;
  Status: string;
  Bagian: string;
  Uraian: string;
  Nilai: number | null;
  Nilai2: number | null;
}

const kolomDetail: ExcelColumn[] = [
  { header: "Divisi", key: "Divisi", width: 12 },
  { header: "Berlaku Mulai", key: "BerlakuMulai", width: 16, align: "center" },
  { header: "Status", key: "Status", width: 10, align: "center" },
  { header: "Bagian", key: "Bagian", width: 16 },
  { header: "Uraian", key: "Uraian", width: 48 },
  {
    header: "Nilai",
    key: "Nilai",
    width: 14,
    align: "right",
    numFmt: "#,##0.00",
  },
  {
    header: "Subsidi",
    key: "Nilai2",
    width: 12,
    align: "right",
    numFmt: "0.00",
  },
];

const isExporting = ref(false);

// Isi tarif (parameter, plangkan, bonus, karyawan baru, premi) dari versi yang tampil
const exportDetail = async () => {
  if (!canExport.value) {
    toast.error("Akses ditolak: Anda tidak memiliki izin untuk export.");
    return;
  }
  const versi = dataTampil();
  if (versi.length === 0) {
    toast.warning("Tidak ada data untuk diexport.");
    return;
  }

  isExporting.value = true;
  try {
    const detail = await Promise.all(versi.map((v) => muat(v.Id)));
    const rows: ExportDetailRow[] = [];

    detail.forEach((d, i) => {
      const induk = {
        Divisi: d.Divisi,
        BerlakuMulai: formatTanggal(d.BerlakuMulai),
        Status: versi[i].Status,
      };
      const tambah = (
        bagian: string,
        uraian: string,
        nilai: number | null,
        nilai2: number | null = null,
      ) =>
        rows.push({
          ...induk,
          Bagian: bagian,
          Uraian: uraian,
          Nilai: nilai,
          Nilai2: nilai2,
        });

      tambah("Parameter", "Lembur per jam (Rp)", d.LemburPerJam);
      tambah(
        "Parameter",
        "Pengali lembur hari libur (x)",
        d.LemburPengaliLibur,
      );
      tambah("Parameter", "Uang makan (Rp/hari)", d.UangMakan);
      tambah(
        "Parameter",
        "Minimal jam lembur untuk uang makan (jam)",
        d.MinJamLemburMakan,
      );
      tambah("Parameter", "Minimal hadir untuk premi (hari)", d.MinHadirPremi);
      tambah("Parameter", "Target meter per periode (m)", d.TargetM);
      tambah("Parameter", "Faktor tarif order pendek (x)", d.FaktorPendek);
      tambah("Parameter", "Batas meter order pendek (m)", d.AmbangPendekM);
      tambah(
        "Parameter",
        "Pengali upah hari Minggu/libur (x)",
        d.PengaliPoolLibur,
      );
      d.Plangkan.forEach((p) =>
        tambah(
          "Plangkan",
          `Lebar ${p.Lebar.toFixed(2)} m, ${p.Jumlah} plangkan (Rp/m)`,
          p.Tarif,
        ),
      );
      d.Bonus.forEach((b) =>
        tambah(
          "Bonus",
          `Mulai ${b.DariM.toLocaleString("id-ID")} m (Rp/m)`,
          b.Tarif,
        ),
      );
      d.Status.forEach((s) =>
        tambah(
          "Karyawan Baru",
          `${s.Status} bulan ke-${s.Bulan} (tarif / subsidi)`,
          s.Tarif,
          s.Subsidi,
        ),
      );
      d.Premi.forEach((p) =>
        tambah("Premi", `Mulai tahun ke-${p.TahunMulai} (Rp/periode)`, p.Premi),
      );
    });

    await exportExcelSingle(
      "Export_Detail_Tarif_Upah_Borongan.xlsx",
      "Detail Tarif",
      kolomDetail,
      rows,
    );
    toast.success("Berhasil export detail Tarif Upah Borongan.");
  } catch (e: unknown) {
    console.error(e);
    toast.error(pesanError(e, "Gagal export detail Tarif Upah Borongan."));
  } finally {
    isExporting.value = false;
  }
};

// ── Aksi ──
const onAdd = () => {
  router.push({ name: "TarifUpahBoronganCreate" });
};

const onEdit = (item: TarifUpahRow) => {
  if (!item?.Id) return;
  router.push({ name: "TarifUpahBoronganEdit", params: { kode: item.Id } });
};

// Versi terakhir sebuah divisi tidak boleh dihapus: periode baru tidak punya tarif
const cegahHapus = (item: TarifUpahRow): boolean => {
  const jumlah = (items.value ?? []).filter(
    (r) => r.Divisi === item.Divisi,
  ).length;
  if (jumlah <= 1) {
    toast.warning(`Versi terakhir tarif ${item.Divisi} tidak boleh dihapus.`);
    return false;
  }
  return true;
};

const onDelete = async (item: TarifUpahRow) => {
  try {
    await remove(item.Id);
    toast.success(
      `Tarif ${item.Divisi} berlaku ${formatTanggal(item.BerlakuMulai)} berhasil dihapus.`,
    );
    fetchData();
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menghapus data."));
  }
};
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Tarif Upah Borongan"
    menu-id="2002"
    storage-id="tarif-upah-borongan"
    :icon="IconCoin"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :before-delete="cegahHapus"
    item-value="Id"
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @export="exportMaster"
  >
    <template #item.BerlakuMulai="{ item }">
      {{ formatTanggal(item.BerlakuMulai) }}
    </template>
    <template #item.Status="{ item }">
      <v-chip
        v-if="item.Status"
        size="x-small"
        color="success"
        variant="flat"
        >{{ item.Status }}</v-chip
      >
    </template>
    <template #item.TargetM="{ item }">{{ fmt(item.TargetM) }}</template>
    <template #item.LemburPerJam="{ item }">{{
      fmt(item.LemburPerJam)
    }}</template>
    <template #item.UangMakan="{ item }">{{ fmt(item.UangMakan) }}</template>
    <template #item.DateCreate="{ item }">{{
      formatTanggalJam(item.DateCreate)
    }}</template>
    <template #item.DateModified="{ item }">{{
      formatTanggalJam(item.DateModified)
    }}</template>

    <template #delete-warning>
      <div class="hapus-info">
        Bila versi ini sedang Berlaku, periode baru akan memakai versi
        sebelumnya.
      </div>
    </template>

    <template #extra-actions>
      <v-btn
        size="small"
        color="deep-purple-darken-1"
        :loading="isExporting"
        :disabled="isExporting"
        @click="exportDetail"
      >
        <template #prepend><IconFileExport :size="15" /></template>Export Detail
      </v-btn>
    </template>
  </BaseBrowse>
</template>

<style scoped>
.hapus-info {
  font-size: 11px;
  color: #c62828;
  margin-top: 6px;
}
</style>
