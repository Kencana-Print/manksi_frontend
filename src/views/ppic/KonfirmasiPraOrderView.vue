<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue";
import { konfirmasiPraOrderService } from "@/services/ppic/konfirmasiPraOrderService";
import { praOrderService } from "@/services/penjualan/praOrderService";
import { useBrowse } from "@/composables/useBrowse";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useAuthStore } from "@/stores/authStore";
import {
  IconClipboardCheck,
  IconEye,
  IconCheck,
  IconX,
} from "@tabler/icons-vue";
import { formatTanggal, formatTanggalJam } from "@/utils/dateFormat";

const toast = useToast();
const authStore = useAuthStore();

// ── Filter state ──────────────────────────────────────────────────────
const toLocalISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const getToday = () => toLocalISO(new Date());
const getMinus30 = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return toLocalISO(d);
};
const filterState = ref<Record<string, any>>({});
const divisiOptions = ref<any[]>([{ Kode: "0", Nama: "0 - ALL" }]);

const startDate = computed({
  get: () => filterState.value.startDate ?? getMinus30(),
  set: (v) => {
    filterState.value = { ...filterState.value, startDate: v };
  },
});
const endDate = computed({
  get: () => filterState.value.endDate ?? getToday(),
  set: (v) => {
    filterState.value = { ...filterState.value, endDate: v };
  },
});
const divisiKode = computed({
  get: () => filterState.value.divisiKode ?? "0",
  set: (v) => {
    filterState.value = { ...filterState.value, divisiKode: v };
  },
});
const statusFilter = computed({
  get: () => filterState.value.statusFilter ?? "PENDING",
  set: (v) => {
    filterState.value = { ...filterState.value, statusFilter: v };
  },
});
const workshopKode = computed({
  get: () => filterState.value.workshopKode ?? "ALL",
  set: (v) => {
    filterState.value = { ...filterState.value, workshopKode: v };
  },
});
const workshopOptions = [
  { Kode: "ALL", Nama: "SEMUA" },
  { Kode: "P01", Nama: "P01" },
  { Kode: "P02", Nama: "P02" },
  { Kode: "P04", Nama: "P04" },
  { Kode: "P05", Nama: "P05" },
  { Kode: "KOSONG", Nama: "Belum diisi" },
];

watch(filterState, () => fetchData(), { deep: true });

const loadDivisi = async () => {
  try {
    const res = await konfirmasiPraOrderService.getDivisi();
    divisiOptions.value = [
      { Kode: "0", Nama: "0 - ALL" },
      ...res.data.data.map((d: any) => ({
        Kode: d.Kode,
        Nama: `${d.Kode} - ${d.Nama}`,
      })),
    ];
  } catch {
    console.error("Gagal load divisi");
  }
};
onMounted(loadDivisi);

// ── Browse ────────────────────────────────────────────────────────────
const { items, isLoading, selected, fetchData } = useBrowse({
  menuId: "1325",
  fetchApi: async () => {
    const res = await konfirmasiPraOrderService.getBrowse({
      startDate: startDate.value,
      endDate: endDate.value,
      divisi: divisiKode.value,
      status: statusFilter.value,
      workshop: workshopKode.value,
    });
    return res.data.data;
  },
});

const headers = [
  { title: "NOMOR", key: "Nomor", width: "150px" },
  { title: "DIVISI", key: "Divisi", width: "110px" },
  { title: "WORKSHOP", key: "Workshop", width: "100px", align: "center" },
  { title: "TANGGAL", key: "Tanggal", width: "100px", align: "center" },
  { title: "CUSTOMER", key: "Customer", width: "180px" },
  { title: "SALES", key: "Sales", width: "130px" },
  { title: "NAMA PEKERJAAN", key: "NamaPekerjaan", width: "220px" },
  { title: "BAHAN", key: "Bahan", width: "180px" },
  {
    title: "Status Bahan",
    key: "StatusBahan",
    width: "130px",
    align: "center",
  },
  { title: "Rencana Order", key: "QtyRencana", width: "120px", align: "end" },
  { title: "Jml Motif", key: "JmlDesain", width: "100px", align: "end" },
  { title: "Panjang (Mtr)", key: "Panjang", width: "110px", align: "end" },
  { title: "Lebar (Mtr)", key: "Lebar", width: "110px", align: "end" },
  {
    title: "Qty Kebutuhan Bahan",
    key: "KebutuhanBahan",
    width: "140px",
    align: "end",
  },
  { title: "Ket. Ukuran", key: "KetUkuran", width: "180px" },
  { title: "Finishing", key: "Finishing", width: "150px" },
  { title: "Tgl Kirim", key: "TglKirim", width: "110px", align: "center" },
  {
    title: "Tgl Est. SO",
    key: "TglEstimasiSO",
    width: "110px",
    align: "center",
  },
  {
    title: "Tgl Est. MAP",
    key: "TglEstimasiMAP",
    width: "110px",
    align: "center",
  },
  {
    title: "Status PPIC",
    key: "StatusPpic",
    width: "140px",
    align: "center",
  },
  { title: "Syarat & Ketentuan", key: "SyaratKetentuan", width: "220px" },
  { title: "Created", key: "Created", width: "150px" },
];

