<template>
  <component :is="layout">
    <router-view />
  </component>

  <AlasanKoreksiDialog />

  <v-snackbar v-model="needRefresh" :timeout="-1" location="bottom">
    Versi baru tersedia.
    <template #actions>
      <v-btn
        variant="text"
        :loading="isUpdating"
        :disabled="isUpdating"
        @click="updateServiceWorker(true)"
      >
        Update
      </v-btn>
      <v-btn
        variant="text"
        :disabled="isUpdating"
        @click="needRefresh = false"
      >
        Nanti
      </v-btn>
    </template>
  </v-snackbar>

  <v-snackbar v-model="offlineReady" timeout="4000" location="bottom">
    Aplikasi siap dipakai offline.
  </v-snackbar>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import DefaultLayout from "@/layouts/DefaultLayout.vue";
import BlankLayout from "@/layouts/BlankLayout.vue";
import AuthLayout from "@/layouts/AuthLayout.vue";
import { usePwaUpdate } from "@/composables/usePwaUpdate";
import AlasanKoreksiDialog from "@/components/dialogs/AlasanKoreksiDialog.vue";

const route = useRoute();

// Mapping layout berdasarkan nama yang ada di meta.layout router
const layouts: any = {
  DefaultLayout,
  BlankLayout,
  AuthLayout,
};

// Default ke DefaultLayout jika tidak ditentukan di router
const layout = computed(() => {
  const layoutName = route.meta.layout as string;
  return layouts[layoutName] || DefaultLayout;
});

const { needRefresh, offlineReady, isUpdating, updateServiceWorker } = usePwaUpdate();
</script>
