<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { isAxiosError } from "axios";
import { useToast } from "vue-toastification";
import {
  koreksiFgFormService as svc,
  type KoliTersedia,
} from "@/services/gudang/koreksiFgFormService";

const props = defineProps<{
  modelValue: boolean;
  kfgNomor?: string;
  // koli yang sudah ada di dokumen (disembunyikan dari daftar)
  sudahDipilih: string[];
}>();
const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "selected", items: KoliTersedia[]): void;
}>();

const toast = useToast();
const search = ref("");
const items = ref<KoliTersedia[]>([]);
const centang = ref<string[]>([]);
const isLoading = ref(false);
let debounce: ReturnType<typeof setTimeout> | null = null;

const tampil = computed(() =>
  items.value.filter((i) => !props.sudahDipilih.includes(i.koliId)),
);

const fetchData = async () => {
  isLoading.value = true;
  try {
    items.value = await svc.koliTersedia({
      q: search.value,
      kfgNomor: props.kfgNomor ?? "",
    });
  } catch (e) {
    toast.error(
      isAxiosError(e)
        ? (e.response?.data?.message ?? "Gagal memuat koli.")
        : "Gagal memuat koli.",
    );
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
      centang.value = [];
      fetchData();
    }
  },
  { immediate: true },
);

const toggle = (id: string) => {
  centang.value = centang.value.includes(id)
    ? centang.value.filter((x) => x !== id)
    : [...centang.value, id];
};

const tambahkan = () => {
  const dipilih = items.value.filter((i) => centang.value.includes(i.koliId));
  emit("selected", dipilih);
  emit("update:modelValue", false);
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="720px"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="lk-card">
      <div class="lk-header">
        <span>Pilih Koli di Gudang FG</span>
        <v-spacer />
        <button class="lk-close" @click="emit('update:modelValue', false)">
          ✕
        </button>
      </div>
      <div class="lk-search">
        <input
          :value="search"
          class="lk-input"
          placeholder="Cari ID koli atau nomor STBJ..."
          @input="onSearch(($event.target as HTMLInputElement).value)"
        />
      </div>
      <div class="lk-body">
        <div v-if="isLoading" class="lk-state">Memuat data...</div>
        <div v-else-if="!tampil.length" class="lk-state">
          Tidak ada koli yang bisa dikoreksi.
        </div>
        <table v-else class="lk-table">
          <thead>
            <tr>
              <th style="width: 28px"></th>
              <th>ID KOLI</th>
              <th>SPK</th>
              <th style="text-align: right">KE</th>
              <th>STBJ</th>
              <th>TERIMA FG</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="k in tampil" :key="k.koliId" @click="toggle(k.koliId)">
              <td>
                <input
                  type="checkbox"
                  :checked="centang.includes(k.koliId)"
                  @click.stop="toggle(k.koliId)"
                />
              </td>
              <td class="lk-kode">{{ k.koliId }}</td>
              <td>{{ k.spk }}</td>
              <td style="text-align: right">{{ k.urut }}</td>
              <td>{{ k.stbj }}</td>
              <td>{{ k.ktrNomor }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="lk-footer">
        <span>{{ centang.length }} koli dipilih</span>
        <v-spacer />
        <v-btn
          size="small"
          variant="text"
          @click="emit('update:modelValue', false)"
          >Batal</v-btn
        >
        <v-btn
          size="small"
          color="primary"
          variant="elevated"
          :disabled="!centang.length"
          @click="tambahkan"
          >Tambahkan</v-btn
        >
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
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-top: 1px solid #e0e0e0;
  color: #757575;
}
</style>
