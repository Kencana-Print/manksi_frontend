<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import { IconShoppingCartDown, IconPrinter } from "@tabler/icons-vue";
import api from "@/services/api";
import { formatTanggal } from "@/utils/dateFormat";
import { useAuthStore } from "@/stores/authStore";

const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

// --- OTORITAS CABANG (auth asli manksi, selaras PO External MMT) ---
const userCab = computed(() =>
  String(authStore.user?.cabang || "")
    .trim()
    .toUpperCase(),
);
const isCabSpecific = computed(() => {
  const c = userCab.value;
  return !!c && c !== "ALL" && c !== "ADMIN" && !c.startsWith("HO");
});
// Opsi filter Cabang selaras PO External MMT manksi: P02/P05/MT1.
const cabItems = computed(() =>
  isCabSpecific.value ? [userCab.value] : ["ALL", "P02", "P05", "MT1"],
);

// --- PERIODE FILTER ---
const getStartOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const getToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const startDate = ref(getStartOfMonth());
const endDate = ref(getToday());
const cbCab = ref(isCabSpecific.value ? userCab.value : "ALL");

// --- HEADERS TABEL UTAMA ---
const headers = [
  { title: "Nomor BPB", key: "Nomor", width: "150px" },
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" as const },
  { title: "Nomor PO", key: "NomorPO", width: "150px" },
  { title: "Cab", key: "Cab", width: "70px", align: "center" as const },
  { title: "No. Dokumen", key: "SPK", width: "140px" },
  { title: "Nama Dokumen", key: "NamaSPK", minWidth: "200px" },
  { title: "Kd Sup", key: "Kdsup", width: "85px", align: "center" as const },
  { title: "Supplier", key: "Supplier", minWidth: "160px" },
  { title: "Qty Terima", key: "Jumlah", width: "95px", align: "end" as const },
  { title: "Finishing", key: "Finishing", width: "95px", align: "end" as const },
  { title: "Keterangan", key: "Keterangan", minWidth: "200px" },
];

// --- DETAIL EXPAND (ALOKASI KOTA DARI PO) ---
// BE browse sudah menyertakan `details` (alokasi) di tiap baris, jadi
// expand tidak perlu fetch tambahan.
const expanded = ref<any[]>([]);

const getItemDetails = (item: any): any[] => {
  const raw = item?.raw || item || {};
  return Array.isArray(raw.details) ? raw.details : [];
};

const calculateTotalDetailQty = (details: any[]) => {
  if (!Array.isArray(details)) return 0;
  return details.reduce(
    (sum, d) => sum + Number(d.QtyPO || d.Jumlah || 0),
    0,
  );
};

// --- USE BROWSE COMPOSABLE ---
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
} = useBrowse<any>({
  menuId: "5530",
  fetchApi: async () => {
    const res = await api.get("/mmt/penerimaan-po-ext-mmt", {
      params: {
        startDate: startDate.value,
        endDate: endDate.value,
        cab: cbCab.value,
      },
    });
    return res.data?.data || [];
  },
});

watch([startDate, endDate, cbCab], () => fetchData());

// --- FORMATTERS ---
const formatNumber = (v: any) => {
  if (v === null || v === undefined || v === "") return "0";
  const num = Number(v);
  if (isNaN(num)) return "0";
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
};

// --- ACTION HANDLERS ---
const getRow = (item?: any) =>
  item?.Nomor
    ? item.raw || item
    : selected.value[0]?.raw || selected.value[0];

const handleNew = () => {
  router.push({ name: "PenerimaanPoExtMmtNew" });
};

const handleEdit = (item?: any) => {
  const row = getRow(item);
  if (!row?.Nomor) return;

  if (isCabSpecific.value && row.Cab && row.Cab !== userCab.value) {
    toast.warning(`Data tsb bukan cabang anda (${row.Cab} ≠ ${userCab.value}).`);
    return;
  }

  router.push({
    name: "PenerimaanPoExtMmtEdit",
    params: { nomor: row.Nomor },
  });
};

