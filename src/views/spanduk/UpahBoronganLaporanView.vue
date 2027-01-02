<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import * as formSvc from "@/services/spanduk/upahBoronganFormService";
import {
  LABEL_JENIS,
  adalahJenisPotongan,
} from "@/services/spanduk/upahBoronganFormService";
import type {
  BarisPeriode,
  BarisQuiring,
  DetailPeriode,
  HariPeriode,
  OrangPeriode,
  PotonganPeriode,
} from "@/services/spanduk/upahBoronganFormService";
import { formatTanggal } from "@/utils/dateFormat";

type JenisLaporan = "harian" | "rekap" | "rincian";

interface BlokHari {
  hari: HariPeriode;
  baris: BarisPeriode[];
  meter: number;
}

interface BlokHariQuiring {
  hari: HariPeriode;
  baris: BarisQuiring[];
}

type KolomQuiring =
  | "QtyOven"
  | "MJemuran"
  | "QtyColly"
  | "MPotong"
  | "NilaiOven"
  | "NilaiJemuran"
  | "NilaiColly"
  | "NilaiPotong"
  | "Nilai";

interface BarisJahitGabung {
  spk: string;
  panjang: number;
  lebar: number;
  tambahM: number;
  tambahTali: number;
  tarifPokok: number;
  tarifTambah: number;
  tarifTali: number;
  tarif: number;
  qty: number;
}

interface BlokHariJahit {
  hari: HariPeriode;
  baris: BarisJahitGabung[];
  qty: number;
}

interface BarisLipatGabung {
  spk: string;
  panjang: number;
  lebar: number;
  mataAyam: number;
  tarifLipat: number;
  tarifPlong: number;
  tarif: number;
  qty: number;
}

interface BlokHariLipat {
  hari: HariPeriode;
  baris: BarisLipatGabung[];
  qty: number;
}

interface BarisTambahan {
  label: string;
  nilai: number;
}

// Baris rincian per orang (Jahit dan Lipat); a dan b = dua kolom khas divisi
interface BarisRincian {
  tanggal: string;
  spk: string;
  panjang: number;
  qty: number;
  a: number;
  b: number;
  tarif: number;
  nilai: number;
}

interface RincianOrang {
  nik: string;
  nama: string;
  rekening: string;
  baris: BarisRincian[];
  pcs: number;
  upahJahit: number;
  tambahan: BarisTambahan[];
  bruto: number;
  potongan: BarisTambahan[];
  netto: number;
}

interface BarisRekap {
  nik: string;
  nama: string;
  tglMasuk: string;
  tahun: string;
  status: string;
  hadir: number;
  jamLembur: number;
  upahBorong: number;
  subsidi: number;
  bonus: number;
  upahLembur: number;
  uangMakan: number;
  premi: number;
  bruto: number;
  bpjs: number;
  potLain: number;
  netto: number;
}

type KolomJumlah =
  | "jamLembur"
  | "upahBorong"
  | "subsidi"
  | "bonus"
  | "upahLembur"
  | "uangMakan"
  | "premi"
  | "bruto"
  | "bpjs"
  | "potLain"
  | "netto";

const NAMA_HARI = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const route = useRoute();

const isLoading = ref(true);
const pesan = ref("");
const detail = ref<DetailPeriode | null>(null);

const jenis = computed<JenisLaporan | null>(() => {
  const j = String(route.params.jenis);
  return j === "harian" || j === "rekap" || j === "rincian" ? j : null;
});

const JUDUL: Record<JenisLaporan, string> = {
  harian: "LAPORAN UPAH BORONGAN",
  rekap: "REKAP UPAH BORONGAN",
  rincian: "RINCIAN UPAH BORONGAN PER ORANG",
};
const judul = computed(() => JUDUL[jenis.value ?? "harian"]);

const angka = (v: number | string | null | undefined, desimal = 0): string =>
  v === null || v === undefined || v === ""
    ? ""
    : Number(v).toLocaleString("id-ID", { maximumFractionDigits: desimal });

const angkaNol = (v: number): string => (Math.round(v) === 0 ? "-" : angka(v));

const namaHari = (tgl: string): string => {
  const [y, m, d] = tgl.split("-").map(Number);
  return NAMA_HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};

