<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import * as hargaService from "@/services/spanduk/daftar/hargaObatService";
import type {
  HargaObatDetail,
  HargaObatPayload,
  HargaObatSebelumnya,
} from "@/services/spanduk/daftar/hargaObatService";

const props = defineProps<{
  modelValue: boolean;
  isNewMode: boolean;
  data: HargaObatDetail | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "saved"): void;
}>();

const toast = useToast();

interface BarisForm {
  Kode: string;
  Nama: string;
  Satuan: string;
  Harga: string; // teks; kosong = belum berharga
}

const POLA_PERIODE = /^\d{4}-(0[1-9]|1[0-2])$/;

const periode = ref("");
const baris = ref<BarisForm[]>([]);
const sebelumnya = ref<HargaObatSebelumnya | null>(null);
const periodeSudahAda = ref(false);
const isLoading = ref(false);
const isSaving = ref(false);
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(
  null,
);

let tokenMuat = 0; // jawaban lama tidak boleh menimpa pilihan periode terbaru
let sedangMembuka = false;

const bulanIni = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const terapkan = (d: HargaObatDetail) => {
  baris.value = d.Baris.map((b) => ({
    Kode: b.Kode,
    Nama: b.Nama,
    Satuan: b.Satuan,
    Harga: b.Harga > 0 ? String(b.Harga) : "",
  }));
  sebelumnya.value = d.Sebelumnya;
  periodeSudahAda.value = d.Ada;
};

const muat = async (p: string) => {
  const token = ++tokenMuat;
  isLoading.value = true;
  try {
    const d = await hargaService.getByPeriode(p);
    if (token !== tokenMuat) return;
    terapkan(d);
  } catch (e) {
    if (token !== tokenMuat) return;
    toast.error(hargaService.pesanError(e, "Gagal memuat daftar obat."));
  } finally {
    if (token === tokenMuat) isLoading.value = false;
  }
};

watch(
  () => props.modelValue,
  async (terbuka) => {
    if (!terbuka) return;
    baris.value = [];
    sebelumnya.value = null;
    periodeSudahAda.value = false;

    const d = props.data;
    if (!props.isNewMode && d) {
      periode.value = d.Periode;
      terapkan(d);
      return;
    }
    sedangMembuka = true;
    periode.value = bulanIni();
    sedangMembuka = false;
    await muat(periode.value);
  },
);

// Periode baru dipilih di form tambah: muat ulang (periode sebelumnya ikut berubah)
watch(
  periode,
  (p) => {
    if (sedangMembuka || !props.modelValue || !props.isNewMode) return;
    if (POLA_PERIODE.test(p)) muat(p);
  },
  { flush: "sync" },
);

const salin = () => {
  const s = sebelumnya.value;
  if (!s) return;
  baris.value = baris.value.map((b) => {
    const harga = s.Harga[b.Kode] ?? 0;
    return { ...b, Harga: harga > 0 ? String(harga) : "" };
  });
  toast.info(`Harga disalin dari periode ${s.Periode}.`);
};

const wajib = (v: string) => !!v || "Wajib diisi";
const aturanPeriode = (v: string): string | true =>
  POLA_PERIODE.test(v ?? "") || "Pilih bulan dan tahun";
const aturanHarga = (v: string): string | true =>
  (v ?? "") === "" ||
  /^\d+(\.\d{0,2})?$/.test(v) ||
  "Angka saja (desimal pakai koma, maksimal 2 digit)";

// Harga disimpan kanonik ("116836.37"); tampilannya pakai format Indonesia
// ("116.836,37"): titik = pemisah ribuan, koma = desimal.
const fmtRibuan = (s: string): string => {
  if (!s) return "";
  const [bulat, desimal] = s.split(".");
  const ribuan = bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return desimal === undefined ? ribuan : `${ribuan},${desimal}`;
};

const setHarga = (b: BarisForm, teks: string | null) => {
  const bersih = (teks ?? "")
    .replace(/\./g, "")
    .replace(",", ".")
    .replace(/[^\d.]/g, "");
  const [bulat, ...sisa] = bersih.split(".");
  let hasil = bulat.replace(/^0+(?=\d)/, "");
  if (sisa.length) hasil += "." + sisa.join("").slice(0, 2);
  b.Harga = hasil;
};

// Hanya angka dan koma yang boleh diketik (tombol kontrol dan Ctrl+huruf lolos)
const filterTombolHarga = (e: KeyboardEvent) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
  if (!/^[\d,]$/.test(e.key)) e.preventDefault();
};

const tidakBisaSimpan = computed(
  () => props.isNewMode && periodeSudahAda.value,
);

const tutup = () => emit("update:modelValue", false);

