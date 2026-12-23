<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconClockHour4 } from "@tabler/icons-vue";
import {
  getJenisOrderOptions,
  createSmv,
  updateSmv,
  pesanError,
  type DivisiSmv,
  type SmvRow,
  type JenisOrderOption,
} from "@/services/master/smvService";

const props = defineProps<{
  modelValue: boolean;
  isNewMode: boolean;
  editData: SmvRow | null;
  divisi: DivisiSmv;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "saved"): void;
}>();

const toast = useToast();
const isSaving = ref(false);
const jenisOptions = ref<JenisOrderOption[]>([]);

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit("update:modelValue", val),
});

const form = ref({ kode: "", rata: "", menit: "", keterangan: "" });

const parseAngka = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

// Kosong boleh (belum ada SMV); bila diisi harus > 0
const angkaValid = (s: string): boolean => {
  const n = parseAngka(s);
  return n === null || (!Number.isNaN(n) && n > 0 && n <= 9999.99);
};

const rataValid = computed(() => angkaValid(form.value.rata));
const menitValid = computed(() => angkaValid(form.value.menit));

const jamPreview = computed(() => {
  const n = parseAngka(form.value.menit);
  return n === null || Number.isNaN(n) ? "—" : (n / 60).toFixed(4);
});

const jenisTerpilih = computed(() =>
  props.editData ? `${props.editData.Kode} - ${props.editData.Nama}` : "",
);

const divisiLabel = computed(() => (props.divisi === 4 ? "Garmen" : "Kaosan"));

const tidakAdaPilihan = computed(
  () => props.isNewMode && jenisOptions.value.length === 0,
);

const canSave = computed(
  () =>
    !isSaving.value &&
    rataValid.value &&
    menitValid.value &&
    (!props.isNewMode || form.value.kode !== ""),
);

const toStr = (v: number | string | null): string =>
  v === null || v === "" ? "" : String(Number(v));

watch(
  () => props.modelValue,
  async (isOpen) => {
    if (!isOpen) return;
    if (props.isNewMode) {
      form.value = { kode: "", rata: "", menit: "", keterangan: "" };
      try {
        jenisOptions.value = await getJenisOrderOptions(props.divisi);
      } catch (e: unknown) {
        jenisOptions.value = [];
        toast.error(pesanError(e, "Gagal memuat daftar jenis order."));
      }
    } else if (props.editData) {
      const ed = props.editData;
      form.value = {
        kode: ed.Kode,
        rata: toStr(ed.RataMenit),
        menit: toStr(ed.Menit),
        keterangan: ed.Keterangan ?? "",
      };
    }
  },
);

