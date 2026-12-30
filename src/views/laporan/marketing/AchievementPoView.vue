<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useToast } from "vue-toastification";
import { useAuthStore } from "@/stores/authStore";
import { exportExcel, type ExcelColumn } from "@/utils/excelExport";
import {
  achievementPoService,
  type ApSales,
  type ApBrowse,
  type ApEntry,
} from "@/services/laporan/marketing/achievementPoService";
import {
  IconFileSpreadsheet,
  IconRefresh,
  IconPencil,
  IconTrash,
  IconPlus,
} from "@tabler/icons-vue";

const MENU_ID = "977";

const toast = useToast();
const authStore = useAuthStore();

const canInsert = computed(() => authStore.can(MENU_ID, "insert"));
const canEdit = computed(() => authStore.can(MENU_ID, "edit"));
const canDelete = computed(() => authStore.can(MENU_ID, "delete"));

// ─────────────── Util tanggal & angka ───────────────
const pad2 = (n: number) => String(n).padStart(2, "0");
const hariIni = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const lastDayOf = (y: number, m: number) => new Date(y, m, 0).getDate();
const fmtNum = (v: number | null | undefined) =>
  v === null || v === undefined || v === 0
    ? "-"
    : Math.round(v).toLocaleString("id-ID");
const fmtAchv = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : Math.round(v).toLocaleString("id-ID");
const fmtTglIndo = (ymd: string) =>
  `${ymd.slice(8, 10)}-${ymd.slice(5, 7)}-${ymd.slice(0, 4)}`;

const BULAN_OPTIONS = [
  { value: 1, title: "Januari" },
  { value: 2, title: "Februari" },
  { value: 3, title: "Maret" },
  { value: 4, title: "April" },
  { value: 5, title: "Mei" },
  { value: 6, title: "Juni" },
  { value: 7, title: "Juli" },
  { value: 8, title: "Agustus" },
  { value: 9, title: "September" },
  { value: 10, title: "Oktober" },
  { value: 11, title: "November" },
  { value: 12, title: "Desember" },
];
const thisYear = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => thisYear + 1 - i);

const pesanError = (e: unknown, fallback: string) => {
  const err = e as { response?: { data?: { message?: string } } };
  return err.response?.data?.message || fallback;
};

// ─────────────── Filter ───────────────
const filter = ref({
  tahun: thisYear,
  bulan: new Date().getMonth() + 1,
  startDate: "",
  endDate: "",
  salKode: "",
});
const salesList = ref<ApSales[]>([]);
const salesLoaded = ref(false);
const data = ref<ApBrowse | null>(null);
const isLoading = ref(false);
const isExporting = ref(false);

// Awal bulan s.d. hari ini (bulan berjalan) atau s.d. akhir bulan (bulan lain)
const isiTanggalBulan = () => {
  const { tahun, bulan } = filter.value;
  const today = hariIni();
  const awal = `${tahun}-${pad2(bulan)}-01`;
  const akhir = `${tahun}-${pad2(bulan)}-${pad2(lastDayOf(tahun, bulan))}`;
  filter.value.startDate = awal;
  filter.value.endDate = akhir > today && awal <= today ? today : akhir;
};

const loadSales = async () => {
  try {
    const res = await achievementPoService.getSales(
      filter.value.tahun,
      filter.value.bulan,
    );
    salesList.value = res.data.data || [];
    const masihAda = salesList.value.some(
      (s) => s.kode === filter.value.salKode,
    );
    if (!masihAda) filter.value.salKode = salesList.value[0]?.kode ?? "";
  } catch (e: unknown) {
    salesList.value = [];
    toast.error(pesanError(e, "Gagal memuat daftar sales."));
  } finally {
    salesLoaded.value = true;
  }
};

const fetchData = async () => {
  if (!filter.value.salKode) {
    data.value = null;
    return;
  }
  isLoading.value = true;
  try {
    const res = await achievementPoService.getBrowse(
      filter.value.startDate,
      filter.value.endDate,
      filter.value.salKode,
    );
    data.value = res.data.data;
  } catch (e: unknown) {
    data.value = null;
    toast.error(pesanError(e, "Gagal memuat data."));
  } finally {
    isLoading.value = false;
  }
};

// Ganti bulan/tahun: tanggal diisi ulang, sales dimuat ulang
const onGantiBulan = async () => {
  await nextTick(); // pastikan v-model sudah terisi sebelum dibaca
  isiTanggalBulan();
  await loadSales();
  resetForm();
  await fetchData();
};