const simpan = async () => {
  const hasil = await formRef.value?.validate();
  if (!hasil?.valid) return;
  if (!baris.value.some((b) => Number(b.Harga) > 0)) {
    toast.error("Minimal satu harga obat harus lebih dari 0.");
    return;
  }

  const payload: HargaObatPayload = {
    Periode: periode.value,
    Baris: baris.value.map((b) => ({ Kode: b.Kode, Harga: b.Harga.trim() })),
  };

  isSaving.value = true;
  try {
    if (props.isNewMode) {
      const p = await hargaService.create(payload);
      toast.success(`Harga obat periode ${p} tersimpan.`);
    } else {
      await hargaService.update(periode.value, payload);
      toast.success("Perubahan berhasil disimpan.");
    }
    emit("saved");
    tutup();
  } catch (e) {
    toast.error(hargaService.pesanError(e, "Gagal menyimpan data."));
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="680"
    persistent
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="dlg-card">
      <v-card-title class="dlg-title">
        {{ isNewMode ? "Tambah" : "Ubah" }} Harga Obat Spanduk
        <span v-if="!isNewMode" class="dlg-kode">— {{ periode }}</span>
      </v-card-title>
      <v-divider />

      <v-card-text>
        <v-form ref="formRef" @submit.prevent="simpan">
          <v-row dense align="center">
            <v-col cols="12" md="5">
              <v-text-field
                v-model="periode"
                type="month"
                label="Periode (bulan)"
                density="compact"
                variant="outlined"
                :readonly="!isNewMode"
                :disabled="!isNewMode"
                :rules="[wajib, aturanPeriode]"
              />
            </v-col>
            <v-col cols="12" md="7" class="text-right">
              <v-btn
                size="small"
                variant="tonal"
                color="primary"
                :disabled="!sebelumnya || isLoading"
                @click="salin"
              >
                {{
                  sebelumnya
                    ? `Salin dari ${sebelumnya.Periode}`
                    : "Belum ada periode sebelumnya"
                }}
              </v-btn>
            </v-col>
          </v-row>

          <v-alert
            v-if="tidakBisaSimpan"
            type="warning"
            variant="tonal"
            density="compact"
            class="mb-2"
          >
            Harga periode {{ periode }} sudah ada. Pilih periode lain atau ubah
            lewat tombol Ubah di browse.
          </v-alert>

          <v-skeleton-loader v-if="isLoading" type="table-row@8" />
          <table v-else class="tabel-harga">
            <thead>
              <tr>
                <th class="kol-kode">KODE</th>
                <th>OBAT</th>
                <th class="kol-satuan">SATUAN</th>
                <th class="kol-harga">HARGA / SATUAN (RP)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in baris" :key="b.Kode">
                <td>{{ b.Kode }}</td>
                <td>{{ b.Nama }}</td>
                <td>{{ b.Satuan }}</td>
                <td>
                  <v-text-field
                    :model-value="fmtRibuan(b.Harga)"
                    density="compact"
                    variant="outlined"
                    hide-details="auto"
                    class="input-harga"
                    inputmode="decimal"
                    :rules="[() => aturanHarga(b.Harga)]"
                    @update:model-value="setHarga(b, $event)"
                    @keydown="filterTombolHarga"
                  />
                </td>
              </tr>
            </tbody>
          </table>
          <div class="catatan">
            Harga kosong atau 0 = belum berharga; biaya memakai harga terakhir
            yang ada dari periode sebelumnya.
          </div>
        </v-form>
      </v-card-text>

      <v-divider />
      <v-card-actions class="dlg-actions">
        <v-spacer />
        <v-btn variant="text" :disabled="isSaving" @click="tutup">Batal</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="isSaving"
          :disabled="tidakBisaSimpan || isLoading"
          @click="simpan"
        >
          Simpan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.dlg-title {
  background: #1565c0;
  color: #fff;
  font-size: 13px !important;
  font-weight: 700;
  padding: 10px 16px !important;
}
.dlg-kode {
  opacity: 0.8;
  font-weight: 500;
  margin-left: 4px;
}

.tabel-harga {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.tabel-harga th,
.tabel-harga td {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.2);
  padding: 3px 6px;
  text-align: left;
}
.tabel-harga th {
  font-weight: 700;
  background: rgb(var(--v-theme-surface-variant), 0.35);
}
.kol-kode {
  width: 70px;
}
.kol-satuan {
  width: 80px;
}
.kol-harga {
  width: 190px;
}
.catatan {
  margin-top: 8px;
  font-size: 11px;
  opacity: 0.7;
}

/* Input dirapatkan agar selevel dengan browse (font 12px, tinggi 34px) */
.dlg-card :deep(.v-input__control) {
  min-height: 34px;
}
.dlg-card :deep(.v-field) {
  font-size: 12px;
  --v-input-control-height: 34px;
}
.dlg-card :deep(.v-field__input) {
  min-height: 34px;
  padding-top: 6px;
  padding-bottom: 6px;
}
.dlg-card :deep(.v-label) {
  font-size: 12px;
}
.dlg-card :deep(.v-input__details) {
  min-height: 16px;
  padding-top: 2px;
  font-size: 10px;
}
.input-harga :deep(input) {
  text-align: right;
}

.dlg-actions {
  padding: 8px 16px;
  background: rgb(var(--v-theme-surface-variant), 0.35);
}
</style>