const handleSave = async () => {
  if (!canSave.value) return;
  isSaving.value = true;
  const payload = {
    rataMenit: form.value.rata,
    menit: form.value.menit,
    keterangan: form.value.keterangan,
  };
  try {
    if (props.isNewMode) {
      await createSmv({ ...payload, kode: form.value.kode }, props.divisi);
      toast.success("SMV berhasil ditambahkan.");
    } else {
      await updateSmv(form.value.kode, payload, props.divisi);
      toast.success("SMV berhasil diperbarui.");
    }
    dialogVisible.value = false;
    emit("saved");
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menyimpan data."));
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <v-dialog v-model="dialogVisible" persistent max-width="480px">
    <form @submit.prevent="handleSave">
      <div class="dlg-card">
        <div class="dlg-header">
          <IconClockHour4
            :size="15"
            :stroke-width="1.7"
            color="white"
            class="mr-2"
          />
          <span
            >{{ isNewMode ? "Tambah" : "Ubah" }} SMV Jenis Order ·
            {{ divisiLabel }}</span
          >
          <v-spacer />
          <button
            type="button"
            class="dlg-close"
            @click="dialogVisible = false"
          >
            ✕
          </button>
        </div>

        <div class="dlg-body">
          <div class="f-field-full">
            <label class="f-label"
              >Jenis Order <span class="req">*</span></label
            >
            <input
              v-if="!isNewMode"
              :value="jenisTerpilih"
              readonly
              class="f-inp f-readonly"
            />
            <select
              v-else
              v-model="form.kode"
              class="f-inp f-select"
              :disabled="tidakAdaPilihan"
            >
              <option value="" disabled>Pilih jenis order</option>
              <option v-for="j in jenisOptions" :key="j.Kode" :value="j.Kode">
                {{ j.Kode }} - {{ j.Nama }}
              </option>
            </select>
            <span v-if="tidakAdaPilihan" class="f-hint">
              Tidak ada jenis order di divisi ini yang belum punya data SMV.
            </span>
          </div>

          <div class="f-row">
            <div class="f-field" style="flex: 1">
              <label class="f-label">Rata-rata SMV (menit)</label>
              <input
                v-model="form.rata"
                type="text"
                inputmode="decimal"
                :class="['f-inp', rataValid ? '' : 'f-invalid']"
                style="text-align: right"
                v-select-on-focus
              />
            </div>
            <div class="f-field" style="flex: 1">
              <label class="f-label">SMV, 80% terbesar (menit)</label>
              <input
                v-model="form.menit"
                type="text"
                inputmode="decimal"
                :class="['f-inp', menitValid ? '' : 'f-invalid']"
                style="text-align: right"
                v-select-on-focus
              />
            </div>
            <div class="f-field" style="width: 100px">
              <label class="f-label">SMV (jam)</label>
              <input
                :value="jamPreview"
                readonly
                class="f-inp f-readonly"
                style="text-align: right"
              />
            </div>
          </div>
          <span class="f-hint">
            Kosongkan SMV bila datanya belum ada; jenis order itu tidak ikut
            dihitung. Angka desimal boleh memakai koma.
          </span>

          <div class="f-field-full">
            <label class="f-label">Keterangan</label>
            <input v-model="form.keterangan" class="f-inp" maxlength="100" />
          </div>
        </div>

        <div class="dlg-footer">
          <button
            type="button"
            class="dlg-btn secondary"
            :disabled="isSaving"
            @click="dialogVisible = false"
          >
            Batal
          </button>
          <button type="submit" class="dlg-btn primary" :disabled="!canSave">
            {{ isSaving ? "Menyimpan..." : "Simpan" }}
          </button>
        </div>
      </div>
    </form>
  </v-dialog>
</template>

<style scoped>
.dlg-card {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
}
.dlg-header {
  display: flex;
  align-items: center;
  background: #1565c0;
  color: white;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  flex-shrink: 0;
}
.dlg-close {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.8);
  font-size: 15px;
  cursor: pointer;
  padding: 0 2px;
  line-height: 1;
}
.dlg-close:hover {
  color: white;
}
.dlg-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.f-row {
  display: flex;
  gap: 10px;
  align-items: flex-end;
}
.f-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.f-field-full {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.f-label {
  font-size: 11px;
  font-weight: 600;
  color: #555;
  white-space: nowrap;
}
.req {
  color: #e53935;
}
.f-hint {
  font-size: 11px;
  color: #757575;
  line-height: 1.4;
}
.f-inp {
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 7px;
  font-size: 11px;
  outline: none;
  background: white;
  color: #212121;
  width: 100%;
  box-sizing: border-box;
}
.f-inp:focus {
  border-color: #1565c0;
}
.f-invalid {
  border-color: #e53935;
}
.f-readonly {
  background: #f5f5f5;
  color: #757575;
  cursor: default;
}
.f-select {
  cursor: pointer;
}
.dlg-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 8px 14px;
  background: #fafafa;
  border-top: 1px solid #e0e0e0;
  flex-shrink: 0;
}
.dlg-btn {
  height: 30px;
  padding: 0 16px;
  border: none;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;
}
.dlg-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.dlg-btn.primary {
  background: #1565c0;
  color: white;
}
.dlg-btn.primary:hover:not(:disabled) {
  background: #1557a8;
}
.dlg-btn.secondary {
  background: #e0e0e0;
  color: #424242;
}
.dlg-btn.secondary:hover:not(:disabled) {
  background: #d0d0d0;
}
</style>
