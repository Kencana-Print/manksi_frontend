<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { useAuthStore } from "@/stores/authStore";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { stbjService as svc } from "@/services/garmen/stbjService";
import { exportExcel, exportExcelSingle } from "@/utils/excelExport";
import {
  IconClipboardCheck,
  IconSearch,
  IconRefresh,
  IconCalendar,
  IconFileExport,
  IconPrinter,
  IconSettings,
} from "@tabler/icons-vue";
import GudangJadiSearchModal from "@/components/lookups/GudangJadiSearchModal.vue";
import { formatTanggalSingkat } from "@/utils/dateFormat";

const MENU_ID = "105";
const router = useRouter();
const route = useRoute();
const toast = useToast();
const auth = useAuthStore();
const userCab = computed(() => auth.user?.cabang || "");

// ── Helpers ────────────────────────────────────────────────
const todayLocal = () => {
  const d = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }),
  );
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const firstOfMonth = () => {
  const d = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }),
  );
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const num = (v: any, d = 0) =>
  Number(v || 0).toLocaleString("id-ID", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

// ── Filter ─────────────────────────────────────────────────
const tglAwal = ref(firstOfMonth());
const tglAkhir = ref(todayLocal());
const inpAwal = ref<HTMLInputElement | null>(null);
const inpAkhir = ref<HTMLInputElement | null>(null);
const bukaPicker = (el: HTMLInputElement | null) => el?.showPicker();
interface GudangTetap {
  kode: string;
  nama: string;
}
const GUDANG_DEFAULT: GudangTetap = {
  kode: "GJ001",
  nama: "GUDANG BARANG JADI JERON",
};
// Default gudang = gudang jadi hasil login (sesuai cabang + divisi);
// fallback ke GUDANG_DEFAULT bila belum terisi
const gudangDefaultLogin = (): GudangTetap =>
  auth.gudangJadi.kode
    ? { kode: auth.gudangJadi.kode, nama: auth.gudangJadi.nama }
    : GUDANG_DEFAULT;
const gudangTetap = computed(
  () => route.meta.gudangTetap as GudangTetap | undefined,
);
const modeSpanduk = computed(() => !!gudangTetap.value);
const filterGudang = ref((gudangTetap.value ?? gudangDefaultLogin()).kode);
const filterGudangNama = ref((gudangTetap.value ?? gudangDefaultLogin()).nama);
const KODE_GUDANG_SPANDUK = "WH002";
// Tampilan (judul, kolom Size): menu Spanduk ATAU gudang WH002 dipilih
const tampilSpanduk = computed(
  () => modeSpanduk.value || filterGudang.value === KODE_GUDANG_SPANDUK,
);
const showGudangModal = ref(false);

const selectGudang = (item: any) => {
  filterGudang.value = item.Kode;
  filterGudangNama.value = item.Nama;
};

// ── Browse ─────────────────────────────────────────────────
const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  fetchData,
  clearSelection,
} = useBrowse<any>({
  menuId: MENU_ID,
  immediate: true,
  fetchApi: async () => {
    const res = await svc.getBrowse(
      tglAwal.value,
      tglAkhir.value,
      filterGudang.value,
    );
    return res.data.data ?? [];
  },
});

watch([tglAwal, tglAkhir, filterGudang], () => fetchData());

const selectedItem = computed(() => selected.value?.[0] ?? null);

// ── Expand row ─────────────────────────────────────────────
const detailCache = ref<Record<string, any[]>>({});
const loadingDetail = ref<Set<string>>(new Set());
const expandedNomors = ref<string[]>([]);
const expandedItems = ref<any[]>([]);

const NAMA_ROUTE_BROWSE = ["StbjBrowse", "SpandukStbjBrowse"];
watch(
  () => route.name,
  (nama) => {
    if (!NAMA_ROUTE_BROWSE.includes(String(nama))) return;
    const g = gudangTetap.value ?? gudangDefaultLogin();
    filterGudang.value = g.kode;
    filterGudangNama.value = g.nama;
    detailCache.value = {};
    expandedItems.value = [];
    clearSelection();
  },
);

