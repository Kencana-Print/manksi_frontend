<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import api from "@/services/api";

const route = useRoute();
const nomor = (route.params.nomor || route.query.nomor) as string;

const data = ref<any>(null);
const isLoading = ref(true);
const error = ref("");

const fmt = (v: any, d = 0) =>
  Number(v || 0).toLocaleString("id-ID", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

const fmtDate = (s: string) => {
  if (!s) return "-";
  const d = new Date(s);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agt",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

onMounted(async () => {
  try {
    const res = await api.get(
      `/garmen/po-jasa/cetak/${encodeURIComponent(nomor)}`,
    );
    const d = res.data.data;

    // Validasi: J08 (bordir) harus sudah approve (pojh_cetak=1)
    if (d.pojh_jasa_kode === "J08" && Number(d.pojh_cetak) !== 1) {
      error.value = "PO ini belum di approve, tidak dapat dicetak.";
      isLoading.value = false;
      return;
    }

    data.value = d;
    isLoading.value = false;
    setTimeout(() => window.print(), 600);
  } catch (e: any) {
    error.value = e.response?.data?.message || "Gagal memuat data cetak.";
    isLoading.value = false;
  }
});

// Filter hanya komponen (bukan tab bahan / statuspotong=1)
const komponen = (detail: any[]) =>
  (detail || []).filter((r) => r.pojd_statuspotong !== 1);

// ── PO Jasa Spanduk (P02): rincian upah dari tabel samping ─────────────
type Num = number | string;
interface BarisUpah {
  uraian: string;
  qty: number;
  tarif: number;
  jumlah: number;
}
interface JasaCetak {
  spj_jasa: string;
  spj_pcs: Num;
  spj_tarif_dasar: Num;
  spj_tarif_listrik: Num;
  spj_pjg_tambah: Num;
  spj_tarif_tambah: Num;
  spj_pcs_tambah: Num;
  spj_pcs_tali: Num;
  spj_tarif_tali: Num;
  spj_jml_plong: Num;
  spj_pcs_plong: Num;
  spj_tarif_plong: Num;
}
interface LainCetak {
  spl_nama: string;
  spl_jumlah: Num;
  spl_nominal: Num;
}

const rincian = computed<BarisUpah[]>(() => {
  const s = data.value?.spanduk;
  if (!s) return [];
  const out: BarisUpah[] = [];
  const tambah = (uraian: string, qty: Num, tarif: Num) => {
    const q = Number(qty) || 0;
    const t = Number(tarif) || 0;
    if (q <= 0) return;
    out.push({ uraian, qty: q, tarif: t, jumlah: q * t });
  };
  for (const j of s.jasa as JasaCetak[]) {
    if (j.spj_jasa === "JAHIT") {
      tambah("Upah jahit", j.spj_pcs, j.spj_tarif_dasar);
      if (Number(j.spj_tarif_listrik) > 0)
        tambah("Upah listrik (jahit)", j.spj_pcs, j.spj_tarif_listrik);
      tambah(
        `Jahit tambahan (panjang tambah ${fmt(j.spj_pjg_tambah, 2)})`,
        j.spj_pcs_tambah,
        j.spj_tarif_tambah,
      );
      tambah("Tambah tali", j.spj_pcs_tali, j.spj_tarif_tali);
    } else {
      tambah("Upah lipat", j.spj_pcs, j.spj_tarif_dasar);
      if (Number(j.spj_tarif_listrik) > 0)
        tambah("Upah listrik (lipat)", j.spj_pcs, j.spj_tarif_listrik);
      tambah(
        `Plong / kemplong (${Number(j.spj_jml_plong) || 0} plong)`,
        j.spj_pcs_plong,
        j.spj_tarif_plong,
      );
    }
  }
  for (const l of s.lain as LainCetak[])
    tambah(l.spl_nama, l.spl_jumlah, l.spl_nominal);
  return out;
});

const jasaSpanduk = computed(() =>
  ((data.value?.spanduk?.jasa || []) as JasaCetak[])
    .map((j) => (j.spj_jasa === "JAHIT" ? "Jahit" : "Lipat"))
    .join(" + "),
);

// Baris banyak: tiap copy dicetak satu halaman penuh supaya tidak terpotong
const tinggi = computed(() => rincian.value.length > 8);
const fmtQty = (v: number) => fmt(v, Number.isInteger(v) ? 0 : 2);
const desimal = (d: any) => (d.spanduk ? 2 : 0);

// Kalkulasi total (PO spanduk: total dari rincian upah yang tersimpan)
const total = (d: any) =>
  d.spanduk
    ? Number(d.spanduk.ringkasan.sph_total || 0)
    : Number(d.pojh_jumlah || 0) * Number(d.pojh_tarif || 0);
const ppnNominal = (d: any) =>
  d.pojh_status_ppn ? (total(d) * Number(d.pojh_ppn || 0)) / 100 : 0;
const grandTotal = (d: any) => total(d) + ppnNominal(d);
</script>

<template>
  <div v-if="isLoading" class="state">Memuat data cetak...</div>
  <div v-else-if="error" class="state err">{{ error }}</div>

  <!-- Bungkus dengan kontainer berukuran pasti A4 -->
  <div v-else-if="data" class="page-a4" :class="{ tall: tinggi }">
    <!-- 2 copy dalam 1 halaman A4 -->
    <div v-for="copy in [1, 2]" :key="copy" class="copy">
      <!-- Kop surat -->
      <div class="kop">
        <div class="k-nama">{{ data.comp_nama || "CV. Kencana Print" }}</div>
        <div class="k-sub">
          {{
            data.comp_alamat || "Padokan RT 04 / 04  Sawahan Ngemplak Boyolali"
          }}
        </div>
        <div class="k-sub">
          Telp {{ data.comp_telp || "0271-740634 / Fax  0271-740634" }}
        </div>
      </div>
      <div class="judul">P O J A S A</div>

      <!-- Info 2 kolom -->
      <div class="info-wrap">
        <!-- Kiri: Nomor s/d Jasa (TANPA Jumlah/Tarif) -->
        <table class="itbl">
          <tr>
            <td class="lbl">Nomor</td>
            <td>:</td>
            <td>{{ data.pojh_nomor }}</td>
          </tr>
          <tr>
            <td class="lbl">Tanggal</td>
            <td>:</td>
            <td>{{ fmtDate(data.pojh_tanggal) }}</td>
          </tr>
          <tr>
            <td class="lbl">Dateline</td>
            <td>:</td>
            <td>{{ fmtDate(data.pojh_dateline) }}</td>
          </tr>
          <tr>
            <td class="lbl">Keterangan</td>
            <td>:</td>
            <td>{{ data.pojh_keterangan }}</td>
          </tr>
          <tr v-if="data.pojh_note">
            <td class="lbl">Note</td>
            <td>:</td>
            <td>{{ data.pojh_note }}</td>
          </tr>
          <tr>
            <td class="lbl">Product</td>
            <td>:</td>
            <td>{{ data.spk_nama }}</td>
          </tr>
          <tr>
            <td class="lbl">Ukuran</td>
            <td>:</td>
            <td>{{ data.spk_ukuran }}</td>
          </tr>
          <tr v-if="data.spanduk">
            <td class="lbl">Panjang</td>
            <td>:</td>
            <td>{{ fmt(data.spanduk.ringkasan.sph_spk_panjang, 2) }}</td>
          </tr>
          <tr>
            <td class="lbl">Jasa</td>
            <td>:</td>
            <td>{{ data.spanduk ? jasaSpanduk : data.jasa_nama }}</td>
          </tr>
        </table>

        <!-- Kanan: Kepada YTH + supplier, lalu Jumlah/Tarif di bawahnya -->
        <div class="info-right">
          <div class="kepada-lbl">Kepada YTH</div>
          <div class="sup-n">{{ data.sup_nama }}</div>
          <div class="sup-a">{{ data.sup_alamat }}</div>
          <div class="sup-a">{{ data.sup_kota }}</div>

          <table class="itbl-right">
            <tr>
              <td class="lbl">Jumlah</td>
              <td>:</td>
              <td>{{ fmt(data.pojh_jumlah) }}</td>
            </tr>
            <tr v-if="!data.spanduk">
              <td class="lbl">Tarif</td>
              <td>:</td>
              <td>{{ fmt(data.pojh_tarif) }}</td>
            </tr>
          </table>
        </div>
      </div>

      <!-- Tabel detail bahan -->
      <template v-if="data.spanduk">
        <div class="dtbl-lbl">Rincian upah jasa :</div>
        <table class="dtbl">
          <thead>
            <tr>
              <th class="c-no">No</th>
              <th>Uraian</th>
              <th class="c-qty">Qty</th>
              <th class="c-tarif">Tarif</th>
              <th class="c-jml">Jumlah</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in rincian" :key="i">
              <td class="tc">{{ i + 1 }}</td>
              <td>{{ r.uraian }}</td>
              <td class="tr">{{ fmtQty(r.qty) }}</td>
              <td class="tr">{{ fmt(r.tarif, 2) }}</td>
              <td class="tr">{{ fmt(r.jumlah, 2) }}</td>
            </tr>
          </tbody>
        </table>
      </template>
      <div v-if="!data.spanduk" class="dtbl-lbl">Bahan yang disertakan :</div>
      <table v-if="!data.spanduk" class="dtbl">
        <thead>
          <tr>
            <th class="c-no">No</th>
            <th class="c-kode">Kode</th>
            <th class="c-nama">Nama</th>
            <th class="c-qty">Qty</th>
            <th class="c-sat">Satuan</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in komponen(data.detail)" :key="i">
            <td class="tc">{{ i + 1 }}</td>
            <td>{{ r.pojd_bhn_kode }}</td>
            <td>{{ r.bhn_name }}</td>
            <td class="tr">{{ fmt(r.pojd_jumlah) }}</td>
            <td>{{ r.pojd_bhn_satuan }}</td>
          </tr>
        </tbody>
      </table>

      <!-- Footer: ttd kiri, total kanan -->
      <div class="foot">
        <div class="foot-l">
          <div class="ttd-row">
            <div class="ttd">
              <div>Dibuat oleh,</div>
              <div class="gap"></div>
              <div>(________________)</div>
            </div>
            <div class="ttd">
              <div>Mengetahui</div>
              <div class="gap"></div>
              <div>(________________)</div>
            </div>
          </div>
          <div class="note">
            note : 1. 1 x 24 jam Maksimal complain jumlah komponen masih di
            layani<br />
            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;2. Lebih dari
            1x24 jam Quantity yang tercantum di PO adalah BENAR
          </div>
        </div>
        <div class="foot-r">
          <table class="ttotal">
            <tr>
              <td>Total</td>
              <td class="tr">{{ fmt(total(data), desimal(data)) }}</td>
            </tr>
            <tr>
              <td>Ppn</td>
              <td class="tr">{{ fmt(ppnNominal(data), desimal(data)) }}</td>
            </tr>
            <tr class="gt">
              <td>Grand Total</td>
              <td class="tr">{{ fmt(grandTotal(data), desimal(data)) }}</td>
            </tr>
          </table>
        </div>
      </div>

      <!-- Pemisah copy (hanya antara copy 1 dan 2 diletakkan dengan absolute) -->
      <div v-if="copy === 1" class="cut-line"></div>
    </div>
  </div>
</template>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
body {
  font-family: Arial, sans-serif;
  font-size: 8.5pt;
  background: white;
  color: #000;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  font-size: 14px;
  color: #555;
}
.err {
  color: #c62828;
}

/* Pembungkus halaman A4 */
.page-a4 {
  width: 210mm;
  min-height: 297mm;
  display: flex;
  flex-direction: column;
  margin: 0 auto;
  background: white;
}

/* Setiap copy KUNCI tepat separuh A4 */
.copy {
  width: 210mm;
  max-height: 144mm;
  padding: 6mm 12mm;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.cut-line {
  position: absolute;
  bottom: 0;
  left: 10mm;
  right: 10mm;
  border-bottom: 1px dashed #777;
  height: 1px;
}

/* Kop */
.kop {
  text-align: left;
  margin-bottom: 2mm;
}
.k-nama {
  font-size: 11pt;
  font-weight: bold;
}
.k-sub {
  font-size: 7.5pt;
}
.judul {
  text-align: center;
  font-size: 10pt;
  font-weight: bold;
  text-decoration: underline;
  letter-spacing: 5px;
  margin: 1.5mm 0 2mm;
}

/* Info */
.info-wrap {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3mm;
  margin-bottom: 1.5mm;
  align-items: start;
}
.itbl {
  border-collapse: collapse;
  font-size: 8pt;
}
.itbl td {
  padding: 0.3mm 1mm;
  vertical-align: top;
}
.lbl {
  min-width: 52px;
  white-space: nowrap;
}

.info-right {
  font-size: 8pt;
}
.kepada-lbl {
  font-weight: bold;
  font-size: 8pt;
}
.sup-n {
  font-weight: bold;
  font-size: 9pt;
  text-transform: uppercase;
}
.sup-a {
  text-transform: uppercase;
  font-size: 7.5pt;
}

.itbl-right {
  border-collapse: collapse;
  font-size: 8pt;
  margin-top: 2mm;
}
.itbl-right td {
  padding: 0.3mm 1mm;
  vertical-align: top;
}

/* Detail table */
.dtbl-lbl {
  font-size: 8pt;
  margin-bottom: 1mm;
}
.dtbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 8pt;
  margin-bottom: 2mm;
}
.dtbl thead tr {
  border-top: 1px solid black;
  border-bottom: 1px solid black;
}
.dtbl th {
  padding: 1mm 2mm;
  font-weight: bold;
  text-align: left;
}
.dtbl td {
  padding: 0.7mm 2mm;
}
.c-no {
  width: 7mm;
  text-align: center;
}
.c-kode {
  width: 28mm;
}
.c-qty {
  width: 18mm;
  text-align: right;
}
.c-sat {
  width: 16mm;
}
.c-tarif {
  width: 24mm;
  text-align: right;
}
.c-jml {
  width: 28mm;
  text-align: right;
}
/* PO spanduk dengan banyak baris: tiap copy satu halaman penuh */
.page-a4.tall .copy {
  max-height: none;
  min-height: 140mm;
  overflow: visible;
}
.page-a4.tall .cut-line {
  display: none;
}
.tc {
  text-align: center;
}
.tr {
  text-align: right;
}

/* Footer diletakkan di bawah dengan flex-grow */
.foot {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-top: auto; /* Mendorong footer otomatis ke bagian bawah ruang yang tersedia */
}
.foot-l {
  flex: 1;
}
.foot-r {
  min-width: 52mm;
}
.ttd-row {
  display: flex;
  gap: 18mm;
  margin-bottom: 1mm;
}
.ttd {
  text-align: center;
  font-size: 8pt;
}
.gap {
  height: 9mm;
}
.note {
  font-size: 8pt;
  color: #333;
  line-height: 1.5;
  margin-top: 1.5mm;
}
.ttotal {
  width: 100%;
  border-collapse: collapse;
  font-size: 8.5pt;
}
.ttotal td {
  padding: 0.4mm 2mm;
}
.ttotal .tr {
  text-align: right;
}
.ttotal .gt {
  font-weight: bold;
  border-top: 1px solid black;
}

@media print {
  @page {
    size: A4 portrait;
    margin: 2mm 0;
  }
  body {
    margin: 0;
  }
  .page-a4 {
    height: 100%;
    width: 100%;
  }
  .copy {
    page-break-inside: avoid;
  }
  .page-a4.tall .copy:first-child {
    page-break-after: always;
  }
}
</style>