const rowPropsFn = (data: any) => {
  const item = data.item?.raw || data.item;
  if (item.StatusPpic === "TIDAK SANGGUP")
    return { class: "text-red font-weight-medium" };
  if (item.StatusPpic === "SANGGUP")
    return { class: "text-green font-weight-medium" };
  return { class: "text-grey-darken-1" };
};

const fmtNum = (v: any) =>
  new Intl.NumberFormat("id-ID").format(Number(v) || 0);

const fmtMtr = (v: number | string | null | undefined) => {
  const n = Number(v) || 0;
  return n > 0
    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(n)
    : "—";
};

// ── Panel detail/preview ─────────────────────────────────────────────
const showDetailDialog = ref(false);
const isDetailLoading = ref(false);
const detailData = ref<any>(null);
const isConfirming = ref(false);
const catatanTolak = ref("");
const showTolakInput = ref(false);
const estTglSo = ref("");
const estTglMap = ref("");
const showSanggupInput = ref(false);
const catatanSanggup = ref("");
const syaratKetentuan = ref("");
const kirim = ref("");
const kirimKet = ref("");
const estDatang = ref("");
const modeTidakReady = ref(false);

const fmtStok = (v: unknown) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(
    Number(v) || 0,
  );

// SO tidak boleh lebih awal dari MAP (Spanduk)
const soTerlaluAwal = computed(
  () =>
    isSpandukDetail.value &&
    !!estTglSo.value &&
    !!estTglMap.value &&
    estTglSo.value < estTglMap.value,
);

const openDetail = async (item: any) => {
  showDetailDialog.value = true;
  isDetailLoading.value = true;
  showTolakInput.value = false;
  catatanTolak.value = "";
  showSanggupInput.value = false;
  estTglSo.value = "";
  estTglMap.value = "";
  catatanSanggup.value = "";
  syaratKetentuan.value = "";
  kirim.value = "";
  kirimKet.value = "";
  estDatang.value = "";
  modeTidakReady.value = false;
  brgKodePilih.value = null;
  try {
    const res = await konfirmasiPraOrderService.getDetail(item.Nomor);
    detailData.value = res.data.data;
    if (
      Number(detailData.value.pro_divisi) === 1 &&
      !detailData.value.pro_brg_kode
    ) {
      await muatBahanSpanduk();
    }
    estDatang.value = detailData.value.pro_bahan_est_datang
      ? toLocalISO(new Date(detailData.value.pro_bahan_est_datang))
      : "";
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat detail Pra Order.");
    showDetailDialog.value = false;
  } finally {
    isDetailLoading.value = false;
  }
};

const gambarUrl = computed(() => {
  const g = detailData.value?.gambar?.[0];
  return g ? g.prog_file_path : "";
});

const openSanggupInput = () => {
  showSanggupInput.value = true;
};

const confirmSanggup = async () => {
  if (!estTglSo.value || !estTglMap.value) {
    toast.warning("Tanggal Estimasi SO dan Estimasi MAP wajib diisi.");
    return;
  }
  if (soTerlaluAwal.value) {
    toast.warning(
      "Estimasi Tanggal SO tidak boleh lebih awal dari Estimasi Tanggal MAP.",
    );
    return;
  }
  if (!kirim.value) {
    toast.warning("Pilih pengiriman: Closed atau Parsial.");
    return;
  }
  if (kirim.value === "PARSIAL" && !kirimKet.value.trim()) {
    toast.warning("Keterangan wajib diisi untuk pengiriman Parsial.");
    return;
  }
  if (belumSemuaBahanDipilih.value) {
    toast.warning("Status Ready/Tidak Ready bahan wajib dipilih dulu.");
    return;
  }
  if (!detailData.value) return;
  isConfirming.value = true;
  try {
    await konfirmasiPraOrderService.confirmKesanggupan(
      detailData.value.pro_nomor,
      "SANGGUP",
      catatanSanggup.value,
      {
        tglSoEstimasi: estTglSo.value,
        tglMap: estTglMap.value,
        syaratKetentuan: syaratKetentuan.value,
        kirim: kirim.value,
        kirimKet: kirim.value === "PARSIAL" ? kirimKet.value : "",
      },
    );
    toast.success("Pra Order dikonfirmasi SANGGUP.");
    showDetailDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal konfirmasi.");
  } finally {
    isConfirming.value = false;
  }
};