const onExpandChange = async (newExpanded: any[]) => {
  expandedItems.value = newExpanded;

  const newNomors = newExpanded.map((i: any) => (i.raw || i).Nomor);
  for (const nomor of newNomors) {
    if (!detailCache.value[nomor] && !loadingDetail.value.has(nomor)) {
      loadingDetail.value = new Set([...loadingDetail.value, nomor]);
      try {
        const res = await svc.getDetailByNomor(nomor);
        detailCache.value[nomor] = res.data.data ?? [];
      } catch {
        detailCache.value[nomor] = [];
      } finally {
        loadingDetail.value.delete(nomor);
        loadingDetail.value = new Set(loadingDetail.value);
      }
    }
  }
};

const onDeleteSelected = async () => {
  if (!selectedItem.value) return;
  try {
    await svc.deleteData(selectedItem.value.Nomor);
    toast.success("Data berhasil dihapus.");
    clearSelection();
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menghapus.");
  }
};

// ── Warna Ngedit ───────────────────────────────────────────
// Sesuai Delphi: WAIT=biru, ACC=hijau, TOLAK=merah di kolom Nomor
const ngeditClass = (row: any) => {
  if (row.Ngedit === "WAIT") return "bg-wait";
  if (row.Ngedit === "ACC") return "bg-acc";
  if (row.Ngedit === "TOLAK") return "bg-tolak";
  return "";
};

// ── Actions ────────────────────────────────────────────────
const goNew = () => {
  if (modeSpanduk.value) {
    router.push({ name: "SpandukStbjCreate" });
    return;
  }
  router.push({
    name: "StbjFormCreate",
    params: {
      gudang: filterGudang.value,
      gudangNama: filterGudangNama.value,
    },
  });
};

const goEdit = () => {
  if (!selectedItem.value) return;
  const dasar = modeSpanduk.value
    ? "/spanduk/stbj/edit"
    : "/garmen/bahan-jadi/stbj/edit";
  router.push(`${dasar}/${encodeURIComponent(selectedItem.value.Nomor)}`);
};

const showCetakDialog = ref(false);
const cetakTargetNomor = ref("");

const onCetak = () => {
  if (!selectedItem.value) return;
  cetakTargetNomor.value = selectedItem.value.Nomor;
  showCetakDialog.value = true;
};

const doCetakBrowse = (mode: string) => {
  showCetakDialog.value = false;
  const url = router.resolve({
    name: "StbjPrint",
    query: { nomor: cetakTargetNomor.value, mode },
  }).href;
  window.open(url, "_blank");
};

interface StbjExportHeader {
  Nomor: string;
  Tanggal: string;
  Dari: string | null;
  Usr: string | null;
}
interface StbjExportDetail {
  Nomor: string;
  Spk_Nomor: string | null;
  Nama: string | null;
  Panjang: number | string | null;
  Lebar: number | string | null;
  Jumlah: number | string | null;
  Koli: number | string | null;
  Keterangan: string | null;
}
interface BarisExportStbj {
  _awal: boolean;
  Nomor: string;
  Tanggal: string;
  GudangAsal: string;
  Spk_Nomor: string;
  Nama: string;
  Panjang: number | null;
  Lebar: number | null;
  Jumlah: number;
  Koli: number;
  Usr: string;
  Keterangan: string;
}

