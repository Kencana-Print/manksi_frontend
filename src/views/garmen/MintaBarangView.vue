<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { mintaBarangService } from "@/services/garmen/mintaBarangService";
import { useAuthStore } from "@/stores/authStore";
import api from "@/services/api";
import {
  IconPackage,
  IconFileDescription,
  IconPrinter,
  IconCircleX,
  IconFileSpreadsheet,
  IconCheck,
  IconPhoto,
} from "@tabler/icons-vue";
import { formatTanggal } from "@/utils/dateFormat";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";

const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const getLocalDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const activeRealisasi = ref<Record<string, string>>({});
const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

// Ambil data yang SEDANG tertampil di grid (setelah search box +
// filter kolom BaseBrowse aktif), fallback ke items mentah kalau
// ref belum siap. Dipakai supaya export (baik ringkas maupun detail)
// konsisten dengan apa yang user lihat setelah difilter, bukan
// selalu seluruh hasil fetch API.
const getExportSource = () =>
  baseBrowseRef.value?.getFilteredItems() ?? items.value ?? [];

const selectRealisasi = (itemNomor: string, relNomor: string) => {
  activeRealisasi.value[itemNomor] = relNomor;
};

const filterState = ref({
  startDate: getLocalDate(),
  endDate: getLocalDate(),
  cabang: "ALL",
  jenis: "ACCESORIES",
});

const cabangOptions = ref<string[]>(["ALL"]);
const jenisSlugMap: Record<string, string> = {
  ACCESORIES: "ACCESORIES",
  OBAT: "OBAT",
  SPAREPART: "SPAREPART",
  "ATK/RTK": "ATK-RTK",
  ASET: "ASET",
};
const jenisOptions = ["ACCESORIES", "OBAT", "SPAREPART", "ATK/RTK", "ASET"];

onMounted(async () => {
  // 1. Set default Jenis berdasarkan Bagian User
  const bagian = (authStore.user?.bagian || "").toUpperCase();
  if (bagian === "GA") {
    filterState.value.jenis = "ATK/RTK";
  } else if (bagian === "TEKNISI" || bagian === "IT") {
    filterState.value.jenis = "SPAREPART";
  } else {
    filterState.value.jenis = "ACCESORIES";
  }

  // 2. Fetch Cabang Options
  try {
    const res = await api.get("/lookups/cabang-pabrik");
    cabangOptions.value = ["ALL", ...res.data.data.map((b: any) => b.Kode)];
  } catch {
    /* silent */
  }

  // 3. Default cabang dari user — kecuali HO tetap ALL
  const userCabang = (authStore.user?.cabang || "").toUpperCase();
  if (userCabang && userCabang !== "HO-" && userCabang !== "HO") {
    // Pastikan cabang user ada di list options
    if (cabangOptions.value.includes(userCabang)) {
      filterState.value.cabang = userCabang;
    }
  }
  // HO → tetap "ALL" (sudah default dari filterState)
});

const {
  items,
  isLoading,
  selected,
  fetchData,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  exportToExcel,
} = useBrowse({
  menuId: "60",
  fetchApi: async () => {
    const res = await mintaBarangService.getBrowse(
      filterState.value.startDate,
      filterState.value.endDate,
      filterState.value.cabang,
      filterState.value.jenis,
    );
    return res.data.data;
  },
  deleteApi: async (nomor: string) => {
    await mintaBarangService.deleteData(nomor);
  },
});

const baseHeaders = [
  { title: "Nomor", key: "Nomor", width: "135px" },
  { title: "Jenis", key: "Jenis", width: "100px" },
  { title: "Tanggal", key: "Tanggal", width: "90px" },
  { title: "Jam", key: "Jam", width: "75px" },
  { title: "Status", key: "Tahap", width: "100px" },
  { title: "Cab", key: "Cab", width: "60px" },
  { title: "Gdg Peminta", key: "GdgPeminta", width: "120px" },
  { title: "Divisi", key: "Divisi", width: "90px" },
  { title: "SPK", key: "SPK", width: "140px" },
  { title: "Nama SPK", key: "NamaSpk", minWidth: "160px" },
  { title: "Jml SPK", key: "JmlSpk", width: "80px", align: "end" },
  { title: "Keterangan", key: "Keterangan", minWidth: "130px" },
  { title: "Alasan Close", key: "AlasanClose", minWidth: "120px" },
  { title: "Permintaan Pembelian", key: "PermintaanBeli", minWidth: "150px" },
  { title: "Approve", key: "Approve", width: "80px", align: "center" },
  { title: "User", key: "Usr", width: "80px" },
  { title: "Bagian", key: "Bagian", width: "100px" },
];