// Ganti tanggal manual: bulan/tahun mengikuti tanggal awal, tanggal akhir dijaga satu bulan
const onGantiTanggal = async () => {
  await nextTick();
  const { startDate, endDate } = filter.value;
  if (!startDate || !endDate) return;
  const th = Number(startDate.slice(0, 4));
  const bl = Number(startDate.slice(5, 7));
  if (endDate.slice(0, 7) !== startDate.slice(0, 7)) {
    toast.warning("Filter tanggal harus dalam satu bulan yang sama.");
    filter.value.endDate = `${th}-${pad2(bl)}-${pad2(lastDayOf(th, bl))}`;
  }
  if (filter.value.endDate < startDate) filter.value.endDate = startDate;
  const bulanBerubah = th !== filter.value.tahun || bl !== filter.value.bulan;
  filter.value.tahun = th;
  filter.value.bulan = bl;
  if (bulanBerubah) await loadSales();
  await fetchData();
};

const onGantiSales = async () => {
  await nextTick();
  resetForm();
  await fetchData();
};

// ─────────────── Form input / revisi PO ───────────────
const form = ref({ tanggal: "", poNomor: "", nominalText: "" });
const editingId = ref<number | null>(null);
const isSaving = ref(false);

const batasMin = computed(
  () => `${filter.value.tahun}-${pad2(filter.value.bulan)}-01`,
);
const batasMax = computed(() => {
  const akhir = `${filter.value.tahun}-${pad2(filter.value.bulan)}-${pad2(
    lastDayOf(filter.value.tahun, filter.value.bulan),
  )}`;
  const today = hariIni();
  return akhir > today ? today : akhir;
});

const tanggalDefault = () => {
  const today = hariIni();
  return today >= batasMin.value && today <= batasMax.value
    ? today
    : batasMax.value;
};

const resetForm = () => {
  editingId.value = null;
  form.value = { tanggal: tanggalDefault(), poNomor: "", nominalText: "" };
};

const onNominalInput = (e: Event) => {
  const digit = (e.target as HTMLInputElement).value.replace(/\D/g, "");
  form.value.nominalText = digit ? Number(digit).toLocaleString("id-ID") : "";
};
const nominalAngka = computed(
  () => Number(form.value.nominalText.replace(/\D/g, "")) || 0,
);

const simpanPo = async () => {
  if (!form.value.tanggal) return toast.warning("Tanggal PO wajib diisi.");
  if (!form.value.poNomor.trim()) return toast.warning("No. PO wajib diisi.");
  if (nominalAngka.value <= 0)
    return toast.warning("Nominal PO harus lebih dari 0.");

  isSaving.value = true;
  try {
    const payload = {
      tanggal: form.value.tanggal,
      poNomor: form.value.poNomor.trim(),
      nominal: nominalAngka.value,
    };
    if (editingId.value) {
      await achievementPoService.ubahPo(editingId.value, payload);
      toast.success("PO berhasil direvisi.");
    } else {
      await achievementPoService.tambahPo({
        ...payload,
        salKode: filter.value.salKode,
      });
      toast.success("PO berhasil disimpan.");
    }
    const tglTerakhir = form.value.tanggal;
    resetForm();
    form.value.tanggal = tglTerakhir; // input beruntun di tanggal yang sama
    await fetchData();
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menyimpan PO."));
  } finally {
    isSaving.value = false;
  }
};

const mulaiEdit = (en: ApEntry) => {
  editingId.value = en.id;
  form.value = {
    tanggal: en.tanggal,
    poNomor: en.poNomor,
    nominalText: Math.round(en.nominal).toLocaleString("id-ID"),
  };
};

const pilihTanggal = (ymd: string) => {
  if (editingId.value || !canInsert.value) return;
  if (ymd >= batasMin.value && ymd <= batasMax.value) form.value.tanggal = ymd;
};

// Hapus
const dlgHapus = ref(false);
const hapusTarget = ref<ApEntry | null>(null);
const isDeleting = ref(false);

const mintaHapus = (en: ApEntry) => {
  hapusTarget.value = en;
  dlgHapus.value = true;
};
const konfirmasiHapus = async () => {
  if (!hapusTarget.value) return;
  isDeleting.value = true;
  try {
    await achievementPoService.hapusPo(hapusTarget.value.id);
    toast.success("PO berhasil dihapus.");
    if (editingId.value === hapusTarget.value.id) resetForm();
    dlgHapus.value = false;
    await fetchData();
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menghapus PO."));
  } finally {
    isDeleting.value = false;
  }
};