// P/L harus berupa angka supaya bisa dikalikan di Excel; 0/kosong = sel kosong
const angkaAtauNull = (
  v: number | string | null | undefined,
): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// ── Export ─────────────────────────────────────────────────
const onExport = async () => {
  try {
    const res = await svc.getExportData(
      tglAwal.value,
      tglAkhir.value,
      filterGudang.value,
    );
    await exportExcelSingle(
      `STBJ_${tglAwal.value}_${tglAkhir.value}.xlsx`,
      "STBJ",
      [
        { header: "Nomor", key: "Nomor", width: 20 },
        { header: "Tanggal", key: "Tanggal", width: 12 },
        { header: "Keterangan", key: "Keterangan", width: 30 },
        { header: "Kode Gudang", key: "GudangKode", width: 12 },
        { header: "Gudang", key: "Gudang", width: 25 },
        { header: "Dari", key: "Dari", width: 25 },
        { header: "No. Terima", key: "NomorTerima", width: 18 },
        { header: "Tgl Terima", key: "TglTerima", width: 12 },
        { header: "User", key: "Usr", width: 10 },
      ],
      res.data.data ?? [],
      "Surat Terima Barang Jadi",
    );
  } catch {
    toast.error("Gagal export.");
  }
};

// Export Detail Spanduk: header + detail digabung, data header hanya di baris
// pertama tiap nomor STBJ.
const onExportDetailSpanduk = async () => {
  try {
    const [resHdr, resDtl] = await Promise.all([
      svc.getExportData(tglAwal.value, tglAkhir.value, filterGudang.value),
      svc.getExportDetail(tglAwal.value, tglAkhir.value, filterGudang.value),
    ]);
    const hdrRows: StbjExportHeader[] = resHdr.data.data ?? [];
    const dtlRows: StbjExportDetail[] = resDtl.data.data ?? [];

    const headerPerNomor = new Map<string, StbjExportHeader>(
      hdrRows.map((h) => [h.Nomor, h]),
    );
    const detailPerNomor = new Map<string, StbjExportDetail[]>();
    for (const d of dtlRows) {
      const daftar = detailPerNomor.get(d.Nomor) ?? [];
      daftar.push(d);
      detailPerNomor.set(d.Nomor, daftar);
    }

    // Urutan mengikuti header; nomor yang hanya ada di detail ditaruh di akhir
    // supaya tidak ada baris yang hilang diam-diam.
    const urutan = [
      ...hdrRows.map((h) => h.Nomor),
      ...[...detailPerNomor.keys()].filter((n) => !headerPerNomor.has(n)),
    ];

    const rows: BarisExportStbj[] = urutan.flatMap((nomor) => {
      const h = headerPerNomor.get(nomor);
      const daftar = detailPerNomor.get(nomor) ?? [];
      const dataHeader = {
        Nomor: nomor,
        Tanggal: h?.Tanggal ? formatTanggalSingkat(h.Tanggal) : "",
        GudangAsal: h?.Dari ?? "",
        Usr: h?.Usr ?? "",
      };
      const kosongHeader = { Nomor: "", Tanggal: "", GudangAsal: "", Usr: "" };

      if (daftar.length === 0) {
        return [
          {
            _awal: true,
            ...dataHeader,
            Spk_Nomor: "",
            Nama: "",
            Panjang: null,
            Lebar: null,
            Jumlah: 0,
            Koli: 0,
            Keterangan: "",
          },
        ];
      }
      return daftar.map((d, i) => ({
        _awal: i === 0,
        ...(i === 0 ? dataHeader : kosongHeader),
        Spk_Nomor: d.Spk_Nomor ?? "",
        Nama: d.Nama ?? "",
        Panjang: angkaAtauNull(d.Panjang),
        Lebar: angkaAtauNull(d.Lebar),
        Jumlah: Number(d.Jumlah) || 0,
        Koli: Number(d.Koli) || 0,
        Keterangan: d.Keterangan ?? "",
      }));
    });

    const KUNCI_HEADER = ["Nomor", "Tanggal", "GudangAsal", "Usr"];

    await exportExcel(`STBJ_Detail_${tglAwal.value}_${tglAkhir.value}.xlsx`, [
      {
        sheetName: "STBJ Detail",
        title: "Detail Surat Terima Barang Jadi",
        columns: [
          { header: "Nomor", key: "Nomor", width: 20 },
          { header: "Tanggal", key: "Tanggal", width: 12 },
          { header: "Gudang Asal", key: "GudangAsal", width: 22 },
          { header: "SPK", key: "Spk_Nomor", width: 20 },
          { header: "Nama", key: "Nama", width: 34 },
          {
            header: "P",
            key: "Panjang",
            width: 9,
            numFmt: "#,##0.00",
            align: "right",
          },
          {
            header: "L",
            key: "Lebar",
            width: 9,
            numFmt: "#,##0.00",
            align: "right",
          },
          {
            header: "Jumlah",
            key: "Jumlah",
            width: 12,
            numFmt: "#,##0",
            align: "right",
          },
          {
            header: "Koli",
            key: "Koli",
            width: 10,
            numFmt: "#,##0",
            align: "right",
          },
          { header: "User", key: "Usr", width: 10 },
          { header: "Keterangan", key: "Keterangan", width: 30 },
        ],
        rows,
        cellStyleFn: (row: BarisExportStbj, key: string) =>
          row._awal && KUNCI_HEADER.includes(key) ? { bold: true } : null,
      },
    ]);
  } catch {
    toast.error("Gagal export detail.");
  }
};

