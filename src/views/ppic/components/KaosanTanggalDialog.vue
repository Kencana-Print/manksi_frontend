<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  penjadwalanPpicService,
  type KaosanRiwayat,
  type KaosanRow,
  type KaosanTanggalPayload,
  type KaosanTanggalResult,
} from "@/services/ppic/penjadwalanPpicService";

const props = defineProps<{
  modelValue: boolean;
  mode: "PLANNING" | "RESCHEDULE";
  row: KaosanRow | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "saved", r: KaosanTanggalResult): void;
}>();

const KAOSAN_MULAI = "2026-12-07";

const hariIni = (): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );

const geser = (ymd: string, n: number): string => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const pesanError = (e: unknown): string => {
  const r = e as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return r.response?.data?.message || r.message || "Gagal menyimpan.";
};

const JENIS_LABEL: Record<string, string> = {
  PLANNING: "Planning",
  RESCHEDULE: "Reschedule",
  UBAH_PLANNING: "Ubah Planning",
  UBAH_RESCHEDULE: "Ubah Reschedule",
};

const tanggal = ref("");
const alasan = ref("");
const error = ref("");
const saving = ref(false);
const riwayat = ref<KaosanRiwayat[]>([]);
const loadingRiwayat = ref(false);

const judul = computed(() =>
  props.mode === "PLANNING" ? "Tanggal Planning" : "Tanggal Reschedule",
);

const tglSaatIni = computed(() =>
  props.mode === "PLANNING"
    ? (props.row?.TglPlanning ?? null)
    : (props.row?.TglReschedule ?? null),
);

// Mengubah tanggal yang sudah terisi = koreksi: alasan wajib, backend minta PPIC
const koreksi = computed(() => !!tglSaatIni.value);

const blokir = computed(() => {
  const r = props.row;
  if (!r) return "";
  if (r.Closed || r.Status === "SELESAI") return "SO/SPK ini sudah selesai.";
  if (r.Status === "KONSELING" || r.AdaKonseling)
    return "SO ini sudah masuk Konseling; tanggal tidak dapat diubah lagi.";
  if (props.mode === "RESCHEDULE" && !r.TglPlanning)
    return "Isi Tanggal Planning terlebih dahulu.";
  return "";
});

const minTanggal = computed(() => {
  let min = hariIni() > KAOSAN_MULAI ? hariIni() : KAOSAN_MULAI;
  if (props.mode === "RESCHEDULE" && props.row?.TglPlanning) {
    const sesudah = geser(props.row.TglPlanning, 1);
    if (sesudah > min) min = sesudah;
  }
  return min;
});

const maxTanggal = computed(() =>
  props.mode === "PLANNING" && props.row?.TglReschedule
    ? geser(props.row.TglReschedule, -1)
    : undefined,
);

const pesanTanggal = computed(() => {
  const t = tanggal.value;
  if (!t) return "Tanggal wajib diisi.";
  if (t < minTanggal.value) return `Tanggal minimal ${minTanggal.value}.`;
  if (maxTanggal.value && t > maxTanggal.value)
    return "Tanggal Planning harus sebelum Tanggal Reschedule.";
  if (new Date(`${t}T00:00:00Z`).getUTCDay() === 0)
    return "Tidak boleh hari Minggu (minggu kerja Senin-Sabtu).";
  if (t === tglSaatIni.value) return "Tanggal sama dengan yang sekarang.";
  return "";
});

const bisaSimpan = computed(
  () =>
    !!props.row &&
    !blokir.value &&
    !pesanTanggal.value &&
    (!koreksi.value || alasan.value.trim().length > 0) &&
    !saving.value,
);

const hint = computed(() => {
  const r = props.row;
  if (!r || pesanTanggal.value) return "";
  if (!r.PjwdId)
    return `Baris baru dibuat di header minggu tanggal ini, Rencana = sisa (${r.SisaKurang}).`;
  if (props.mode === "PLANNING" && r.TglReschedule) return "";
  if (
    r.PjwTgl1 &&
    r.PjwTgl2 &&
    (tanggal.value < r.PjwTgl1 || tanggal.value > r.PjwTgl2)
  )
    return `Baris pindah ke minggu lain, Rencana menjadi sisa (${r.SisaKurang}).`;
  return "";
});

const muatRiwayat = async () => {
  if (!props.row) return;
  loadingRiwayat.value = true;
  try {
    const res = await penjadwalanPpicService.getKaosanRiwayat(props.row.Nomor);
    riwayat.value = res.data.data;
  } catch {
    riwayat.value = [];
  } finally {
    loadingRiwayat.value = false;
  }
};

watch(
  () => props.modelValue,
  (buka) => {
    if (!buka) return;
    tanggal.value = tglSaatIni.value ?? "";
    alasan.value = "";
    error.value = "";
    riwayat.value = [];
    void muatRiwayat();
  },
);

