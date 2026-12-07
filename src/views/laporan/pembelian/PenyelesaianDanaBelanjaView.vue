<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import {
  penyelesaianDanaBelanjaService,
  type LaporanPenyelesaian,
} from "@/services/laporan/pembelian/penyelesaianDanaBelanjaService";
import { IconClipboardList } from "@tabler/icons-vue";
import { formatTanggal } from "@/utils/dateFormat";
import { exportExcelSingle, type ExcelColumn } from "@/utils/excelExport";

const toast = useToast();
const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

type ModeTampil = "PD" | "PURCHASING" | "SUMBER" | "ITEM";
type Baris = Record<string, string | number>;

interface HeaderDef {
  title: string;
  key: string;
  width: string;
  align?: "center" | "end";
  fixed?: boolean;
}

// ── Filter ──
const filterState = ref<Record<string, unknown>>({});
const getToday = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const getAwalBulan = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
};

const startDate = ref(getAwalBulan());
const endDate = ref(getToday());
const pemilik = ref("");
const mode = ref<ModeTampil>("PD");

const MODE_LABEL: Record<ModeTampil, string> = {
  PD: "Per PD",
  PURCHASING: "Per Purchasing",
  SUMBER: "Per Sumber Dana",
  ITEM: "Rincian Item",
};

// ── Data ──
const kosong: LaporanPenyelesaian = {
  rows: [],
  perPurchasing: [],
  perSumber: [],
  lihatSemua: false,
};
const laporan = ref<LaporanPenyelesaian>(kosong);
const daftarPemilik = ref<{ value: string; label: string }[]>([]);
const isLoading = ref(false);

const fetchData = async () => {
  isLoading.value = true;
  try {
    const res = await penyelesaianDanaBelanjaService.getLaporan({
      dari: startDate.value,
      sampai: endDate.value,
      pemilik: pemilik.value,
    });
    const d = (res.data.data as LaporanPenyelesaian) ?? kosong;
    laporan.value = d;
    // Daftar purchasing diambil dari hasil tanpa filter pemilik, lalu dipertahankan
    if (!pemilik.value) {
      const unik = new Map<string, string>();
      for (const p of d.perPurchasing)
        if (p.pemilik && !unik.has(p.pemilik))
          unik.set(p.pemilik, `${p.pemilik} - ${p.laciNama}`);
      daftarPemilik.value = [...unik].map(([value, label]) => ({
        value,
        label,
      }));
    }
  } catch (e) {
    const err = e as { response?: { data?: { message?: string } } };
    toast.error(err.response?.data?.message || "Gagal memuat data.");
  } finally {
    isLoading.value = false;
  }
};

watch([startDate, endDate, pemilik], () => {
  if (startDate.value && endDate.value) fetchData();
});
onMounted(fetchData);

// ── Kolom per tampilan ──
const UANG: Pick<HeaderDef, "width" | "align"> = {
  width: "110px",
  align: "end",
};

