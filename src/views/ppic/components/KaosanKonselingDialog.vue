<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { IconX } from "@tabler/icons-vue";
import { formatTanggalSingkat as formatTanggal } from "@/utils/dateFormat";
import {
  penjadwalanPpicService,
  type KaosanRow,
  type KaosanCatatan,
  type KaosanCatatanJenis,
} from "@/services/ppic/penjadwalanPpicService";

const props = defineProps<{
  modelValue: boolean;
  row: KaosanRow | null;
}>();
const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "saved"): void;
}>();

const authStore = useAuthStore();

const JENIS_LABEL: Record<KaosanCatatanJenis, string> = {
  AUDITOR: "Auditor",
  PRODUKSI: "Produksi",
};
const JENIS_WARNA: Record<KaosanCatatanJenis, string> = {
  AUDITOR: "error",
  PRODUKSI: "info",
};
const MAKS = 1000;

const admin = computed(() => authStore.user?.kode?.toUpperCase() === "ADMIN");
const bagian = computed(() => authStore.user?.bagian?.toUpperCase() ?? "");

// Cermin aturan backend; backend tetap yang memutuskan.
const jenisBoleh = computed<KaosanCatatanJenis[]>(() => {
  const h: KaosanCatatanJenis[] = [];
  if (admin.value || bagian.value === "AUDIT") h.push("AUDITOR");
  if (admin.value || !["MARKETING", "AUDIT"].includes(bagian.value))
    h.push("PRODUKSI");
  return h;
});

const daftar = ref<KaosanCatatan[]>([]);
const isLoading = ref(false);
const isSaving = ref(false);
const errorMsg = ref("");
const jenis = ref<KaosanCatatanJenis>("PRODUKSI");
const teks = ref("");

const sisa = computed(() => MAKS - teks.value.length);
const bisaSimpan = computed(
  () => !!teks.value.trim() && sisa.value >= 0 && !isSaving.value,
);

const pesanError = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } }).response?.data
    ?.message || fallback;

const muat = async () => {
  if (!props.row) return;
  isLoading.value = true;
  try {
    const res = await penjadwalanPpicService.getKaosanCatatanKonseling(
      props.row.Nomor,
    );
    daftar.value = res.data.data ?? [];
  } catch (e) {
    errorMsg.value = pesanError(e, "Gagal memuat catatan.");
  } finally {
    isLoading.value = false;
  }
};

watch(
  () => props.modelValue,
  (buka) => {
    if (!buka) return;
    daftar.value = [];
    errorMsg.value = "";
    teks.value = "";
    jenis.value = jenisBoleh.value[0] ?? "PRODUKSI";
    muat();
  },
);

const simpan = async () => {
  if (!props.row || !bisaSimpan.value) return;
  isSaving.value = true;
  errorMsg.value = "";
  try {
    await penjadwalanPpicService.tambahKaosanCatatanKonseling({
      nomor: props.row.Nomor,
      jenis: jenis.value,
      catatan: teks.value.trim(),
    });
    teks.value = "";
    await muat();
    emit("saved");
  } catch (e) {
    errorMsg.value = pesanError(e, "Gagal menyimpan catatan.");
  } finally {
    isSaving.value = false;
  }
};

const fmtWaktu = (w: string) =>
  `${formatTanggal(w.slice(0, 10))} ${w.slice(11, 16)}`;
