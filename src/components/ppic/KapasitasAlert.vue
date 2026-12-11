<script setup lang="ts">
import type { KapasitasAlertView } from "@/composables/useKapasitasTanggal";

defineProps<{ alert: KapasitasAlertView | null }>();
</script>

<template>
  <div v-if="alert" class="kap" :class="alert.cls">
    {{ alert.text }}
    <div v-if="alert.catatan" class="kap-note">{{ alert.catatan }}</div>
  </div>
</template>

<style scoped>
.kap {
  flex: 1;
  min-width: 0;
  margin: 0 0 0 8px;
  padding: 5px 10px;
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.35;
}
.kap-info {
  background: #eeeeee;
  color: #616161;
}
.kap-ok {
  background: #e8f5e9;
  color: #2e7d32;
  border: 1px solid #a5d6a7;
}
.kap-warn {
  padding: 6px 12px;
  background: #fff8e1;
  color: #e65100;
  border: 1px solid #ffe082;
  border-left: 5px solid #f9a825;
  font-size: 14px;
  font-weight: 700;
}
.kap-err {
  padding: 6px 12px;
  background: #ffebee;
  color: #c62828;
  border: 1px solid #ef9a9a;
  border-left: 5px solid #c62828;
  font-size: 14px;
  font-weight: 700;
}
.kap-note {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 500;
}
</style>