const entriesTampil = computed(() => {
  const list = data.value?.entries ?? [];
  return [...list].sort((a, b) =>
    a.tanggal === b.tanggal ? b.id - a.id : b.tanggal.localeCompare(a.tanggal),
  );
});

const salesTerpilih = computed(() =>
  salesList.value.find((s) => s.kode === filter.value.salKode),
);

// ─────────────── Export Excel ───────────────
const onExport = async () => {
  const d = data.value;
  if (!d) return toast.warning("Tidak ada data untuk diexport.");
  isExporting.value = true;
  try {
    const colRekap: ExcelColumn[] = [
      { header: "Tgl", key: "tgl", width: 8, align: "center" },
      { header: "Hari", key: "hari", width: 34, align: "left" },
      {
        header: "Target Harian",
        key: "targetHarian",
        width: 20,
        numFmt: "#,##0",
        align: "right",
      },
      { header: "PO", key: "po", width: 20, numFmt: "#,##0", align: "right" },
      {
        header: "Achv (%)",
        key: "achv",
        width: 12,
        numFmt: "#,##0",
        align: "right",
      },
    ];
    const rowsRekap = [
      ...d.rows.map((r) => ({
        tgl: r.tgl,
        hari: r.libur ? `${r.hari} - ${r.libur}` : r.hari,
        targetHarian: r.targetHarian || "",
        po: r.po || "",
        achv: r.achv === null ? "" : r.achv,
      })),
      {
        tgl: "Jumlah",
        hari: "",
        targetHarian: d.total.target,
        po: d.total.po,
        achv: d.total.achv === null ? "" : d.total.achv,
      },
    ];

    const colRinci: ExcelColumn[] = [
      { header: "Tanggal", key: "tanggal", width: 14, align: "center" },
      { header: "No. PO", key: "poNomor", width: 28, align: "left" },
      {
        header: "Nominal",
        key: "nominal",
        width: 20,
        numFmt: "#,##0",
        align: "right",
      },
      { header: "Diinput Oleh", key: "userCreate", width: 16, align: "left" },
    ];
    const rowsRinci = [
      ...d.entries.map((e) => ({
        tanggal: fmtTglIndo(e.tanggal),
        poNomor: e.poNomor,
        nominal: e.nominal,
        userCreate: e.userCreate,
      })),
      {
        tanggal: "Jumlah",
        poNomor: "",
        nominal: d.entries.reduce((a, e) => a + e.nominal, 0),
        userCreate: "",
      },
    ];

    const preLines = [
      {
        text: "LAPORAN ACHIEVEMENT PO HARIAN SALES",
        bold: true,
        size: 13,
        color: "1565C0",
      },
      { text: "" },
      { text: `Sales : ${d.sales.nama} (${d.sales.kode})`, bold: true },
      {
        text: `Periode : ${fmtTglIndo(d.periode.startDate)} s.d. ${fmtTglIndo(
          d.periode.akhirTampil ?? d.periode.endDate,
        )}`,
      },
      {
        text: `Target ${d.periode.namaBulan} ${d.periode.tahun} : ${Math.round(
          d.target.bulanan,
        ).toLocaleString("id-ID")}   |   Target per hari : ${Math.round(
          d.target.perHari,
        ).toLocaleString(
          "id-ID",
        )}(${d.target.hariKerja} hari kerja; Minggu dan ${d.target.hariLibur} hari libur dikecualikan)`,
      },
      { text: "" },
    ];
    const gayaJumlah = (row: { tgl?: string | number; tanggal?: string }) =>
      row.tgl === "Jumlah" || row.tanggal === "Jumlah"
        ? { fillColor: "DCE6F1", bold: true }
        : null;

    await exportExcel(
      `Achievement PO ${d.sales.nama} ${d.periode.namaBulan} ${d.periode.tahun}.xlsx`,
      [
        {
          sheetName: "Rekap Harian",
          columns: colRekap,
          rows: rowsRekap,
          preLines,
          rowStyleFn: gayaJumlah,
          autoFilter: false,
        },
        {
          sheetName: "Rincian PO",
          columns: colRinci,
          rows: rowsRinci,
          preLines: preLines.slice(0, 4),
          rowStyleFn: gayaJumlah,
          autoFilter: false,
        },
      ],
    );
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal export Excel."));
  } finally {
    isExporting.value = false;
  }
};

