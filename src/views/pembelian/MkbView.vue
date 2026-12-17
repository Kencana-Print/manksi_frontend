<script setup lang="ts">
import { ref, watch, onActivated, computed } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { mkbService } from "@/services/pembelian/mkbService";
import {
  IconPrinter,
  IconFileExport,
  IconShieldLock,
  IconNotes,
} from "@tabler/icons-vue";
import { formatTanggal, formatTanggalJam } from "@/utils/dateFormat";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";

const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const today = new Date();
const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";

  // Handle YYYY-MM-DD supaya tidak dianggap UTC
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const d = new Date(value);

  if (isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const dtAwal = ref(formatDateLocal(firstDay));
const dtAkhir = ref(formatDateLocal(today));

const filterState = ref({
  dtAwal: dtAwal.value,
  dtAkhir: dtAkhir.value,
});

watch(
  filterState,
  (newVal) => {
    if (newVal.dtAwal) dtAwal.value = newVal.dtAwal;
    if (newVal.dtAkhir) dtAkhir.value = newVal.dtAkhir;
  },
  { deep: true },
);

// ⚠️ Kolom Customer/Alamat cuma tampil kalau user punya izin lihatCus
// (user_lihat_cus, integer 0/1) — replikasi `if zcus=1` di Delphi.
const canLihatCus = computed(() => authStore.canLihatCus);

// --- PENAMBAHAN KOLOM ALAMAT, PLAN, & CREATED ---
const baseHeaders = [
  { title: "Nomor", key: "Nomor", width: "130px" },
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "PO", key: "PO", width: "60px", align: "center" },
  { title: "SPK", key: "SPK", width: "130px" },
  { title: "Tgl SPK", key: "TglSPK", width: "100px", align: "center" },
  { title: "Dateline", key: "Dateline", width: "100px", align: "center" },
  { title: "Nama SPK", key: "NamaSpk", width: "250px" },
  { title: "Jumlah SPK", key: "JumlahSPK", width: "100px", align: "right" },
  { title: "Kain", key: "Kain", width: "160px" },
  { title: "Finishing", key: "Finishing", width: "160px" },
];
const custHeaders = [
  { title: "Customer", key: "Customer", width: "200px" },
  { title: "Alamat", key: "Alamat", width: "250px" },
];
const tailHeaders = [
  { title: "Keterangan", key: "Keterangan", width: "250px" },
  { title: "Plan", key: "Plan", width: "70px", align: "center" },
  { title: "User", key: "usr", width: "100px" },
  { title: "Created", key: "Created", width: "140px", align: "center" },
];

const headers = computed(() => [
  ...baseHeaders,
  ...(canLihatCus.value ? custHeaders : []),
  ...tailHeaders,
]);

const {
  items,
  isLoading,
  selected,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  isSingleSelected,
  selectedItem,
  fetchData,
  exportToExcel,
} = useBrowse({
  menuId: "51",
  fetchApi: async () => {
    // Baca dari filterState (bukan dtAwal/dtAkhir): nilai hasil restore sessionStorage
    // BaseBrowse langsung berlaku, tanpa menunggu watch sinkronisasi.
    const res = await mkbService.getBrowse(
      filterState.value.dtAwal,
      filterState.value.dtAkhir,
    );
    return res.data.data;
  },
  immediate: false,
});

onActivated(() => fetchData());

// Ganti periode TIDAK auto-refresh: cukup sinkronkan ke filterState (disimpan
// BaseBrowse). Data dimuat ulang lewat tombol Refresh (@refresh="fetchData").
watch([dtAwal, dtAkhir], () => {
  filterState.value.dtAwal = dtAwal.value;
  filterState.value.dtAkhir = dtAkhir.value;
});

// ── EXPANDED ROWS LOGIC (DOUBLE API CALL) ──
const expandedRows = ref<any[]>([]);
const poCache = ref<Record<string, any[]>>({});
const dtlCache = ref<Record<string, any[]>>({});
const expandedLoading = ref<Record<string, boolean>>({});

