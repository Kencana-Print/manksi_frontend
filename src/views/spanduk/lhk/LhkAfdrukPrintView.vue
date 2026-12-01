<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute } from "vue-router";
import { useToast } from "vue-toastification";
import * as lhkForm from "@/services/spanduk/lhk/lhkAfdrukFormService";

type LhkAfdrukCetak = Awaited<ReturnType<typeof lhkForm.getById>>;

const route = useRoute();
const toast = useToast();
const isLoading = ref(true);
const data = ref<LhkAfdrukCetak | null>(null);

const loadData = async () => {
  try {
    data.value = await lhkForm.getById(String(route.params.nomor));
    setTimeout(() => window.print(), 600);
  } catch {
    toast.error("Gagal memuat data cetak.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(loadData);

// Tanggal dari server berformat YYYY-MM-DD; dipotong manual agar tidak bergeser zona waktu
const fmtTgl = (v: string | null | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ""));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "-";
};

const fmt = (v: number | null | undefined): string =>
  Number(v ?? 0).toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const fmtInt = (v: number | null | undefined): string =>
  Number(v ?? 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });

// Qty kosong/0 dicetak kosong supaya tabel ukuran mudah dibaca
const fmtQty = (v: number | null | undefined): string =>
  Number(v ?? 0) > 0 ? fmtInt(v) : "";

const rows = computed(() => data.value?.Detail ?? []);

// Daftar 15 ukuran selalu sama di tiap baris, ambil dari baris pertama
const daftarUkuran = computed(() =>
  (rows.value[0]?.Plangkan ?? []).map((p) => p.Ukuran),
);

const qtyUkuran = (idx: number, i: number): number =>
  Number(rows.value[idx]?.Plangkan?.[i]?.Qty ?? 0);

const total = computed(() => {
  const jumlah = (pilih: (r: (typeof rows.value)[number]) => number | null) =>
    rows.value.reduce((s, r) => s + Number(pilih(r) ?? 0), 0);
  return {
    plangkan: jumlah((r) => r.J_Plangkan),
    plangkanBs: jumlah((r) => r.J_Plangkan_BS),
    jMeter: jumlah((r) => r.Jumlah_Meter),
    jMeterBs: jumlah((r) => r.Jumlah_Meter_BS),
  };
});

const adaBs = computed(() => total.value.plangkanBs > 0);

const qtyBsUkuran = (idx: number, i: number): number =>
  Number(rows.value[idx]?.Plangkan?.[i]?.Qty_BS ?? 0);

const totalPerUkuran = computed(() =>
  daftarUkuran.value.map((_, i) =>
    rows.value.reduce((s, r) => s + Number(r.Plangkan?.[i]?.Qty ?? 0), 0),
  ),
);

const totalBsPerUkuran = computed(() =>
  daftarUkuran.value.map((_, i) =>
    rows.value.reduce((s, r) => s + Number(r.Plangkan?.[i]?.Qty_BS ?? 0), 0),
  ),
);
</script>