// Kolom Gudang Tujuan hanya relevan untuk permintaan ATK/RTK
const headers = computed(() => {
  const list = [...baseHeaders];
  if (filterState.value.jenis === "ATK/RTK") {
    const idx = list.findIndex((h) => h.key === "GdgPeminta");
    list.splice(idx >= 0 ? idx + 1 : list.length, 0, {
      title: "Gudang Tujuan",
      key: "GdgTujuan",
      width: "150px",
    });
  }
  return list;
});

// Warna teks baris mengikuti tahap: OPEN merah, tahap berjalan biru.
const TAHAP_BERJALAN = ["PROSES", "SEBAGIAN", "PR", "PC", "PO", "BPB"];
const handleRowProps = (data: any) => {
  const item = data.item?.raw || data.item;
  if (item.Tahap === "OPEN")
    return { style: "color:#d32f2f!important;font-weight:600" };
  if (TAHAP_BERJALAN.includes(item.Tahap))
    return { style: "color:#1976d2!important;font-weight:600" };
  return {};
};

const TAHAP_KELAS: Record<string, string> = {
  OPEN: "tahap-open",
  PROSES: "tahap-sebagian",
  SEBAGIAN: "tahap-sebagian",
  PR: "tahap-pr",
  PC: "tahap-pc",
  PO: "tahap-po",
  BPB: "tahap-bpb",
  CLOSE: "tahap-close",
  DICLOSE: "tahap-diclose",
};
const getTahapClass = (t: string) => TAHAP_KELAS[t] ?? "tahap-diclose";
const legendTahap = [
  "OPEN",
  "SEBAGIAN",
  "PR",
  "PC",
  "PO",
  "BPB",
  "CLOSE",
  "DICLOSE",
];

const getNomorClass = (item: any) => {
  if (item.Ngedit === "WAIT") return "badge-wait";
  if (item.Ngedit === "TOLAK") return "badge-tolak";
  if (item.Ngedit === "ACC") return "badge-acc";
  return "";
};
const getApvClass = (val: string) => (val === "N" ? "apv-n" : "");

const expandedRows = ref<any[]>([]);

// ── Aksi: Tambah, Ubah, Hapus ──
const onAdd = async () => {
  try {
    if (filterState.value.jenis === "ACCESORIES") {
      const res = await mintaBarangService.checkInsert();
      if (res.data.isBlocked) {
        return toast.warning(
          "Permintaan Anda ada yang belum di approve > 1 hari.\nSilahkan di approve dulu supaya bisa membuat permintaan baru.",
        );
      }
    }
    const slug =
      jenisSlugMap[filterState.value.jenis] || filterState.value.jenis;
    router.push(`/garmen/barang/permintaan/form/baru/${slug}`);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memverifikasi akses.");
  }
};

// Cabang yang boleh mengubah permintaan milik cabang lain
const CABANG_UBAH_LINTAS = ["P04"];

const onEdit = (item: any) => {
  const myCab = (authStore.userCabang || "").toUpperCase();
  if (
    item.Cab !== myCab &&
    myCab !== "ALL" &&
    !myCab.startsWith("HO") &&
    !CABANG_UBAH_LINTAS.includes(myCab)
  ) {
    return toast.error(
      `Bukan cabang anda. (Data: ${item.Cab}, Anda: ${myCab})`,
    );
  }
  router.push(
    `/garmen/barang/permintaan/form/${encodeURIComponent(item.Nomor)}`,
  );
};

const onDelete = async (item: any) => {
  // 1. Validasi
  const myCab = (authStore.userCabang || "").toUpperCase();
  if (item.Cab !== myCab && myCab !== "ALL" && !myCab.startsWith("HO")) {
    return toast.error("Bukan cabang anda.");
  }
  if (item.Status !== "OPEN") {
    return toast.error(`Sudah ${item.Status}. Tidak bisa dihapus.`);
  }

  // 2. Eksekusi Hapus ke Backend
  try {
    await mintaBarangService.deleteData(item.Nomor);
    toast.success("Data berhasil dihapus.");
    fetchData(); // Refresh tabel agar data yang dihapus hilang
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menghapus data.");
  }
};

// ── Aksi: Close Transaksi ──
const closeDialog = ref(false);
const closeForm = ref({ nomor: "", alasan: "" });

const openCloseDialog = () => {
  if (!selected.value.length)
    return toast.warning("Pilih data terlebih dahulu.");
  const item = selected.value[0];

  const myCab = (authStore.userCabang || "").toUpperCase();
  const isGudang = authStore.user?.bagian?.toUpperCase().includes("GUDANG");

  if (
    item.Cab !== myCab &&
    myCab !== "ALL" &&
    !myCab.startsWith("HO") &&
    !isGudang
  ) {
    return toast.error("Bukan cabang anda.");
  }

  if (item.Status === "CLOSE" || item.Status === "DICLOSE") {
    return toast.warning(`Data sudah ${item.Status}.`);
  }

  closeForm.value = { nomor: item.Nomor, alasan: "" };
  closeDialog.value = true;
};