const headersByMode: Record<ModeTampil, HeaderDef[]> = {
  PD: [
    { title: "Tgl Serah", key: "tglSerah", width: "100px", align: "center" },
    { title: "No PD", key: "nomor", width: "170px", fixed: true },
    { title: "Purchasing", key: "pemilik", width: "100px" },
    { title: "Laci", key: "laciNama", width: "170px" },
    { title: "Diserahkan", key: "diserahkan", ...UANG },
    { title: "Kas", key: "kas", ...UANG },
    { title: "ATM", key: "atm", ...UANG },
    { title: "Terpakai", key: "terpakai", ...UANG },
    { title: "Sisa", key: "sisa", ...UANG },
    { title: "No BKK", key: "bkk", width: "150px" },
    {
      title: "Tgl Selesai",
      key: "tglSelesai",
      width: "100px",
      align: "center",
    },
  ],
  PURCHASING: [
    { title: "Purchasing", key: "pemilik", width: "110px", fixed: true },
    { title: "Laci", key: "laciNama", width: "200px" },
    { title: "Jml PD", key: "jumlah", width: "80px", align: "end" },
    { title: "Diserahkan", key: "diserahkan", ...UANG },
    { title: "Kas", key: "kas", ...UANG },
    { title: "ATM", key: "atm", ...UANG },
    { title: "Terpakai", key: "terpakai", ...UANG },
    { title: "Sisa", key: "sisa", ...UANG },
  ],
  SUMBER: [
    { title: "Sumber Dana", key: "jenis", width: "220px", fixed: true },
    { title: "Jml Item", key: "jumlah", width: "90px", align: "end" },
    { title: "Kas", key: "kas", ...UANG },
    { title: "ATM", key: "atm", ...UANG },
    { title: "Total", key: "terpakai", ...UANG },
  ],
  ITEM: [
    { title: "Tgl Serah", key: "tglSerah", width: "100px", align: "center" },
    { title: "No PD", key: "nomor", width: "170px", fixed: true },
    { title: "Purchasing", key: "pemilik", width: "100px" },
    { title: "Sumber Dana", key: "jenis", width: "160px" },
    { title: "Referensi", key: "ref", width: "150px" },
    { title: "Uraian", key: "uraian", width: "280px" },
    { title: "Qty", key: "qty", width: "80px", align: "end" },
    { title: "Harga", key: "harga", ...UANG },
    { title: "Total", key: "total", ...UANG },
    { title: "Sumber Bayar", key: "sumber", width: "110px" },
    { title: "Kas", key: "kas", ...UANG },
    { title: "ATM", key: "atm", ...UANG },
  ],
};

const summaryByMode: Record<ModeTampil, string[]> = {
  PD: ["diserahkan", "kas", "atm", "terpakai", "sisa"],
  PURCHASING: ["jumlah", "diserahkan", "kas", "atm", "terpakai", "sisa"],
  SUMBER: ["jumlah", "kas", "atm", "terpakai"],
  ITEM: ["total", "kas", "atm"],
};

const headers = computed(() => headersByMode[mode.value]);
const summaryColumns = computed(() => summaryByMode[mode.value]);

const items = computed<Baris[]>(() => {
  const d = laporan.value;
  let rows: Baris[] = [];
  if (mode.value === "PD") {
    rows = d.rows.map((r) => ({
      nomor: r.nomor,
      tglSerah: r.tglSerah,
      pemilik: r.pemilik,
      laciNama: r.laciNama,
      diserahkan: r.diserahkan,
      kas: r.kas,
      atm: r.atm,
      terpakai: r.terpakai,
      sisa: r.sisa,
      bkk: r.bkk,
      tglSelesai: r.tglSelesai,
    }));
  } else if (mode.value === "PURCHASING") {
    rows = d.perPurchasing.map((p) => ({ ...p }));
  } else if (mode.value === "SUMBER") {
    rows = d.perSumber.map((s) => ({ ...s }));
  } else {
    rows = d.rows.flatMap((r) =>
      r.items.map((i) => ({
        nomor: r.nomor,
        tglSerah: r.tglSerah,
        pemilik: r.pemilik,
        ...i,
      })),
    );
  }
  return rows.map((r, i) => ({ id: i + 1, ...r }));
});

// ── Format ──
const numFmt = (v: string | number | null | undefined) =>
  Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });

const rowOf = (item: unknown): Baris => {
  const wrapped = item as { raw?: Baris };
  return (wrapped.raw ?? item) as Baris;
};

const NUM_KEYS = [
  "jumlah",
  "diserahkan",
  "kas",
  "atm",
  "terpakai",
  "sisa",
  "qty",
  "harga",
  "total",
];
const TGL_KEYS = ["tglSerah", "tglSelesai"];

const sumKey = (rows: Baris[], key: string) =>
  numFmt(
    Math.round(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0) * 100) / 100,
  );
const summaryFormatters = Object.fromEntries(
  NUM_KEYS.map((k) => [k, (rows: Baris[]) => sumKey(rows, k)]),
);

// ── Export (tampilan yang sedang aktif) ──
const isExporting = ref(false);

