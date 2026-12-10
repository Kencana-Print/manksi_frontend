<script setup lang="ts">
// Form PO Bahan: Jenis PO "MMT" memakai form PO Bahan MMT seutuhnya.
import { computed } from "vue";
import { useRoute } from "vue-router";
import PoBahanFormView from "@/views/pembelian/PoBahanFormView.vue";
import PoBahanMmtFormView from "@/views/mmt/finance/PoBahanMmtFormView.vue";

const route = useRoute();
const isMmt = computed(() => route.query.jenis === "MMT");
</script>

<template>
  <PoBahanMmtFormView v-if="isMmt" key="mmt" />
  <PoBahanFormView v-else key="garmen" />
</template>