const simpan = async () => {
  if (!props.row || !bisaSimpan.value) return;
  saving.value = true;
  error.value = "";
  const payload: KaosanTanggalPayload = {
    ...(props.row.PjwdId
      ? { pjwdId: props.row.PjwdId }
      : { nomor: props.row.Nomor }),
    tanggal: tanggal.value,
    ...(koreksi.value ? { alasan: alasan.value.trim() } : {}),
  };
  try {
    const res =
      props.mode === "PLANNING"
        ? await penjadwalanPpicService.setKaosanPlanning(payload)
        : await penjadwalanPpicService.setKaosanReschedule(payload);
    emit("saved", res.data.data);
    emit("update:modelValue", false);
  } catch (e) {
    error.value = pesanError(e);
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="680"
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card v-if="row" class="kt-card">
      <v-card-title class="kt-title">
        {{ judul }} — {{ row.Nomor }}
      </v-card-title>
      <v-card-text>
        <div class="kt-info">
          <span>{{ row.Nama }}</span>
          <span
            >Pesan <b>{{ row.QtyPesan }}</b></span
          >
          <span
            >Jadi <b>{{ row.QtyJadi }}</b></span
          >
          <span
            >Sisa <b>{{ row.SisaKurang }}</b></span
          >
          <span v-if="row.TglPlanning"
            >Planning <b>{{ row.TglPlanning }}</b></span
          >
          <span v-if="row.TglReschedule">
            Reschedule <b>{{ row.TglReschedule }}</b>
          </span>
        </div>

        <v-alert v-if="blokir" type="warning" density="compact" class="mb-3">
          {{ blokir }}
        </v-alert>

        <template v-else>
          <v-text-field
            v-model="tanggal"
            type="date"
            :label="judul"
            :min="minTanggal"
            :max="maxTanggal"
            density="compact"
            variant="outlined"
            hide-details="auto"
            :error-messages="tanggal ? pesanTanggal : []"
            :hint="hint"
            persistent-hint
          />
          <v-textarea
            v-if="koreksi"
            v-model="alasan"
            label="Alasan perubahan (wajib)"
            rows="2"
            auto-grow
            density="compact"
            variant="outlined"
            hide-details
            class="mt-3"
          />
          <div v-if="koreksi" class="kt-catatan">
            Mengubah tanggal yang sudah terisi memerlukan otorisasi bagian PPIC
            dan tercatat di riwayat.
          </div>
        </template>

        <v-alert v-if="error" type="error" density="compact" class="mt-3">
          {{ error }}
        </v-alert>

        <div class="kt-riwayat-judul">Riwayat</div>
        <v-progress-linear v-if="loadingRiwayat" indeterminate />
        <div v-else-if="!riwayat.length" class="kt-kosong">
          Belum ada riwayat.
        </div>
        <v-table v-else density="compact" class="kt-tabel">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Jenis</th>
              <th>Tanggal</th>
              <th>Header</th>
              <th>Oleh</th>
              <th>Alasan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="h in riwayat" :key="h.Id">
              <td>{{ h.Waktu }}</td>
              <td>{{ JENIS_LABEL[h.Jenis] ?? h.Jenis }}</td>
              <td>{{ h.TglLama ?? "—" }} → {{ h.TglBaru }}</td>
              <td>
                {{
                  h.HeaderAsal && h.HeaderAsal !== h.HeaderTujuan
                    ? `${h.HeaderAsal} → ${h.HeaderTujuan}`
                    : (h.HeaderTujuan ?? "—")
                }}
              </td>
              <td>{{ h.User }}{{ h.Bagian ? ` (${h.Bagian})` : "" }}</td>
              <td>{{ h.Alasan ?? "" }}</td>
            </tr>
          </tbody>
        </v-table>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          size="small"
          variant="text"
          :disabled="saving"
          @click="emit('update:modelValue', false)"
        >
          Batal
        </v-btn>
        <v-btn
          size="small"
          color="primary"
          variant="flat"
          :loading="saving"
          :disabled="!bisaSimpan"
          @click="simpan"
        >
          Simpan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.kt-card,
.kt-card :deep(.v-field__input),
.kt-card :deep(.v-label),
.kt-card :deep(.v-messages),
.kt-card :deep(.v-alert),
.kt-card :deep(.v-btn),
.kt-card :deep(td),
.kt-card :deep(th) {
  font-size: 11px;
}
.kt-title {
  font-size: 13px;
  font-weight: 600;
}
.kt-info {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-bottom: 12px;
}
.kt-catatan {
  margin-top: 6px;
  color: rgba(0, 0, 0, 0.6);
}
.kt-riwayat-judul {
  margin: 14px 0 4px;
  font-weight: 600;
}
.kt-kosong {
  color: rgba(0, 0, 0, 0.5);
}
.kt-tabel {
  max-height: 200px;
  overflow-y: auto;
}
</style>
