<script setup lang="ts">
// Form PO External: Cabang MMT (P02/P05/MT1) memakai form PO External MMT
// seutuhnya; selain itu form PO External Garmen. Penentuannya dari
// ?cab= pada URL — browse & dropdown Cabang di kedua form yang mengisinya.
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import PoExternalGarmenFormView from "@/views/pembelian/PoExternalGarmenFormView.vue";
import PoExternalMmtFormView from "@/views/mmt/finance/PoExternalMmtFormView.vue";

const CAB_MMT = ["P02", "P05", "MT1"];
const route = useRoute();
const authStore = useAuthStore();

const cabQuery = computed(() =>
  String(route.query.cab || "")
    .trim()
    .toUpperCase(),
);
const userCab = computed(() =>
  (authStore.user?.cabang || "").trim().toUpperCase(),
);

// Mode buat baru tanpa ?cab= dari user cabang MMT langsung ke form MMT;
// mode edit tanpa ?cab= mengikuti perilaku lama (form Garmen).
const isMmt = computed(
  () =>
    CAB_MMT.includes(cabQuery.value) ||
    (!route.params.nomor && CAB_MMT.includes(userCab.value)),
);
</script>

<template>
  <PoExternalMmtFormView v-if="isMmt" key="mmt" />
  <PoExternalGarmenFormView v-else key="garmen" />
</template>
