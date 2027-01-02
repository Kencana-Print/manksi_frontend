<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import * as formSvc from "@/services/spanduk/insentifSpvFormService";
import type { DetailInsentif } from "@/services/spanduk/insentifSpvFormService";
import { formatTanggal } from "@/utils/dateFormat";

const route = useRoute();
const detail = ref<DetailInsentif | null>(null);
const isLoading = ref(true);
const pesan = ref("");

const fmtRp = (v: number): string =>
  Math.round(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });
const fmtDes = (v: number, des = 2): string =>
  v.toLocaleString("id-ID", { maximumFractionDigits: des });

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const namaHari = (tgl: string): string => {
  const [y, m, d] = tgl.split("-").map(Number);
  return NAMA_HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};

const keteranganHari = (h: DetailInsentif["Hari"][number]): string => {
  if (h.Kurang) return "Tidak masuk";
  if (h.Libur) return "Libur";
  return "";
};

const totalMeter = computed(() =>
  (detail.value?.Hari ?? []).reduce((a, h) => a + h.Meter, 0),
);
const totalBiaya = computed(() =>
  (detail.value?.Hari ?? []).reduce((a, h) => a + h.Biaya, 0),
);

const muat = async () => {
  isLoading.value = true;
  try {
    detail.value = await formSvc.getById(Number(route.params.kode) || 0);
  } catch (e) {
    pesan.value = formSvc.pesanError(e, "Data insentif tidak ditemukan.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(muat);

const tanggalCetak = new Date().toLocaleString("id-ID");
const cetak = () => window.print();
</script>

<template>
  <div class="lap-wrap">
    <v-skeleton-loader v-if="isLoading" type="table" class="lap-skel" />
    <div v-else-if="pesan" class="lap-info">{{ pesan }}</div>

    <template v-else-if="detail">
      <button type="button" class="lap-btn no-print" @click="cetak">
        Cetak insentif SPV ({{ detail.Nomor }})
      </button>

      <div class="lap-kertas">
        <div class="lap-kepala">
          <div>
            <div class="lap-judul">INSENTIF SPV CETAK</div>
            <div class="lap-meta">Cabang : {{ detail.Cabang }}</div>
            <div class="lap-meta">
              Periode : {{ formatTanggal(detail.TglAwal) }} s/d
              {{ formatTanggal(detail.TglAkhir) }} ({{ detail.Nomor }})
            </div>
            <div class="lap-meta">
              Nama SPV : <b>{{ detail.Nama }}</b>
            </div>
          </div>
          <div class="lap-kanan">
            <div v-if="detail.Status !== 'FINAL'" class="lap-cap">
              DRAFT - BELUM FINAL
            </div>
            <div class="lap-meta">Dicetak {{ tanggalCetak }}</div>
          </div>
        </div>

        <table class="lap-tabel lap-hitung">
          <tbody>
            <tr>
              <td>Output meter cetak</td>
              <td class="tr">{{ fmtDes(detail.TotalMeter) }} m</td>
            </tr>
            <tr v-if="detail.MeterKurang > 0">
              <td>Dikurangi hari tidak masuk</td>
              <td class="tr">- {{ fmtDes(detail.MeterKurang) }} m</td>
            </tr>
            <tr>
              <td>Output meter dihitung</td>
              <td class="tr fw">{{ fmtDes(detail.OutputMeter) }} m</td>
            </tr>
            <tr>
              <td>Biaya upah cetak</td>
              <td class="tr">{{ fmtRp(detail.TotalBiaya) }}</td>
            </tr>
            <tr v-if="detail.BiayaKurang > 0">
              <td>Dikurangi hari tidak masuk</td>
              <td class="tr">- {{ fmtRp(detail.BiayaKurang) }}</td>
            </tr>
            <tr>
              <td>Dasar biaya</td>
              <td class="tr fw">{{ fmtRp(detail.DasarBiaya) }}</td>
            </tr>
            <tr>
              <td>% Bonus</td>
              <td class="tr">{{ fmtDes(detail.Persen, 3) }} %</td>
            </tr>
            <tr>
              <td>Pengali</td>
              <td class="tr">{{ fmtDes(detail.Pengali) }}</td>
            </tr>
            <tr>
              <td>Insentif (pembulatan ke atas Rp 100)</td>
              <td class="tr fw">{{ fmtRp(detail.Pembulatan) }}</td>
            </tr>
            <tr>
              <td>Potongan koperasi</td>
              <td class="tr">{{ fmtRp(detail.PotKoperasi) }}</td>
            </tr>
            <tr class="lap-total">
              <td>Total diterima</td>
              <td class="tr">{{ fmtRp(detail.Terima) }}</td>
            </tr>
          </tbody>
        </table>

        <div class="lap-ket">
          Insentif berkurang bila SPV tidak masuk kerja (meter dan biaya cetak
          pada hari tersebut tidak dihitung).
        </div>
        <div v-if="detail.Keterangan" class="lap-ket">
          Keterangan: {{ detail.Keterangan }}
        </div>

        <div class="lap-ttd">
          <div class="ttd-kotak">
            <div class="ttd-judul">Diajukan</div>
            <div class="ttd-jabatan">Adm Produksi</div>
            <div class="ttd-ruang"></div>
            <div class="ttd-nama">{{ detail.AdmProduksi }}</div>
          </div>
          <div class="ttd-kotak">
            <div class="ttd-judul">Disetujui</div>
            <div class="ttd-jabatan">Personalia</div>
            <div class="ttd-ruang"></div>
            <div class="ttd-nama">&nbsp;</div>
          </div>
          <div class="ttd-kotak">
            <div class="ttd-judul">Diterima</div>
            <div class="ttd-jabatan">SPV</div>
            <div class="ttd-ruang"></div>
            <div class="ttd-nama">{{ detail.Nama }}</div>
          </div>
        </div>

        <div class="lap-lampiran">
          <div class="lap-sub">Lampiran rincian harian</div>
          <table class="lap-tabel">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Hari</th>
                <th>Keterangan</th>
                <th>Meter</th>
                <th>Biaya cetak</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="h in detail.Hari"
                :key="h.Tanggal"
                :class="{ kurang: h.Kurang }"
              >
                <td>{{ formatTanggal(h.Tanggal) }}</td>
                <td class="tc">{{ namaHari(h.Tanggal) }}</td>
                <td>{{ keteranganHari(h) }}</td>
                <td class="tr">{{ fmtDes(h.Meter) }}</td>
                <td class="tr">{{ fmtRp(h.Biaya) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="lap-total">
                <td colspan="3">Total</td>
                <td class="tr">{{ fmtDes(totalMeter) }}</td>
                <td class="tr">{{ fmtRp(totalBiaya) }}</td>
              </tr>
            </tfoot>
          </table>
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
  width: 210mm;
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
  width: 210mm;
  min-height: 297mm;
  padding: 12mm;
  background: white;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.25);
  box-sizing: border-box;
  color: #000;
  font-size: 11px;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.lap-kepala {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 5mm;
}
.lap-judul {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 2mm;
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
}
.lap-tabel {
  width: 100%;
  border-collapse: collapse;
}
.lap-tabel th,
.lap-tabel td {
  border: 1px solid #555;
  padding: 2px 6px;
  line-height: 1.5;
}
.lap-tabel th {
  background: #dbe9f6;
  font-weight: 700;
  text-align: center;
}
.lap-tabel tr {
  break-inside: avoid;
}
.lap-hitung td:first-child {
  width: 65%;
}
.lap-total td {
  background: #dbe9f6;
  font-weight: 700;
}
.lap-tabel tr.kurang td {
  background: #ffebee;
  color: #c62828;
}
.lap-ket {
  margin-top: 2mm;
  font-size: 10px;
  color: #444;
}
.lap-ttd {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8mm;
  margin-top: 10mm;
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
  color: #444;
}
.ttd-ruang {
  height: 22mm;
}
.ttd-nama {
  border-top: 1px solid #000;
  padding-top: 1mm;
  font-weight: 700;
  min-height: 5mm;
}
.lap-lampiran {
  margin-top: 10mm;
  break-inside: avoid;
}
.lap-sub {
  font-weight: 700;
  margin-bottom: 1mm;
}
.tr {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.tc {
  text-align: center;
}
.fw {
  font-weight: 700;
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
    size: A4 portrait;
    margin: 10mm;
  }
}
</style>