const jumlah = (nilai: number[]): number => nilai.reduce((a, n) => a + n, 0);

// ── Laporan harian (sheet LAP CETAK) ──

const blokHari = computed<BlokHari[]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  return d.Hari.map((hari) => {
    const baris = d.Baris.filter((b) => b.Tanggal === hari.Tanggal);
    return {
      hari,
      baris,
      meter: jumlah(baris.map((b) => Number(b.Meter))),
    };
  }).filter((b) => b.baris.length > 0);
});

const totalPool = computed(() =>
  jumlah(blokHari.value.map((b) => Number(b.hari.Pool))),
);

// ── Laporan harian Quiring (sheet FROM GAJI PRODUKSI TO PUSAT) ──

const quiring = computed(() => detail.value?.Divisi === "QUIRING");

const blokHariQuiring = computed<BlokHariQuiring[]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  return d.Hari.map((hari) => ({
    hari,
    baris: d.BarisQuiring.filter((b) => b.Tanggal === hari.Tanggal),
  })).filter((b) => b.baris.length > 0);
});

const jumlahQuiring = (baris: BarisQuiring[], k: KolomQuiring): number =>
  jumlah(baris.map((b) => Number(b[k])));

const totalQuiring = (k: KolomQuiring): number =>
  jumlahQuiring(detail.value?.BarisQuiring ?? [], k);

const totalPoolQuiring = computed(() =>
  jumlah(blokHariQuiring.value.map((b) => Number(b.hari.Pool))),
);

// ── Laporan harian Jahit (sheet FORM GAJI): satu baris per tanggal dan SPK ──

const jahit = computed(() => detail.value?.Divisi === "JAHIT");

const blokHariJahit = computed<BlokHariJahit[]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  return d.Hari.map((hari) => {
    const peta = new Map<string, BarisJahitGabung>();
    for (const b of d.BarisJahit) {
      if (b.Tanggal !== hari.Tanggal) {
        continue;
      }
      const ada = peta.get(b.Spk);
      if (ada) {
        ada.qty += Number(b.Qty);
      } else {
        peta.set(b.Spk, {
          spk: b.Spk,
          panjang: Number(b.Panjang),
          lebar: Number(b.Lebar),
          tambahM: Number(b.TambahM),
          tambahTali: Number(b.TambahTali),
          tarifPokok: Number(b.TarifPokok),
          tarifTambah: Number(b.TarifTambah),
          tarifTali: Number(b.TarifTali),
          tarif: Number(b.Tarif),
          qty: Number(b.Qty),
        });
      }
    }
    const baris = [...peta.values()];
    return { hari, baris, qty: jumlah(baris.map((b) => b.qty)) };
  }).filter((b) => b.baris.length > 0);
});

const totalQtyJahit = computed(() =>
  jumlah(blokHariJahit.value.map((b) => b.qty)),
);
const totalPoolJahit = computed(() =>
  jumlah(blokHariJahit.value.map((b) => Number(b.hari.Pool))),
);

// ── Laporan harian Lipat (sheet FORM GAJI): satu baris per tanggal dan SPK ──

const lipat = computed(() => detail.value?.Divisi === "LIPAT");

const blokHariLipat = computed<BlokHariLipat[]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  return d.Hari.map((hari) => {
    const peta = new Map<string, BarisLipatGabung>();
    for (const b of d.BarisLipat) {
      if (b.Tanggal !== hari.Tanggal) {
        continue;
      }
      const kunci = `${b.Spk}|${b.MataAyam}`;
      const ada = peta.get(kunci);
      if (ada) {
        ada.qty += Number(b.Qty);
      } else {
        peta.set(kunci, {
          spk: b.Spk,
          panjang: Number(b.Panjang),
          lebar: Number(b.Lebar),
          mataAyam: Number(b.MataAyam),
          tarifLipat: Number(b.TarifLipat),
          tarifPlong: Number(b.TarifPlong),
          tarif: Number(b.Tarif),
          qty: Number(b.Qty),
        });
      }
    }
    const baris = [...peta.values()];
    return { hari, baris, qty: jumlah(baris.map((b) => b.qty)) };
  }).filter((b) => b.baris.length > 0);
});