const onExportDetail = async () => {
  if (tampilSpanduk.value) {
    await onExportDetailSpanduk();
    return;
  }
  try {
    const res = await svc.getExportDetail(
      tglAwal.value,
      tglAkhir.value,
      filterGudang.value,
    );
    await exportExcelSingle(
      `STBJ_Detail_${tglAwal.value}_${tglAkhir.value}.xlsx`,
      "STBJ Detail",
      [
        { header: "Nomor", key: "Nomor", width: 20 },
        { header: "SPK", key: "Spk_Nomor", width: 20 },
        { header: "Nama", key: "Nama", width: 30 },
        { header: "Ukuran", key: "Ukuran", width: 20 },
        { header: "Size", key: "Size", width: 10 },
        {
          header: "Jumlah",
          key: "Jumlah",
          width: 12,
          numFmt: "#,##0",
          align: "right",
        },
        {
          header: "Koli",
          key: "Koli",
          width: 10,
          numFmt: "#,##0",
          align: "right",
        },
        { header: "Keterangan", key: "Keterangan", width: 25 },
      ],
      res.data.data ?? [],
      "Detail Surat Terima Barang Jadi",
    );
  } catch {
    toast.error("Gagal export detail.");
  }
};

// ── Pengajuan Ubah ─────────────────────────────────────────
const showPengajuanDialog = ref(false);
const pengajuanAlasan = ref("");
const isPengajuanLoading = ref(false);

const openPengajuan = () => {
  if (!selectedItem.value) return;
  pengajuanAlasan.value = "";
  showPengajuanDialog.value = true;
};

const submitPengajuan = async () => {
  if (!pengajuanAlasan.value.trim()) {
    toast.warning("Alasan harus diisi.");
    return;
  }
  isPengajuanLoading.value = true;
  try {
    await svc.pengajuanUbah(selectedItem.value!.Nomor, pengajuanAlasan.value);
    toast.success("Pengajuan berhasil. Menunggu ACC.");
    showPengajuanDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal pengajuan.");
  } finally {
    isPengajuanLoading.value = false;
  }
};

// ── Headers ────────────────────────────────────────────────
const headers = [
  { title: "Nomor", key: "Nomor", width: "150px" },
  { title: "Tanggal", key: "Tanggal", width: "95px" },
  { title: "Keterangan", key: "Keterangan", minWidth: "200px" },
  { title: "Kode Gdg", key: "GudangKode", width: "80px" },
  { title: "Gudang", key: "Gudang", width: "200px" },
  { title: "Dari", key: "Dari", width: "160px" },
  { title: "No. Terima", key: "NomorTerima", width: "150px" },
  { title: "Tgl Terima", key: "TglTerima", width: "95px" },
  { title: "Koli QR", key: "KoliQr", width: "70px", align: "end" },
  { title: "User", key: "Usr", width: "70px" },
];

