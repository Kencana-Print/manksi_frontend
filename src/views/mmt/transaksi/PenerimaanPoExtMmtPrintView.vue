<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import api from "@/services/api";
import { format, parseISO, isValid } from "date-fns";

const route = useRoute();
const nomor = String(route.params.nomor || "");

const header = ref<any>(null);
const details = ref<any[]>([]);
const alokasi = ref<any[]>([]);
const ringkasan = ref<any>({ totalTerima: 0, totalFinishing: 0 });
const isLoading = ref(true);
const loadError = ref("");

const safeFormatDate = (value: unknown) => {
  if (!value) return "-";
  try {
    const date =
      value instanceof Date
        ? value
        : typeof value === "string"
          ? parseISO(value)
          : new Date(value as any);
    return isValid(date) ? format(date, "dd MMM yyyy") : "-";
  } catch {
    return "-";
  }
};

const formatNumber = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "0";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
};

const totalPO = computed(() => Number(header.value?.TotalPO || 0));
const sisaKurang = computed(
  () => totalPO.value - Number(ringkasan.value?.totalTerima || 0),
);
const sisaFinishing = computed(
  () => totalPO.value - Number(ringkasan.value?.totalFinishing || 0),
);

onMounted(async () => {
  try {
    const res = await api.get(
      `/mmt/penerimaan-po-ext-mmt/print/${encodeURIComponent(nomor)}`,
    );
    const d = res.data?.data ?? res.data;
    header.value = d?.header || null;
    details.value = Array.isArray(d?.details) ? d.details : [];
    alokasi.value = Array.isArray(d?.alokasi) ? d.alokasi : [];
    ringkasan.value = d?.ringkasan || { totalTerima: 0, totalFinishing: 0 };
    if (!header.value) loadError.value = "Data BPB tidak ditemukan.";
    setTimeout(() => window.print(), 500);
  } catch (e: any) {
    console.error("Gagal memuat data cetak BPB", e);
    loadError.value =
      e?.response?.data?.message || "Gagal memuat data cetak BPB.";
  } finally {
    isLoading.value = false;
  }
});
</script>

