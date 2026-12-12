<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconTag } from "@tabler/icons-vue";
import {
  createBs,
  updateBs,
  pesanError,
  type MasterBsRow,
} from "@/services/master/masterBsService";

const props = defineProps<{
  modelValue: boolean;
  isNewMode: boolean;
  editData: MasterBsRow | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "saved"): void;
}>();

const toast = useToast();
const isSaving = ref(false);

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit("update:modelValue", val),
});

const form = ref({ kode: "", nama: "", lebar: "", harga: "" });

const parseAngka = (s: string): number => {
  const t = s.trim().replace(",", ".");
  return t === "" ? NaN : Number(t);
};

const lebarValid = computed(() => {
  const n = parseAngka(form.value.lebar);
  return Number.isFinite(n) && n > 0 && n <= 99.99;
});
const hargaValid = computed(() => {
  const n = parseAngka(form.value.harga);
  return Number.isFinite(n) && n >= 0;
});

const canSave = computed(
  () =>
    !isSaving.value &&
    form.value.kode.trim() !== "" &&
    form.value.nama.trim() !== "" &&
    lebarValid.value &&
    hargaValid.value,
);

watch(
  () => props.modelValue,
  (isOpen) => {
    if (!isOpen) return;
    if (props.isNewMode || !props.editData) {
      form.value = { kode: "", nama: "", lebar: "", harga: "" };
    } else {
      const ed = props.editData;
      form.value = {
        kode: ed.Kode,
        nama: ed.Nama,
        lebar: String(Number(ed.Lebar)),
        harga: String(Number(ed.Harga)),
      };
    }
  },
);

const handleSave = async () => {
  if (!canSave.value) return;
  isSaving.value = true;
  const payload = {
    nama: form.value.nama,
    lebar: form.value.lebar,
    harga: form.value.harga,
  };
  try {
    if (props.isNewMode) {
      await createBs({ ...payload, kode: form.value.kode });
      toast.success("Data BS berhasil ditambahkan.");
    } else {
      await updateBs(form.value.kode, payload);
      toast.success("Data BS berhasil diperbarui.");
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
          <IconTag :size="15" :stroke-width="1.7" color="white" class="mr-2" />
          <span>{{ isNewMode ? "Tambah" : "Ubah" }} Master BS</span>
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
            <label class="f-label">Kode <span class="req">*</span></label>
            <input
              v-model="form.kode"
              :readonly="!isNewMode"
              :class="['f-inp', isNewMode ? '' : 'f-readonly']"
              maxlength="20"
              style="text-transform: uppercase"
            />
          </div>

          <div class="f-field-full">
            <label class="f-label">Nama <span class="req">*</span></label>
            <input v-model="form.nama" class="f-inp" maxlength="100" />
          </div>

          <div class="f-row">
            <div class="f-field" style="flex: 1">
              <label class="f-label">Lebar <span class="req">*</span></label>
              <input
                v-model="form.lebar"
                type="text"
                inputmode="decimal"
                :class="[
                  'f-inp',
                  lebarValid || form.lebar === '' ? '' : 'f-invalid',
                ]"
                style="text-align: right"
                v-select-on-focus
              />
            </div>
            <div class="f-field" style="flex: 1">
              <label class="f-label">Harga <span class="req">*</span></label>
              <input
                v-model="form.harga"
                type="text"
                inputmode="decimal"
                :class="[
                  'f-inp',
                  hargaValid || form.harga === '' ? '' : 'f-invalid',
                ]"
                style="text-align: right"
                v-select-on-focus
              />
            </div>
          </div>
          <span class="f-hint">
            Angka desimal boleh memakai koma. Kode tidak bisa diubah setelah
            disimpan.
          </span>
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