const totalQtyLipat = computed(() =>
  jumlah(blokHariLipat.value.map((b) => b.qty)),
);
const totalPoolLipat = computed(() =>
  jumlah(blokHariLipat.value.map((b) => Number(b.hari.Pool))),
);

// ── Rincian per orang (Jahit dan Lipat) ──

const kolomRincian = computed(() =>
  lipat.value
    ? { a: "Mata ayam", b: "Tarif plong", upah: "Jumlah upah lipat" }
    : { a: "Tambah (m)", b: "Tali", upah: "Jumlah upah jahit" },
);

const rincianOrang = computed<RincianOrang[]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  return d.Orang.map((o) => {
    const baris: BarisRincian[] =
      d.Divisi === "LIPAT"
        ? d.BarisLipat.filter((b) => b.Nik === o.Nik).map((b) => ({
            tanggal: b.Tanggal,
            spk: b.Spk,
            panjang: Number(b.Panjang),
            qty: Number(b.Qty),
            a: Number(b.MataAyam),
            b: Number(b.TarifPlong),
            tarif: Number(b.Tarif),
            nilai: Number(b.Nilai),
          }))
        : d.BarisJahit.filter((b) => b.Nik === o.Nik).map((b) => ({
            tanggal: b.Tanggal,
            spk: b.Spk,
            panjang: Number(b.Panjang),
            qty: Number(b.Qty),
            a: Number(b.TambahM),
            b: Number(b.TambahTali),
            tarif: Number(b.Tarif),
            nilai: Number(b.Nilai),
          }));
    const jamLembur = Number(o.LemburJamBiasa) + Number(o.LemburJamLibur);
    const tambahan: BarisTambahan[] = [
      {
        label: `Lembur ${angka(jamLembur, 1)} jam`,
        nilai: Number(o.UpahLembur),
      },
      {
        label: `Uang makan ${angka(o.HariUangMakan)} hari`,
        nilai: Number(o.UangMakan),
      },
      { label: "Premi hadir", nilai: Number(o.Premi) },
    ].filter((l) => Math.round(l.nilai) !== 0);
    const potongan: BarisTambahan[] = d.Potongan.filter(
      (p) => p.Nik === o.Nik && Number(p.Nominal) > 0,
    ).map((p) => ({
      label: `Potongan ${adalahJenisPotongan(p.Jenis) ? LABEL_JENIS[p.Jenis] : p.Jenis}`,
      nilai: Number(p.Nominal),
    }));
    return {
      nik: o.Nik,
      nama: o.Nama,
      rekening: (o.Rekening ?? "").trim(),
      baris,
      pcs: jumlah(baris.map((b) => b.qty)),
      upahJahit: Number(o.UpahBorong) + Number(o.UpahSisa),
      tambahan,
      bruto: Number(o.TotalBruto),
      potongan,
      netto: Number(o.Netto),
    };
  });
});

const ringkasan = computed(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  const o = d.Orang;
  return [
    {
      label: "Upah borong (termasuk sisa)",
      nilai: jumlah(o.map((x) => Number(x.UpahBorong) + Number(x.UpahSisa))),
    },
    ...(d.Divisi === "CETAK"
      ? [
          {
            label: "Bonus target",
            nilai: jumlah(o.map((x) => Number(x.Bonus))),
          },
        ]
      : []),
    { label: "Upah lembur", nilai: jumlah(o.map((x) => Number(x.UpahLembur))) },
    { label: "Uang makan", nilai: jumlah(o.map((x) => Number(x.UangMakan))) },
    { label: "Premi hadir", nilai: jumlah(o.map((x) => Number(x.Premi))) },
    { label: "Total bruto", nilai: Number(d.TotalBruto) },
    { label: "Total potongan", nilai: Number(d.TotalPotongan) },
    { label: "Total terima uang", nilai: Number(d.TotalNetto) },
  ];
});

// ── Rekap per orang (sheet gaji per orang) ──

const jumlahJenis = (
  potongan: PotonganPeriode[],
  nik: string,
  jenisPotongan: string,
): number =>
  jumlah(
    potongan
      .filter((p) => p.Nik === nik && p.Jenis === jenisPotongan)
      .map((p) => Number(p.Nominal)),
  );

