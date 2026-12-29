<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRoute } from "vue-router";
import api from "@/services/api";

interface PrintData {
  NoPengajuan: string;
  Tanggal: string;
  Gudang: string;
  JenisPengajuan: string;
  Priority: string;
  Keterangan: string;
  Details: {
    Kode: string;
    Nama: string;
    Panjang: number | string | null;
    Lebar: number | string | null;
    Satuan: string;
    QTY: number | string;
    Keterangan: string;
    SPK: string;
    SpkNama: string;
  }[];
}

const route = useRoute();
const data = ref<PrintData | null>(null);
const isLoading = ref(true);

const fmtUkuran = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? ""
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });

onMounted(async () => {
  const nomor = String(route.params.nomor);
  try {
    const res = await api.get(
      `/mmt/bahan-baku-produksi/permintaan-pembelian/print/${encodeURIComponent(nomor)}`,
    );
    data.value = res.data;
    document.title = `Cetak Permintaan Pembelian Bahan - ${nomor}`;

    // Trigger print otomatis setelah DOM dirender
    setTimeout(() => {
      window.print();
    }, 500);
  } catch (error: any) {
    alert(error.response?.data?.message || "Gagal memuat data cetak.");
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <div v-if="isLoading" class="pa-4 text-center">Memuat dokumen...</div>
  <div v-else-if="data" class="print-container">
    <!-- Dua rangkap atas-bawah -->
    <div v-for="copy in 2" :key="copy" class="print-block">
      <div class="header-area">
        <div class="doc-title">PERMINTAAN PEMBELIAN BAHAN</div>
        <div class="logo-area">
          <img src="/logo.png" alt="Kencana Print" style="height: 30px" />
        </div>
      </div>

      <table class="info-table">
        <tr>
          <td width="90">No.Permintaan</td>
          <td width="10">:</td>
          <td width="200">{{ data.NoPengajuan }}</td>
          <td width="60">Gudang</td>
          <td width="10">:</td>
          <td>{{ data.Gudang }}</td>
        </tr>
        <tr>
          <td>Tanggal</td>
          <td>:</td>
          <td>{{ data.Tanggal }}</td>
          <td>Jenis</td>
          <td>:</td>
          <td>{{ data.JenisPengajuan }}</td>
        </tr>
        <tr>
          <td>Keterangan</td>
          <td>:</td>
          <td>{{ data.Keterangan }}</td>
          <td>Priority</td>
          <td>:</td>
          <td>{{ data.Priority }}</td>
        </tr>
      </table>

      <table class="detail-table">
        <thead>
          <tr>
            <th width="30">No</th>
            <th width="100">Kode</th>
            <th>Nama</th>
            <th width="45" class="tr">Panjang</th>
            <th width="45" class="tr">Lebar</th>
            <th width="50">Satuan</th>
            <th width="70" class="tr">Jumlah</th>
            <th width="120">Keterangan</th>
            <th width="130">SPK</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, i) in data.Details" :key="i">
            <td class="tc">{{ Number(i) + 1 }}</td>
            <td>{{ item.Kode }}</td>
            <td>{{ item.Nama }}</td>
            <td class="tr">{{ fmtUkuran(item.Panjang) }}</td>
            <td class="tr">{{ fmtUkuran(item.Lebar) }}</td>
            <td class="tc">{{ item.Satuan }}</td>
            <td class="tr fw">{{ fmtUkuran(item.QTY) }}</td>
            <td>{{ item.Keterangan }}</td>
            <td>
              {{ item.SPK }}
              <div class="spk-nama">{{ item.SpkNama }}</div>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="spacer"></div>

      <div class="ttd-area">
        <div class="ttd-box">
          <div class="ttd-title">Pemohon,</div>
          <div class="ttd-sign">(........................)</div>
          <div class="ttd-name">Admin Gudang</div>
        </div>
        <div class="ttd-box">
          <div class="ttd-title">Mengetahui,</div>
          <div class="ttd-sign">(........................)</div>
          <div class="ttd-name">Kepala Gudang</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@media print {
  @page {
    margin: 10mm;
    size: A4 portrait;
  }
  body {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}

.print-container {
  font-family: Arial, Helvetica, sans-serif;
  font-size: 11px;
  color: #000;
  background: white;
  width: 100%;
  max-width: 210mm;
  margin: 0 auto;
}

.print-block {
  /* (297mm - 2 x margin 10mm) / 2 = 138.5mm; dibulatkan ke bawah agar tidak melompat halaman */
  min-height: 138mm;
  padding: 10mm 15mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  border-bottom: 1px dashed #ccc;
  break-inside: avoid;
  page-break-inside: avoid;
}
.print-block:last-child {
  border-bottom: none;
}

.header-area {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 15px;
}
.doc-title {
  font-size: 16px;
  font-weight: bold;
  letter-spacing: 1px;
}

.info-table {
  width: 100%;
  margin-bottom: 10px;
  line-height: 1.4;
}
.info-table td {
  vertical-align: top;
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 10px;
}
.detail-table th,
.detail-table td {
  border: 1px solid #000;
  padding: 4px 6px;
}
.detail-table th {
  text-align: left;
  background-color: #f5f5f5 !important;
}

.tc {
  text-align: center;
}
.tr {
  text-align: right;
}
.fw {
  font-weight: bold;
}
.spk-nama {
  font-size: 9px;
  color: #444;
}

.spacer {
  flex-grow: 1;
}

.ttd-area {
  display: flex;
  justify-content: space-between;
  margin-top: 20px;
  border-top: 1px solid #000;
  padding-top: 10px;
}
.ttd-box {
  width: 20%;
  text-align: center;
}
.ttd-title {
  margin-bottom: 40px;
}
.ttd-name {
  font-size: 10px;
  margin-top: 5px;
}
</style>
