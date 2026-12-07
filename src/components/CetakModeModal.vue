<script setup lang="ts">
import { ref, watch } from "vue";

type ModeCetak = "gabung" | "pisah" | "rincian";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    nomor: string;
    judul?: string;
    labelNomor?: string;
    ketGabung?: string;
    ketPisah?: string;
    showRincian?: boolean;
    ketRincian?: string;
  }>(),
  {
    judul: "Cetak",
    labelNomor: "Nomor",
    ketGabung:
      "Satu baris per supplier dan rekening, nominal dijumlah (dipecah per tanggal realisasi).",
    ketPisah: "Satu baris per transaksi, lengkap dengan nomornya.",
    showRincian: false,
    ketRincian:
      "Satu blok per transfer: total yang ditransfer, lalu rincian transaksi dan keterangannya di bawahnya.",
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "confirm", mode: ModeCetak): void;
}>();

const awal = (): ModeCetak => (props.showRincian ? "rincian" : "gabung");
const mode = ref<ModeCetak>(awal());

watch(
  () => props.modelValue,
  (v) => {
    if (v) mode.value = awal();
  },
);

const cetak = () => {
  emit("confirm", mode.value);
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="440"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="rounded-lg cetak-dlg">
      <v-card-title class="bg-primary text-white pa-3 cetak-judul">
        {{ judul }}
      </v-card-title>
      <v-card-text class="pa-4">
        <div class="mb-2">
          {{ labelNomor }} <b>{{ nomor }}</b>
        </div>
        <v-radio-group v-model="mode" hide-details density="compact">
          <v-radio v-if="showRincian" value="rincian">
            <template #label>
              <div>
                <b>Rincian per transfer</b>
                <div class="cetak-ket">{{ ketRincian }}</div>
              </div>
            </template>
          </v-radio>
          <v-radio value="gabung">
            <template #label>
              <div>
                <b>Digabung</b>
                <div class="cetak-ket">{{ ketGabung }}</div>
              </div>
            </template>
          </v-radio>
          <v-radio value="pisah">
            <template #label>
              <div>
                <b>Dipisah per transaksi</b>
                <div class="cetak-ket">{{ ketPisah }}</div>
              </div>
            </template>
          </v-radio>
        </v-radio-group>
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
  font-size: 11px;
}
.cetak-judul {
  font-weight: 600;
  letter-spacing: normal;
}
.cetak-ket {
  font-size: 11px;
  color: #757575;
}
</style>