const susunRekap = (
  o: OrangPeriode,
  potongan: PotonganPeriode[],
): BarisRekap => {
  const bpjs = jumlahJenis(potongan, o.Nik, "BPJS");
  const totalPotongan = Number(o.TotalPotongan);
  return {
    nik: o.Nik,
    nama: o.Nama,
    tglMasuk: formatTanggal(o.TglMasuk),
    tahun: (Number(o.MasaKerjaBulan) / 12).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    }),
    status: o.StatusKaryawan,
    hadir: Number(o.HariHadir),
    jamLembur: Number(o.LemburJamBiasa) + Number(o.LemburJamLibur),
    upahBorong: Number(o.UpahBorong) + Number(o.UpahSisa),
    subsidi: Number(o.UpahSubsidi),
    bonus: Number(o.Bonus),
    upahLembur: Number(o.UpahLembur),
    uangMakan: Number(o.UangMakan),
    premi: Number(o.Premi),
    bruto: Number(o.TotalBruto),
    bpjs,
    potLain: Math.max(0, totalPotongan - bpjs),
    netto: Number(o.Netto),
  };
};

const barisRekap = computed<BarisRekap[]>(() => {
  const d = detail.value;
  if (!d) {
    return [];
  }
  return d.Orang.map((o) => susunRekap(o, d.Potongan));
});

const totalRekap = (kolom: KolomJumlah): number =>
  jumlah(barisRekap.value.map((r) => r[kolom]));

// ── Muat data ──