<template>
  <div v-if="isLoading" class="loading-screen">Memuat Dokumen Cetak...</div>

  <div v-else-if="loadError" class="loading-screen error-screen">
    {{ loadError }}
  </div>

  <div v-else class="print-container">
    <div id="print-area" class="print-sheet">
      <!-- Header Perusahaan & Judul -->
      <div class="header-section">
        <div class="company-info">
          <h2 class="company-title">CV. KENCANA PRINT</h2>
          <p class="company-address">
            Padakan, RT. 04 / RW. 04, Sawahan<br />
            Ngemplak, Boyolali<br />
            Telp. 0271-740634 Fax. 0271-740634
          </p>
        </div>

        <div class="document-meta">
          <h1 class="document-title">BPB PO EXTERNAL</h1>
          <table class="header-meta-table">
            <tr>
              <td>Date</td>
              <td>: {{ safeFormatDate(header.bpe_tanggal) }}</td>
            </tr>
            <tr>
              <td>Dateline</td>
              <td>: {{ safeFormatDate(header.DatelinePO) }}</td>
            </tr>
            <tr>
              <td>B.P.B. Number</td>
              <td class="font-weight-bold">
                : {{ header.bpe_nomor || "-" }}
              </td>
            </tr>
            <tr>
              <td>Ref P.O. Number</td>
              <td class="font-weight-bold">: {{ header.bpe_po || "-" }}</td>
            </tr>
            <tr>
              <td>Ref SPK / ID</td>
              <td>: {{ header.bpe_spk_nomor || "-" }}</td>
            </tr>
            <tr>
              <td>Cabang</td>
              <td>: {{ header.bpe_cab || "-" }}</td>
            </tr>
          </table>
        </div>
      </div>

      <!-- Informasi Vendor -->
      <div class="vendor-section">
        <div class="vendor-box-title">VENDORS / SUPPLIER</div>
        <div class="vendor-content">
          <div class="vendor-name">{{ header.Supplier || "-" }}</div>
          <div class="vendor-address">
            {{ header.SupAlamat || "" }}
            {{ header.SupKota ? `- ` + header.SupKota : "" }}
          </div>
        </div>
      </div>

      <!-- Layout Utama: Tabel Penerimaan -->
      <div class="main-layout-content">
        <table class="print-table items-table">
          <thead>
            <tr>
              <th class="col-no">No.</th>
              <th class="col-pesanan">Nama Pesanan</th>
              <th class="col-bahan">Bahan</th>
              <th class="col-ukuran">Ukuran</th>
              <th class="col-finishing">Finishing</th>
              <th class="col-jumlah-po">Jumlah PO</th>
              <th class="col-terima">Terima (BPB Ini)</th>
              <th class="col-finishing-qty">Finishing (BPB Ini)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="text-center">1</td>
              <td>
                <div class="item-name">{{ header.NamaSPK || "-" }}</div>
              </td>
              <td class="text-center">{{ header.Bahan || "-" }}</td>
              <td class="text-center">{{ header.Ukuran || "-" }}</td>
              <td>{{ header.FinishingPO || "-" }}</td>
              <td class="text-right font-weight-medium">
                {{ formatNumber(totalPO) }}
              </td>
              <td class="text-right font-weight-medium">
                {{ formatNumber(header.bpe_jumlah) }}
              </td>
              <td class="text-right font-weight-medium">
                {{ formatNumber(header.bpe_finishing) }}
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="font-weight-bold table-footer-row">
              <td colspan="5" class="text-right">TOTAL SUDAH TERIMA :</td>
              <td></td>
              <td class="text-right">
                {{ formatNumber(ringkasan.totalTerima) }}
              </td>
              <td></td>
            </tr>
            <tr class="font-weight-bold table-footer-row">
              <td colspan="5" class="text-right">TOTAL SUDAH FINISHING :</td>
              <td></td>
              <td></td>
              <td class="text-right">
                {{ formatNumber(ringkasan.totalFinishing) }}
              </td>
            </tr>
            <tr class="font-weight-bold table-footer-row grand-total-row">
              <td colspan="5" class="text-right">
                SISA KURANG / SISA FINISHING :
              </td>
              <td></td>
              <td class="text-right" :class="{ neg: sisaKurang < 0 }">
                {{ formatNumber(sisaKurang) }}
              </td>
              <td class="text-right" :class="{ neg: sisaFinishing < 0 }">
                {{ formatNumber(sisaFinishing) }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Rincian Penerimaan per Size (bila ada detail BPB) -->
      <div v-if="details.length" class="alokasi-section">
        <div class="alokasi-title font-weight-bold">
          RINCIAN PENERIMAAN PER SIZE:
        </div>
        <table class="print-table alokasi-table">
          <thead>
            <tr>
              <th class="col-no">No.</th>
              <th>Size</th>
              <th class="col-jml">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(d, idx) in details" :key="idx">
              <td class="text-center col-no">{{ idx + 1 }}</td>
              <td>{{ d.bped_size || "-" }}</td>
              <td class="text-right font-weight-medium">
                {{ formatNumber(d.bped_jumlah) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Tabel Alokasi Pengiriman PO -->
      <div v-if="alokasi.length" class="alokasi-section">
        <div class="alokasi-title font-weight-bold">ALOKASI PENGIRIMAN:</div>
        <table class="print-table alokasi-table">
          <thead>
            <tr>
              <th class="col-no">No.</th>
              <th>Kota / Tujuan</th>
              <th class="col-jml">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(a, idx) in alokasi" :key="idx">
              <td class="text-center col-no">{{ idx + 1 }}</td>
              <td>{{ a.Kota }}</td>
              <td class="text-right font-weight-medium">
                {{ formatNumber(a.Jumlah) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Bagian Catatan / NB -->
      <div class="nb-section">
        <div class="nb-title">Catatan / Keterangan :</div>
        <div class="nb-content">
          {{ header.bpe_ket || "-" }}
        </div>
      </div>

      <!-- Bagian Tanda Tangan -->
      <div class="signature-section">
        <table class="signature-table">
          <tr>
            <td class="text-center" style="width: 33.33%">
              <div class="font-weight-bold mb-1">Dibuat oleh,</div>
            </td>
            <td class="text-center" style="width: 33.33%">
              <div class="font-weight-bold mb-1">Gudang,</div>
            </td>
            <td class="text-center" style="width: 33.33%">
              <div class="font-weight-bold mb-1">Vendor,</div>
            </td>
          </tr>
          <tr>
            <td style="height: 65px"></td>
            <td></td>
            <td></td>
          </tr>
          <tr>
            <td class="text-center font-weight-bold">
              <span class="text-decoration-underline">
                {{
                  header.user_create || "____________________"
                }}
              </span>
            </td>
            <td class="text-center font-weight-bold">
              <span class="text-decoration-underline">
                ____________________
              </span>
            </td>
            <td class="text-center font-weight-bold">
              <span class="text-decoration-underline">
                {{
                  header.Supplier ? "( " + header.Supplier + " )" : "____________________"
                }}
              </span>
            </td>
          </tr>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ---- Layar: putih bersih seperti cetak PO External MMT ---- */
.loading-screen {
  padding: 40px;
  text-align: center;
  font-family: "Arial", sans-serif;
  font-size: 16px;
  color: #555;
}

.error-screen {
  color: #b42318;
}

.print-container {
  font-family: "Arial", sans-serif;
  font-size: 11px;
  color: #000;
  line-height: 1.3;
  background: #fff;
  max-width: 210mm;
  margin: 0 auto;
}

.print-sheet {
  background: #fff;
  width: 100%;
  min-height: 297mm;
  padding: 20px;
  box-sizing: border-box;
  color: #111;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 10.5pt;
}

/* ---- Isi dokumen (selaras PoExternalMmtPrintView) ---- */
.header-section {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 2px solid #0b2f5c;
}

.company-info {
  flex: 1;
}

.document-meta {
  text-align: right;
}

.company-title {
  font-size: 15pt;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: #0b2f5c;
  margin: 0 0 2px 0;
}

.company-address {
  font-size: 8.5pt;
  line-height: 1.3;
  color: #555;
  margin: 0;
}

.document-title {
  font-size: 18pt;
  font-weight: 800;
  letter-spacing: 1px;
  color: #222;
  margin: 0 0 3px 0;
  text-transform: uppercase;
}

.header-meta-table {
  margin-left: auto;
  border-collapse: collapse;
}

.header-meta-table td {
  font-size: 9pt;
  padding: 1px 4px;
  color: #333;
  vertical-align: top;
}

.vendor-section {
  width: 320px;
  margin-bottom: 14px;
}

.vendor-box-title {
  background-color: #0b2f5c;
  color: white;
  font-size: 8pt;
  font-weight: bold;
  letter-spacing: 0.5px;
  padding: 3px 8px;
  display: inline-block;
  border-top-left-radius: 3px;
  border-top-right-radius: 3px;
}

.vendor-content {
  font-size: 9pt;
  border: 1px solid #0b2f5c;
  border-bottom-left-radius: 4px;
  border-bottom-right-radius: 4px;
  border-top-right-radius: 4px;
  background-color: #f9fbfd;
  padding: 6px 9px;
}

.vendor-name {
  font-weight: 700;
}

.vendor-address {
  color: #333;
}

.main-layout-content {
  margin-bottom: 14px;
}

.print-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 9pt;
}

.print-table th,
.print-table td {
  border: 1px solid #bbb;
  padding: 5px 6px;
  vertical-align: middle;
  overflow-wrap: anywhere;
}

.print-table th {
  background-color: #f0f4f8;
  color: #1e293b;
  text-align: center;
  font-weight: 700;
  text-transform: uppercase;
  font-size: 8pt;
  letter-spacing: 0.3px;
}

.items-table .col-no {
  width: 4%;
}
.items-table .col-pesanan {
  width: 24%;
}
.items-table .col-bahan {
  width: 10%;
}
.items-table .col-ukuran {
  width: 9%;
}
.items-table .col-finishing {
  width: 13%;
}
.items-table .col-jumlah-po {
  width: 11%;
}
.items-table .col-terima {
  width: 14%;
}
.items-table .col-finishing-qty {
  width: 15%;
}

.item-name {
  font-weight: 700;
}

.text-center {
  text-align: center;
}

.text-right {
  text-align: right;
}

.table-footer-row {
  background-color: #f8fafc;
}

.grand-total-row {
  background-color: #eaf0f7;
  color: #0b2f5c;
  font-size: 9.5pt;
}

.neg {
  color: #b42318;
}

.alokasi-section {
  width: 100%;
  margin-bottom: 14px;
}

.alokasi-title {
  font-size: 8.5pt;
  color: #0b2f5c;
  margin-bottom: 4px;
}

.alokasi-table {
  font-size: 8pt;
}

.alokasi-table th,
.alokasi-table td {
  padding: 3px 6px;
}

.alokasi-table .col-no {
  width: 32px;
  color: #64748b;
}

.alokasi-table .col-jml {
  width: 120px;
}

.nb-section {
  border: 1px solid #cbd5e1;
  background-color: #f8fafc;
  border-radius: 4px;
  font-size: 9pt;
  min-height: 40px;
  padding: 9px 11px;
  margin-bottom: 22px;
}

.nb-title {
  font-weight: 700;
  color: #555;
  font-size: 8pt;
  text-transform: uppercase;
  margin-bottom: 3px;
}

.nb-content {
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.signature-section {
  margin-top: 28px;
}

.signature-table {
  width: 100%;
  font-size: 9pt;
}

.signature-table .font-weight-bold {
  font-weight: 700;
}

.signature-table .mb-1 {
  margin-bottom: 3px;
}

.signature-table .text-decoration-underline {
  text-decoration: underline;
  text-underline-offset: 2px;
}

@page {
  size: A4 portrait;
  margin: 15mm;
}

@media print {
  body {
    background: white;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  .print-container {
    max-width: none;
    margin: 0;
    background: #fff;
  }

  .print-sheet {
    width: 100%;
    max-width: none;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }

  .print-table thead {
    display: table-header-group;
  }

  .print-table tfoot {
    display: table-row-group;
  }

  .print-table tr,
  .header-section,
  .vendor-section,
  .alokasi-section,
  .nb-section,
  .signature-section {
    page-break-inside: avoid;
    break-inside: avoid;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
</style>