// Spanduk: tanpa No./Tgl Terima (hanya berlaku untuk Kaosan) dan Keterangan di paling kanan
const KUNCI_TERIMA = ["NomorTerima", "TglTerima"];
const headersAktif = computed(() => {
  if (!tampilSpanduk.value) return headers;
  const dasar = headers.filter((h) => !KUNCI_TERIMA.includes(h.key));
  return [
    ...dasar.filter((h) => h.key !== "Keterangan"),
    ...dasar.filter((h) => h.key === "Keterangan"),
  ];
});

// Summary
const totalRows = computed(() => items.value?.length ?? 0);
</script>

<template>
  <BaseBrowse
    :title="
      tampilSpanduk
        ? 'Surat Terima Barang Jadi (Spanduk)'
        : 'Surat Terima Barang Jadi'
    "
    menu-id="105"
    :icon="IconClipboardCheck"
    :is-loading="isLoading"
    :headers="headersAktif"
    :items="items ?? []"
    item-value="Nomor"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport && !tampilSpanduk"
    :selected="selected"
    :show-expand="true"
    :loading-details="loadingDetail"
    search-placeholder="Cari nomor, gudang, keterangan..."
    @update:selected="selected = $event"
    @add="goNew"
    @edit="goEdit"
    @delete="onDeleteSelected"
    @refresh="fetchData"
    :expanded="expandedItems"
    @update:expanded="onExpandChange"
  >
    <!-- Filter -->
    <template #filter-left>
      <label class="flbl">Tanggal</label>
      <div
        class="date-box"
        role="button"
        tabindex="0"
        @click="bukaPicker(inpAwal)"
        @keydown.enter.prevent="bukaPicker(inpAwal)"
      >
        <span>{{ formatTanggalSingkat(tglAwal) }}</span>
        <IconCalendar :size="14" :stroke-width="1.7" />
        <input
          ref="inpAwal"
          type="date"
          v-model="tglAwal"
          class="date-native"
          tabindex="-1"
        />
      </div>
      <span class="flbl">s.d.</span>
      <div
        class="date-box"
        role="button"
        tabindex="0"
        @click="bukaPicker(inpAkhir)"
        @keydown.enter.prevent="bukaPicker(inpAkhir)"
      >
        <span>{{ formatTanggalSingkat(tglAkhir) }}</span>
        <IconCalendar :size="14" :stroke-width="1.7" />
        <input
          ref="inpAkhir"
          type="date"
          v-model="tglAkhir"
          class="date-native"
          tabindex="-1"
        />
      </div>

      <label class="flbl" style="margin-left: 8px">Gudang</label>
      <div class="ig">
        <input
          :value="filterGudang"
          readonly
          class="finp ro"
          style="width: 70px; flex-shrink: 0"
        />
        <input
          :value="filterGudangNama"
          readonly
          class="finp ro"
          style="width: 160px; min-width: 0"
        />
        <button
          v-if="!modeSpanduk"
          class="ibtn"
          @click="showGudangModal = true"
        >
          <IconSearch :size="11" color="#1565c0" />
        </button>
      </div>
    </template>

    <template #filter-right>
      <div class="legend-wrap">
        <span class="leg leg-wait">Nunggu Acc</span>
        <span class="leg leg-acc">Sudah Acc</span>
        <span class="leg leg-tolak">Tolak</span>
      </div>
    </template>

    <!-- Extra buttons -->
    <template #extra-actions>
      <v-btn
        v-if="!tampilSpanduk"
        size="small"
        color="green"
        :disabled="!canExport"
        @click="onExport"
      >
        Export
      </v-btn>
      <v-btn
        size="small"
        color="teal"
        :disabled="!canExport"
        @click="onExportDetail"
      >
        <IconFileExport :size="16" :stroke-width="1.7" class="mr-1" />
        Export Detail
      </v-btn>
      <v-btn
        size="small"
        color="orange"
        :disabled="!selectedItem"
        @click="onCetak"
      >
        <IconPrinter :size="16" :stroke-width="1.7" class="mr-1" />
        Cetak
      </v-btn>
      <v-menu v-if="selectedItem">
        <template #activator="{ props }">
          <v-btn size="small" color="purple" v-bind="props">
            <IconSettings :size="16" :stroke-width="1.7" class="mr-1" />
            Tindakan ▾
          </v-btn>
        </template>
        <v-list density="compact" style="font-size: 12px; min-width: 200px">
          <v-list-item @click="openPengajuan">
            <v-list-item-title>Pengajuan Perubahan Data</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </template>

    <!-- Custom cell rendering via item slot Vuetify -->
    <template #item.Nomor="{ item }">
      <span class="nomor-cell" :class="ngeditClass(item)">
        {{ item.Nomor }}
      </span>
    </template>

    <template #item.Tanggal="{ item }">
      {{ formatTanggalSingkat(item.Tanggal) }}
    </template>

    <template #item.TglTerima="{ item }">
      {{ item.TglTerima ? formatTanggalSingkat(item.TglTerima) : "-" }}
    </template>

    <template #item.NomorTerima="{ item }">
      <span
        :style="
          item.NomorTerima
            ? 'color:#1565c0;font-weight:600;font-family:monospace'
            : 'color:#9e9e9e'
        "
      >
        {{ item.NomorTerima || "-" }}
      </span>
    </template>

    <!-- Expanded detail -->
    <template #detail="{ item }">
      <table class="dtbl">
        <thead>
          <tr>
            <th style="width: 26px">#</th>
            <th style="width: 130px">SPK</th>
            <th style="min-width: 180px">Nama</th>
            <th style="width: 120px">Ukuran</th>
            <th v-if="!tampilSpanduk" style="width: 80px">Size</th>
            <th style="width: 80px; text-align: right">Jumlah</th>
            <th style="width: 70px; text-align: right">Koli</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="detailCache[item.Nomor]?.length">
            <tr v-for="(d, j) in detailCache[item.Nomor]" :key="j">
              <td style="text-align: center; color: #9e9e9e; font-size: 10px">
                {{ j + 1 }}
              </td>
              <td
                style="font-family: monospace; font-size: 10px; color: #1565c0"
              >
                {{ d.Spk_Nomor }}
              </td>
              <td>{{ d.Nama }}</td>
              <td>{{ d.Ukuran }}</td>
              <td v-if="!tampilSpanduk" style="text-align: center">
                {{ d.Size }}
              </td>
              <td style="text-align: right">{{ num(d.Jumlah) }}</td>
              <td style="text-align: right">{{ num(d.Koli) }}</td>
              <td>{{ d.Keterangan }}</td>
            </tr>
          </template>
          <tr v-else-if="loadingDetail.has(item.Nomor)">
            <td
              :colspan="tampilSpanduk ? 7 : 8"
              style="text-align: center; padding: 8px; color: #9e9e9e"
            >
              Memuat...
            </td>
          </tr>
          <tr v-else>
            <td
              :colspan="tampilSpanduk ? 7 : 8"
              style="
                text-align: center;
                padding: 8px;
                color: #9e9e9e;
                font-style: italic;
              "
            >
              Tidak ada detail
            </td>
          </tr>
        </tbody>
      </table>
    </template>
  </BaseBrowse>

  <!-- Dialog Pengajuan -->
  <v-dialog v-model="showPengajuanDialog" max-width="420px" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="pa-3 bg-primary text-white"
        style="font-size: 13px; font-weight: 700"
      >
        Pengajuan Perubahan Data
      </v-card-title>
      <v-card-text class="pa-4">
        <div style="font-size: 12px; margin-bottom: 8px">
          Nomor: <b>{{ selectedItem?.Nomor }}</b>
        </div>
        <label style="font-size: 11px; font-weight: 600; color: #444"
          >Alasan <span style="color: #c62828">*</span></label
        >
        <textarea
          v-model="pengajuanAlasan"
          rows="4"
          style="
            width: 100%;
            margin-top: 4px;
            border: 1px solid #bdbdbd;
            border-radius: 4px;
            padding: 6px;
            font-size: 12px;
            resize: vertical;
            outline: none;
          "
          placeholder="Masukkan alasan pengajuan..."
          autofocus
        />
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn
          variant="text"
          size="small"
          :disabled="isPengajuanLoading"
          @click="showPengajuanDialog = false"
        >
          Batal
        </v-btn>
        <v-spacer />
        <v-btn
          variant="flat"
          size="small"
          color="primary"
          :loading="isPengajuanLoading"
          @click="submitPengajuan"
        >
          Ajukan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showCetakDialog" max-width="320px">
    <v-card class="rounded-lg">
      <v-card-title
        class="pa-3 bg-primary text-white"
        style="font-size: 13px; font-weight: 700"
      >
        Cetak STBJ
      </v-card-title>
      <v-card-text class="pa-3" style="font-size: 12px">
        Pilih jenis cetakan untuk <b>{{ cetakTargetNomor }}</b>
      </v-card-text>
      <v-card-actions class="pa-3 border-t" style="gap: 8px">
        <v-btn variant="text" size="small" @click="showCetakDialog = false"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn
          variant="outlined"
          size="small"
          color="primary"
          @click="doCetakBrowse('biasa')"
          >Biasa</v-btn
        >
        <v-btn
          variant="flat"
          size="small"
          color="primary"
          @click="doCetakBrowse('rangkap3')"
          >Rangkap 3</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <GudangJadiSearchModal v-model="showGudangModal" @selected="selectGudang" />