const submitClose = async () => {
  if (!closeForm.value.alasan)
    return toast.warning("Alasan close harus diisi.");
  try {
    await mintaBarangService.setClose(closeForm.value.nomor, {
      alasan: closeForm.value.alasan,
    });
    toast.success("Berhasil diclose");
    closeDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Gagal melakukan close transaksi.",
    );
  }
};

// ── Aksi: Pengajuan Perubahan (PIN 5) ──
const actionDialog = ref(false);
const actionForm = ref({ status: "AJUKAN", alasan: "", urut: 1 });

const onAjukanPerubahan = () => {
  if (!selected.value.length)
    return toast.warning("Pilih data terlebih dahulu.");
  const item = selected.value[0];

  if (item.Status !== "OPEN" && item.Ngedit !== "WAIT") {
    actionForm.value = { status: "AJUKAN", alasan: "", urut: 1 };
    actionDialog.value = true;
  } else {
    toast.info("Tidak perlu pengajuan perubahan data.");
  }
};

const submitAjukan = async () => {
  if (!actionForm.value.alasan) return toast.warning("Alasan harus diisi.");
  const item = selected.value[0];

  try {
    await mintaBarangService.ajukanPerubahan(item.Nomor, {
      alasan: actionForm.value.alasan,
      tgl: item.Tanggal,
      spk: item.SPK,
      urut: actionForm.value.urut,
    });
    toast.success("Berhasil diajukan. Menunggu ACC.");
    actionDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal Pengajuan.");
  }
};

const onPrint = () => {
  if (!selected.value.length) return;
  const nomor = selected.value[0].Nomor;
  window.open(
    `/garmen/barang/permintaan/print/${encodeURIComponent(nomor)}`,
    "_blank",
  );
};

// --- LIHAT GAMBAR (read-only) ---
interface GambarItem {
  Kode: string;
  Nama: string;
}

const gambarDialog = ref(false);
const gambarNomor = ref("");
const gambarItems = ref<GambarItem[]>([]);
const gambarFailed = ref<Record<string, boolean>>({});
const gambarCacheBust = ref(Date.now());
const gambarZoom = ref("");
const zoomDialog = ref(false);

const gambarUrl = (nomor: string, kode: string): string =>
  `/images/permintaan-barang/${encodeURIComponent(nomor)}_${encodeURIComponent(kode)}.jpg?t=${gambarCacheBust.value}`;

const gambarAdaTampil = computed(() =>
  gambarItems.value.some((d) => !gambarFailed.value[d.Kode]),
);

const onLihatGambar = (): void => {
  if (!selected.value.length) return;
  const item = selected.value[0];
  gambarNomor.value = item.Nomor;
  gambarItems.value = item.details || [];
  gambarFailed.value = {};
  gambarCacheBust.value = Date.now();
  gambarDialog.value = true;
};

// Barang yang tidak punya file gambar (404) disembunyikan
const onGambarItemError = (kode: string): void => {
  gambarFailed.value[kode] = true;
};

const openZoom = (kode: string): void => {
  gambarZoom.value = gambarUrl(gambarNomor.value, kode);
  zoomDialog.value = true;
};

// --- Aksi: Approve Realisasi (F7 di Delphi) ---
const onApproveRealisasi = async (
  itemNomor: string,
  relNomor: string,
  itemCab: string,
) => {
  const myCab = (authStore.userCabang || "").toUpperCase();

  if (itemCab !== myCab && myCab !== "ALL" && !myCab.startsWith("HO")) {
    return toast.error(`Bukan cabang anda. (Data: ${itemCab}, Anda: ${myCab})`);
  }

  try {
    await mintaBarangService.approveRealisasi(relNomor);
    toast.success("Realisasi berhasil diapprove.");
    fetchData(); // Refresh data untuk melihat perubahan status dan nomor APVS (jika sparepart)
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal approve realisasi.");
  }
};

const onExport = async () => {
  const source = getExportSource();
  if (!source.length) return toast.warning("Tidak ada data untuk diekspor.");

  const columns: ExcelColumn[] = [
    { header: "Nomor", key: "Nomor", width: 16 },
    { header: "Jenis", key: "Jenis", width: 14 },
    { header: "Tanggal", key: "Tanggal", width: 12, align: "center" },
    { header: "Jam", key: "Jam", width: 10 },
    { header: "Cab", key: "Cab", width: 8, align: "center" },
    { header: "Gdg Peminta", key: "GdgPeminta", width: 16 },
    ...(filterState.value.jenis === "ATK/RTK"
      ? [{ header: "Gudang Tujuan", key: "GdgTujuan", width: 22 }]
      : []),
    { header: "Divisi", key: "Divisi", width: 12 },
    { header: "SPK", key: "SPK", width: 16 },
    { header: "Nama SPK", key: "NamaSpk", width: 26 },
    {
      header: "Jml SPK",
      key: "JmlSpk",
      width: 12,
      align: "right",
      numFmt: "#,##0",
    },
    { header: "Keterangan", key: "Keterangan", width: 20 },
    { header: "Status", key: "Tahap", width: 12, align: "center" },
    { header: "Alasan Close", key: "AlasanClose", width: 20 },
    { header: "User", key: "Usr", width: 12 },
    { header: "Bagian", key: "Bagian", width: 14 },
  ];

  await exportExcelSingle(
    `Permintaan_Barang_Garmen_${filterState.value.startDate}_${filterState.value.endDate}.xlsx`,
    "Permintaan Barang Garmen",
    columns,
    source,
    `Permintaan Barang Garmen Periode ${filterState.value.startDate} s/d ${filterState.value.endDate}`,
  );
};

