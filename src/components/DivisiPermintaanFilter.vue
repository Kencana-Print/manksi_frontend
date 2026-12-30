<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import { DIVISI_PERMINTAAN, KUNCI_DIVISI } from "@/config/divisiPermintaan";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const tabsStore = useTabsStore();

const opsi = computed(() =>
  DIVISI_PERMINTAAN.filter((d) => authStore.can(d.menuId, "view")),
);
// Tiap halaman menyimpan divisinya sendiri (halaman bisa tetap hidup di tab).
const aktif = DIVISI_PERMINTAAN.find((d) => route.path.startsWith(d.to))?.to;

const pindah = async (e: Event) => {
  const el = e.target as HTMLSelectElement;
  const to = el.value;
  el.value = aktif ?? "";
  localStorage.setItem(KUNCI_DIVISI, to);
  const asal = route.path;
  if (await router.push(to)) return; // navigasi gagal
  // Ganti divisi menempati tab yang sama, bukan menambah tab.
  const tabs = tabsStore.tabs;
  if (!tabs.some((t) => t.path === asal)) return;
  const j = tabs.findIndex((t) => t.path === to);
  if (j < 0) return;
  const [baru] = tabs.splice(j, 1);
  tabs.splice(
    tabs.findIndex((t) => t.path === asal),
    1,
    baru,
  );
};
</script>

<template>
  <label class="divisi">
    <span>Divisi</span>
    <select :value="aktif" @change="pindah">
      <option v-for="d in opsi" :key="d.to" :value="d.to">
        {{ d.label }}
      </option>
    </select>
  </label>
</template>

<style scoped>
.divisi {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 8px;
  font-size: 11px;
  font-weight: 600;
}

select {
  height: 28px;
  padding: 0 8px;
  border: 1px solid #1565c0;
  border-radius: 4px;
  background: #fff;
  color: #1565c0;
  font-size: 11px;
  appearance: auto;
}
</style>
