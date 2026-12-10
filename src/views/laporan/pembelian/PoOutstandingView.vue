<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import {
  poOutstandingService,
  type PoOutstandingRow,
  type PoOutstandingDetailRow,
  type PoOutstandingJenisFilter,
} from "@/services/laporan/pembelian/poOutstandingService";
import { IconClipboardList } from "@tabler/icons-vue";
import { formatTanggal } from "@/utils/dateFormat";
import { exportExcel, type ExcelColumn } from "@/utils/excelExport";

const toast = useToast();
const baseBrowseRef = ref<InstanceType<typeof BaseBrowse> | null>(null);

interface HeaderDef {
  title: string;
  key: keyof PoOutstandingRow;
  width: string;
  align?: "center" | "end";
  fixed?: boolean;
}

// ── Filter: periode (tanggal PO, default awal bulan s/d hari ini) & jenis ──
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
const jenis = ref<PoOutstandingJenisFilter>("ALL");

watch([startDate, endDate, jenis], () => {
  fetchData();
});

// ── Data ──
const items = ref<PoOutstandingRow[]>([]);
const isLoading = ref(false);

// ── Expand state: rincian dimuat saat baris dibuka, di-cache per id PO ──
type ExpandedItem = number | string | { id?: number };
const expandedRows = ref<ExpandedItem[]>([]);
const detailData = ref<Record<number, PoOutstandingDetailRow[]>>({});
const detailLoading = ref<Record<number, boolean>>({});
const detailFilter = ref<Record<number, string>>({});

const headers: HeaderDef[] = [
  { title: "Tanggal", key: "Tanggal", width: "100px", align: "center" },
  { title: "Nomor PO", key: "Nomor", width: "150px", fixed: true },
  { title: "Tipe", key: "Tipe", width: "90px" },
  { title: "Jenis", key: "Jenis", width: "100px" },
  { title: "Kode Supp", key: "KodeSupplier", width: "90px" },
  { title: "Supplier", key: "Supplier", width: "220px" },
  { title: "Qty PO", key: "QtyPo", width: "100px", align: "end" },
  { title: "Qty Terima", key: "QtyTerima", width: "100px", align: "end" },
  { title: "Sisa", key: "Sisa", width: "100px", align: "end" },
  { title: "Umur (hr)", key: "Umur", width: "80px", align: "end" },
  { title: "Janji Kirim", key: "TglJanji", width: "110px", align: "center" },
  { title: "Cabang", key: "Cabang", width: "80px", align: "center" },
];

const numFmt = (v: number | string | null | undefined) =>
  v ? Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "";

const tgl = (v: string | null | undefined) =>
  v ? formatTanggal(String(v)) : "";

const tipeLabel = (t: string) => (t === "BAHAN" ? "Bahan" : "Non Bahan");

// Slot/row dari BaseBrowse bisa berbentuk { raw } atau item langsung
const rowOf = (item: unknown): PoOutstandingRow => {
  const wrapped = item as { raw?: PoOutstandingRow };
  return (wrapped.raw ?? item) as PoOutstandingRow;
};

const idOf = (v: ExpandedItem): number =>
  typeof v === "object" && v !== null ? Number(v.id) : Number(v);