// --- Aksi: Export Detail ---
const isExportingDetail = ref(false);
const onExportDetail = async () => {
  const source = getExportSource();
  if (!source || source.length === 0) {
    return toast.warning("Tidak ada data untuk diexport.");
  }
  isExportingDetail.value = true;
  try {
    const combinedRows: any[] = [];
    source.forEach((master: any) => {
      if (master.details && master.details.length > 0) {
        const masterCells = {
          Nomor: master.Nomor,
          Tanggal: formatTanggal(master.Tanggal),
          Jenis: master.Jenis,
          Cabang: master.Cab,
          GdgPeminta: master.GdgPeminta,
          GdgTujuan: master.GdgTujuan || "",
          SPK: master.SPK,
          NamaSpk: master.NamaSpk,
          Tahap: master.Tahap,
        };
        const blankMaster = {
          Nomor: "",
          Tanggal: "",
          Jenis: "",
          Cabang: "",
          GdgPeminta: "",
          GdgTujuan: "",
          SPK: "",
          NamaSpk: "",
          Tahap: "",
        };
        master.details.forEach((dtl: any, idx: number) => {
          combinedRows.push({
            ...(idx === 0 ? masterCells : blankMaster),
            Kode: dtl.Kode,
            Nama: dtl.Nama,
            Satuan: dtl.Satuan,
            Minta: Number(dtl.Jumlah) || 0,
            Realisasi: Number(dtl.Realisasi) || 0,
            Keterangan: dtl.Keterangan || "",
          });
        });
      }
    });
    if (combinedRows.length === 0) {
      toast.warning("Tidak ada rincian barang untuk diexport.");
      return;
    }
    const columns: ExcelColumn[] = [
      { header: "Nomor Permintaan", key: "Nomor", width: 18 },
      { header: "Tanggal", key: "Tanggal", width: 12, align: "center" },
      { header: "Jenis", key: "Jenis", width: 12 },
      { header: "Cab", key: "Cabang", width: 8, align: "center" },
      { header: "Gudang Peminta", key: "GdgPeminta", width: 16 },
      ...(filterState.value.jenis === "ATK/RTK"
        ? [{ header: "Gudang Tujuan", key: "GdgTujuan", width: 22 }]
        : []),
      { header: "SPK", key: "SPK", width: 16 },
      { header: "Nama SPK", key: "NamaSpk", width: 28 },
      { header: "Status", key: "Tahap", width: 12, align: "center" },
      { header: "Kode Barang", key: "Kode", width: 14 },
      { header: "Nama Barang", key: "Nama", width: 26 },
      { header: "Satuan", key: "Satuan", width: 10, align: "center" },
      {
        header: "Jml Diminta",
        key: "Minta",
        width: 12,
        align: "right",
        numFmt: "#,##0.00",
      },
      {
        header: "Jml Direalisasi",
        key: "Realisasi",
        width: 12,
        align: "right",
        numFmt: "#,##0.00",
      },
      { header: "Keterangan", key: "Keterangan", width: 20 },
    ];
    await exportExcelSingle(
      `Detail_Minta_Barang_${filterState.value.startDate}_sd_${filterState.value.endDate}.xlsx`,
      "Detail Permintaan",
      columns,
      combinedRows,
      `Rincian Permintaan Barang Garmen | Periode: ${formatTanggal(filterState.value.startDate)} s.d ${formatTanggal(filterState.value.endDate)}`,
    );
    toast.success("Berhasil export detail data.");
  } catch (error) {
    console.error(error);
    toast.error("Gagal melakukan export Excel.");
  } finally {
    isExportingDetail.value = false;
  }
};