const openTolakInput = () => {
  showTolakInput.value = true;
};

const confirmTolak = async () => {
  if (!catatanTolak.value.trim()) {
    toast.warning("Catatan wajib diisi untuk Tidak Sanggup.");
    return;
  }
  if (!detailData.value) return;
  isConfirming.value = true;
  try {
    await konfirmasiPraOrderService.confirmKesanggupan(
      detailData.value.pro_nomor,
      "TIDAK SANGGUP",
      catatanTolak.value,
    );
    toast.success("Pra Order dikonfirmasi TIDAK SANGGUP — dianggap gugur.");
    showDetailDialog.value = false;
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal konfirmasi.");
  } finally {
    isConfirming.value = false;
  }
};

const isSavingBahanStatus = ref<number | null>(null); // probId yang lagi diproses

const setBahanStatus = async (bahan: any, status: string) => {
  if (!bahan.prob_id) return;
  isSavingBahanStatus.value = bahan.prob_id;
  try {
    await konfirmasiPraOrderService.confirmStatusBahan(bahan.prob_id, status);
    // Optimistic update lokal supaya badge langsung berubah tanpa reload detail
    bahan.prob_status_ready = status;
    toast.success(`Status bahan "${bahan.NamaBahan}" diperbarui.`);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memperbarui status bahan.");
  } finally {
    isSavingBahanStatus.value = null;
  }
};

const isSavingBahanSpanduk = ref(false);

const setBahanSpandukStatus = async (status: string) => {
  if (!detailData.value || isSavingBahanSpanduk.value) return;
  if (belumPilihBahan.value) {
    toast.warning("Pilih bahan master dulu.");
    return;
  }
  if (status === "TIDAK READY" && !estDatang.value) {
    toast.warning("Estimasi kedatangan bahan wajib diisi.");
    return;
  }
  isSavingBahanSpanduk.value = true;
  try {
    const est = status === "TIDAK READY" ? estDatang.value : undefined;
    const nomor = detailData.value.pro_nomor;
    const pilih = butuhPilihBahan.value
      ? (brgKodePilih.value ?? undefined)
      : undefined;
    await konfirmasiPraOrderService.confirmStatusBahanSpanduk(
      nomor,
      status,
      est,
      pilih,
    );
    if (pilih) {
      // Muat ulang supaya nama bahan, satuan, dan stok ikut terbaca
      const res = await konfirmasiPraOrderService.getDetail(nomor);
      detailData.value = res.data.data;
      brgKodePilih.value = null;
    }
    detailData.value.pro_bahan_status = status;
    detailData.value.pro_bahan_est_datang = est ?? null;
    if (status === "READY") estDatang.value = "";
    modeTidakReady.value = false;
    toast.success("Status bahan diperbarui.");
    fetchData();
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memperbarui status bahan.");
  } finally {
    isSavingBahanSpanduk.value = false;
  }
};

const canConfirm = computed(
  () => detailData.value?.pro_status_ppic === "PENDING",
);
const belumSemuaBahanDipilih = computed(() => {
  const d = detailData.value;
  if (!d) return false;
  if (String(d.pro_divisi) === "1") return !d.pro_bahan_status;
  return (d.bahan || []).some((b: any) => !b.prob_status_ready);
});
const isSpandukDetail = computed(
  () => String(detailData.value?.pro_divisi) === "1",
);

// Bahan master Spanduk: dipilih konfirmator bila Marketing mengosongkannya
interface BahanSpandukItem {
  Kode: string;
  Nama: string;
  Satuan: string;
  Konstruksi?: string | null;
  Panjang?: number | string | null;
  Lebar?: number | string | null;
}
const bahanSpandukMaster = ref<BahanSpandukItem[]>([]);
const brgKodePilih = ref<string | null>(null);

const butuhPilihBahan = computed(
  () => isSpandukDetail.value && !detailData.value?.pro_brg_kode,
);
const belumPilihBahan = computed(
  () => butuhPilihBahan.value && !brgKodePilih.value,
);

const bahanSpandukOptions = computed(() =>
  bahanSpandukMaster.value.map((b) => {
    const p = Number(b.Panjang) || 0;
    const l = Number(b.Lebar) || 0;
    const d = [b.Konstruksi, p > 0 && l > 0 ? `${p} x ${l}` : ""]
      .filter(Boolean)
      .join(", ");
    return {
      value: b.Kode,
      title: `${b.Kode} - ${b.Nama}${d ? ` [${d}]` : ""}${b.Satuan ? ` (${b.Satuan})` : ""}`,
    };
  }),
);

