<script setup lang="ts">
import { ref, watch } from "vue";
import api from "@/services/api";
import type { SpkFgItem } from "@/services/gudang/koreksiFgFormService";

const props = defineProps<{
  modelValue: boolean;
  endpoint: string;
}>();
const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "selected", item: SpkFgItem): void;
}>();

const search = ref("");
const items = ref<SpkFgItem[]>([]);
const total = ref(0);
const isLoading = ref(false);
let debounce: ReturnType<typeof setTimeout> | null = null;

const fetchData = async () => {
  isLoading.value = true;
  try {
    const res = await api.get<{
      data: { items: SpkFgItem[]; total: number };
    }>(props.endpoint, { params: { q: search.value, page: 1, limit: 50 } });
    items.value = res.data.data.items;
    total.value = res.data.data.total;
  } catch (e) {
    console.error("Gagal memuat SPK Gudang FG:", e);
  } finally {
    isLoading.value = false;
  }
};

const onSearch = (val: string) => {
  search.value = val;
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(fetchData, 400);
};

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      search.value = "";
      fetchData();
    }
  },
  { immediate: true },
);

const pilih = (item: SpkFgItem) => {
  emit("selected", item);
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="640px"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="lk-card">
      <div class="lk-header">
        <span>Cari SPK di Gudang FG</span>
        <v-spacer />
        <button class="lk-close" @click="emit('update:modelValue', false)">
          ✕
        </button>
      </div>
      <div class="lk-search">
        <input
          :value="search"
          class="lk-input"
          placeholder="Cari nomor SPK atau nama..."
          @input="onSearch(($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="lk-body">
        <div v-if="isLoading" class="lk-state">Memuat data...</div>
        <div v-else-if="!items.length" class="lk-state">Tidak ada data.</div>
        <table v-else class="lk-table">
          <thead>
            <tr>
              <th>SPK</th>
              <th>NAMA</th>
              <th style="text-align: right">STOK FG</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="i in items" :key="i.spk" @click="pilih(i)">
              <td class="lk-kode">{{ i.spk }}</td>
              <td>{{ i.nama ?? "-" }}</td>
              <td style="text-align: right">
                {{ i.stok.toLocaleString("id-ID") }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="lk-footer">
        Menampilkan {{ items.length }} dari {{ total }} SPK
      </div>
    </div>
  </v-dialog>
</template>

<style scoped>
.lk-card {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  font-size: 11px;
  max-height: 88vh;
}
.lk-header {
  display: flex;
  align-items: center;
  background: #1565c0;
  color: #fff;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
}
.lk-close {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.8);
  font-size: 15px;
  cursor: pointer;
}
.lk-search {
  padding: 8px 12px;
  border-bottom: 1px solid #e0e0e0;
  background: #fafafa;
}
.lk-input {
  width: 100%;
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 8px;
  outline: none;
}
.lk-input:focus {
  border-color: #1976d2;
}
.lk-body {
  overflow: auto;
  min-height: 120px;
}
.lk-state {
  padding: 28px;
  text-align: center;
  color: #757575;
}
.lk-table {
  width: 100%;
  border-collapse: collapse;
}
.lk-table th {
  position: sticky;
  top: 0;
  background: #fafafa;
  color: #616161;
  text-align: left;
  padding: 5px 8px;
  border-bottom: 1px solid #e0e0e0;
}
.lk-table td {
  padding: 4px 8px;
  border-bottom: 1px solid #f0f0f0;
}
.lk-table tbody tr {
  cursor: pointer;
}
.lk-table tbody tr:hover {
  background: #e3f2fd;
}
.lk-kode {
  font-weight: 700;
  color: #1565c0;
}
.lk-footer {
  padding: 6px 12px;
  border-top: 1px solid #e0e0e0;
  color: #757575;
}
</style>