const onUpdateExpanded = async (newExpanded: any[]) => {
  expandedRows.value = newExpanded;
  const newlyExpanded = newExpanded.filter(
    (item) => !dtlCache.value[item.Nomor] && !expandedLoading.value[item.Nomor],
  );

  for (const item of newlyExpanded) {
    const nomor = item.Nomor;
    expandedLoading.value[nomor] = true;
    try {
      const [poRes, dtlRes] = await Promise.all([
        mkbService.getLinkedPo(nomor),
        mkbService.getDetailData(nomor),
      ]);
      poCache.value[nomor] = poRes.data.data;
      dtlCache.value[nomor] = dtlRes.data.data;
    } catch {
      toast.error(`Gagal memuat rincian untuk ${nomor}`);
    } finally {
      expandedLoading.value[nomor] = false;
    }
  }
};

const onAdd = () => {
  const sel = selected.value?.[0];
  if (sel?.RowType === "SO_PENDING") {
    router.push({
      path: "/pembelian/mkb/create",
      query: { spk: sel.Nomor },
    });
    return;
  }
  router.push("/pembelian/mkb/create");
};
const onEdit = (item: any) => {
  if (item.Nomor && item.RowType === "SO_PENDING") {
    router.push({ path: "/pembelian/mkb/create", query: { spk: item.Nomor } });
    return;
  }
  const safeNomor = encodeURIComponent(encodeURIComponent(item.Nomor));
  router.push(`/pembelian/mkb/edit/${safeNomor}`);
};

const onDelete = async (item: any) => {
  if (item.RowType === "SO_PENDING") {
    toast.warning("Ini SO yang belum ada MKB — belum ada data untuk dihapus.");
    return;
  }
  try {
    await mkbService.deleteData(item.Nomor, item.Tanggal);
    toast.success("MKB berhasil dihapus.");
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menghapus data.");
  }
};

const onPrint = () => {
  if (!selectedItem.value) return toast.warning("Pilih data yang akan dicetak");

  // Menggunakan rute cetak dengan encodeURIComponent dua kali untuk menangani garis miring
  const safeNomor = encodeURIComponent(
    encodeURIComponent(selectedItem.value.Nomor),
  );
  window.open(`/pembelian/mkb/print?nomor=${safeNomor}`, "_blank");
};