const tutup = () => emit("update:modelValue", false);
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="560"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="rounded-lg">
      <v-card-title class="bg-error text-white pa-3 kd-title">
        <div class="kd-title-main">
          <span>Catatan Konseling</span>
          <v-btn
            icon
            size="x-small"
            variant="text"
            color="white"
            @click="tutup"
          >
            <IconX :size="16" />
          </v-btn>
        </div>
        <div v-if="row" class="kd-title-sub">
          {{ row.Nomor }} — {{ row.Nama }}
        </div>
      </v-card-title>

      <v-card-text class="pa-3">
        <div v-if="row?.Konseling" class="kd-ringkas">
          <span
            >Masuk: <b>{{ formatTanggal(row.Konseling.TglMasuk) }}</b></span
          >
          <span
            >Umur konseling: <b>{{ row.Konseling.UmurKonseling }} hr</b></span
          >
          <span
            >Status: <b>{{ row.Konseling.Status }}</b></span
          >
        </div>

        <div v-if="isLoading" class="kd-info">Memuat...</div>
        <div v-else-if="!daftar.length" class="kd-info">Belum ada catatan.</div>
        <div v-else class="kd-list">
          <div v-for="c in daftar" :key="c.Id" class="kd-item">
            <div class="kd-meta">
              <v-chip
                size="x-small"
                variant="flat"
                :color="JENIS_WARNA[c.Jenis]"
              >
                {{ JENIS_LABEL[c.Jenis] }}
              </v-chip>
              <span class="kd-user">{{ c.User }}</span>
              <span v-if="c.Bagian" class="kd-muted">· {{ c.Bagian }}</span>
              <span class="kd-muted kd-waktu">{{ fmtWaktu(c.Waktu) }}</span>
            </div>
            <div class="kd-teks">{{ c.Catatan }}</div>
          </div>
        </div>

        <div v-if="jenisBoleh.length" class="kd-form">
          <div class="kd-form-row">
            <span class="f-label">Jenis</span>
            <select
              v-model="jenis"
              class="f-select"
              :disabled="jenisBoleh.length === 1"
            >
              <option v-for="j in jenisBoleh" :key="j" :value="j">
                {{ JENIS_LABEL[j] }}
              </option>
            </select>
          </div>
          <textarea
            v-model="teks"
            class="kd-area"
            rows="3"
            placeholder="Tulis catatan baru (tersimpan sebagai baris baru, tidak bisa diubah atau dihapus)..."
          />
          <div class="kd-counter" :class="{ 'kd-over': sisa < 0 }">
            {{ teks.length }} / {{ MAKS }}
          </div>
        </div>
        <div v-else class="kd-info">
          Bagian Anda hanya dapat melihat catatan.
        </div>

        <div v-if="errorMsg" class="kd-error">{{ errorMsg }}</div>
      </v-card-text>

      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" @click="tutup">Tutup</v-btn>
        <v-spacer />
        <v-btn
          v-if="jenisBoleh.length"
          color="error"
          variant="elevated"
          :loading="isSaving"
          :disabled="!bisaSimpan"
          @click="simpan"
        >
          Tambah Catatan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.kd-title {
  white-space: normal !important;
  line-height: 1.3;
}
.kd-title-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}
.kd-title-sub {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 400;
  opacity: 0.9;
  word-break: break-word;
}
.kd-ringkas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 8px;
  padding: 4px 8px;
  border-radius: 4px;
  background: #ffebee;
  font-size: 11px;
  color: #424242;
}
.kd-info {
  padding: 8px 0;
  font-size: 11px;
  color: #757575;
}
.kd-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 300px;
  overflow-y: auto;
}
.kd-item {
  padding: 6px 8px;
  border: 1px solid #eee;
  border-radius: 4px;
  background: #fafafa;
}
.kd-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
}
.kd-user {
  font-weight: 700;
  color: #212121;
}
.kd-muted {
  color: #757575;
}
.kd-waktu {
  margin-left: auto;
  font-size: 10px;
}
.kd-teks {
  margin-top: 3px;
  font-size: 11px;
  color: #212121;
  white-space: pre-wrap;
  word-break: break-word;
}
.kd-form {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #e0e0e0;
}
.kd-form-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.f-label {
  font-size: 11px;
  font-weight: 600;
  color: #424242;
}
.f-select {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 4px;
  font-size: 11px;
  outline: none;
  background: white;
}
.kd-area {
  width: 100%;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 6px 8px;
  font-size: 11px;
  outline: none;
  resize: vertical;
  background: white;
}
.kd-area:focus {
  border-color: #1976d2;
}
.kd-counter {
  text-align: right;
  font-size: 10px;
  color: #757575;
}
.kd-over {
  color: #d32f2f;
  font-weight: 700;
}
.kd-error {
  margin-top: 6px;
  font-size: 11px;
  color: #d32f2f;
}
</style>
