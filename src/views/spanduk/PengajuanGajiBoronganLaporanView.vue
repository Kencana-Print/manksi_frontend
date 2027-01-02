<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import logoKencana from "@/assets/logo.png";
import * as formSvc from "@/services/spanduk/pengajuanGajiBoronganFormService";
import type { DetailPengajuan } from "@/services/spanduk/pengajuanGajiBoronganFormService";
import { formatTanggal } from "@/utils/dateFormat";

const route = useRoute();
const detail = ref<DetailPengajuan | null>(null);
const isLoading = ref(true);
const pesan = ref("");

const BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const BULAN_PANJANG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

// dd Bulan yyyy, mis. 01 Januari 2027
const tglPanjang = (tgl: string): string => {
  const [y, m, d] = tgl.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${BULAN_PANJANG[m - 1]} ${y}`;
};

// dd-Mmm-yy, sama dengan format Excel
const tglPendek = (tgl: string): string => {
  const [y, m, d] = tgl.split("-").map(Number);
  return `${String(d).padStart(2, "0")}-${BULAN[m - 1]}-${String(y).slice(2)}`;
};

const fmtRp = (v: number): string =>
  Math.round(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });

const fmtWaktu = (v: string | null | undefined): string =>
  v ? `${formatTanggal(v.slice(0, 10))} ${v.slice(11, 16)}` : "";

const cap = computed<string>(() => {
  const s = detail.value?.Status;
  if (s === "BATAL") return "DIBATALKAN";
  if (s === "DRAFT") return "DRAFT - BELUM DIAJUKAN";
  if (s === "MENUNGGU") return "BELUM DISETUJUI MANAGER";
  return "";
});

const muat = async () => {
  isLoading.value = true;
  try {
    detail.value = await formSvc.getById(Number(route.params.kode) || 0);
  } catch (e) {
    pesan.value = formSvc.pesanError(e, "Data pengajuan tidak ditemukan.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(muat);

const cetak = () => window.print();
</script>

<template>
  <div class="lap-wrap">
    <v-skeleton-loader v-if="isLoading" type="table" class="lap-skel" />
    <div v-else-if="pesan" class="lap-info">{{ pesan }}</div>

    <template v-else-if="detail">
      <button type="button" class="lap-btn no-print" @click="cetak">
        Cetak pengajuan ({{ detail.Nomor }})
      </button>

      <div class="lap-kertas">
        <div class="lap-kepala">
          <img :src="logoKencana" alt="Kencana Print" class="lap-logo" />
          <div class="lap-judul-wrap">
            <div class="lap-judul">PENGAJUAN GAJI BORONGAN</div>
            <div class="lap-meta">
              PERIODE : {{ tglPendek(detail.TglAwal) }} sd
              {{ tglPendek(detail.TglAkhir) }}
            </div>
          </div>
          <div class="lap-kanan">
            <div v-if="cap" class="lap-cap">{{ cap }}</div>
            <div class="lap-meta">No. {{ detail.Nomor }}</div>
          </div>
        </div>

        <table class="lap-tabel">
          <thead>
            <tr>
              <th class="c-bagian">BAGIAN</th>
              <th>JUMLAH UPAH BORONGAN</th>
              <th>LAIN-LAIN</th>
              <th>POTONGAN KANTOR</th>
              <th>POTONGAN BPJS</th>
              <th>UPAH BORONGAN YANG DITERIMA</th>
              <th>PEMBULATAN</th>
              <th>POTONGAN KAS BS (CASH)</th>
              <th>GAJI YANG DITRANSFER</th>
              <th class="c-ket">KETERANGAN</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in detail.Baris" :key="b.Divisi">
              <td>{{ b.Label }}</td>
              <td class="tr">{{ fmtRp(b.Jumlah) }}</td>
              <td class="tr">{{ fmtRp(b.Lain) }}</td>
              <td class="tr">{{ fmtRp(b.Kantor) }}</td>
              <td class="tr">{{ fmtRp(b.Bpjs) }}</td>
              <td class="tr">{{ fmtRp(b.Diterima) }}</td>
              <td class="tr">{{ fmtRp(b.Pembulatan) }}</td>
              <td class="tr">{{ fmtRp(b.KasBs) }}</td>
              <td class="tr">{{ fmtRp(b.Transfer) }}</td>
              <td class="tc">{{ b.Keterangan }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="lap-total">
              <td>TOTAL</td>
              <td class="tr">{{ fmtRp(detail.Total.Jumlah) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.Lain) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.Kantor) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.Bpjs) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.Diterima) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.Pembulatan) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.KasBs) }}</td>
              <td class="tr">{{ fmtRp(detail.Total.Transfer) }}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        <div v-if="detail.Keterangan" class="lap-ket">
          Keterangan : {{ detail.Keterangan }}
        </div>

        <div class="lap-tempat">Boyolali, {{ tglPanjang(detail.Tanggal) }}</div>

        <div class="lap-ttd">
          <div class="ttd-kotak">
            <div class="ttd-judul">Diajukan</div>
            <div class="ttd-ruang" />
            <div class="ttd-nama">{{ detail.AdmProduksi }}</div>
            <div class="ttd-jabatan">Admin Produksi</div>
          </div>
          <div class="ttd-kotak">
            <div class="ttd-judul">Mengetahui</div>
            <div class="ttd-ruang">
              <div v-if="detail.TglSetuju" class="ttd-digital">
                Disetujui digital<br />{{ fmtWaktu(detail.TglSetuju) }}
              </div>
            </div>
            <div class="ttd-nama">{{ detail.Manager }}</div>
            <div class="ttd-jabatan">Manager Produksi</div>
          </div>
          <div class="ttd-kotak">
            <div class="ttd-judul">Personalia</div>
            <div class="ttd-ruang" />
            <div class="ttd-nama">&nbsp;</div>
            <div class="ttd-jabatan">&nbsp;</div>
          </div>
        </div>

        <div class="lap-tembusan">
          <div>Tembusan :</div>
          <div>1. Personalia</div>
          <div>2. Keuangan</div>
          <div>3. Arsip</div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.lap-wrap {
  background: #eee;
  min-height: 100vh;
  padding: 24px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.lap-skel {
  width: 297mm;
}
.lap-info {
  margin-top: 60px;
  color: #616161;
  font-size: 12px;
}
.lap-btn {
  margin-bottom: 12px;
  height: 34px;
  padding: 0 16px;
  border: none;
  border-radius: 4px;
  background: #1565c0;
  color: white;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.lap-kertas {
  width: 297mm;
  min-height: 210mm;
  padding: 10mm 12mm;
  background: white;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.25);
  box-sizing: border-box;
  color: #000;
  font-family: "Plus Jakarta Sans", Arial, sans-serif;
  font-size: 11px;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.lap-kepala {
  display: grid;
  grid-template-columns: 60mm 1fr 60mm;
  align-items: center;
  margin-bottom: 5mm;
}
.lap-logo {
  height: 14mm;
  width: auto;
  object-fit: contain;
  justify-self: start;
}
.lap-judul-wrap {
  text-align: center;
}
.lap-judul {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.04em;
  margin-bottom: 1mm;
}
.lap-meta {
  font-size: 11px;
  line-height: 1.6;
}
.lap-kanan {
  text-align: right;
}
.lap-cap {
  display: inline-block;
  padding: 1px 8px;
  border: 1.5px solid #c62828;
  color: #c62828;
  font-weight: 700;
  font-size: 11px;
  margin-bottom: 1mm;
}
.lap-tabel {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.lap-tabel th,
.lap-tabel td {
  border: 1px solid #333;
  padding: 3px 5px;
  line-height: 1.4;
}
.lap-tabel th {
  background: #dbe9f6;
  font-weight: 700;
  text-align: center;
  font-size: 10px;
}
.lap-tabel tr {
  break-inside: avoid;
}
.lap-tabel td {
  height: 7mm;
}
.c-bagian {
  width: 24mm;
}
.c-ket {
  width: 26mm;
}
.lap-total td {
  background: #dbe9f6;
  font-weight: 700;
}
.lap-ket {
  margin-top: 2mm;
  font-size: 10px;
  color: #333;
}
.lap-tempat {
  margin-top: 6mm;
  margin-left: 0;
}
.lap-ttd {
  display: grid;
  grid-template-columns: repeat(3, 60mm);
  gap: 12mm;
  margin-top: 2mm;
  break-inside: avoid;
}
.ttd-kotak {
  text-align: center;
}
.ttd-judul {
  font-weight: 700;
}
.ttd-jabatan {
  font-size: 10px;
  color: #333;
}
.ttd-ruang {
  height: 18mm;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ttd-digital {
  font-size: 9px;
  color: #1565c0;
  border: 1px solid #1565c0;
  padding: 1mm 3mm;
  line-height: 1.4;
}
.ttd-nama {
  border-top: 1px solid #000;
  padding-top: 1mm;
  font-weight: 700;
  min-height: 5mm;
}
.lap-tembusan {
  margin-top: 5mm;
  font-size: 10px;
  line-height: 1.5;
}
.tr {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.tc {
  text-align: center;
}

@media print {
  .lap-wrap {
    background: white;
    padding: 0;
    display: block;
  }
  .no-print {
    display: none !important;
  }
  .lap-kertas {
    width: auto;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }
  @page {
    size: A4 landscape;
    margin: 10mm;
  }
}
</style>