// ── EXPORT HEADER (MASTER) ──
const isExportingHeader = ref(false);
const onExportHeader = async () => {
  if (!items.value?.length)
    return toast.warning("Tidak ada data untuk diekspor.");
  isExportingHeader.value = true;
  try {
    const columns: ExcelColumn[] = [
      { header: "Nomor", key: "Nomor", width: 16 },
      { header: "Tanggal", key: "Tanggal", width: 12, align: "center" },
      { header: "PO", key: "PO", width: 8, align: "center" },
      { header: "SPK", key: "SPK", width: 16 },
      { header: "Tgl SPK", key: "TglSPK", width: 12, align: "center" },
      { header: "Dateline", key: "Dateline", width: 12, align: "center" },
      { header: "Nama SPK", key: "NamaSpk", width: 30 },
      {
        header: "Jumlah SPK",
        key: "JumlahSPK",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      { header: "Kain", key: "Kain", width: 20 },
      { header: "Finishing", key: "Finishing", width: 20 },
      ...(canLihatCus.value
        ? [
            { header: "Customer", key: "Customer", width: 22 },
            { header: "Alamat", key: "Alamat", width: 30 },
          ]
        : []),
      { header: "Keterangan", key: "Keterangan", width: 28 },
      { header: "Plan", key: "Plan", width: 8, align: "center" },
      { header: "User", key: "usr", width: 12 },
      { header: "Created", key: "Created", width: 18, align: "center" },
    ];

    await exportExcelSingle(
      `MKB_Header_${dtAwal.value}_to_${dtAkhir.value}.xlsx`,
      "Data MKB",
      columns,
      items.value.map((r) => ({
        ...r,
        Tanggal: formatTanggal(r.Tanggal),
        TglSPK: formatTanggal(r.TglSPK),
        Dateline: formatTanggal(r.Dateline),
        Created: formatTanggalJam(r.Created),
      })),
      `LAPORAN MKB (HEADER) | Periode: ${formatTanggal(dtAwal.value)} s.d ${formatTanggal(dtAkhir.value)}`,
    );
  } catch (error) {
    toast.error("Gagal export header.");
  } finally {
    isExportingHeader.value = false;
  }
};

// ── EXPORT DETAIL ──
const isExportingDetail = ref(false);
const onExportDetail = async () => {
  isExportingDetail.value = true;
  try {
    const res = await mkbService.getAllDetailData(dtAwal.value, dtAkhir.value);
    const allDetail: any[] = res.data.data || [];

    if (!allDetail.length) {
      toast.warning("Tidak ada data detail pada filter ini.");
      return;
    }

    // ✅ Kelompokkan per MKB Nomor
    const groups: Record<string, any[]> = {};
    const order: string[] = [];
    allDetail.forEach((r) => {
      const key = r.Nomor;
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(r);
    });

    const combinedRows: any[] = [];

    order.forEach((key) => {
      const rowsInGroup = groups[key];
      const first = rowsInGroup[0];

      // Data Header/Master yang hanya muncul di baris pertama
      const masterCells = {
        Nomor: first.Nomor,
        Tanggal: formatTanggal(first.Tanggal),
        SPK: first.SPK,
        TglSPK: formatTanggal(first.TglSPK),
        Dateline: formatTanggal(first.Dateline),
        NamaSpk: first.NamaSpk,
        JumlahSPK: Number(first.JumlahSPK) || 0,
        ...(canLihatCus.value
          ? { Customer: first.Customer, Alamat: first.Alamat }
          : {}),
      };

      // Data kosong untuk baris kedua dan seterusnya
      const blankMaster = Object.fromEntries(
        Object.keys(masterCells).map((k) => [k, ""]),
      );

      rowsInGroup.forEach((r, idx) => {
        combinedRows.push({
          ...(idx === 0 ? masterCells : blankMaster),
          Komponen: r.Komponen,
          Warna: r.Warna,
          Jenis: r.Jenis,
          Babaran: r.Babaran,
          Kode: r.Kode,
          NamaBahan: r.NamaBahan,
          Satuan: r.Satuan,
          Gramasi: r.Gramasi,
          Butuh: Number(r.Butuh) || 0,
          Ready: Number(r.Ready) || 0,
          Akan_PO: Number(r.Akan_PO) || 0,
          SudahPO: Number(r.SudahPO) || 0,
          Terima: Number(r.Terima) || 0,
          Kurang: Number(r.Kurang) || 0,
        });
      });
    });

    const columns: ExcelColumn[] = [
      { header: "Nomor MKB", key: "Nomor", width: 16 },
      { header: "Tanggal", key: "Tanggal", width: 12, align: "center" },
      { header: "SPK", key: "SPK", width: 16 },
      { header: "Tgl SPK", key: "TglSPK", width: 12, align: "center" },
      { header: "Dateline", key: "Dateline", width: 12, align: "center" },
      { header: "Nama SPK", key: "NamaSpk", width: 28 },
      {
        header: "Jumlah SPK",
        key: "JumlahSPK",
        width: 12,
        align: "right",
        numFmt: "#,##0",
      },
      ...(canLihatCus.value
        ? [
            { header: "Customer", key: "Customer", width: 22 },
            { header: "Alamat", key: "Alamat", width: 30 },
          ]
        : []),
      { header: "Komponen", key: "Komponen", width: 14 },
      { header: "Warna", key: "Warna", width: 12 },
      { header: "Jenis", key: "Jenis", width: 12 },
      { header: "Babaran", key: "Babaran", width: 10 },
      { header: "Kode", key: "Kode", width: 14 },
      { header: "Nama Bahan", key: "NamaBahan", width: 24 },
      { header: "Sat", key: "Satuan", width: 8, align: "center" },
      { header: "Gramasi", key: "Gramasi", width: 10 },
      {
        header: "Butuh",
        key: "Butuh",
        width: 10,
        align: "right",
        numFmt: "#,##0.00",
      },
      {
        header: "Ready",
        key: "Ready",
        width: 10,
        align: "right",
        numFmt: "#,##0.00",
      },
      {
        header: "Akan PO",
        key: "Akan_PO",
        width: 10,
        align: "right",
        numFmt: "#,##0.00",
      },
      {
        header: "Sudah PO",
        key: "SudahPO",
        width: 10,
        align: "right",
        numFmt: "#,##0.00",
      },
      {
        header: "Terima",
        key: "Terima",
        width: 10,
        align: "right",
        numFmt: "#,##0.00",
      },
      {
        header: "Kurang",
        key: "Kurang",
        width: 10,
        align: "right",
        numFmt: "#,##0.00",
      },
    ];

    await exportExcelSingle(
      `MKB_Detail_${dtAwal.value}_to_${dtAkhir.value}.xlsx`,
      "Detail MKB",
      columns,
      combinedRows,
      `RINCIAN MEMO KEBUTUHAN BAHAN | Periode: ${formatTanggal(dtAwal.value)} s.d ${formatTanggal(dtAkhir.value)}`,
    );

    toast.success("Berhasil export detail.");
  } catch (error) {
    console.error(error);
    toast.error("Gagal export detail.");
  } finally {
    isExportingDetail.value = false;
  }
};

// Dialog Pengajuan PIN
const pinDialog = ref(false);
const pinForm = ref({ alasan: "" });

const openPinDialog = () => {
  if (!selectedItem.value) return;
  pinForm.value.alasan = "";
  pinDialog.value = true;
};

const submitPin = async () => {
  if (!pinForm.value.alasan) return toast.error("Alasan wajib diisi.");
  try {
    await mkbService.requestPin({
      nomor: selectedItem.value.Nomor,
      tanggal: selectedItem.value.Tanggal,
      spk: selectedItem.value.SPK,
      alasan: pinForm.value.alasan,
    });
    toast.success("Berhasil diajukan. Menunggu ACC.");
    pinDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal mengajukan PIN.");
  }
};

const rowPropsFn = (data: any) => {
  const item = data.item?.raw || data.item;

  if (item.RowType === "SO_PENDING") {
    return {
      style:
        "color: #c62828 !important; font-weight: 700; background: #ffebee;",
    };
  }

  const ket = item.Keterangan || "";
  const classes: string[] = ["font-weight-bold"];

  if (ket === "Belum ready") classes.push("text-red-darken-1");
  else if (ket === "Stok ready") classes.push("text-blue-darken-1");
  else if (ket === "Belum ready dan sudah po")
    classes.push("text-teal-darken-2");
  else if (ket === "Ready sebagian dan belum po")
    classes.push("text-purple-darken-1");
  else if (ket === "Ready sebagian dan sudah po")
    classes.push("text-orange-darken-2");

  const style = item.Plan === 0 ? "background-color: #fff59d;" : "";

  return { class: classes.join(" "), style };
};

const getSpkStyle = (ngedit: string) => {
  if (ngedit === "WAIT") return "background-color: #1976d2; color: #fff;";
  if (ngedit === "TOLAK") return "background-color: #d32f2f; color: #fff;";
  if (ngedit === "ACC") return "background-color: #388e3c; color: #fff;";
  return "";
};

const formatQty = (val: any) => {
  return Number(val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};
</script>

<template>
  <BaseBrowse
    title="Memo Kebutuhan Bahan (MKB)"
    menu-id="51"
    :icon="IconNotes"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    v-model:filter-state="filterState"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    show-expand
    :expanded="expandedRows"
    @update:expanded="onUpdateExpanded"
    @add="onAdd"
    @edit="onEdit"
    @delete="onDelete"
    @export="onExportHeader"
    @refresh="fetchData"
    item-value="Nomor"
    :row-props-fn="rowPropsFn"
  >
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-label">Periode</span>
        <input
          type="date"
          v-model="dtAwal"
          class="date-inp"
        />
        <span class="filter-sep">s/d</span>
        <input
          type="date"
          v-model="dtAkhir"
          class="date-inp"
        />
      </div>

      <div class="filter-divider" />

      <div class="legend-grid">
        <div class="legend-item">
          <div class="legend-dot" style="background: #e53935"></div>
          Belum Ready
        </div>
        <div class="legend-item">
          <div class="legend-dot" style="background: #1565c0"></div>
          Stok Ready
        </div>
        <div class="legend-item">
          <div class="legend-dot" style="background: #00695c"></div>
          Belum Ready dan sudah po
        </div>
        <div class="legend-item">
          <div class="legend-dot" style="background: #000"></div>
          Kedatangan partial
        </div>
        <div class="legend-item">
          <div class="legend-dot" style="background: #e65100"></div>
          Ready sebagian, sudah po
        </div>
        <div class="legend-item">
          <div class="legend-dot" style="background: #6a1b9a"></div>
          Ready sebagian, belum po
        </div>
        <div class="legend-item">
          <div
            class="legend-dot"
            style="background: #fff59d; border: 1px solid #bdbdbd"
          ></div>
          Belum planning SPK
        </div>
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="grey-darken-3"
        :disabled="selected.length === 0"
        @click="onPrint"
      >
        <template #prepend>
          <IconPrinter :size="15" :stroke-width="1.7" />
        </template>
        Cetak
      </v-btn>

      <v-btn
        v-if="canExport"
        size="small"
        color="teal-darken-2"
        :loading="isExportingDetail"
        @click="onExportDetail"
      >
        <template #prepend>
          <IconFileExport :size="15" :stroke-width="1.7" />
        </template>
        Export Detail
      </v-btn>

      <v-btn
        v-if="canEdit"
        size="small"
        color="primary"
        variant="outlined"
        :disabled="selected.length === 0"
        @click="openPinDialog"
      >
        <template #prepend>
          <IconShieldLock :size="15" :stroke-width="1.7" />
        </template>
        Pengajuan Ubah
      </v-btn>
    </template>

    <template #item.SPK="{ item }">
      <div class="custom-cell" :style="getSpkStyle((item.raw || item).Ngedit)">
        {{ (item.raw || item).SPK }}
      </div>
    </template>

    <template #item.Tanggal="{ item }">{{
      formatTanggal((item.raw || item).Tanggal)
    }}</template>
    <template #item.TglSPK="{ item }">{{
      formatTanggal((item.raw || item).TglSPK)
    }}</template>
    <template #item.Dateline="{ item }">{{
      formatTanggal((item.raw || item).Dateline)
    }}</template>
    <template #item.Created="{ item }">{{
      formatTanggalJam((item.raw || item).Created)
    }}</template>

    <template #detail="{ item }">
      <div class="det-wrap">
        <v-progress-linear
          v-if="expandedLoading[item.Nomor]"
          indeterminate
          color="primary"
          height="2"
          class="mb-2"
        />

        <div v-else class="d-flex flex-column gap-3">
          <div class="border rounded overflow-hidden">
            <div
              class="bg-blue-lighten-4 px-3 py-1 text-caption font-weight-bold"
            >
              Detail Data MKB: {{ item.Nomor }}
            </div>
            <div class="table-scroll-x">
              <table class="dt">
                <thead>
                  <tr>
                    <th>NOPO</th>
                    <th>Komponen</th>
                    <th>Warna</th>
                    <th>Jenis</th>
                    <th>Babaran</th>
                    <th>Kode</th>
                    <th>Nama Bahan</th>
                    <th>Satuan</th>
                    <th>Gramasi</th>
                    <th class="text-right">Butuh</th>
                    <th class="text-right">Ready</th>
                    <th class="text-right">Akan PO</th>
                    <th class="text-right">Sudah PO</th>
                    <th class="text-right">Terima</th>
                    <th class="text-right">Kurang</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(dtl, i) in dtlCache[item.Nomor]" :key="i">
                    <td>{{ dtl.Nopo }}</td>
                    <td>{{ dtl.Komponen }}</td>
                    <td>{{ dtl.Warna }}</td>
                    <td>{{ dtl.Jenis }}</td>
                    <td>{{ dtl.Babaran }}</td>
                    <td>{{ dtl.Kode }}</td>
                    <td>{{ dtl.NamaBahan }}</td>
                    <td>{{ dtl.Satuan }}</td>
                    <td>{{ dtl.Gramasi }}</td>
                    <td class="text-right">{{ formatQty(dtl.Butuh) }}</td>
                    <td class="text-right">{{ formatQty(dtl.Ready) }}</td>
                    <td class="text-right">{{ formatQty(dtl.Akan_PO) }}</td>
                    <td class="text-right">{{ formatQty(dtl.SudahPO) }}</td>
                    <td class="text-right">{{ formatQty(dtl.Terima) }}</td>
                    <td class="text-right">{{ formatQty(dtl.Kurang) }}</td>
                  </tr>
                  <tr
                    v-if="
                      !dtlCache[item.Nomor] || dtlCache[item.Nomor].length === 0
                    "
                  >
                    <td
                      colspan="15"
                      class="text-center text-grey py-2 font-italic"
                    >
                      Tidak ada rincian bahan
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="border rounded overflow-hidden" style="max-width: 400px">
            <div
              class="bg-blue-lighten-5 px-3 py-1 text-caption font-weight-bold"
            >
              Informasi PO Terkait
            </div>
            <table class="dt">
              <thead>
                <tr>
                  <th style="text-align: left">No. PO</th>
                  <th style="text-align: center; width: 110px">Tanggal</th>
                  <th style="text-align: center; width: 70px">Link</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="po in poCache[item.Nomor]" :key="po.nomor">
                  <td style="font-weight: 600; color: #1565c0">
                    {{ po.nomor }}
                  </td>
                  <td style="text-align: center">{{ po.tanggal }}</td>
                  <td style="text-align: center">
                    <v-chip
                      size="x-small"
                      :color="po.link === 'Y' ? 'green' : 'grey'"
                      >{{ po.link }}</v-chip
                    >
                  </td>
                </tr>
                <tr
                  v-if="
                    !poCache[item.Nomor] || poCache[item.Nomor].length === 0
                  "
                >
                  <td
                    colspan="3"
                    class="text-center text-grey py-2 font-italic"
                  >
                    Tidak ada PO terkait
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>
  </BaseBrowse>

  <v-dialog v-model="pinDialog" max-width="400px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white pa-3">
        Pengajuan Perubahan Data (MKB)
      </v-card-title>
      <v-card-text class="pa-4">
        <div class="mb-3 text-body-2">
          <div><strong>Nomor:</strong> {{ selectedItem?.Nomor }}</div>
          <div><strong>SPK:</strong> {{ selectedItem?.SPK }}</div>
        </div>
        <v-textarea
          v-model="pinForm.alasan"
          label="Alasan Pengajuan"
          variant="outlined"
          density="compact"
          rows="3"
          autofocus
          hide-details
        />
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" color="error" @click="pinDialog = false">
          Batal
        </v-btn>
        <v-spacer />
        <v-btn color="primary" variant="elevated" @click="submitPin">
          Ajukan Sekarang
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* ── Filter ── */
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
}
.date-inp:focus {
  border-color: #1976d2;
}