const muat = async () => {
  isLoading.value = true;
  try {
    if (!jenis.value) {
      pesan.value = "Jenis cetakan tidak dikenal.";
      return;
    }
    const d = await formSvc.getById(Number(route.params.kode) || 0);
    if (
      d.Orang.length === 0 &&
      d.Baris.length === 0 &&
      d.BarisQuiring.length === 0 &&
      d.BarisJahit.length === 0 &&
      d.BarisLipat.length === 0
    ) {
      pesan.value = `Periode ${d.Nomor} belum dihitung, belum ada yang bisa dicetak.`;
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

const tanggalCetak = new Date().toLocaleString("id-ID");
const cetak = () => window.print();
</script>

<template>
  <div class="lap-wrap">
    <v-skeleton-loader v-if="isLoading" type="table" class="lap-skel" />
    <div v-else-if="pesan" class="lap-info">{{ pesan }}</div>

    <template v-else-if="detail">
      <button type="button" class="lap-btn no-print" @click="cetak">
        Cetak {{ judul.toLowerCase() }} ({{ detail.Nomor }})
      </button>

      <div class="lap-kertas">
        <div class="lap-kepala">
          <div>
            <div class="lap-judul">{{ judul }}</div>
            <div class="lap-meta">
              Bagian : {{ detail.Divisi }} {{ detail.Cabang }}
            </div>
            <div class="lap-meta">
              Periode : {{ formatTanggal(detail.TglAwal) }} s/d
              {{ formatTanggal(detail.TglAkhir) }} ({{ detail.Nomor }})
            </div>
          </div>
          <div class="lap-kanan">
            <div v-if="detail.Status !== 'FINAL'" class="lap-cap">
              DRAFT - BELUM FINAL ({{ detail.Status }})
            </div>
            <div class="lap-meta">Dicetak {{ tanggalCetak }}</div>
          </div>
        </div>

        <!-- LAPORAN HARIAN -->
        <template v-if="jenis === 'harian'">
          <table v-if="quiring" class="lap-tabel">
            <thead>
              <tr>
                <th rowspan="2">Hari</th>
                <th rowspan="2">Tanggal</th>
                <th rowspan="2">SPK</th>
                <th rowspan="2">Panjang</th>
                <th colspan="4">Hasil kerja</th>
                <th colspan="4">Upah (Rp)</th>
                <th rowspan="2">Upah</th>
              </tr>
              <tr>
                <th>Oven</th>
                <th>Jemur</th>
                <th>Colly</th>
                <th>Potong tambah</th>
                <th>Oven</th>
                <th>Jemur</th>
                <th>Colly</th>
                <th>Potong tambah</th>
              </tr>
            </thead>
            <tbody v-for="b in blokHariQuiring" :key="b.hari.Tanggal">
              <tr v-for="(r, i) in b.baris" :key="r.Spk + i">
                <td>{{ i === 0 ? namaHari(b.hari.Tanggal) : "" }}</td>
                <td>{{ i === 0 ? formatTanggal(b.hari.Tanggal) : "" }}</td>
                <td>{{ r.Spk }}</td>
                <td class="tr">{{ angka(r.Panjang, 2) }}</td>
                <td class="tr">{{ angkaNol(r.QtyOven) }}</td>
                <td class="tr">{{ angkaNol(r.MJemuran) }}</td>
                <td class="tr">{{ angkaNol(r.QtyColly) }}</td>
                <td class="tr">{{ angkaNol(r.MPotong) }}</td>
                <td class="tr">{{ angkaNol(r.NilaiOven) }}</td>
                <td class="tr">{{ angkaNol(r.NilaiJemuran) }}</td>
                <td class="tr">{{ angkaNol(r.NilaiColly) }}</td>
                <td class="tr">{{ angkaNol(r.NilaiPotong) }}</td>
                <td class="tr">{{ angka(r.Nilai) }}</td>
              </tr>
              <tr class="lap-sub">
                <td colspan="4">
                  Jumlah {{ namaHari(b.hari.Tanggal) }}
                  {{ formatTanggal(b.hari.Tanggal) }} | Pengali
                  {{ angka(b.hari.Pengali, 2) }} | Hadir
                  {{ angka(b.hari.JmlHadir) }} | Per orang
                  {{ angka(b.hari.PerOrang, 2) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "QtyOven")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "MJemuran")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "QtyColly")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "MPotong")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "NilaiOven")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "NilaiJemuran")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "NilaiColly")) }}
                </td>
                <td class="tr">
                  {{ angkaNol(jumlahQuiring(b.baris, "NilaiPotong")) }}
                </td>
                <td class="tr">{{ angka(b.hari.Pool) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="lap-total">
                <td colspan="4">JUMLAH TOTAL</td>
                <td class="tr">{{ angkaNol(totalQuiring("QtyOven")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("MJemuran")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("QtyColly")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("MPotong")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("NilaiOven")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("NilaiJemuran")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("NilaiColly")) }}</td>
                <td class="tr">{{ angkaNol(totalQuiring("NilaiPotong")) }}</td>
                <td class="tr">{{ angka(totalPoolQuiring) }}</td>
              </tr>
            </tfoot>
          </table>

          <table v-else-if="jahit" class="lap-tabel">
            <thead>
              <tr>
                <th rowspan="2">Hari</th>
                <th rowspan="2">Tanggal</th>
                <th rowspan="2">SPK</th>
                <th rowspan="2">Ukuran (P x L)</th>
                <th rowspan="2">Tambah (m)</th>
                <th rowspan="2">Tali</th>
                <th colspan="3">Tarif per pcs (Rp)</th>
                <th rowspan="2">Jumlah (pcs)</th>
                <th rowspan="2">Tarif total</th>
                <th rowspan="2">Upah</th>
              </tr>
              <tr>
                <th>Pokok</th>
                <th>Tambahan</th>
                <th>Tali</th>
              </tr>
            </thead>
            <tbody v-for="b in blokHariJahit" :key="b.hari.Tanggal">
              <tr v-for="(r, i) in b.baris" :key="r.spk">
                <td>{{ i === 0 ? namaHari(b.hari.Tanggal) : "" }}</td>
                <td>{{ i === 0 ? formatTanggal(b.hari.Tanggal) : "" }}</td>
                <td>{{ r.spk }}</td>
                <td class="tc">
                  {{ angka(r.panjang, 2) }} x {{ angka(r.lebar, 2) }}
                </td>
                <td class="tr">{{ angkaNol(r.tambahM) }}</td>
                <td class="tr">{{ angkaNol(r.tambahTali) }}</td>
                <td class="tr">{{ angka(r.tarifPokok) }}</td>
                <td class="tr">{{ angkaNol(r.tarifTambah) }}</td>
                <td class="tr">{{ angkaNol(r.tarifTali) }}</td>
                <td class="tr">{{ angka(r.qty) }}</td>
                <td class="tr">{{ angka(r.tarif, 2) }}</td>
                <td class="tr">{{ angka(r.qty * r.tarif) }}</td>
              </tr>
              <tr class="lap-sub">
                <td colspan="9">
                  Jumlah {{ namaHari(b.hari.Tanggal) }}
                  {{ formatTanggal(b.hari.Tanggal) }} | Faktor tarif
                  {{ angka(b.hari.Pengali, 2) }} | Hadir
                  {{ angka(b.hari.JmlHadir) }}
                </td>
                <td class="tr">{{ angka(b.qty) }}</td>
                <td></td>
                <td class="tr">{{ angka(b.hari.Pool) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="lap-total">
                <td colspan="9">JUMLAH TOTAL</td>
                <td class="tr">{{ angka(totalQtyJahit) }}</td>
                <td></td>
                <td class="tr">{{ angka(totalPoolJahit) }}</td>
              </tr>
            </tfoot>
          </table>

          <table v-else-if="lipat" class="lap-tabel">
            <thead>
              <tr>
                <th rowspan="2">Hari</th>
                <th rowspan="2">Tanggal</th>
                <th rowspan="2">SPK / MAP</th>
                <th rowspan="2">Ukuran (P x L)</th>
                <th rowspan="2">Mata ayam</th>
                <th colspan="3">Tarif per pcs (Rp)</th>
                <th rowspan="2">Jumlah (pcs)</th>
                <th rowspan="2">Upah</th>
              </tr>
              <tr>
                <th>Lipat</th>
                <th>Plong</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody v-for="b in blokHariLipat" :key="b.hari.Tanggal">
              <tr v-for="(r, i) in b.baris" :key="r.spk + r.mataAyam">
                <td>{{ i === 0 ? namaHari(b.hari.Tanggal) : "" }}</td>
                <td>{{ i === 0 ? formatTanggal(b.hari.Tanggal) : "" }}</td>
                <td>{{ r.spk }}</td>
                <td class="tc">
                  {{ angka(r.panjang, 2) }} x {{ angka(r.lebar, 2) }}
                </td>
                <td class="tr">{{ angkaNol(r.mataAyam) }}</td>
                <td class="tr">{{ angka(r.tarifLipat) }}</td>
                <td class="tr">{{ angkaNol(r.tarifPlong) }}</td>
                <td class="tr">{{ angka(r.tarif, 2) }}</td>
                <td class="tr">{{ angka(r.qty) }}</td>
                <td class="tr">{{ angka(r.qty * r.tarif) }}</td>
              </tr>
              <tr class="lap-sub">
                <td colspan="8">
                  Jumlah {{ namaHari(b.hari.Tanggal) }}
                  {{ formatTanggal(b.hari.Tanggal) }} | Faktor tarif
                  {{ angka(b.hari.Pengali, 2) }} | Hadir
                  {{ angka(b.hari.JmlHadir) }}
                </td>
                <td class="tr">{{ angka(b.qty) }}</td>
                <td class="tr">{{ angka(b.hari.Pool) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="lap-total">
                <td colspan="8">JUMLAH TOTAL</td>
                <td class="tr">{{ angka(totalQtyLipat) }}</td>
                <td class="tr">{{ angka(totalPoolLipat) }}</td>
              </tr>
            </tfoot>
          </table>

          <table v-else class="lap-tabel">
            <thead>
              <tr>
                <th>Hari</th>
                <th>Tanggal</th>
                <th>LHK</th>
                <th>SPK / MAP</th>
                <th>Panjang</th>
                <th>Lebar</th>
                <th>Order</th>
                <th>Cetak</th>
                <th>Meter</th>
                <th>Plangkan</th>
                <th>Tarif normal</th>
                <th>Tarif &lt; 750 m</th>
                <th>Upah</th>
              </tr>
            </thead>
            <tbody v-for="b in blokHari" :key="b.hari.Tanggal">
              <tr v-for="(r, i) in b.baris" :key="r.Lhk + r.Spk">
                <td>{{ i === 0 ? namaHari(b.hari.Tanggal) : "" }}</td>
                <td>{{ i === 0 ? formatTanggal(b.hari.Tanggal) : "" }}</td>
                <td>{{ r.Lhk }}</td>
                <td>{{ r.Spk }}</td>
                <td class="tr">{{ angka(r.Panjang, 2) }}</td>
                <td class="tr">{{ angka(r.Lebar, 2) }}</td>
                <td class="tr">{{ angka(r.JmlOrder) }}</td>
                <td class="tr">{{ angka(r.QtyCetak) }}</td>
                <td class="tr">{{ angka(r.Meter, 2) }}</td>
                <td class="tr">{{ angka(r.Plangkan) }}</td>
                <td class="tr">{{ angka(r.TarifDasar, 2) }}</td>
                <td class="tr">{{ r.Pendek ? angka(r.Tarif, 2) : "" }}</td>
                <td class="tr">{{ angka(r.Nilai) }}</td>
              </tr>
              <tr class="lap-sub">
                <td colspan="8">
                  Jumlah {{ namaHari(b.hari.Tanggal) }}
                  {{ formatTanggal(b.hari.Tanggal) }} | Pengali
                  {{ angka(b.hari.Pengali, 2) }} | Hadir
                  {{ angka(b.hari.JmlHadir) }} | Per orang
                  {{ angka(b.hari.PerOrang) }}
                </td>
                <td class="tr">{{ angka(b.meter, 2) }}</td>
                <td colspan="3"></td>
                <td class="tr">{{ angka(b.hari.Pool) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="lap-total">
                <td colspan="8">JUMLAH TOTAL</td>
                <td class="tr">{{ angka(detail.TotalMeter, 2) }}</td>
                <td colspan="3"></td>
                <td class="tr">{{ angka(totalPool) }}</td>
              </tr>
            </tfoot>
          </table>

          <table class="lap-ringkas">
            <tbody>
              <tr v-for="r in ringkasan" :key="r.label">
                <td>{{ r.label }}</td>
                <td class="tr">{{ angka(r.nilai) }}</td>
              </tr>
            </tbody>
          </table>
        </template>

        <!-- REKAP PER ORANG -->
        <template v-else-if="jenis === 'rekap'">
          <table class="lap-tabel lap-rekap">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama</th>
                <th>Tgl masuk</th>
                <th>Tahun</th>
                <th>Status</th>
                <th>Hadir</th>
                <th>Jam lembur</th>
                <th>Upah borong</th>
                <th>Subsidi</th>
                <th>Bonus</th>
                <th>Upah lembur</th>
                <th>Uang makan</th>
                <th>Premi</th>
                <th>Grand total</th>
                <th>Pot. BPJS</th>
                <th>Pot. lain</th>
                <th>Terima uang</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in barisRekap" :key="r.nik">
                <td class="tc">{{ i + 1 }}</td>
                <td class="lap-nama">{{ r.nama }}</td>
                <td class="tc">{{ r.tglMasuk }}</td>
                <td class="tr">{{ r.tahun }}</td>
                <td class="tc">{{ r.status }}</td>
                <td class="tr">{{ r.hadir }}</td>
                <td class="tr">{{ angkaNol(r.jamLembur) }}</td>
                <td class="tr">{{ angkaNol(r.upahBorong) }}</td>
                <td class="tr">{{ angkaNol(r.subsidi) }}</td>
                <td class="tr">{{ angkaNol(r.bonus) }}</td>
                <td class="tr">{{ angkaNol(r.upahLembur) }}</td>
                <td class="tr">{{ angkaNol(r.uangMakan) }}</td>
                <td class="tr">{{ angkaNol(r.premi) }}</td>
                <td class="tr">{{ angkaNol(r.bruto) }}</td>
                <td class="tr">{{ angkaNol(r.bpjs) }}</td>
                <td class="tr">{{ angkaNol(r.potLain) }}</td>
                <td class="tr lap-netto">{{ angkaNol(r.netto) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="lap-total">
                <td colspan="6">JUMLAH ({{ barisRekap.length }} orang)</td>
                <td class="tr">{{ angkaNol(totalRekap("jamLembur")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("upahBorong")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("subsidi")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("bonus")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("upahLembur")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("uangMakan")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("premi")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("bruto")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("bpjs")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("potLain")) }}</td>
                <td class="tr">{{ angkaNol(totalRekap("netto")) }}</td>
              </tr>
            </tfoot>
          </table>
        </template>

        <!-- RINCIAN PER ORANG (Jahit) -->
        <template v-else>
          <div class="lap-rincian">
            <div v-for="o in rincianOrang" :key="o.nik" class="lap-orang">
              <div class="lap-orang-kepala">
                <b>{{ o.nama }}</b>
                <span
                  >{{ o.nik }}{{ o.rekening ? ` | ${o.rekening}` : "" }}</span
                >
              </div>
              <table class="lap-tabel">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>SPK</th>
                    <th>P (m)</th>
                    <th>Pcs</th>
                    <th>{{ kolomRincian.a }}</th>
                    <th>{{ kolomRincian.b }}</th>
                    <th>Tarif</th>
                    <th>Upah</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in o.baris" :key="r.tanggal + r.spk + i">
                    <td>{{ formatTanggal(r.tanggal) }}</td>
                    <td>{{ r.spk }}</td>
                    <td class="tr">{{ angka(r.panjang, 2) }}</td>
                    <td class="tr">{{ angka(r.qty) }}</td>
                    <td class="tr">{{ angkaNol(r.a) }}</td>
                    <td class="tr">{{ angkaNol(r.b) }}</td>
                    <td class="tr">{{ angka(r.tarif, 2) }}</td>
                    <td class="tr">{{ angka(r.nilai) }}</td>
                  </tr>
                  <tr class="lap-sub">
                    <td colspan="3">{{ kolomRincian.upah }}</td>
                    <td class="tr">{{ angka(o.pcs) }}</td>
                    <td colspan="3"></td>
                    <td class="tr">{{ angka(o.upahJahit) }}</td>
                  </tr>
                  <tr v-for="l in o.tambahan" :key="l.label">
                    <td colspan="7">{{ l.label }}</td>
                    <td class="tr">{{ angka(l.nilai) }}</td>
                  </tr>
                  <tr class="lap-sub">
                    <td colspan="7">Jumlah gaji</td>
                    <td class="tr">{{ angka(o.bruto) }}</td>
                  </tr>
                  <tr v-for="p in o.potongan" :key="p.label">
                    <td colspan="7">{{ p.label }}</td>
                    <td class="tr">{{ angka(p.nilai) }}</td>
                  </tr>
                  <tr class="lap-total">
                    <td colspan="7">Terima gaji</td>
                    <td class="tr">{{ angka(o.netto) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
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
  padding: 8mm;
  background: white;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.25);
  box-sizing: border-box;
  color: #000;
  font-size: 10px;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.lap-kepala {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 3mm;
}
.lap-judul {
  font-size: 14px;
  font-weight: 700;
}
.lap-meta {
  font-size: 10px;
  line-height: 1.5;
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
  padding: 1px 3px;
  line-height: 1.4;
}
.lap-tabel thead {
  display: table-header-group;
}
.lap-tabel tfoot {
  display: table-row-group;
}
.lap-tabel th {
  background: #dbe9f6;
  font-weight: 700;
  text-align: center;
}
.lap-tabel tr {
  break-inside: avoid;
}
.lap-sub td {
  background: #f3f3f3;
  font-weight: 700;
}
.lap-total td {
  background: #dbe9f6;
  font-weight: 700;
}
.lap-rekap td {
  white-space: nowrap;
}
.lap-nama {
  font-weight: 700;
}
.lap-netto {
  font-weight: 700;
}
.lap-ringkas {
  margin-top: 4mm;
  border-collapse: collapse;
  break-inside: avoid;
}
.lap-ringkas td {
  border: 1px solid #555;
  padding: 1px 6px;
}
.lap-rincian {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4mm;
}
.lap-orang {
  break-inside: avoid;
}
.lap-orang-kepala {
  display: flex;
  justify-content: space-between;
  margin-bottom: 1mm;
  font-size: 10px;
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
    padding: 0 1mm 0 0;
    box-shadow: none;
  }
  @page {
    size: A4 landscape;
    margin: 8mm;
  }
}
</style>
