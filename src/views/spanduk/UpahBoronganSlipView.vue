<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import * as formSvc from "@/services/spanduk/upahBoronganFormService";
import type {
  DetailPeriode,
  OrangPeriode,
  PotonganPeriode,
} from "@/services/spanduk/upahBoronganFormService";
import { formatTanggal } from "@/utils/dateFormat";

const route = useRoute();

// A4, 3 kolom x 4 baris
const SLIP_PER_HALAMAN = 12;

interface BarisSlip {
  label: string;
  nilai: number;
}

interface Slip {
  nik: string;
  nama: string;
  rekening: string;
  baris: BarisSlip[];
  terima: number;
}

const isLoading = ref(true);
const pesan = ref("");
const detail = ref<DetailPeriode | null>(null);

const fmt = (v: number): string =>
  Math.round(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });

const jumlahJenis = (
  potongan: PotonganPeriode[],
  nik: string,
  jenis: readonly string[],
): number =>
  potongan
    .filter((p) => p.Nik === nik && jenis.includes(p.Jenis))
    .reduce((a, p) => a + p.Nominal, 0);

// Susunan baris mengikuti sheet SLIP Excel:
//  - Gaji = total bruto (untuk karyawan baru dikurangi subsidi, subsidi jadi baris sendiri)
//  - Potongan Kantor = Salah Transfer + Cash + Kas + Kas BS + Lainnya
const susunSlip = (o: OrangPeriode, potongan: PotonganPeriode[]): Slip => {
  const baru = o.StatusKaryawan !== "LAMA";
  const bpjs = jumlahJenis(potongan, o.Nik, ["BPJS"]);
  const koperasi = jumlahJenis(potongan, o.Nik, ["KOPERASI"]);
  const tabungan = jumlahJenis(potongan, o.Nik, ["TABUNGAN"]);
  const kantor = jumlahJenis(potongan, o.Nik, [
    "SALAH_TRANSFER",
    "CASH",
    "KAS",
    "KAS_BS",
    "LAINNYA",
  ]);

  const baris: BarisSlip[] = [
    { label: "Gaji", nilai: o.TotalBruto - o.UpahSubsidi },
  ];
  if (baru) {
    baris.push({ label: "Subsidi", nilai: o.UpahSubsidi });
  }
  if (!baru || bpjs > 0) {
    baris.push({ label: "Potongan BPJS", nilai: bpjs });
  }
  if (baru || kantor > 0) {
    baris.push({ label: "Potongan Kantor", nilai: kantor });
  }
  baris.push(
    { label: "Potongan Koperasi", nilai: koperasi },
    { label: "Potongan Tabungan", nilai: tabungan },
  );

  return {
    nik: o.Nik,
    nama: o.Nama,
    rekening: (o.Rekening ?? "").trim(),
    baris,
    terima: o.Netto,
  };
};

const halaman = computed<Slip[][]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  const semua = d.Orang.map((o) => susunSlip(o, d.Potongan));
  const hasil: Slip[][] = [];
  for (let i = 0; i < semua.length; i += SLIP_PER_HALAMAN) {
    hasil.push(semua.slice(i, i + SLIP_PER_HALAMAN));
  }
  return hasil;
});

const tanggalSlip = computed(() =>
  detail.value ? formatTanggal(detail.value.TglAkhir) : "",
);

const namaDivisi = computed(() => {
  const d = detail.value?.Divisi;
  return d ? d.charAt(0) + d.slice(1).toLowerCase() : "";
});

const muat = async () => {
  isLoading.value = true;
  try {
    const d = await formSvc.getById(Number(route.params.kode) || 0);
    if (d.Status !== "FINAL") {
      pesan.value = `Periode ${d.Nomor} berstatus ${d.Status}. Slip gaji hanya bisa dicetak untuk periode FINAL.`;
      return;
    }
    if (d.Orang.length === 0) {
      pesan.value = `Periode ${d.Nomor} tidak punya karyawan untuk dicetak.`;
      return;
    }
    detail.value = d;
  } catch (e) {
    pesan.value = formSvc.pesanError(e, "Data periode tidak ditemukan.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(muat);

const cetak = () => window.print();
</script>

<template>
  <div class="slip-wrap">
    <div v-if="isLoading" class="slip-info">Memuat data slip...</div>
    <div v-else-if="pesan" class="slip-info">{{ pesan }}</div>

    <template v-else-if="detail">
      <button type="button" class="slip-btn no-print" @click="cetak">
        Cetak {{ detail.Orang.length }} slip ({{ detail.Nomor }})
      </button>

      <div v-for="(hal, h) in halaman" :key="h" class="slip-halaman">
        <div v-for="s in hal" :key="s.nik" class="slip">
          <div class="slip-baris">
            <span class="slip-lbl">Divisi Produksi</span>
            <span class="slip-val">{{ namaDivisi }}</span>
          </div>
          <div class="slip-baris">
            <span class="slip-lbl">Tanggal</span>
            <span class="slip-val">{{ tanggalSlip }}</span>
          </div>
          <div class="slip-baris">
            <span class="slip-lbl">Nama Karyawan</span>
            <span class="slip-val slip-nama">{{ s.nama }}</span>
          </div>
          <div class="slip-baris">
            <span class="slip-lbl">No. Rekening</span>
            <span class="slip-val">{{ s.rekening }}</span>
          </div>
          <div v-for="b in s.baris" :key="b.label" class="slip-baris">
            <span class="slip-lbl">{{ b.label }}</span>
            <span class="slip-angka">{{ fmt(b.nilai) }}</span>
          </div>
          <div class="slip-baris slip-total">
            <span class="slip-lbl">Terima Akhir</span>
            <span class="slip-angka">{{ fmt(s.terima) }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.slip-wrap {
  background: #eee;
  min-height: 100vh;
  padding: 24px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: Arial, sans-serif;
}
.slip-info {
  margin-top: 60px;
  color: #616161;
  font-size: 13px;
}
.slip-btn {
  margin-bottom: 12px;
  height: 34px;
  padding: 0 16px;
  border: none;
  border-radius: 4px;
  background: #1565c0;
  color: white;
  font-weight: 600;
  cursor: pointer;
}
.slip-halaman {
  width: 210mm;
  height: 297mm;
  margin-bottom: 12px;
  padding: 8mm;
  background: white;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.25);
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(4, 1fr);
  gap: 3mm;
  break-after: page;
}
.slip {
  border: 1px dashed #757575;
  padding: 2.5mm 3mm;
  font-size: 10px;
  color: #000;
  box-sizing: border-box;
  overflow: hidden;
}
.slip-baris {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  line-height: 1.55;
}
.slip-lbl {
  white-space: nowrap;
}
.slip-val {
  text-align: right;
}
.slip-nama {
  font-weight: 700;
}
.slip-angka {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.slip-total {
  margin-top: 1mm;
  padding-top: 1mm;
  border-top: 1px solid #000;
  font-weight: 700;
}

@media print {
  .slip-wrap {
    background: white;
    padding: 0;
    display: block;
  }
  .no-print {
    display: none !important;
  }
  .slip-halaman {
    box-shadow: none;
    margin: 0;
  }
  .slip-halaman:last-child {
    break-after: auto;
  }
  @page {
    size: A4;
    margin: 0;
  }
}
</style>