</template>

<style scoped>
.flbl {
  font-size: 11px;
  font-weight: 500;
  color: #444;
  white-space: nowrap;
}
.finp {
  height: 26px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 6px;
  font-size: 12px;
  outline: none;
}
.finp:focus {
  border-color: #1565c0;
}
.date-box {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 26px;
  min-width: 108px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  cursor: pointer;
  user-select: none;
}
.date-box:focus-visible {
  outline: 2px solid #1565c0;
}
.date-native {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
}

.legend-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.leg {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 3px;
  font-weight: 600;
}
.leg-wait {
  background: #1565c0;
  color: white;
}
.leg-acc {
  background: #2e7d32;
  color: white;
}
.leg-tolak {
  background: #c62828;
  color: white;
}

.nomor-cell {
  display: inline-block;
  padding: 1px 4px;
  border-radius: 2px;
  font-family: monospace;
  font-size: 11px;
  font-weight: 600;
}
.bg-wait {
  background: #1565c0;
  color: white;
}
.bg-acc {
  background: #2e7d32;
  color: white;
}
.bg-tolak {
  background: #c62828;
  color: white;
}

.dtbl {
  border-collapse: collapse;
  font-size: 11px;
  min-width: 600px;
}
.dtbl th {
  background: #455a64;
  color: white;
  padding: 3px 6px;
  font-size: 10px;
  font-weight: 700;
  text-align: left;
  white-space: nowrap;
}
.dtbl td {
  padding: 3px 6px;
  border-bottom: 0.3px solid #ececec;
}

.ig {
  display: flex;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  height: 26px;
  background: white;
  overflow: hidden;
}
.ig .finp {
  border: none;
  height: 24px;
  border-radius: 0;
}
.ro {
  background: #f0f0f0 !important;
  color: #555 !important;
}
.ibtn {
  width: 24px;
  min-width: 24px;
  flex-shrink: 0;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ibtn:hover {
  background: #bbdefb;
}
</style>
