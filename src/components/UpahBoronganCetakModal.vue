<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";

type JenisCetakUpah = "harian" | "rekap" | "rincian" | "slip";

const props = defineProps<{
  modelValue: boolean;
  idPeriode: number;
  nomor: string;
  status: string;
  /** Opsi Rincian per Orang hanya untuk Jahit */
  divisi?: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
}>();

const router = useRouter();
const jenis = ref<JenisCetakUpah>("harian");
const slipBisa = computed(() => props.status === "FINAL");

watch(
  () => props.modelValue,
  (v) => {
    if (v) {
      jenis.value = "harian";
    }
  },
);

const cetak = () => {
  const kode = String(props.idPeriode);
  // Buka rute cetak di tab baru
  const { href } =
    jenis.value === "slip"
      ? router.resolve({ name: "UpahBoronganSlip", params: { kode } })
      : router.resolve({
          name: "UpahBoronganLaporan",
          params: { kode, jenis: jenis.value },
        });
  window.open(href, "_blank");
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="460"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="rounded-lg cetak-dlg">
      <v-card-title class="bg-primary text-white pa-3 cetak-judul">
        Cetak Upah Borongan
      </v-card-title>
      <v-card-text class="pa-4">
        <div class="mb-2">
          Periode <b>{{ nomor }}</b> ({{ status }})
        </div>
        <v-radio-group v-model="jenis" hide-details density="compact">
          <v-radio value="harian">
            <template #label>
              <div>
                <b>Laporan Upah Borongan</b>
                <div class="cetak-ket">
                  Hasil per SPK per hari, pool, dan jumlah hadir (A4 landscape).
                </div>
              </div>
            </template>
          </v-radio>
          <v-radio value="rekap">
            <template #label>
              <div>
                <b>Rekap Upah per Orang</b>
                <div class="cetak-ket">
                  Upah, premi, lembur, potongan, dan terima uang tiap orang (A4
                  landscape).
                </div>
              </div>
            </template>
          </v-radio>
          <v-radio
            v-if="divisi === 'JAHIT' || divisi === 'LIPAT'"
            value="rincian"
          >
            <template #label>
              <div>
                <b>Rincian per Orang</b>
                <div class="cetak-ket">
                  Satu blok per orang: pcs per SPK per hari, lembur, premi,
                  potongan, dan terima gaji (A4 landscape).
                </div>
              </div>
            </template>
          </v-radio>
          <v-radio value="slip" :disabled="!slipBisa">
            <template #label>
              <div>
                <b>Slip Gaji</b>
                <div class="cetak-ket">
                  {{
                    slipBisa
                      ? "12 slip per halaman A4."
                      : "Hanya untuk periode FINAL."
                  }}
                </div>
              </div>
            </template>
          </v-radio>
        </v-radio-group>
        <div v-if="!slipBisa" class="cetak-ket mt-3">
          Periode belum FINAL: laporan dan rekap dicetak dengan tanda DRAFT.
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn
          variant="text"
          size="small"
          @click="emit('update:modelValue', false)"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn color="primary" variant="elevated" size="small" @click="cetak"
          >Cetak</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.cetak-dlg,
.cetak-dlg :deep(.v-card-title),
.cetak-dlg :deep(.v-label),
.cetak-dlg :deep(.v-btn) {
  font-size: 12px;
}
.cetak-judul {
  font-weight: 600;
  letter-spacing: normal;
}
.cetak-ket {
  font-size: 12px;
  color: #757575;
}
</style>