const fetchData = async () => {
  isLoading.value = true;
  // Data dimuat ulang: buang cache rincian & tutup semua expand
  detailData.value = {};
  detailFilter.value = {};
  expandedRows.value = [];
  try {
    const res = await poOutstandingService.getPoOutstanding({
      startDate: startDate.value,
      endDate: endDate.value,
      jenis: jenis.value,
    });
    items.value = res.data.data || [];
  } catch (e) {
    const err = e as { response?: { data?: { message?: string } } };
    toast.error(err.response?.data?.message || "Gagal memuat data.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(fetchData);

const loadDetail = async (id: number) => {
  if (!id || detailData.value[id] || detailLoading.value[id]) return;
  const row = items.value.find((r) => r.id === id);
  if (!row) return;
  detailLoading.value = { ...detailLoading.value, [id]: true };
  try {
    const res = await poOutstandingService.getDetail(row.Tipe, row.Nomor);
    detailData.value = {
      ...detailData.value,
      [id]: res.data.data as PoOutstandingDetailRow[],
    };
  } catch (e) {
    const err = e as { response?: { data?: { message?: string } } };
    toast.error(err.response?.data?.message || "Gagal memuat rincian PO.");
    detailData.value = { ...detailData.value, [id]: [] };
  } finally {
    detailLoading.value = { ...detailLoading.value, [id]: false };
  }
};

const onUpdateExpanded = async (val: ExpandedItem[]) => {
  expandedRows.value = val;
  await Promise.all(val.map((v) => loadDetail(idOf(v))));
};

// ── Filter & total rincian per PO ──
const filteredDetail = (id: number): PoOutstandingDetailRow[] => {
  const rows = detailData.value[id] ?? [];
  const q = (detailFilter.value[id] ?? "").trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    [r.Kode, r.Nama, r.Supplier, r.SPK, r.NamaSPK, r.NoBPB].some((v) =>
      String(v ?? "")
        .toLowerCase()
        .includes(q),
    ),
  );
};

const totalOf = (id: number) => {
  const t = { QtyPO: 0, Sisa: 0, QtyCommit: 0, QtyBPB: 0, QtyRetur: 0 };
  for (const r of filteredDetail(id)) {
    t.QtyPO += Number(r.QtyPO) || 0;
    t.Sisa += Number(r.Sisa) || 0;
    t.QtyCommit += Number(r.QtyCommit) || 0;
    t.QtyBPB += Number(r.QtyBPB) || 0;
    t.QtyRetur += Number(r.QtyRetur) || 0;
  }
  return t;
};

// Kolom Supplier & SPK hanya muncul bila PO punya data itu (Rekap Belanja)
const adaSupplier = (id: number): boolean =>
  (detailData.value[id] ?? []).some((r) => !!r.Supplier);

// Commit kirim dan retur hanya ada di PO Bahan
const jmlKolom = (row: PoOutstandingRow): number =>
  3 + (adaSupplier(row.id) ? 2 : 0) + 2 + (row.Tipe === "BAHAN" ? 5 : 0) + 3;

// ── Row coloring: baris yang janji kirimnya sudah lewat ditandai merah muda ──
const rowPropsFn = (data: unknown) => {
  const r = rowOf((data as { item?: unknown }).item);
  if (r?.Telat) return { style: "background:#fff1f0" };
  return {};
};

// ── Summary footer: hanya kolom qty ──
const sumQty = (
  rows: PoOutstandingRow[],
  key: "QtyPo" | "QtyTerima" | "Sisa",
) =>
  numFmt(
    Math.round(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0) * 100) / 100,
  );

const summaryFormatters = {
  QtyPo: (rows: PoOutstandingRow[]) => sumQty(rows, "QtyPo"),
  QtyTerima: (rows: PoOutstandingRow[]) => sumQty(rows, "QtyTerima"),
  Sisa: (rows: PoOutstandingRow[]) => sumQty(rows, "Sisa"),
};

// ── Export: baris PO (tebal, biru muda) diikuti rincian barang & BPB-nya ──
const isExporting = ref(false);

const qtyCol = (header: string, key: string): ExcelColumn => ({
  header,
  key,
  width: 12,
  align: "right",
  numFmt: "#,##0.##",
});

const exportColumns: ExcelColumn[] = [
  { header: "Tanggal PO", key: "tanggal", width: 12, align: "center" },
  { header: "Nomor PO", key: "nomor", width: 18 },
  { header: "Tipe", key: "tipe", width: 11 },
  { header: "Jenis", key: "jenis", width: 13 },
  { header: "Kode Supplier", key: "kodeSup", width: 12 },
  { header: "Supplier", key: "supplier", width: 28 },
  qtyCol("Qty PO", "qtyPo"),
  qtyCol("Qty Terima", "qtyTerima"),
  qtyCol("Sisa", "sisa"),
  { header: "Umur (hr)", key: "umur", width: 10, align: "right" },
  { header: "Janji Kirim", key: "janji", width: 12, align: "center" },
  { header: "Cabang", key: "cabang", width: 9, align: "center" },
  { header: "Kode Barang", key: "kode", width: 14 },
  { header: "Nama Barang", key: "nama", width: 30 },
  { header: "Satuan", key: "satuan", width: 9, align: "center" },
  { header: "Supplier Item", key: "supItem", width: 24 },
  { header: "SPK", key: "spk", width: 18 },
  { header: "Nama SPK", key: "namaSpk", width: 26 },
  qtyCol("Jml PO", "jmlPo"),
  qtyCol("Sisa Barang", "sisaItem"),
  { header: "Tgl Commit", key: "tglCommit", width: 12, align: "center" },
  qtyCol("Jml Commit", "jmlCommit"),
  { header: "No BPB", key: "noBpb", width: 18 },
  { header: "Tgl BPB", key: "tglBpb", width: 12, align: "center" },
  qtyCol("Jml BPB", "jmlBpb"),
  { header: "No Retur", key: "noRetur", width: 18 },
  { header: "Tgl Retur", key: "tglRetur", width: 12, align: "center" },
  qtyCol("Jml Retur", "jmlRetur"),
];

const onExport = async () => {
  if (isExporting.value) return;

  // Data yang sedang tampil: sudah kena search box + filter kolom BaseBrowse
  const masters: PoOutstandingRow[] =
    baseBrowseRef.value?.getFilteredItems?.() ?? items.value ?? [];
  if (!masters.length) {
    toast.warning("Tidak ada data untuk diexport.");
    return;
  }

  isExporting.value = true;
  try {
    // Muat rincian PO yang belum ada di cache (5 request paralel)
    const belum = masters.filter((m) => !detailData.value[m.id]);
    for (let i = 0; i < belum.length; i += 5) {
      await Promise.all(belum.slice(i, i + 5).map((m) => loadDetail(m.id)));
    }

    const rows: Record<string, string | number | boolean>[] = [];
    for (const m of masters) {
      rows.push({
        _master: true,
        tanggal: tgl(m.Tanggal),
        nomor: m.Nomor,
        tipe: tipeLabel(m.Tipe),
        jenis: m.Jenis,
        kodeSup: m.KodeSupplier,
        supplier: m.Supplier,
        qtyPo: Number(m.QtyPo) || 0,
        qtyTerima: Number(m.QtyTerima) || 0,
        sisa: Number(m.Sisa) || 0,
        umur: Number(m.Umur) || 0,
        janji: tgl(m.TglJanji),
        cabang: m.Cabang,
      });

      for (const d of detailData.value[m.id] ?? []) {
        rows.push({
          kode: d.Kode,
          nama: d.Nama,
          satuan: d.Satuan,
          supItem: d.Supplier,
          spk: d.SPK,
          namaSpk: d.NamaSPK,
          jmlPo: d.Awal ? Number(d.QtyPO) || 0 : "",
          sisaItem: d.Awal ? Number(d.Sisa) || 0 : "",
          tglCommit: tgl(d.TglCommit),
          jmlCommit: d.QtyCommit ? Number(d.QtyCommit) : "",
          noBpb: d.NoBPB,
          tglBpb: tgl(d.TglBPB),
          jmlBpb: d.QtyBPB ? Number(d.QtyBPB) : "",
          noRetur: d.NoRetur,
          tglRetur: tgl(d.TglRetur),
          jmlRetur: d.QtyRetur ? Number(d.QtyRetur) : "",
        });
      }
    }

    await exportExcel(`PO_Outstanding_${getToday()}.xlsx`, [
      {
        sheetName: "PO Outstanding",
        title: `Laporan PO Outstanding (Tgl PO: ${tgl(startDate.value)} s/d ${tgl(endDate.value)})`,
        columns: exportColumns,
        rows,
        zebra: false,
        rowStyleFn: (r) =>
          r._master ? { bold: true, fillColor: "E3F2FD" } : null,
      },
    ]);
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
    title="PO Outstanding"
    menu-id="975"
    :icon="IconClipboardList"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:filter-state="filterState"
    :can-export="true"
    show-expand
    item-value="id"
    v-model:expanded="expandedRows"
    :row-props-fn="rowPropsFn"
    :summary-columns="['QtyPo', 'QtyTerima', 'Sisa']"
    :summary-formatters="summaryFormatters"
    @refresh="fetchData"
    @export="onExport"
    @update:expanded="onUpdateExpanded"
  >
    <template #filter-left>
      <div class="f-group">
        <span class="f-label">Tgl PO</span>
        <input type="date" v-model="startDate" class="f-date" />
        <span class="f-sep">s/d</span>
        <input type="date" v-model="endDate" class="f-date" />
      </div>
      <div class="f-divider" />
      <div class="f-group">
        <span class="f-label">Jenis</span>
        <select v-model="jenis" class="f-select">
          <option value="ALL">Semua</option>
          <option value="BAHAN">PO Bahan</option>
          <option value="NON_BAHAN">PO Non Bahan</option>
        </select>
      </div>
    </template>

    <template #item.Tanggal="{ item }">
      {{ tgl(rowOf(item).Tanggal) }}
    </template>
    <template #item.Tipe="{ item }">
      {{ tipeLabel(rowOf(item).Tipe) }}
    </template>
    <template
      v-for="col in ['QtyPo', 'QtyTerima']"
      :key="col"
      v-slot:[`item.${col}`]="{ item }"
    >
      <span class="num-cell">{{
        numFmt(rowOf(item)[col as "QtyPo" | "QtyTerima"])
      }}</span>
    </template>
    <template #item.Sisa="{ item }">
      <span class="num-cell sisa-cell">{{ numFmt(rowOf(item).Sisa) }}</span>
    </template>
    <template #item.Umur="{ item }">
      <span class="num-cell">{{ rowOf(item).Umur }}</span>
    </template>
    <template #item.TglJanji="{ item }">
      <span :class="{ 'janji-telat': rowOf(item).Telat }">
        {{ tgl(rowOf(item).TglJanji) }}
      </span>
    </template>

    <!-- Rincian barang & BPB per PO -->
    <template #detail="{ item }">
      <div class="expand-wrap">
        <v-progress-linear
          v-if="detailLoading[rowOf(item).id]"
          indeterminate
          color="primary"
          height="2"
        />

        <div
          v-else-if="!detailData[rowOf(item).id]?.length"
          class="text-caption text-grey font-italic px-2 py-2"
        >
          Tidak ada rincian data untuk PO ini.
        </div>

        <template v-else>
          <div class="tbl-header">
            Rincian Barang & BPB — {{ rowOf(item).Nomor }}
          </div>
          <div class="filter-bar-detail">
            <input
              v-model="detailFilter[rowOf(item).id]"
              type="text"
              class="f-date detail-filter"
              placeholder="Filter kode / nama / supplier / SPK / No BPB..."
            />
          </div>
          <div class="tbl-wrap">
            <table class="gt">
              <thead>
                <tr>
                  <th style="width: 100px">Kode</th>
                  <th style="min-width: 180px">Nama</th>
                  <th style="width: 70px; text-align: center">Satuan</th>
                  <template v-if="adaSupplier(rowOf(item).id)">
                    <th style="width: 160px">Supplier</th>
                    <th style="width: 170px">SPK</th>
                  </template>
                  <th style="width: 90px; text-align: right">Qty PO</th>
                  <th style="width: 90px; text-align: right">Sisa</th>
                  <template v-if="rowOf(item).Tipe === 'BAHAN'">
                    <th style="width: 90px; text-align: center">Tgl Commit</th>
                    <th style="width: 90px; text-align: right">Qty Commit</th>
                  </template>
                  <th style="width: 120px">No. BPB</th>
                  <th style="width: 90px; text-align: center">Tgl BPB</th>
                  <th style="width: 90px; text-align: right">Qty BPB</th>
                  <template v-if="rowOf(item).Tipe === 'BAHAN'">
                    <th style="width: 120px">No. Retur</th>
                    <th style="width: 90px; text-align: center">Tgl Retur</th>
                    <th style="width: 90px; text-align: right">Qty Retur</th>
                  </template>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(det, idx) in filteredDetail(rowOf(item).id)"
                  :key="idx"
                  class="tr-detail"
                  :class="{ 'row-awal': det.Awal }"
                >
                  <td class="fw text-primary">
                    {{ det.Awal ? det.Kode : "" }}
                  </td>
                  <td class="fw">{{ det.Awal ? det.Nama : "" }}</td>
                  <td class="tc">{{ det.Awal ? det.Satuan : "" }}</td>
                  <template v-if="adaSupplier(rowOf(item).id)">
                    <td>{{ det.Awal ? det.Supplier : "" }}</td>
                    <td>
                      <template v-if="det.Awal">
                        {{ det.SPK }}
                        <span v-if="det.NamaSPK" class="text-grey">
                          — {{ det.NamaSPK }}</span
                        >
                      </template>
                    </td>
                  </template>
                  <td class="tr fw text-success">
                    {{ det.Awal ? numFmt(det.QtyPO) : "" }}
                  </td>
                  <td
                    class="tr fw"
                    :class="{ 'text-error': det.Awal && det.Sisa > 0 }"
                  >
                    {{ det.Awal ? numFmt(det.Sisa) : "" }}
                  </td>
                  <template v-if="rowOf(item).Tipe === 'BAHAN'">
                    <td class="tc">{{ tgl(det.TglCommit) }}</td>
                    <td class="tr">{{ numFmt(det.QtyCommit) }}</td>
                  </template>
                  <td class="fw-mono">{{ det.NoBPB }}</td>
                  <td class="tc">{{ tgl(det.TglBPB) }}</td>
                  <td class="tr fw text-info">{{ numFmt(det.QtyBPB) }}</td>
                  <template v-if="rowOf(item).Tipe === 'BAHAN'">
                    <td class="fw-mono text-error">{{ det.NoRetur }}</td>
                    <td class="tc text-error">{{ tgl(det.TglRetur) }}</td>
                    <td class="tr fw text-error">
                      {{ numFmt(det.QtyRetur) }}
                    </td>
                  </template>
                </tr>
                <tr v-if="!filteredDetail(rowOf(item).id).length">
                  <td
                    :colspan="jmlKolom(rowOf(item))"
                    class="tc text-grey"
                    style="height: 32px"
                  >
                    Tidak ada data yang cocok dengan filter.
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="tr-total">
                  <td :colspan="adaSupplier(rowOf(item).id) ? 5 : 3">TOTAL</td>
                  <td class="tr">
                    {{ numFmt(totalOf(rowOf(item).id).QtyPO) }}
                  </td>
                  <td class="tr">{{ numFmt(totalOf(rowOf(item).id).Sisa) }}</td>
                  <template v-if="rowOf(item).Tipe === 'BAHAN'">
                    <td></td>
                    <td class="tr">
                      {{ numFmt(totalOf(rowOf(item).id).QtyCommit) }}
                    </td>
                  </template>
                  <td></td>
                  <td></td>
                  <td class="tr">
                    {{ numFmt(totalOf(rowOf(item).id).QtyBPB) }}
                  </td>
                  <template v-if="rowOf(item).Tipe === 'BAHAN'">
                    <td></td>
                    <td></td>
                    <td class="tr">
                      {{ numFmt(totalOf(rowOf(item).id).QtyRetur) }}
                    </td>
                  </template>
                </tr>
              </tfoot>
            </table>
          </div>
        </template>
      </div>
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
  color: #cc0000;
}
.janji-telat {
  color: #cc0000;
  font-weight: 700;
}

/* ── Rincian (expand) ── */
.expand-wrap {
  background: #eceff1;
  padding-bottom: 8px;
}
.tbl-header {
  background: #37474f;
  color: white;
  padding: 5px 10px;
  font-size: 11px;
  font-weight: 700;
}
.filter-bar-detail {
  padding: 6px 8px;
  background: #f5f7f9;
  border: 1px solid #bdbdbd;
  border-top: none;
}
.detail-filter {
  width: 320px;
}
.tbl-wrap {
  overflow-x: auto;
  border: 1px solid #bdbdbd;
  border-top: none;
  background: white;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.gt thead th {
  background: #f0f4f8;
  border: 1px solid #bdbdbd;
  padding: 5px 6px;
  font-size: 10px;
  font-weight: 700;
  position: sticky;
  top: 0;
  z-index: 1;
  text-align: left;
}
.gt tbody td {
  border: 1px solid #e8e8e8;
  height: 26px;
  padding: 0 6px;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tr-detail td {
  background: #fafafa;
}
.tr-detail:hover td {
  background: #e3f2fd;
}
.row-awal td {
  border-top: 2px solid #90a4ae;
}
.tr-total td {
  background: #e8eef3;
  font-weight: 700;
  border-top: 2px solid #607d8b;
  position: sticky;
  bottom: 0;
}

.fw {
  font-weight: 700;
}
.fw-mono {
  font-family: monospace;
  font-size: 11px;
}
.tc {
  text-align: center;
}
.tr {
  text-align: right;
}
.text-primary {
  color: #1565c0;
}
.text-grey {
  color: #9e9e9e;
}
.text-error {
  color: #d32f2f !important;
}
.text-info {
  color: #0288d1 !important;
}
.text-success {
  color: #2e7d32 !important;
}
</style>