const num = (val: number) => new Intl.NumberFormat("id-ID").format(val || 0);
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Permintaan Barang Garmen"
    menu-id="60"
    :icon="IconPackage"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    item-value="Nomor"
    show-expand
    v-model:expanded="expandedRows"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :row-props-fn="handleRowProps"
    @refresh="fetchData"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @export="onExport"
  >
    <!-- ── Filter bar ── -->
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-label">Periode</span>
        <input
          type="date"
          v-model="filterState.startDate"
          class="date-inp"
          @change="fetchData"
        />
        <span class="filter-sep">s/d</span>
        <input
          type="date"
          v-model="filterState.endDate"
          class="date-inp"
          @change="fetchData"
        />
      </div>

      <div class="filter-divider" />

      <div class="filter-group">
        <span class="filter-label">Cabang</span>
        <select
          v-model="filterState.cabang"
          class="date-inp"
          style="width: 80px"
          @change="fetchData"
        >
          <option v-for="cab in cabangOptions" :key="cab" :value="cab">
            {{ cab }}
          </option>
        </select>
      </div>

      <div class="filter-divider" />

      <div class="filter-group">
        <span class="filter-label">Jenis</span>
        <div class="radio-wrap">
          <label v-for="jns in jenisOptions" :key="jns" class="radio-label">
            <input
              type="radio"
              v-model="filterState.jenis"
              :value="jns"
              @change="fetchData"
            />
            {{ jns === "ATK/RTK" ? "ATK" : jns === "ACCESORIES" ? "ACC" : jns }}
          </label>
        </div>
      </div>

      <div class="filter-divider" />

      <!-- Legend -->
      <div class="legend-group">
        <span class="filter-label" style="color: #888">Status:</span>
        <span
          v-for="t in legendTahap"
          :key="t"
          class="tahap-chip"
          :class="getTahapClass(t)"
          >{{ t }}</span
        >
        <div class="legend-item">
          <div class="ldot" style="background: #fdd835"></div>
          <span>Blm Approve</span>
        </div>
        <div class="filter-divider" style="margin: 0 6px" />
        <span class="filter-label" style="color: #888">Ngedit:</span>
        <span class="badge-wait">Nunggu Acc</span>
        <span class="badge-acc">Sudah Acc</span>
        <span class="badge-tolak">Tolak</span>
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        v-if="canEdit"
        size="small"
        color="orange-darken-3"
        :disabled="selected.length === 0"
        @click="onAjukanPerubahan"
      >
        <template #prepend
          ><IconFileDescription :size="15" :stroke-width="1.7"
        /></template>
        Pengajuan
      </v-btn>

      <v-btn
        size="small"
        color="grey-darken-3"
        class="ml-2"
        :disabled="selected.length === 0"
        @click="onPrint"
      >
        <template #prepend
          ><IconPrinter :size="15" :stroke-width="1.7"
        /></template>
        Cetak
      </v-btn>

      <v-btn
        size="small"
        color="indigo-darken-1"
        class="ml-2"
        :disabled="selected.length === 0"
        @click="onLihatGambar"
      >
        <template #prepend
          ><IconPhoto :size="15" :stroke-width="1.7"
        /></template>
        Lihat Gambar
      </v-btn>

      <v-btn
        v-if="canEdit"
        size="small"
        color="red-darken-3"
        class="ml-2"
        :disabled="selected.length === 0"
        @click="openCloseDialog"
      >
        <template #prepend
          ><IconCircleX :size="15" :stroke-width="1.7"
        /></template>
        Close Transaksi
      </v-btn>

      <v-btn
        size="small"
        color="green-darken-3"
        variant="outlined"
        class="ml-2"
        :loading="isExportingDetail"
        @click="onExportDetail"
      >
        <template #prepend>
          <IconFileSpreadsheet :size="15" :stroke-width="1.7" />
        </template>
        Export Detail
      </v-btn>
    </template>

    <!-- ── Kolom custom ── -->
    <template #item.Tahap="{ item }">
      <span class="tahap-chip" :class="getTahapClass(item.Tahap)">{{
        item.Tahap
      }}</span>
    </template>
    <template #item.Tanggal="{ item }">
      {{ formatTanggal(item.Tanggal) }}
    </template>
    <template #item.Nomor="{ item }">
      <span :class="getNomorClass(item)">{{ item.Nomor }}</span>
    </template>
    <template #item.JmlSpk="{ item }">{{ num(item.JmlSpk) }}</template>
    <template #item.Approve="{ item }">
      <span :class="getApvClass(item.Approve)">{{ item.Approve }}</span>
    </template>
    <template #item.GdgTujuan="{ item }">
      {{ item.GdgTujuan || "-" }}
    </template>

    <!-- ── Detail Expand (Langsung dirender dari data Master) ── -->
    <template #detail="{ item }">
      <div class="det-wrap d-flex gap-3">
        <!-- Tabel 1: Detail Barang -->
        <div class="det-card" style="flex: 1.2">
          <div class="det-head" style="background: #1565c0">Detail Barang</div>
          <div class="dt-scroll">
            <table class="dt">
              <thead>
                <tr>
                  <th style="width: 28px">No</th>
                  <th style="width: 100px; text-align: left">Kode</th>
                  <th style="text-align: left">Nama Barang</th>
                  <th style="width: 60px">Satuan</th>
                  <th style="width: 80px; text-align: right">Jumlah</th>
                  <th style="width: 80px; text-align: right">Realisasi</th>
                  <th style="text-align: left">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(dtl, i) in item.details" :key="i">
                  <td class="tc">{{ Number(i) + 1 }}</td>
                  <td style="font-weight: 600; color: #1565c0">
                    {{ dtl.Kode }}
                  </td>
                  <td>{{ dtl.Nama }}</td>
                  <td class="tc">{{ dtl.Satuan }}</td>
                  <td class="tr" style="font-weight: 700; background: #fffde7">
                    {{ num(dtl.Jumlah) }}
                  </td>
                  <td class="tr" style="font-weight: 700; color: #2e7d32">
                    {{ num(dtl.Realisasi) }}
                  </td>
                  <td>{{ dtl.Keterangan }}</td>
                </tr>
                <tr v-if="!item.details?.length">
                  <td colspan="7" class="empty-td">
                    Tidak ada rincian barang.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Tabel 2 & 3: Realisasi + Detail Realisasi -->
        <div class="det-row" style="flex: 1.8">
          <!-- Tabel 2: Realisasi -->
          <div class="det-card" style="flex: 1.2">
            <div class="det-head" style="background: #00796b">
              Realisasi
              <span
                style="
                  font-weight: 400;
                  font-size: 10px;
                  margin-left: 8px;
                  opacity: 0.85;
                "
              >
                (Klik baris untuk melihat rincian)
              </span>
            </div>
            <div class="dt-scroll">
              <table class="dt">
                <thead>
                  <tr>
                    <th style="width: 28px">No</th>
                    <th style="width: 140px; text-align: left">
                      No. Realisasi
                    </th>
                    <th style="width: 95px">Tgl Realisasi</th>
                    <!-- Lebarkan kolom Waktu Approve agar tombol muat -->
                    <th style="width: 160px">Waktu Approve</th>
                    <th style="width: 75px; text-align: right">Jumlah</th>
                    <th style="text-align: left">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(rel, i) in item.realisasi"
                    :key="i"
                    class="rel-row"
                    :class="{
                      'rel-active':
                        activeRealisasi[item.Nomor] === rel.NoRealisasi,
                    }"
                    @click="selectRealisasi(item.Nomor, rel.NoRealisasi)"
                  >
                    <td class="tc">{{ Number(i) + 1 }}</td>
                    <td style="font-weight: 700; color: #00796b">
                      {{ rel.NoRealisasi }}
                    </td>
                    <td class="tc">{{ formatTanggal(rel.TglRealisasi) }}</td>

                    <!-- BAGIAN INI YANG DIUBAH -->
                    <td class="tc">
                      <span v-if="rel.Approve">{{ rel.Approve }}</span>
                      <!-- Tambahkan tombol ACC di sini -->
                      <v-btn
                        v-else
                        size="x-small"
                        color="primary"
                        variant="flat"
                        class="px-2 text-none"
                        @click.stop="
                          onApproveRealisasi(
                            item.Nomor,
                            rel.NoRealisasi,
                            item.Cab,
                          )
                        "
                      >
                        <IconCheck :size="14" :stroke-width="2" class="mr-1" />
                        ACC
                      </v-btn>
                    </td>
                    <!-- AKHIR BAGIAN YANG DIUBAH -->

                    <td class="tr" style="font-weight: 700">
                      {{ num(rel.Jumlah) }}
                    </td>
                    <td>{{ rel.Keterangan }}</td>
                  </tr>
                  <tr v-if="!item.realisasi?.length">
                    <td colspan="6" class="empty-td">Belum ada realisasi.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Tabel 3: Detail Realisasi -->
          <div class="det-card" style="flex: 0.8">
            <div class="det-head" style="background: #455a64">
              Rincian Item
              <span
                v-if="activeRealisasi[item.Nomor]"
                style="
                  font-weight: 400;
                  font-size: 10px;
                  margin-left: 6px;
                  opacity: 0.85;
                "
              >
                : {{ activeRealisasi[item.Nomor] }}
              </span>
            </div>
            <div class="dt-scroll">
              <table class="dt">
                <thead>
                  <tr>
                    <th style="width: 28px">No</th>
                    <th style="width: 80px; text-align: left">Kode</th>
                    <th style="text-align: left">Nama Barang</th>
                    <th style="width: 55px">Satuan</th>
                    <th style="width: 75px; text-align: right">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  <template v-if="activeRealisasi[item.Nomor]">
                    <tr
                      v-for="(dtl, j) in (item.realisasiDtl || []).filter(
                        (x: any) =>
                          x.NomorRealisasi === activeRealisasi[item.Nomor],
                      )"
                      :key="j"
                    >
                      <td class="tc">{{ Number(j) + 1 }}</td>
                      <td style="font-weight: 600; color: #1565c0">
                        {{ dtl.Kode }}
                      </td>
                      <td>{{ dtl.Nama }}</td>
                      <td class="tc">{{ dtl.Satuan }}</td>
                      <td
                        class="tr"
                        style="font-weight: 700; background: #fffde7"
                      >
                        {{ num(dtl.Jumlah) }}
                      </td>
                    </tr>
                  </template>
                  <tr v-else>
                    <td colspan="5" class="empty-td">
                      Pilih data realisasi di sebelah kiri.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <!-- /.det-row -->
      </div>
    </template>
  </BaseBrowse>

  <!-- Dialog Close Transaksi -->
  <v-dialog v-model="closeDialog" max-width="400px" persistent>
    <div class="close-dlg">
      <div class="close-dlg-header">
        <IconCircleX :size="14" color="white" class="mr-2" />
        Close Transaksi
        <button class="dlg-x" @click="closeDialog = false">✕</button>
      </div>
      <div class="close-dlg-body">
        <div class="f-lbl-sm mb-1">Alasan Close:</div>
        <textarea
          v-model="closeForm.alasan"
          class="close-area"
          rows="3"
          placeholder="Masukkan alasan manual close..."
        ></textarea>
      </div>
      <div class="close-dlg-footer">
        <button class="dlg-btn save" @click="submitClose">Simpan Close</button>
        <button class="dlg-btn cancel" @click="closeDialog = false">
          Batal
        </button>
      </div>
    </div>
  </v-dialog>

  <!-- Dialog Pengajuan Perubahan -->
  <v-dialog v-model="actionDialog" max-width="400px" persistent>
    <div class="close-dlg">
      <div class="close-dlg-header" style="background: #1565c0">
        <IconFileDescription :size="14" color="white" class="mr-2" />
        Pengajuan Perubahan
        <button class="dlg-x" @click="actionDialog = false">✕</button>
      </div>
      <div class="close-dlg-body">
        <div class="f-lbl-sm mb-1">Alasan Pengajuan:</div>
        <textarea
          v-model="actionForm.alasan"
          class="close-area"
          rows="3"
          placeholder="Masukkan alasan pengajuan edit..."
        ></textarea>
      </div>
      <div class="close-dlg-footer">
        <button
          class="dlg-btn text-white"
          style="background: #1565c0"
          @click="submitAjukan"
        >
          Kirim Pengajuan
        </button>
        <button class="dlg-btn cancel" @click="actionDialog = false">
          Batal
        </button>
      </div>
    </div>
  </v-dialog>

  <!-- Dialog Lihat Gambar -->
  <v-dialog v-model="gambarDialog" max-width="760px">
    <div class="close-dlg">
      <div class="close-dlg-header gbr-head">
        <IconPhoto :size="14" color="white" class="mr-2" />
        Gambar Barang - {{ gambarNomor }}
        <button class="dlg-x" @click="gambarDialog = false">✕</button>
      </div>
      <div class="close-dlg-body gbr-body">
        <div v-if="!gambarAdaTampil" class="gbr-kosong">
          Tidak ada gambar pada permintaan ini.
        </div>
        <div class="gbr-grid">
          <div
            v-for="d in gambarItems"
            v-show="!gambarFailed[d.Kode]"
            :key="d.Kode"
            class="gbr-card"
            @click="openZoom(d.Kode)"
          >
            <img
              :src="gambarUrl(gambarNomor, d.Kode)"
              :alt="d.Nama"
              loading="lazy"
              @error="onGambarItemError(d.Kode)"
            />
            <div class="gbr-cap">
              <b>{{ d.Kode }}</b
              ><br />{{ d.Nama }}
            </div>
          </div>
        </div>
      </div>
      <div class="close-dlg-footer">
        <button class="dlg-btn cancel" @click="gambarDialog = false">
          Tutup
        </button>
      </div>
    </div>
  </v-dialog>

  <!-- Zoom gambar -->
  <v-dialog v-model="zoomDialog" max-width="900px">
    <img :src="gambarZoom" class="gbr-zoom" @click="zoomDialog = false" />
  </v-dialog>
