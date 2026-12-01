<script setup lang="ts">
import { computed } from "vue";

interface BarisResep {
  Kode: string;
  Nama: string;
  Satuan: string;
  Qty: number[];
}
interface MatriksResep {
  Kolom: string[];
  Baris: BarisResep[];
}
interface ResepLhk {
  Nomor: string;
  Nomor_Tinta: string;
  Tanggal: string;
  Nomor_SPK: string[];
  Resep_Matriks: MatriksResep;
}
interface ResepSpk {
  Level: number | null;
  Referensi: string[];
  Daftar: ResepLhk[];
}

const props = defineProps<{
  formData: { Resep?: ResepSpk | null };
}>();

const resep = computed(() => props.formData.Resep ?? null);

const keterangan = computed(() => {
  const r = resep.value;
  if (!r || r.Daftar.length === 0) return "";
  if (r.Level === 0) return "Resep dari order ini.";
  return `Resep dari order repeat: ${r.Referensi.join(", ")} (${r.Level} tingkat ke belakang).`;
});

const barisTerisi = (m: MatriksResep): BarisResep[] =>
  m.Baris.filter((b) => b.Qty.some((q) => q > 0));

const angka = (v: number): string =>
  v > 0 ? v.toLocaleString("id-ID", { maximumFractionDigits: 4 }) : "-";

const tanggal = (t: string): string => t.split("-").reverse().join("-");
</script>

<template>
  <div class="resep-wrap">
    <div v-if="resep === null" class="resep-info">
      Resep tidak dapat dimuat.
    </div>
    <div v-else-if="resep.Daftar.length === 0" class="resep-info">
      Belum ada LHK Pemakaian Obat dengan resep untuk order ini maupun order
      repeat-nya.
    </div>
    <template v-else>
      <div class="resep-info">{{ keterangan }}</div>
      <div v-for="lhk in resep.Daftar" :key="lhk.Nomor" class="resep-blok">
        <div class="resep-judul">
          LHK Pemakaian Obat {{ lhk.Nomor_Tinta }} (dari LHK Proof
          {{ lhk.Nomor }}) · {{ tanggal(lhk.Tanggal) }} · SPK/MAP:
          {{ lhk.Nomor_SPK.join(", ") }}
        </div>
        <div class="resep-scroll">
          <table class="resep-tabel">
            <thead>
              <tr>
                <th class="kiri">Bahan</th>
                <th v-for="(k, i) in lhk.Resep_Matriks.Kolom" :key="i">
                  {{ k }}
                </th>
                <th>Satuan</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in barisTerisi(lhk.Resep_Matriks)" :key="b.Kode">
                <td class="kiri">{{ b.Nama }}</td>
                <td v-for="(q, i) in b.Qty" :key="i" class="kanan">
                  {{ angka(q) }}
                </td>
                <td>{{ b.Satuan }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.resep-wrap {
  font-size: 11px;
  padding: 8px;
}
.resep-info {
  font-size: 11px;
  margin-bottom: 8px;
  opacity: 0.8;
}
.resep-blok {
  margin-bottom: 14px;
}
.resep-judul {
  font-size: 11px;
  font-weight: 600;
  margin-bottom: 4px;
}
.resep-scroll {
  overflow-x: auto;
}
.resep-tabel {
  border-collapse: collapse;
  font-size: 11px;
}
.resep-tabel th,
.resep-tabel td {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding: 3px 8px;
  white-space: nowrap;
  text-align: center;
}
.resep-tabel th {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.resep-tabel .kiri {
  text-align: left;
}
.resep-tabel .kanan {
  text-align: right;
}
</style>