const onExport = async () => {
  const dataToExport: Baris[] =
    baseBrowseRef.value?.getFilteredItems?.() ?? items.value ?? [];
  if (!dataToExport.length) {
    toast.warning("Tidak ada data untuk diexport.");
    return;
  }

  isExporting.value = true;
  try {
    const columns: ExcelColumn[] = headers.value.map((h) => ({
      header: h.title,
      key: h.key,
      width: Math.max(10, Math.round(parseInt(h.width) / 7)),
      align: h.align ?? "left",
      numFmt: NUM_KEYS.includes(h.key) ? "#,##0.##" : undefined,
    }));

    const rows = dataToExport.map((it) => {
      const row: Record<string, string | number> = {};
      columns.forEach((c) => {
        const val = it[c.key];
        if (TGL_KEYS.includes(c.key))
          row[c.key] = val ? formatTanggal(String(val)) : "";
        else row[c.key] = val ?? "";
      });
      return row;
    });

    const buyer = pemilik.value ? `  |  Purchasing: ${pemilik.value}` : "";
    await exportExcelSingle(
      `Penyelesaian_Dana_Belanja_${MODE_LABEL[mode.value].replace(/\s/g, "_")}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      "Penyelesaian Dana Belanja",
      columns,
      rows,
      `Laporan Penyelesaian Dana Belanja (${MODE_LABEL[mode.value]})  |  Tgl Serah: ${formatTanggal(startDate.value)} s/d ${formatTanggal(endDate.value)}${buyer}`,
    );
    toast.success("Berhasil export data.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat export.");
  } finally {
    isExporting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    ref="baseBrowseRef"
    title="Penyelesaian Dana Belanja"
    menu-id="975"
    :icon="IconClipboardList"
    :headers="headers"
    :items="items"
    :is-loading="isLoading"
    v-model:filter-state="filterState"
    :can-export="true"
    item-value="id"
    :summary-columns="summaryColumns"
    :summary-formatters="summaryFormatters"
    @refresh="fetchData"
    @export="onExport"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tgl Serah</span>
        <input type="date" v-model="startDate" class="f-date" />
        <span class="f-sep">s/d</span>
        <input type="date" v-model="endDate" class="f-date" />
      </div>
      <template v-if="laporan.lihatSemua">
        <div class="f-divider" />
        <div class="f-group">
          <span class="f-label">Purchasing</span>
          <select v-model="pemilik" class="f-select">
            <option value="">Semua</option>
            <option v-for="p in daftarPemilik" :key="p.value" :value="p.value">
              {{ p.label }}
            </option>
          </select>
        </div>
      </template>
      <div class="f-divider" />
      <div class="f-group">
        <span class="f-label">Tampilan</span>
        <select v-model="mode" class="f-select">
          <option v-for="(label, k) in MODE_LABEL" :key="k" :value="k">
            {{ label }}
          </option>
        </select>
      </div>
    </template>

    <template
      v-for="col in TGL_KEYS"
      :key="col"
      v-slot:[`item.${col}`]="{ item }"
    >
      {{ rowOf(item)[col] ? formatTanggal(String(rowOf(item)[col])) : "" }}
    </template>
    <template
      v-for="col in NUM_KEYS.filter((k) => k !== 'sisa')"
      :key="col"
      v-slot:[`item.${col}`]="{ item }"
    >
      <span class="num-cell">{{ numFmt(rowOf(item)[col]) }}</span>
    </template>
    <template #item.sisa="{ item }">
      <span
        class="num-cell sisa-cell"
        :class="{ 'sisa-minus': Number(rowOf(item).sisa) < 0 }"
        >{{ numFmt(rowOf(item).sisa) }}</span
      >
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
  font-size: 11px;
  font-weight: 700;
  color: #555;
  white-space: nowrap;
}
.f-sep {
  font-size: 11px;
  color: #777;
}
.f-date,
.f-select {
  height: 28px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 11px;
  outline: none;
  background: white;
  color: #212121;
}
.f-date:focus,
.f-select:focus {
  border-color: #1565c0;
}
.f-divider {
  width: 1px;
  height: 20px;
  background: #ddd;
  margin: 0 8px;
}

.num-cell {
  font-variant-numeric: tabular-nums;
}
.sisa-cell {
  font-weight: 700;
}
.sisa-minus {
  color: #cc0000;
}
</style>