</template>

<style scoped>
/* Gunakan style filter yang sama persis dengan MintaBahanView.vue Anda */
.filter-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.filter-label {
  font-size: 11px;
  font-weight: 700;
  color: #555;
  white-space: nowrap;
}
.filter-sep {
  font-size: 11px;
  color: #888;
}
.filter-divider {
  width: 1px;
  height: 22px;
  background: #d0d0d0;
  margin: 0 10px;
  flex-shrink: 0;
}
.date-inp {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  outline: none;
  color: #212121;
}
.date-inp:focus {
  border-color: #1976d2;
}
.ml-3 {
  margin-left: 12px;
}

.legend-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
}
.ldot {
  width: 11px;
  height: 11px;
  border-radius: 2px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
}

.badge-wait {
  background: #1565c0;
  color: white;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 700;
}
.badge-acc {
  background: #2e7d32;
  color: white;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 700;
}
.badge-tolak {
  background: #c62828;
  color: white;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 700;
}
.apv-n {
  background: #fdd835;
  color: #333;
  border-radius: 3px;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 700;
  display: inline-block;
}

/* ── Detail Wrapper ── */
.det-wrap {
  padding: 6px 8px 8px 48px;
  background: #f5f6f8;
}
.det-card {
  border: 1px solid #d0d0d0;
  border-radius: 4px;
  overflow: hidden;
  background: white;
}
.det-head {
  color: white;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 4px 9px;
  flex-shrink: 0;
}
.dt-scroll {
  overflow-y: auto;
  max-height: 140px;
}
.gap-3 {
  gap: 12px;
}

