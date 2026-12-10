<script setup lang="ts">
import { IconAlertTriangle } from "@tabler/icons-vue";
import type { KonfirmasiOpsi } from "@/composables/useKonfirmasi";

defineProps<{
  tampil: boolean;
  opsi: KonfirmasiOpsi;
}>();

const emit = defineEmits<{ (e: "jawab", ya: boolean): void }>();
</script>

<template>
  <!-- persistent: klik di luar / Esc TIDAK menutup, jadi tidak ada "OK" tak sengaja -->
  <v-dialog :model-value="tampil" max-width="420px" persistent>
    <v-card class="konfirmasi-card rounded-lg">
      <v-card-title class="d-flex align-center pa-4 konfirmasi-head">
        <IconAlertTriangle
          :size="20"
          :stroke-width="1.7"
          color="#ed6c02"
          class="mr-2"
        />
        <span class="konfirmasi-judul">{{ opsi.judul || "Konfirmasi" }}</span>
      </v-card-title>

      <v-card-text class="pa-5 pt-4">
        <div class="konfirmasi-pesan">{{ opsi.pesan }}</div>

        <div v-for="g in opsi.grup" :key="g.judul" class="mt-3">
          <div class="font-weight-bold">{{ g.judul }}</div>
          <div v-for="(b, i) in g.baris" :key="i" class="pl-3">
            {{ b }}
          </div>
        </div>

        <div class="font-weight-bold mt-4">
          {{ opsi.pertanyaan || "Yakin akan dilanjutkan?" }}
        </div>
      </v-card-text>

      <v-divider></v-divider>

      <v-card-actions class="pa-3 bg-grey-lighten-4">
        <v-spacer></v-spacer>
        <v-btn
          variant="text"
          class="font-weight-bold"
          @click="emit('jawab', false)"
        >
          {{ opsi.labelTidak || "Batal" }}
        </v-btn>
        <v-btn
          color="primary"
          variant="elevated"
          class="font-weight-bold px-6"
          @click="emit('jawab', true)"
        >
          {{ opsi.labelYa || "Lanjutkan" }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.konfirmasi-card :deep(*) {
  font-size: 11px !important;
}
.konfirmasi-card :deep(.konfirmasi-judul) {
  font-size: 13px !important;
  font-weight: 700;
}
.konfirmasi-head {
  background-color: #fff3e0;
}
.konfirmasi-pesan {
  white-space: pre-line;
}
</style>