<template>
  <div v-if="isLoading" class="print-loading">Memuat dokumen...</div>

  <div v-else-if="data" class="print-container">
    <div class="print-page">
      <div class="doc-title">Laporan Hasil Kerja Afdruk</div>

      <table class="info">
        <tr>
          <td width="60">Tanggal</td>
          <td>: {{ fmtTgl(data.Tanggal) }}</td>
        </tr>
        <tr>
          <td>Nomor</td>
          <td>: {{ data.Nomor }}</td>
        </tr>
        <tr>
          <td>Lokasi</td>
          <td>: {{ data.Nama_Pabrik || data.Kode_Pabrik || "-" }}</td>
        </tr>
      </table>

      <!-- Pemakaian bahan (per LHK) -->
      <table v-if="data.Bahan.length > 0" class="detail-table pemakaian">
        <thead>
          <tr>
            <th colspan="4">Pemakaian Bahan</th>
          </tr>
          <tr>
            <th width="30">No</th>
            <th>Bahan</th>
            <th width="80">Qty</th>
            <th width="70">Satuan</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(b, i) in data.Bahan" :key="b.Kode_Bahan">
            <td class="tc">{{ i + 1 }}</td>
            <td>{{ b.Nama_Bahan }}</td>
            <td class="tr">{{ fmt(b.Qty) }}</td>
            <td class="tc">{{ b.Satuan }}</td>
          </tr>
        </tbody>
      </table>

      <!-- Tabel 1: data SPK -->
      <table class="detail-table">
        <thead>
          <tr>
            <th rowspan="2">Nama Order</th>
            <th rowspan="2" width="70">Jumlah<br />Order (Pcs)</th>
            <th colspan="2">Spesifikasi</th>
            <th rowspan="2" width="110">Nomor SPK</th>
            <th colspan="2">J Plangkan</th>
            <th colspan="2">J Meter</th>
            <th rowspan="2" width="160">Keterangan</th>
          </tr>
          <tr>
            <th width="45">P</th>
            <th width="45">L</th>
            <th width="50">Baik</th>
            <th width="50">BS</th>
            <th width="60">Baik</th>
            <th width="60">BS</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, idx) in rows" :key="idx">
            <td>{{ r.Nama_SPK }}</td>
            <td class="tr">{{ fmtInt(r.Jumlah_Order) }}</td>
            <td class="tr">{{ fmt(r.Panjang) }}</td>
            <td class="tr">{{ fmt(r.Lebar) }}</td>
            <td class="tc">{{ r.Nomor_SPK }}</td>
            <td class="tr">{{ fmtInt(r.J_Plangkan) }}</td>
            <td class="tr">{{ fmtInt(r.J_Plangkan_BS) }}</td>
            <td class="tr">{{ fmt(r.Jumlah_Meter) }}</td>
            <td class="tr">{{ fmt(r.Jumlah_Meter_BS) }}</td>
            <td>{{ r.Keterangan || "" }}</td>
          </tr>
          <tr class="row-total">
            <td colspan="5">Total</td>
            <td class="tr">{{ fmtInt(total.plangkan) }}</td>
            <td class="tr">{{ fmtInt(total.plangkanBs) }}</td>
            <td class="tr">{{ fmt(total.jMeter) }}</td>
            <td class="tr">{{ fmt(total.jMeterBs) }}</td>
            <td></td>
          </tr>
        </tbody>
      </table>

      <!-- Tabel 2: Detail Plangkan Baik (ukuran x qty) -->
      <div class="sub-title">Detail Plangkan Baik (Qty per Ukuran)</div>
      <table class="detail-table">
        <thead>
          <tr>
            <th width="110">Nomor SPK</th>
            <th v-for="(u, i) in daftarUkuran" :key="i">{{ fmtInt(u) }}</th>
            <th width="50">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, idx) in rows" :key="idx">
            <td class="tc">{{ r.Nomor_SPK }}</td>
            <td v-for="(_, i) in daftarUkuran" :key="i" class="tr">
              {{ fmtQty(qtyUkuran(idx, i)) }}
            </td>
            <td class="tr">{{ fmtInt(r.J_Plangkan) }}</td>
          </tr>
          <tr class="row-total">
            <td>Total</td>
            <td v-for="(t, i) in totalPerUkuran" :key="i" class="tr">
              {{ fmtQty(t) }}
            </td>
            <td class="tr">{{ fmtInt(total.plangkan) }}</td>
          </tr>
        </tbody>
      </table>

      <!-- Tabel 3: Detail Plangkan BS, hanya bila ada BS -->
      <template v-if="adaBs">
        <div class="sub-title">Detail Plangkan BS (Qty per Ukuran)</div>
        <table class="detail-table">
          <thead>
            <tr>
              <th width="110">Nomor SPK</th>
              <th v-for="(u, i) in daftarUkuran" :key="i">{{ fmtInt(u) }}</th>
              <th width="50">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, idx) in rows" :key="idx">
              <td class="tc">{{ r.Nomor_SPK }}</td>
              <td v-for="(_, i) in daftarUkuran" :key="i" class="tr">
                {{ fmtQty(qtyBsUkuran(idx, i)) }}
              </td>
              <td class="tr">{{ fmtInt(r.J_Plangkan_BS) }}</td>
            </tr>
            <tr class="row-total">
              <td>Total</td>
              <td v-for="(t, i) in totalBsPerUkuran" :key="i" class="tr">
                {{ fmtQty(t) }}
              </td>
              <td class="tr">{{ fmtInt(total.plangkanBs) }}</td>
            </tr>
          </tbody>
        </table>
      </template>

      <div class="print-footer">
        <div class="sign">Mengetahui: 1 <span class="line"></span></div>
        <div class="sign">Mengetahui: 2 <span class="line"></span></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.print-loading {
  padding: 40px;
  text-align: center;
  font-family: sans-serif;
}

.print-container {
  width: 29.7cm;
  margin: 0 auto;
  background: #525659;
  padding: 20px 0;
}

.print-page {
  width: 29.7cm;
  min-height: 21cm;
  padding: 1cm;
  background: white;
  color: black;
  font-family: Arial, sans-serif;
  font-size: 8pt;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
}

.doc-title {
  text-align: center;
  font-weight: bold;
  font-size: 14pt;
  margin-bottom: 10px;
}

.sub-title {
  font-weight: bold;
  font-size: 9pt;
  margin: 14px 0 4px;
}

.info {
  border-collapse: collapse;
  margin-bottom: 8px;
  font-size: 9pt;
}
.info td {
  padding: 1px 0;
  vertical-align: top;
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
}
.detail-table th,
.detail-table td {
  border: 1px solid black;
  padding: 2px 4px;
}
.detail-table th {
  font-weight: normal;
  text-align: center;
  vertical-align: middle;
}
.detail-table thead {
  display: table-header-group; /* header diulang tiap halaman */
}
.detail-table tr {
  page-break-inside: avoid;
}
.pemakaian {
  width: 50%;
  margin-bottom: 8px;
}
.row-total td {
  font-weight: bold;
}

.tc {
  text-align: center;
}
.tr {
  text-align: right;
}

.print-footer {
  display: flex;
  gap: 60px;
  margin-top: 30px;
  padding-left: 40px;
  font-size: 9pt;
  page-break-inside: avoid;
}
.sign .line {
  display: inline-block;
  width: 160px;
  border-bottom: 1px solid black;
}

@media print {
  .print-container {
    width: 100%;
    padding: 0;
    background: none;
  }
  .print-page {
    width: 100%;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }
  @page {
    size: A4 landscape;
    margin: 1cm;
  }
}
</style>