/* ── Detail Table ── */
.dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.dt thead tr {
  background-color: inherit;
}
.dt th {
  padding: 4px 7px;
  font-size: 10px;
  font-weight: 700;
  color: white;
  text-align: center;
  border: 1px solid rgba(0, 0, 0, 0.15);
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 2;
}
.dt td {
  border-bottom: 1px solid #eeeeee;
  padding: 3px 6px;
  vertical-align: middle;
}
.dt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
.rel-row:hover td {
  background: #e0f2f1 !important;
}
.tc {
  text-align: center;
}
.tr {
  text-align: right;
}
.empty-td {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 12px !important;
}

/* ── Dialogs ── */
.close-dlg {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  font-family: "Segoe UI", sans-serif;
  font-size: 12px;
}
.close-dlg-header {
  display: flex;
  align-items: center;
  background: #c62828;
  color: white;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
  gap: 4px;
}
.dlg-x {
  margin-left: auto;
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.8);
  font-size: 15px;
  cursor: pointer;
}
.dlg-x:hover {
  color: white;
}
.close-dlg-body {
  padding: 14px;
}
.f-lbl-sm {
  font-size: 11px;
  font-weight: 600;
  color: #424242;
}
.close-area {
  width: 100%;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 6px 8px;
  font-size: 11px;
  outline: none;
  resize: none;
  box-sizing: border-box;
}
.close-area:focus {
  border-color: #1565c0;
}
.close-dlg-footer {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid #e0e0e0;
  background: #fafafa;
}
.dlg-btn {
  height: 28px;
  padding: 0 14px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.dlg-btn.save {
  background: #c62828;
  color: white;
}
.dlg-btn.save:hover {
  background: #b71c1c;
}
.dlg-btn.cancel {
  background: #e0e0e0;
  color: #424242;
  margin-left: auto;
}
.dlg-btn.cancel:hover {
  background: #d0d0d0;
}

.radio-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: white;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 8px;
  height: 28px;
}
.radio-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #424242;
  cursor: pointer;
  white-space: nowrap;
}
.radio-label input[type="radio"] {
  accent-color: #1565c0;
  cursor: pointer;
  width: 13px;
  height: 13px;
  margin: 0;
}
.gbr-head {
  background: #3949ab;
}
.gbr-body {
  max-height: 70vh;
  overflow: auto;
}
.gbr-kosong {
  text-align: center;
  color: #9e9e9e;
  padding: 24px 0;
  font-size: 11px;
}
.gbr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 10px;
}
.gbr-card {
  border: 1px solid #d0d0d0;
  border-radius: 4px;
  overflow: hidden;
  cursor: zoom-in;
  background: #fafafa;
}
.gbr-card img {
  width: 100%;
  height: 140px;
  object-fit: contain;
  background: white;
  display: block;
}
.gbr-cap {
  padding: 4px 6px;
  font-size: 10px;
  line-height: 1.3;
  border-top: 1px solid #eee;
}
.gbr-zoom {
  width: 100%;
  max-height: 90vh;
  object-fit: contain;
  background: white;
  cursor: zoom-out;
}
.tahap-chip {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
}
.tahap-open {
  background: #ffebee;
  color: #c62828;
}
.tahap-sebagian {
  background: #fff3e0;
  color: #e65100;
}
.tahap-pr {
  background: #e3f2fd;
  color: #1565c0;
}
.tahap-pc {
  background: #ede7f6;
  color: #4527a0;
}
.tahap-po {
  background: #e1f5fe;
  color: #0277bd;
}
.tahap-bpb {
  background: #e0f2f1;
  color: #00695c;
}
.tahap-close {
  background: #e8f5e9;
  color: #2e7d32;
}
.tahap-diclose {
  background: #eceff1;
  color: #546e7a;
}
</style>