const muatBahanSpanduk = async () => {
  if (bahanSpandukMaster.value.length > 0) return;
  try {
    const res = await praOrderService.getInitGrids();
    bahanSpandukMaster.value = res.data.data.bahanSpanduk || [];
  } catch {
    toast.error("Gagal memuat daftar bahan.");
  }
};
const ukuranPLDetail = computed(() => {
  const p = Number(detailData.value?.pro_panjang) || 0;
  const l = Number(detailData.value?.pro_lebar) || 0;
  return p > 0 && l > 0 ? `${fmtMtr(p)} x ${fmtMtr(l)} Mtr` : "";
});
const kebutuhanBahanDetail = computed(() => {
  const p = Number(detailData.value?.pro_panjang) || 0;
  const q = Number(detailData.value?.pro_qty_rencana) || 0;
  const total = Math.round(p * q * 1000) / 1000;
  return total > 0 ? fmtMtr(total) : "";
});
const statusBahanSpanduk = computed(() => {
  const s = String(detailData.value?.pro_bahan_status || "");
  if (s === "READY") return { text: "READY", color: "success" };
  if (s === "TIDAK READY") return { text: "TIDAK READY", color: "error" };
  return { text: "BELUM DIKONFIRMASI", color: "grey" };
});
</script>

<template>
  <BaseBrowse
    title="Konfirmasi Pra Order"
    menu-id="1325"
    :icon="IconClipboardCheck"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    select-strategy="single"
    :can-insert="false"
    :can-edit="false"
    :can-delete="false"
    :can-export="false"
    item-value="Nomor"
    :row-props-fn="rowPropsFn"
    v-model:filter-state="filterState"
    @refresh="fetchData"
    @row-dblclick="openDetail"
  >
    <template #filter-left>
      <div class="filter-group">
        <span class="filter-label">Periode</span>
        <input type="date" v-model="startDate" class="date-inp" />
        <span class="filter-sep">s/d</span>
        <input type="date" v-model="endDate" class="date-inp" />
      </div>

      <div class="filter-divider" />

      <div class="filter-group">
        <span class="filter-label">Divisi</span>
        <select
          :value="divisiKode"
          class="filter-select"
          @change="divisiKode = ($event.target as HTMLSelectElement).value"
        >
          <option
            v-for="opt in divisiOptions"
            :key="opt.Kode"
            :value="opt.Kode"
          >
            {{ opt.Nama }}
          </option>
        </select>
      </div>

      <div class="filter-divider" />

      <div class="filter-group">
        <span class="filter-label">Workshop</span>
        <select
          :value="workshopKode"
          class="filter-select"
          @change="workshopKode = ($event.target as HTMLSelectElement).value"
        >
          <option
            v-for="opt in workshopOptions"
            :key="opt.Kode"
            :value="opt.Kode"
          >
            {{ opt.Nama }}
          </option>
        </select>
      </div>

      <div class="filter-group">
        <span class="filter-label">Status</span>
        <select
          :value="statusFilter"
          class="filter-select"
          @change="statusFilter = ($event.target as HTMLSelectElement).value"
        >
          <option value="PENDING">PENDING (perlu konfirmasi)</option>
          <option value="SANGGUP">SANGGUP</option>
          <option value="TIDAK SANGGUP">TIDAK SANGGUP</option>
          <option value="ALL">SEMUA</option>
        </select>
      </div>
    </template>

    <template #extra-actions="{ selected }">
      <v-btn
        size="small"
        color="primary"
        variant="elevated"
        :disabled="selected.length === 0"
        @click="openDetail(selected[0])"
      >
        <template #prepend><IconEye :size="15" :stroke-width="1.7" /></template>
        Lihat & Konfirmasi
      </v-btn>
    </template>

    <template #item.QtyRencana="{ item }">{{
      fmtNum((item.raw || item).QtyRencana)
    }}</template>
    <template #item.StatusBahan="{ item }">
      <v-chip
        v-if="(item.raw || item).StatusBahan"
        size="x-small"
        :color="
          (item.raw || item).StatusBahan === 'READY'
            ? 'success'
            : (item.raw || item).StatusBahan === 'TIDAK READY'
              ? 'error'
              : 'grey'
        "
        variant="flat"
      >
        {{ (item.raw || item).StatusBahan }}
      </v-chip>
      <span v-else>—</span>
    </template>
    <template #item.JmlDesain="{ item }">{{
      (item.raw || item).JmlDesain == null
        ? "—"
        : fmtNum((item.raw || item).JmlDesain)
    }}</template>
    <template #item.Panjang="{ item }">{{
      fmtMtr((item.raw || item).Panjang)
    }}</template>
    <template #item.Lebar="{ item }">{{
      fmtMtr((item.raw || item).Lebar)
    }}</template>
    <template #item.KebutuhanBahan="{ item }">{{
      fmtMtr((item.raw || item).KebutuhanBahan)
    }}</template>
    <template #item.Tanggal="{ item }">{{
      formatTanggal((item.raw || item).Tanggal)
    }}</template>
    <template #item.TglKirim="{ item }">{{
      formatTanggal((item.raw || item).TglKirim)
    }}</template>
    <template #item.TglEstimasiSO="{ item }">{{
      formatTanggal((item.raw || item).TglEstimasiSO)
    }}</template>
    <template #item.TglEstimasiMAP="{ item }">{{
      formatTanggal((item.raw || item).TglEstimasiMAP)
    }}</template>
    <template #item.Created="{ item }">{{
      formatTanggalJam((item.raw || item).Created)
    }}</template>
    <template #item.Nomor="{ item }">
      <span class="nomor-link" @click="openDetail(item.raw || item)">{{
        (item.raw || item).Nomor
      }}</span>
    </template>
    <template #item.Customer="{ item }">
      {{
        authStore.canLihatCus
          ? (item.raw || item).Customer || "—"
          : (item.raw || item).CusKode || "—"
      }}
    </template>
    <template #item.StatusPpic="{ item }">
      <v-chip
        size="x-small"
        :color="
          (item.raw || item).StatusPpic === 'SANGGUP'
            ? 'success'
            : (item.raw || item).StatusPpic === 'TIDAK SANGGUP'
              ? 'error'
              : 'grey'
        "
        variant="flat"
      >
        {{ (item.raw || item).StatusPpic }}
      </v-chip>
    </template>
  </BaseBrowse>

  <!-- ── Dialog Detail/Preview + Konfirmasi ── -->
  <v-dialog v-model="showDetailDialog" max-width="820px">
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-primary text-white d-flex justify-space-between align-center pa-3"
      >
        <span>Detail Pra Order — {{ detailData?.pro_nomor }}</span>
        <v-btn
          icon
          size="small"
          variant="text"
          color="white"
          @click="showDetailDialog = false"
        >
          <IconX :size="18" />
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-0">
        <div v-if="isDetailLoading" class="pa-6 text-center">
          <v-progress-circular indeterminate color="primary" size="30" />
        </div>
        <div v-else-if="detailData" class="detail-body">
          <div class="detail-cols">
            <div class="detail-left">
              <table class="info-tbl">
                <tr>
                  <td class="lbl">Tanggal</td>
                  <td class="val">
                    {{ formatTanggal(detailData.pro_tanggal) }}
                  </td>
                </tr>
                <tr>
                  <td class="lbl">Customer</td>
                  <td class="val">
                    {{
                      authStore.canLihatCus
                        ? `${detailData.pro_cus_kode} — ${detailData.pro_cus_nama}`
                        : detailData.pro_cus_kode
                    }}
                  </td>
                </tr>
                <tr>
                  <td class="lbl">Nama Pekerjaan</td>
                  <td class="val font-weight-bold">
                    {{ detailData.pro_nama_pekerjaan }}
                  </td>
                </tr>
                <tr>
                  <td class="lbl">Rencana Order</td>
                  <td class="val">
                    {{ fmtNum(detailData.pro_qty_rencana) }} pcs
                  </td>
                </tr>
                <tr v-if="detailData.pro_jml_desain != null">
                  <td class="lbl">Jumlah Motif</td>
                  <td class="val">{{ fmtNum(detailData.pro_jml_desain) }}</td>
                </tr>
                <tr v-if="isSpandukDetail && ukuranPLDetail">
                  <td class="lbl">Ukuran (P x L)</td>
                  <td class="val">{{ ukuranPLDetail }}</td>
                </tr>
                <tr v-if="isSpandukDetail">
                  <td class="lbl">Kebutuhan Bahan</td>
                  <td class="val">
                    {{ detailData.BahanSpandukNama || "Belum dipilih" }}
                    <span v-if="detailData.BahanSpandukSatuan">
                      ({{ detailData.BahanSpandukSatuan }})</span
                    >
                  </td>
                </tr>
                <tr v-if="isSpandukDetail && kebutuhanBahanDetail">
                  <td class="lbl">Qty Kebutuhan Bahan</td>
                  <td class="val">
                    {{ kebutuhanBahanDetail }}
                    <span v-if="detailData.BahanSpandukSatuan">
                      {{ detailData.BahanSpandukSatuan }}</span
                    >
                  </td>
                </tr>
                <tr v-if="!isSpandukDetail">
                  <td class="lbl">Finishing</td>
                  <td class="val">{{ detailData.pro_finishing }}</td>
                </tr>
                <tr v-if="detailData.pro_spesifikasi">
                  <td class="lbl">Ket. Bahan</td>
                  <td class="val">{{ detailData.pro_spesifikasi }}</td>
                </tr>
                <tr v-if="isSpandukDetail">
                  <td class="lbl">Finishing</td>
                  <td class="val">{{ detailData.pro_finishing || "—" }}</td>
                </tr>
                <tr>
                  <td class="lbl">Tgl Kirim</td>
                  <td class="val">
                    {{ formatTanggal(detailData.pro_tgl_kirim) }}
                  </td>
                </tr>
                <tr v-if="!isSpandukDetail && detailData.pro_ukuran_bebas">
                  <td class="lbl">Ket. Ukuran</td>
                  <td class="val">{{ detailData.pro_ukuran_bebas }}</td>
                </tr>
                <tr v-if="detailData.pro_catatan_deadline">
                  <td class="lbl">Ket. Deadline</td>
                  <td class="val">{{ detailData.pro_catatan_deadline }}</td>
                </tr>
                <tr v-if="detailData.pro_syarat_ketentuan">
                  <td class="lbl">Syarat &amp; Ketentuan</td>
                  <td class="val" style="white-space: pre-wrap">
                    {{ detailData.pro_syarat_ketentuan }}
                  </td>
                </tr>
              </table>

              <div v-if="isSpandukDetail" class="section-block">
                <div class="section-title">Status Bahan</div>
                <div class="bahan-status-list">
                  <div v-if="butuhPilihBahan" class="est-row">
                    <span class="est-lbl">Bahan master</span>
                    <v-autocomplete
                      v-model="brgKodePilih"
                      :items="bahanSpandukOptions"
                      item-title="title"
                      item-value="value"
                      variant="outlined"
                      density="compact"
                      hide-details
                      clearable
                      placeholder="Ketik kode atau nama bahan..."
                      no-data-text="Bahan tidak ditemukan"
                      class="bahan-pilih"
                    />
                  </div>
                  <div v-if="butuhPilihBahan" class="bahan-ket">
                    Ket. Bahan dari Marketing:
                    <b>{{ detailData.pro_spesifikasi || "—" }}</b>
                  </div>
                  <div class="bahan-row">
                    <span class="bahan-nama">
                      <template v-if="detailData.pro_bahan_status === 'READY'">
                        Stok: <b>{{ fmtStok(detailData.BahanSpandukStok) }}</b>
                        {{ detailData.BahanSpandukSatuan }}
                        <span
                          v-if="!(Number(detailData.BahanSpandukStok) > 0)"
                          class="stok-warn"
                        >
                          · stok kosong</span
                        >
                      </template>
                      <template
                        v-else-if="
                          detailData.pro_bahan_status === 'TIDAK READY' &&
                          detailData.pro_bahan_est_datang
                        "
                      >
                        Est. datang:
                        <b>{{
                          formatTanggal(detailData.pro_bahan_est_datang)
                        }}</b>
                      </template>
                      <template v-else>Belum dikonfirmasi</template>
                    </span>
                    <div class="bahan-btn-grp">
                      <button
                        type="button"
                        class="bahan-btn ready"
                        :class="{
                          active: detailData.pro_bahan_status === 'READY',
                        }"
                        :disabled="isSavingBahanSpanduk || belumPilihBahan"
                        @click="setBahanSpandukStatus('READY')"
                      >
                        Ready
                      </button>
                      <button
                        type="button"
                        class="bahan-btn not-ready"
                        :class="{
                          active:
                            detailData.pro_bahan_status === 'TIDAK READY' ||
                            modeTidakReady,
                        }"
                        :disabled="isSavingBahanSpanduk || belumPilihBahan"
                        @click="modeTidakReady = true"
                      >
                        Tidak Ready
                      </button>
                    </div>
                  </div>
                  <div v-if="modeTidakReady" class="est-row">
                    <span class="est-lbl">Estimasi kedatangan bahan</span>
                    <input v-model="estDatang" type="date" class="date-inp" />
                    <v-btn
                      size="x-small"
                      color="error"
                      variant="elevated"
                      :loading="isSavingBahanSpanduk"
                      @click="setBahanSpandukStatus('TIDAK READY')"
                      >Simpan</v-btn
                    >
                    <v-btn
                      size="x-small"
                      variant="text"
                      @click="modeTidakReady = false"
                      >Batal</v-btn
                    >
                  </div>
                </div>
              </div>

              <div v-if="detailData.bahan?.length" class="section-block">
                <div class="section-title">Alternatif Bahan</div>
                <div class="bahan-status-list">
                  <div
                    v-for="(b, i) in detailData.bahan"
                    :key="i"
                    class="bahan-row"
                  >
                    <span class="bahan-nama">{{ b.NamaBahan }}</span>
                    <div class="bahan-btn-grp">
                      <button
                        type="button"
                        class="bahan-btn ready"
                        :class="{ active: b.prob_status_ready === 'READY' }"
                        :disabled="isSavingBahanStatus === b.prob_id"
                        @click="setBahanStatus(b, 'READY')"
                      >
                        Ready
                      </button>
                      <button
                        type="button"
                        class="bahan-btn not-ready"
                        :class="{
                          active: b.prob_status_ready === 'TIDAK READY',
                        }"
                        :disabled="isSavingBahanStatus === b.prob_id"
                        @click="setBahanStatus(b, 'TIDAK READY')"
                      >
                        Tidak Ready
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="detailData.ukuran?.length" class="section-block">
                <div class="section-title">Breakdown Ukuran</div>
                <table class="ukuran-tbl">
                  <thead>
                    <tr>
                      <th>Ukuran</th>
                      <th class="tr">Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="(u, i) in detailData.ukuran.filter(
                        (x: any) => Number(x.prou_qty) > 0,
                      )"
                      :key="i"
                    >
                      <td>{{ u.NamaUkuran }}</td>
                      <td class="tr">{{ fmtNum(u.prou_qty) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div v-if="detailData.pro_keterangan" class="section-block">
                <div class="section-title">Keterangan</div>
                <pre class="ket-text">{{ detailData.pro_keterangan }}</pre>
              </div>
            </div>

            <div class="detail-right">
              <div class="section-title">Gambar Referensi</div>
              <div class="image-box">
                <img v-if="gambarUrl" :src="gambarUrl" alt="" />
                <div v-else class="no-image">(Tidak ada gambar)</div>
              </div>
            </div>
          </div>
        </div>
      </v-card-text>
      <v-card-actions
        v-if="!isDetailLoading && detailData"
        class="pa-3 border-t bg-grey-lighten-4"
      >
        <template v-if="canConfirm">
          <div v-if="showTolakInput" class="tolak-input-wrap">
            <v-textarea
              v-model="catatanTolak"
              label="Alasan Tidak Sanggup"
              variant="outlined"
              density="compact"
              rows="2"
              hide-details
              autofocus
            />
            <div class="d-flex justify-end mt-2" style="gap: 8px">
              <v-btn size="small" variant="text" @click="showTolakInput = false"
                >Batal</v-btn
              >
              <v-btn
                size="small"
                color="error"
                variant="elevated"
                :loading="isConfirming"
                @click="confirmTolak"
                >Konfirmasi Tidak Sanggup</v-btn
              >
            </div>
          </div>
          <div v-else-if="showSanggupInput" class="sanggup-input-wrap">
            <div class="d-flex" style="gap: 8px">
              <v-text-field
                v-model="estTglMap"
                type="date"
                label="Estimasi Tanggal MAP"
                variant="outlined"
                density="compact"
                hide-details
              />
              <v-text-field
                v-model="estTglSo"
                type="date"
                label="Estimasi Tanggal SO"
                variant="outlined"
                density="compact"
                :min="isSpandukDetail && estTglMap ? estTglMap : undefined"
                :error-messages="
                  soTerlaluAwal ? 'SO tidak boleh lebih awal dari MAP' : ''
                "
                hide-details="auto"
              />
            </div>
            <div class="d-flex align-center mt-2" style="gap: 8px">
              <span style="font-size: 12px; font-weight: 600">
                Kirim <b style="color: #e53935">*</b>
              </span>
              <v-radio-group
                v-model="kirim"
                inline
                hide-details
                density="compact"
              >
                <v-radio label="Closed" value="CLOSED" />
                <v-radio label="Parsial" value="PARSIAL" />
              </v-radio-group>
            </div>
            <v-textarea
              v-if="kirim === 'PARSIAL'"
              v-model="kirimKet"
              label="Keterangan Kirim Parsial (wajib)"
              placeholder="mis. Kirim 50 pcs tgl 28/10, sisanya menyusul tgl 2/11"
              variant="outlined"
              density="compact"
              rows="2"
              maxlength="255"
              counter
              class="mt-1"
            />
            <v-textarea
              v-model="catatanSanggup"
              label="Keterangan (opsional)"
              variant="outlined"
              density="compact"
              rows="2"
              hide-details
              class="mt-2"
            />
            <v-textarea
              v-model="syaratKetentuan"
              label="Syarat & Ketentuan (opsional)"
              placeholder="Contoh: SO harus sudah tersedia besok"
              variant="outlined"
              density="compact"
              rows="2"
              maxlength="500"
              counter
              class="mt-2"
            />
            <div class="d-flex justify-end mt-2" style="gap: 8px">
              <v-btn
                size="small"
                variant="text"
                @click="showSanggupInput = false"
                >Batal</v-btn
              >
              <v-btn
                size="small"
                color="success"
                variant="elevated"
                :loading="isConfirming"
                @click="confirmSanggup"
                >Konfirmasi Sanggup</v-btn
              >
            </div>
          </div>

          <template v-else>
            <v-spacer />
            <v-btn
              size="small"
              color="error"
              variant="outlined"
              :disabled="isConfirming"
              @click="openTolakInput"
            >
              <template #prepend><IconX :size="14" /></template>
              Tidak Sanggup
            </v-btn>
            <v-btn
              size="small"
              color="success"
              variant="elevated"
              :disabled="isConfirming || belumSemuaBahanDipilih"
              :title="
                belumSemuaBahanDipilih
                  ? 'Pilih status Ready/Tidak Ready bahan dulu'
                  : ''
              "
              @click="openSanggupInput"
            >
              <template #prepend><IconCheck :size="14" /></template>
              Sanggup
            </v-btn>
          </template>
        </template>
        <template v-else>
          <v-spacer />
          <span class="text-caption text-grey"
            >Sudah dikonfirmasi: <b>{{ detailData.pro_status_ppic }}</b></span
          >
        </template>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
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
  height: 20px;
  background: #d0d0d0;
  margin: 0 8px;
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
.filter-select {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  color: #212121;
  cursor: pointer;
  outline: none;
  min-width: 160px;
}
.filter-select:focus {
  border-color: #1976d2;
}
.nomor-link {
  color: #1565c0;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
}

.detail-body {
  padding: 16px;
}
.detail-cols {
  display: flex;
  gap: 16px;
}
.detail-left {
  flex: 1.3;
  min-width: 0;
}
.detail-right {
  flex: 1;
  min-width: 0;
}

.info-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin-bottom: 12px;
}
.info-tbl td {
  padding: 3px 0;
  vertical-align: top;
}
.info-tbl .lbl {
  width: 110px;
  color: #666;
  font-weight: 600;
}
.font-weight-bold {
  font-weight: bold;
}

.section-block {
  margin-bottom: 12px;
}
.section-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 4px;
}
.bahan-status-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.bahan-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px;
  background: #fafafa;
  border: 1px solid #eee;
  border-radius: 4px;
}
.bahan-nama {
  font-size: 12px;
  color: #212121;
}
.bahan-btn-grp {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.bahan-btn {
  height: 22px;
  padding: 0 8px;
  font-size: 10px;
  font-weight: 600;
  border-radius: 3px;
  border: 1px solid #ccc;
  background: white;
  color: #757575;
  cursor: pointer;
}
.bahan-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.bahan-btn.ready.active {
  background: #2e7d32;
  color: white;
  border-color: #2e7d32;
}
.bahan-btn.not-ready.active {
  background: #c62828;
  color: white;
  border-color: #c62828;
}
.ukuran-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.ukuran-tbl th,
.ukuran-tbl td {
  border: 1px solid #e0e0e0;
  padding: 3px 8px;
  text-align: left;
}
.ukuran-tbl .tr {
  text-align: right;
}
.ket-text {
  font-family: inherit;
  font-size: 12px;
  white-space: pre-wrap;
  margin: 0;
  line-height: 1.4;
  background: #fafafa;
  border: 1px solid #eee;
  border-radius: 4px;
  padding: 8px;
}

.image-box {
  width: 100%;
  aspect-ratio: 4 / 3;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.image-box img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.no-image {
  color: #bdbdbd;
  font-size: 12px;
  font-style: italic;
}

.tolak-input-wrap {
  width: 100%;
}
.sanggup-input-wrap {
  width: 100%;
}
.est-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: #fff8e1;
  border: 1px solid #ffe082;
  border-radius: 4px;
}
.est-lbl {
  font-size: 11px;
  font-weight: 600;
  color: #555;
}
.bahan-pilih {
  flex: 1;
  min-width: 0;
}
.bahan-pilih :deep(input),
.bahan-pilih :deep(.v-autocomplete__selection-text) {
  font-size: 11px;
}
.bahan-ket {
  font-size: 11px;
  color: #666;
  padding: 2px 0 6px;
}
.stok-warn {
  color: #f57f17;
  font-weight: 600;
}
</style>