const handleDelete = async (item?: any) => {
  const row = getRow(item);
  if (!row?.Nomor) return;

  if (isCabSpecific.value && row.Cab && row.Cab !== userCab.value) {
    toast.warning(`Data tsb bukan cabang anda (${row.Cab} ≠ ${userCab.value}).`);
    return;
  }

  if (!confirm(`Yakin ingin hapus Penerimaan Nomor: ${row.Nomor}?`)) return;

  try {
    await api.delete(`/mmt/penerimaan-po-ext-mmt/${encodeURIComponent(row.Nomor)}`);
    toast.success("Data Berhasil Dihapus & Status PO diperbarui.");
    fetchData();
  } catch (err: any) {
    toast.error(err.response?.data?.message || "Gagal Hapus Data.");
  }
};

const handlePrint = (item?: any) => {
  const row = getRow(item);
  if (!row?.Nomor) return;
  const url = router.resolve({
    name: "PenerimaanPoExtMmtPrint",
    params: { nomor: row.Nomor },
  }).href;
  window.open(url, "_blank");
};
</script>

<template>
  <BaseBrowse
    title="Penerimaan PO External MMT"
    menu-id="5530"
    item-value="Nomor"
    :icon="IconShoppingCartDown"
    :headers="headers"
    :items="items || []"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    :show-expand="true"
    :expanded="expanded"
    @update:expanded="(v: any[]) => (expanded = v)"
    @refresh="fetchData"
    @add="handleNew"
    @edit="handleEdit"
    @delete="handleDelete"
    @export="exportToExcel('BPB_PO_External')"
  >
    <!-- FILTER KIRI (PERIODE TANGGAL + CABANG) -->
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-label">Periode</span>
        <input type="date" v-model="startDate" class="date-inp" />
        <span class="filter-sep">s/d</span>
        <input type="date" v-model="endDate" class="date-inp" />
      </div>
      <div class="filter-group">
        <span class="filter-label">Cabang</span>
        <select
          v-model="cbCab"
          class="date-inp"
          :disabled="isCabSpecific"
        >
          <option v-for="c in cabItems" :key="c" :value="c">
            {{ c }}
          </option>
        </select>
      </div>
    </template>

    <!-- EXTRA ACTIONS: CETAK -->
    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="info"
        variant="elevated"
        class="text-none mr-2 font-weight-medium"
        :disabled="selected.length !== 1"
        @click="handlePrint(selected[0])"
      >
        <template #prepend>
          <IconPrinter :size="15" />
        </template>
        Cetak
      </v-btn>
    </template>

    <!-- TEMPLATE KOLOM DATA -->
    <template #item.Nomor="{ item }">
      <span class="font-monospace font-weight-bold text-primary">
        {{ (item.raw || item).Nomor }}
      </span>
    </template>

    <template #item.Tanggal="{ item }">
      <span class="font-monospace text-caption">
        {{ formatTanggal((item.raw || item).Tanggal) }}
      </span>
    </template>

    <template #item.NomorPO="{ item }">
      <span class="font-monospace text-caption text-grey-darken-3">
        {{ (item.raw || item).NomorPO || "-" }}
      </span>
    </template>

    <template #item.Cab="{ item }">
      <span class="cab-tag">{{ (item.raw || item).Cab || "-" }}</span>
    </template>

    <template #item.SPK="{ item }">
      <span class="font-monospace text-caption text-grey-darken-3">
        {{ (item.raw || item).SPK || "-" }}
      </span>
    </template>

    <template #item.Kdsup="{ item }">
      <span class="font-monospace text-caption">{{ (item.raw || item).Kdsup || "-" }}</span>
    </template>

    <template #item.Jumlah="{ item }">
      <span class="font-monospace font-weight-bold">
        {{ formatNumber((item.raw || item).Jumlah) }}
      </span>
    </template>

    <template #item.Finishing="{ item }">
      <span class="font-monospace font-weight-bold text-teal-darken-2">
        {{ formatNumber((item.raw || item).Finishing) }}
      </span>
    </template>

    <template #item.Keterangan="{ item }">
      <span class="text-caption">
        {{ (item.raw || item).Keterangan || "-" }}
      </span>
    </template>

    <!-- ── DROPDOWN SUB-TABEL RINCIAN ALOKASI KOTA PO ── -->
    <template #detail="{ item }">
      <div class="expand-detail-container pa-3">
        <div class="d-flex align-center justify-space-between mb-2">
          <div class="d-flex align-center">
            <span class="expand-title font-weight-bold">
              Rincian Alokasi Kota (PO:
              {{ (item.raw || item).NomorPO || (item.raw || item).Nomor }})
            </span>
            <v-chip size="x-small" color="primary" class="ml-2 font-weight-bold">
              {{ getItemDetails(item).length }} Kota
            </v-chip>
          </div>
          <span class="text-caption text-grey">
            Dokumen: {{ (item.raw || item).SPK }} — {{ (item.raw || item).NamaSPK }}
          </span>
        </div>

        <div v-if="getItemDetails(item).length > 0" class="sub-table-wrapper">
          <table class="sub-table">
            <thead>
              <tr>
                <th style="width: 45px" class="text-center">No.</th>
                <th style="width: 140px">Nomor PO</th>
                <th>Kota Alokasi</th>
                <th style="width: 130px" class="text-end">Jumlah Alokasi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(d, idx) in getItemDetails(item)" :key="idx">
                <td class="text-center text-caption font-monospace">{{ idx + 1 }}</td>
                <td class="font-monospace text-caption font-weight-medium">
                  {{ d.NomorPO || (item.raw || item).NomorPO || "-" }}
                </td>
                <td class="font-weight-medium text-caption">
                  {{ d.KodeBrg || d.NamaBrg || "-" }}
                </td>
                <td class="text-end font-weight-bold font-monospace text-blue-darken-3">
                  {{ formatNumber(d.QtyPO || d.Jumlah || 0) }}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="sub-footer-row font-weight-bold">
                <td colspan="3" class="text-end">TOTAL ALOKASI:</td>
                <td class="text-end font-monospace text-blue-darken-3 total-cell">
                  {{ formatNumber(calculateTotalDetailQty(getItemDetails(item))) }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div v-else class="text-center py-4 text-caption text-grey">
          Data detail alokasi kota tidak ditemukan untuk PO ini.
        </div>
      </div>
    </template>
  </BaseBrowse>
</template>

<style scoped>
.filter-group {
  display: flex;
  align-items: center;
  gap: 4px;
}
.filter-label {
  font-size: 11px;
  font-weight: 600;
  color: #555;
  margin-right: 2px;
}
.filter-sep {
  font-size: 11px;
  color: #777;
}
.date-inp {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 4px;
  font-size: 11px;
  background: white;
  color: #212121;
}

/* ── CABANG TAG ── */
.cab-tag {
  display: inline-block;
  background-color: #f1f5f9;
  color: #475569;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 3px;
  border: 1px solid #cbd5e1;
}

/* ── EXPANDED SUB TABLE ── */
.expand-detail-container {
  background: #f8fafc;
  border-top: 1px dashed #cbd5e1;
}
.expand-title {
  font-size: 11px;
  color: #1e293b;
  text-transform: uppercase;
}

.sub-table-wrapper {
  overflow-x: auto;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: white;
}

.sub-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.sub-table th {
  background: #1565c0;
  color: white;
  padding: 5px 8px;
  font-weight: 700;
  text-align: left;
  border-right: 1px solid rgba(255, 255, 255, 0.2);
  white-space: nowrap;
}
.sub-table td {
  padding: 4px 8px;
  border-bottom: 1px solid #f1f5f9;
  border-right: 1px solid #f1f5f9;
  color: #334155;
}
.sub-table tr:hover td {
  background: #f8fafc;
}
.sub-footer-row td {
  background: #f1f5f9;
  border-top: 2px solid #cbd5e1;
  padding: 6px 8px;
}
.total-cell {
  font-size: 12px;
}
</style>