onMounted(async () => {
  isiTanggalBulan();
  await loadSales();
  resetForm();
  await fetchData();
});
</script>

<template>
  <div class="page-wrap">
    <div class="page-header">
      <h2 class="page-title">Laporan Achievement PO Harian Sales</h2>
    </div>

    <!-- ═════ Filter ═════ -->
    <div class="filter-bar">
      <div class="f-group">
        <span class="f-label">Sales:</span>
        <select
          v-model="filter.salKode"
          class="f-select f-sales"
          @change="onGantiSales"
        >
          <option v-for="s in salesList" :key="s.kode" :value="s.kode">
            {{ s.nama }} ({{ s.kode }})
          </option>
        </select>
      </div>
      <div class="f-group">
        <span class="f-label">Bulan:</span>
        <select
          v-model.number="filter.bulan"
          class="f-select"
          @change="onGantiBulan"
        >
          <option v-for="b in BULAN_OPTIONS" :key="b.value" :value="b.value">
            {{ b.title }}
          </option>
        </select>
        <select
          v-model.number="filter.tahun"
          class="f-select"
          @change="onGantiBulan"
        >
          <option v-for="y in YEAR_OPTIONS" :key="y" :value="y">{{ y }}</option>
        </select>
      </div>
      <div class="f-group">
        <span class="f-label">Tanggal:</span>
        <input
          v-model="filter.startDate"
          type="date"
          class="f-input"
          @change="onGantiTanggal"
        />
        <span class="f-sep">s.d</span>
        <input
          v-model="filter.endDate"
          type="date"
          class="f-input"
          @change="onGantiTanggal"
        />
      </div>
      <v-btn
        size="small"
        color="primary"
        :loading="isLoading"
        @click="fetchData"
      >
        <template #prepend><IconRefresh :size="15" /></template>Refresh
      </v-btn>
      <v-spacer />
      <v-btn
        size="small"
        color="green"
        :loading="isExporting"
        :disabled="!data"
        @click="onExport"
      >
        <template #prepend><IconFileSpreadsheet :size="15" /></template>Export
      </v-btn>
    </div>

    <!-- ═════ Ringkasan target ═════ -->
    <div class="sum-bar">
      <div class="sum-item">
        <span class="sum-label">Sales</span>
        <span class="sum-val">{{
          data?.sales.nama ?? salesTerpilih?.nama ?? "-"
        }}</span>
      </div>
      <div class="sum-item">
        <span class="sum-label">Bulan</span>
        <span class="sum-val">
          {{ data ? `${data.periode.namaBulan} ${data.periode.tahun}` : "-" }}
        </span>
      </div>
      <div class="sum-item">
        <span class="sum-label">Target</span>
        <span class="sum-val">{{ fmtNum(data?.target.bulanan) }}</span>
        <span v-if="data?.target.gabungDari?.length" class="sum-note">
          (termasuk target {{ data?.target.gabungDari.join(", ") }})
        </span>
      </div>
      <div class="sum-item">
        <span class="sum-label">Per hari</span>
        <span class="sum-val">{{ fmtNum(data?.target.perHari) }}</span>
        <span v-if="data" class="sum-note">
          ({{ data.target.hariKerja }} hari kerja; Minggu dan
          {{ data.target.hariLibur }} hari libur dikecualikan)
        </span>
      </div>
      <div v-if="salesLoaded && salesList.length === 0" class="sum-warn">
        Belum ada sales dengan target pada bulan ini.
      </div>
      <div v-if="data && !data.target.ada" class="sum-warn">
        Target bulan ini belum ada di data target; target dianggap 0.
      </div>
      <div v-if="data && !data.target.kalenderLiburAda" class="sum-warn">
        Kalender libur tahun {{ data.periode.tahun }} belum diisi; hari libur
        belum dikecualikan.
      </div>
    </div>

    <div class="body-wrap">
      <!-- ═════ Tabel harian ═════ -->
      <div class="table-card">
        <v-skeleton-loader
          v-if="isLoading && !data"
          type="table-thead, table-tbody"
        />
        <div v-else class="tbl-scroll">
          <table class="ap-table">
            <thead>
              <tr>
                <th class="c-tgl">Tgl</th>
                <th class="c-num">Target Harian</th>
                <th class="c-num">PO</th>
                <th class="c-achv">Achv</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="r in data?.rows ?? []"
                :key="r.tanggal"
                :class="{
                  'row-minggu': r.isMinggu && !r.libur,
                  'row-libur': !!r.libur,
                  'row-pilih': form.tanggal === r.tanggal && !editingId,
                  'row-klik': canInsert,
                }"
                @click="pilihTanggal(r.tanggal)"
              >
                <td class="c-tgl">
                  {{ r.tgl }}
                  <span class="hari">{{ r.hari.slice(0, 3) }}</span>
                </td>
                <td class="c-num">
                  <span v-if="r.libur" class="ket-libur">{{ r.libur }}</span>
                  <template v-else>{{ fmtNum(r.targetHarian) }}</template>
                </td>
                <td class="c-num">
                  {{ fmtNum(r.po) }}
                  <span v-if="r.jmlPo > 1" class="jml">({{ r.jmlPo }} PO)</span>
                </td>
                <td
                  class="c-achv"
                  :class="{ 'achv-ok': r.achv !== null && r.achv >= 100 }"
                >
                  {{ fmtAchv(r.achv) }}
                </td>
              </tr>
              <tr v-if="data && data.rows.length === 0">
                <td colspan="4" class="empty">
                  Tidak ada tanggal yang ditampilkan untuk filter ini.
                </td>
              </tr>
            </tbody>
            <tfoot v-if="data && data.rows.length > 0">
              <tr>
                <td class="c-tgl">Jumlah</td>
                <td class="c-num">{{ fmtNum(data.total.target) }}</td>
                <td class="c-num">{{ fmtNum(data.total.po) }}</td>
                <td class="c-achv">{{ fmtAchv(data.total.achv) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- ═════ Input & revisi PO ═════ -->
      <div class="side-card">
        <div class="side-title">
          {{ editingId ? "Revisi PO" : "Input PO" }}
        </div>

        <div v-if="canInsert || (editingId && canEdit)" class="form-grid">
          <label class="fl">Tanggal PO</label>
          <input
            v-model="form.tanggal"
            type="date"
            class="f-input fw"
            :min="batasMin"
            :max="batasMax"
          />
          <label class="fl">No. PO</label>
          <input
            v-model="form.poNomor"
            type="text"
            class="f-input fw"
            maxlength="50"
            placeholder="Nomor PO"
            @keyup.enter="simpanPo"
          />
          <label class="fl">Nominal</label>
          <input
            :value="form.nominalText"
            type="text"
            inputmode="numeric"
            class="f-input fw ta-right"
            placeholder="0"
            @input="onNominalInput"
            @keyup.enter="simpanPo"
          />
          <div class="form-actions">
            <v-btn
              v-if="editingId"
              size="small"
              variant="text"
              @click="resetForm"
            >
              Batal
            </v-btn>
            <v-btn
              size="small"
              color="primary"
              :loading="isSaving"
              :disabled="!filter.salKode"
              @click="simpanPo"
            >
              <template v-if="!editingId" #prepend>
                <IconPlus :size="15" />
              </template>
              {{ editingId ? "Simpan Revisi" : "Simpan PO" }}
            </v-btn>
          </div>
        </div>
        <div v-else class="empty">Anda tidak punya hak input PO.</div>

        <div class="side-title sub">Daftar PO ({{ entriesTampil.length }})</div>
        <div class="entry-list">
          <div v-if="entriesTampil.length === 0" class="empty">
            Belum ada PO pada periode ini.
          </div>
          <div
            v-for="en in entriesTampil"
            :key="en.id"
            class="entry"
            :class="{ 'entry-edit': editingId === en.id }"
          >
            <div class="entry-main">
              <div class="entry-po">{{ en.poNomor }}</div>
              <div class="entry-meta">
                {{ fmtTglIndo(en.tanggal) }} · {{ en.userCreate }}
              </div>
            </div>
            <div class="entry-nom">{{ fmtNum(en.nominal) }}</div>
            <div class="entry-act">
              <button
                v-if="canEdit"
                class="ico-btn"
                title="Revisi"
                @click="mulaiEdit(en)"
              >
                <IconPencil :size="15" />
              </button>
              <button
                v-if="canDelete"
                class="ico-btn ico-del"
                title="Hapus"
                @click="mintaHapus(en)"
              >
                <IconTrash :size="15" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ═════ Konfirmasi hapus ═════ -->
    <v-dialog v-model="dlgHapus" max-width="380px" persistent>
      <v-card class="dlg">
        <div class="dlg-title">Hapus PO</div>
        <div class="dlg-body">
          Hapus PO <b>{{ hapusTarget?.poNomor }}</b> senilai
          <b>{{ fmtNum(hapusTarget?.nominal) }}</b
          >? Data yang dihapus tidak bisa dikembalikan.
        </div>
        <div class="dlg-foot">
          <v-btn size="small" variant="text" @click="dlgHapus = false">
            Batal
          </v-btn>
          <v-btn
            size="small"
            color="red"
            :loading="isDeleting"
            @click="konfirmasiHapus"
          >
            Hapus
          </v-btn>
        </div>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.page-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 12px;
  gap: 10px;
  font-size: 12px;
}
.page-title {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  background: #dcedc8;
  border-radius: 6px;
  padding: 10px 14px;
  flex-wrap: wrap;
}
.f-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.f-label {
  font-size: 12px;
  font-weight: 600;
  color: #333;
  white-space: nowrap;
}
.f-select,
.f-input {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  outline: none;
}
.f-sales {
  min-width: 190px;
}
.f-sep {
  font-size: 11px;
  color: #666;
}
.fw {
  width: 100%;
}
.ta-right {
  text-align: right;
}

.sum-bar {
  display: flex;
  align-items: baseline;
  gap: 22px;
  flex-wrap: wrap;
  background: #e3f2fd;
  border-radius: 6px;
  padding: 8px 14px;
}
.sum-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.sum-label {
  font-weight: 600;
  color: #555;
}
.sum-val {
  font-size: 13px;
  font-weight: 700;
  color: #1565c0;
}
.sum-note {
  font-size: 11px;
  color: #777;
}
.sum-warn {
  color: #c62828;
  font-weight: 600;
}

.body-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
}
.table-card {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  overflow: hidden;
}
.tbl-scroll {
  flex: 1;
  overflow: auto;
  max-height: calc(100vh - 270px);
  min-height: 280px;
}
.ap-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 11px;
}
.ap-table th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #1565c0;
  color: #fff;
  font-weight: 700;
  padding: 7px 10px;
  text-align: center;
}
.ap-table td {
  padding: 5px 10px;
  border-bottom: 1px solid #eee;
}
.ap-table tfoot td {
  position: sticky;
  bottom: 0;
  background: #dce6f1;
  font-weight: 700;
  border-top: 2px solid #1565c0;
}
.c-tgl {
  width: 90px;
  text-align: center;
}
.c-num {
  text-align: center;
}
.c-achv {
  width: 120px;
  text-align: center;
}
.hari {
  margin-left: 4px;
  font-size: 10px;
  color: #888;
}
.jml {
  margin-left: 4px;
  font-size: 10px;
  color: #888;
}
.row-minggu td {
  background: #fafafa;
  color: #999;
}
.row-libur td {
  background: #ffebee;
  color: #c62828;
}
.ket-libur {
  font-size: 10px;
  font-weight: 600;
}
.row-klik {
  cursor: pointer;
}
.row-klik:hover td {
  background: #fff8e1;
}
.row-pilih td {
  background: #fff3c4;
}
.achv-ok {
  color: #2e7d32;
  font-weight: 700;
}
.empty {
  padding: 14px;
  color: #888;
  text-align: center;
}

