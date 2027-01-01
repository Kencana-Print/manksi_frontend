<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconTag, IconSearch, IconDatabaseOff } from "@tabler/icons-vue";
import {
  getBrowse,
  pesanError,
  type MasterBsRow,
} from "@/services/master/masterBsService";

const props = defineProps<{
  modelValue: boolean;
}>();
const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "selected", v: MasterBsRow): void;
}>();

const toast = useToast();

const search = ref("");
const items = ref<MasterBsRow[]>([]);
const isLoading = ref(false);

// Master BS kecil, jadi dimuat sekali per pembukaan dan difilter di browser
const hasil = computed<MasterBsRow[]>(() => {
  const kata = search.value.trim().toLowerCase();
  if (!kata) {
    return items.value;
  }
  return items.value.filter(
    (r) =>
      r.Kode.toLowerCase().includes(kata) ||
      r.Nama.toLowerCase().includes(kata),
  );
});

const fmt = (v: number | string, desimal: number): string =>
  Number(v).toLocaleString("id-ID", {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  });

const fetchData = async () => {
  isLoading.value = true;
  try {
    items.value = await getBrowse();
  } catch (e) {
    items.value = [];
    toast.error(pesanError(e, "Gagal memuat Master BS."));
  } finally {
    isLoading.value = false;
  }
};

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      search.value = "";
      fetchData();
    }
  },
);

const selectItem = (item: MasterBsRow) => {
  emit("selected", item);
  emit("update:modelValue", false);
};

// Enter di kolom cari memilih hasil teratas
const pilihPertama = () => {
  if (hasil.value.length > 0) {
    selectItem(hasil.value[0]);
  }
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    max-width="640px"
  >
    <div class="lookup-card">
      <div class="lookup-header">
        <IconTag :size="15" :stroke-width="1.7" color="white" />
        <span>Cari Master BS</span>
        <span class="lookup-header-sub">Kode kain dan harga BS</span>
        <v-spacer />
        <button
          type="button"
          class="lookup-close"
          @click="emit('update:modelValue', false)"
        >
          ✕
        </button>
      </div>

      <div class="lookup-search">
        <IconSearch :size="16" :stroke-width="1.7" color="#9e9e9e" />
        <input
          v-model="search"
          type="text"
          placeholder="Cari kode atau nama kain..."
          class="search-input"
          autofocus
          @keydown.enter.prevent="pilihPertama"
        />
        <button
          v-if="search"
          type="button"
          class="search-clear"
          @click="search = ''"
        >
          ✕
        </button>
      </div>

      <div class="lookup-table-wrap">
        <div v-if="isLoading" class="lookup-state">
          <v-progress-circular indeterminate color="primary" size="24" />
          <span>Memuat data...</span>
        </div>
        <div v-else-if="hasil.length === 0" class="lookup-state">
          <IconDatabaseOff :size="32" :stroke-width="1.3" color="#bdbdbd" />
          <span>{{
            search ? `Tidak ada hasil untuk "${search}"` : "Tidak ada data"
          }}</span>
        </div>
        <table v-else class="lookup-table">
          <thead>
            <tr>
              <th class="col-kode">KODE</th>
              <th>NAMA</th>
              <th class="col-angka">LEBAR</th>
              <th class="col-harga">HARGA</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in hasil"
              :key="item.Kode"
              class="lookup-row"
              @click="selectItem(item)"
            >
              <td class="td-kode">{{ item.Kode }}</td>
              <td>{{ item.Nama }}</td>
              <td class="col-angka">{{ fmt(item.Lebar, 2) }}</td>
              <td class="col-harga">{{ fmt(item.Harga, 2) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="lookup-footer">
        <span class="footer-count">{{ hasil.length }} data</span>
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
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  font-size: 12px;
  max-height: 88vh;
}
.lookup-header {
  display: flex;
  align-items: center;
  background: #1565c0;
  color: white;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  flex-shrink: 0;
  gap: 6px;
}
.lookup-header-sub {
  font-size: 10px;
  font-weight: 400;
  opacity: 0.75;
  letter-spacing: 0;
}
.lookup-close {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.8);
  font-size: 15px;
  cursor: pointer;
  padding: 0 2px;
}
.lookup-close:hover {
  color: white;
}

.lookup-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid #e0e0e0;
  background: #fafafa;
  flex-shrink: 0;
}
.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 12px;
  color: #212121;
  background: transparent;
}
.search-input::placeholder {
  color: #9e9e9e;
}
.search-clear {
  background: transparent;
  border: none;
  color: #9e9e9e;
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}
.search-clear:hover {
  color: #424242;
}

.lookup-table-wrap {
  flex: 1;
  overflow-y: auto;
  min-height: 200px;
}
.lookup-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 16px;
  color: #9e9e9e;
  font-size: 12px;
}

.lookup-table {
  width: 100%;
  border-collapse: collapse;
}
.lookup-table thead tr {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #f5f5f5;
}
.lookup-table th {
  padding: 7px 10px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #424242;
  border-bottom: 2px solid #e0e0e0;
  text-align: left;
  white-space: nowrap;
}
.lookup-table td {
  padding: 5px 10px;
  font-size: 11px;
  border-bottom: 1px solid #f0f0f0;
  color: #212121;
  white-space: nowrap;
}
.lookup-table .col-kode {
  width: 110px;
}
.lookup-table .col-angka {
  width: 80px;
  text-align: right;
}
.lookup-table .col-harga {
  width: 110px;
  text-align: right;
}
.lookup-row {
  cursor: pointer;
  transition: background 0.1s;
}
.lookup-row:hover td {
  background: #e3f2fd;
  color: #1565c0;
}
.td-kode {
  font-family: monospace;
  font-weight: 600;
  color: #1565c0;
}

.lookup-footer {
  display: flex;
  align-items: center;
  padding: 7px 12px;
  border-top: 1px solid #e0e0e0;
  background: #fafafa;
  flex-shrink: 0;
}
.footer-count {
  font-size: 11px;
  color: #757575;
}
</style>
