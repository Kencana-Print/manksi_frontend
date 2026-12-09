<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { IconDatabaseOff, IconSearch } from "@tabler/icons-vue";
import type { PraLhkMenunggu } from "@/services/garmen/mutasiProduksiFormService";

const props = defineProps<{
  modelValue: boolean;
  items: PraLhkMenunggu[];
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  selected: [item: PraLhkMenunggu];
}>();

const search = ref("");

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return props.items;
  return props.items.filter((i) =>
    [i.tanggal, i.line, i.spk, i.namaSpk, i.leader]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
});

watch(
  () => props.modelValue,
  (open) => {
    if (open) search.value = "";
  },
);

const tgl = (iso: string) => iso.split("-").reverse().join("/");

const selectItem = (item: PraLhkMenunggu) => {
  emit("selected", item);
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    max-width="900px"
  >
    <div class="lookup-card">
      <div class="lookup-header">
        <span>Pra-LHK Sewing Menunggu Validasi</span>
        <v-spacer />
        <button class="lookup-close" @click="emit('update:modelValue', false)">
          ✕
        </button>
      </div>

      <div class="lookup-search">
        <IconSearch :size="14" :stroke-width="1.7" color="#9e9e9e" />
        <input
          v-model="search"
          type="text"
          placeholder="Cari tanggal, line, SPK, atau leader..."
          class="search-input"
          autofocus
        />
      </div>

      <div class="lookup-table-wrap">
        <div v-if="!filtered.length" class="lookup-state">
          <IconDatabaseOff :size="28" :stroke-width="1.3" color="#bdbdbd" />
          <span>Tidak ada Pra-LHK yang menunggu.</span>
        </div>
        <table v-else class="lookup-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Cab</th>
              <th>Line</th>
              <th>SPK</th>
              <th>Nama</th>
              <th>Leader</th>
              <th class="tr">Kiriman</th>
              <th class="tr">Baik</th>
              <th class="tr">BS</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in filtered"
              :key="`${item.tanggal}|${item.cab}|${item.line}|${item.spk}`"
              class="lookup-row"
              @click="selectItem(item)"
            >
              <td>{{ tgl(item.tanggal) }}</td>
              <td>{{ item.cab }}</td>
              <td>{{ item.line }}</td>
              <td class="td-kode">{{ item.spk }}</td>
              <td class="td-nama">{{ item.namaSpk }}</td>
              <td>{{ item.leader }}</td>
              <td class="tr">{{ item.kiriman }}</td>
              <td class="tr">{{ item.baik }}</td>
              <td class="tr">{{ item.bs }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </v-dialog>
</template>

<style scoped>
.lookup-card {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  font-size: 11px;
}
.lookup-header {
  display: flex;
  align-items: center;
  background: #1565c0;
  color: white;
  padding: 9px 14px;
  font-size: 12px;
  font-weight: 700;
}
.lookup-close {
  background: transparent;
  border: none;
  color: white;
  cursor: pointer;
}
.lookup-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid #e0e0e0;
}
.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 11px;
}
.lookup-table-wrap {
  flex: 1;
  overflow: auto;
  min-height: 200px;
}
.lookup-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 16px;
  color: #9e9e9e;
}
.lookup-table {
  width: 100%;
  border-collapse: collapse;
}
.lookup-table th {
  position: sticky;
  top: 0;
  background: #e3eefc;
  padding: 6px 8px;
  text-align: left;
  white-space: nowrap;
}
.lookup-table td {
  padding: 5px 8px;
  border-bottom: 1px solid #f0f0f0;
  white-space: nowrap;
}
.lookup-table .tr {
  text-align: right;
}
.lookup-row {
  cursor: pointer;
}
.lookup-row:hover td {
  background: #e3eefc;
}
.td-kode {
  font-weight: 700;
  color: #1565c0;
}
.td-nama {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