.side-card {
  width: 340px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 12px;
  gap: 8px;
}
.side-title {
  font-size: 13px;
  font-weight: 700;
  color: #1565c0;
}
.side-title.sub {
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid #eee;
}
.form-grid {
  display: grid;
  grid-template-columns: 78px 1fr;
  align-items: center;
  gap: 8px;
}
.fl {
  font-weight: 600;
  color: #444;
}
.form-actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
.entry-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.entry {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  border-bottom: 1px solid #f0f0f0;
}
.entry-edit {
  background: #fff3c4;
}
.entry-main {
  flex: 1;
  min-width: 0;
}
.entry-po {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.entry-meta {
  font-size: 10px;
  color: #888;
}
.entry-nom {
  font-weight: 600;
  text-align: right;
}
.entry-act {
  display: flex;
  gap: 2px;
}
.ico-btn {
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 3px;
  border-radius: 4px;
  color: #1565c0;
  display: inline-flex;
}
.ico-btn:hover {
  background: #e3f2fd;
}
.ico-del {
  color: #c62828;
}
.ico-del:hover {
  background: #ffebee;
}

.dlg {
  padding: 14px;
}
.dlg-title {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 8px;
}
.dlg-body {
  font-size: 12px;
  line-height: 1.5;
}
.dlg-foot {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 14px;
}

@media (max-width: 900px) {
  .body-wrap {
    flex-direction: column;
    overflow: auto;
  }
  .side-card {
    width: auto;
  }
}
</style>