/* ── Legend ── */
.legend-grid {
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 4px 12px;
  background: #f5f5f5;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid #e0e0e0;
}
.legend-item {
  display: flex;
  align-items: center;
  font-size: 10px;
  font-weight: 500;
  color: #424242;
  white-space: nowrap;
  gap: 4px;
}
.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  flex-shrink: 0;
}

/* ── Custom cell ── */
.custom-cell {
  height: 100%;
  display: flex;
  align-items: center;
  padding: 0 4px;
  margin: 0 -8px;
}

/* ── Detail expand ── */
.det-wrap {
  padding: 8px 12px 10px 48px;
  background: #f5f6f8;
}

.table-scroll-x {
  overflow-x: auto;
  max-width: 100%;
}

.dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  background: white;
  border: 1px solid #d0d0d0;
  border-radius: 4px;
  overflow: hidden;
}
.dt th {
  background: #455a64;
  color: white;
  padding: 5px 8px;
  font-size: 10px;
  font-weight: 700;
  border: 1px solid rgba(0, 0, 0, 0.1);
  white-space: nowrap;
}
.dt td {
  border-bottom: 1px solid #eeeeee;
  padding: 4px 8px;
  vertical-align: middle;
  font-size: 11px;
  white-space: nowrap;
}
.dt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
</style>
