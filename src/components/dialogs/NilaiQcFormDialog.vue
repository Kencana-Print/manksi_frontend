<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconChecklist } from "@tabler/icons-vue";
import {
  getNomorBaru,
  create,
  update,
  pesanError,
  type NilaiQcRow,
} from "@/services/master/nilaiQcService";

const props = defineProps<{
  modelValue: boolean;
  isNewMode: boolean;
  editData: NilaiQcRow | null;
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

// Semua isian berupa teks supaya koma desimal bisa diketik apa adanya
const form = ref({ nomor: "", nama: "", nilaiStandar: "" });

const jumlahPakai = computed(() => props.editData?.JumlahPakai ?? 0);
// Butir yang sudah dipakai: Nomor dan Nama dikunci (server juga menolak)
const terkunci = computed(() => !props.isNewMode && jumlahPakai.value > 0);

const rapikan = (s: string): string => s.replace(/\s+/g, " ").trim();

const bacaNomor = (s: string): number | null => {
  const t = s.trim();
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 99 ? n : null;
};

const bacaStandar = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
};

const nomorOk = computed(() => bacaNomor(form.value.nomor) !== null);
const namaOk = computed(() => {
  const n = rapikan(form.value.nama);
  return n.length > 0 && n.length <= 40;
});
const standarOk = computed(() => bacaStandar(form.value.nilaiStandar) !== null);

const canSave = computed(
  () => !isSaving.value && nomorOk.value && namaOk.value && standarOk.value,
);

watch(
  () => props.modelValue,
  async (isOpen) => {
    if (!isOpen) return;
    if (props.isNewMode) {
      form.value = { nomor: "", nama: "", nilaiStandar: "" };
      try {
        form.value.nomor = String(await getNomorBaru());
      } catch (e: unknown) {
        toast.error(pesanError(e, "Gagal memuat nomor butir."));
      }
    } else if (props.editData) {
      const ed = props.editData;
      form.value = {
        nomor: String(ed.Nomor),
        nama: ed.Nama,
        nilaiStandar: String(ed.NilaiStandar).replace(".", ","),
      };
    }
  },
);

const handleSave = async () => {
  if (!canSave.value) return;
  isSaving.value = true;
  const payload = {
    nomor: bacaNomor(form.value.nomor) ?? 0,
    nama: rapikan(form.value.nama),
    nilaiStandar: bacaStandar(form.value.nilaiStandar) ?? 0,
  };
  try {
    if (props.isNewMode || !props.editData) {
      await create(payload);
      toast.success("Butir penilaian QC berhasil ditambahkan.");
    } else {
      await update(props.editData.Kode, payload);
      toast.success("Butir penilaian QC berhasil diperbarui.");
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
  <v-dialog v-model="dialogVisible" persistent max-width="440px">
    <form @submit.prevent="handleSave">
      <div class="dlg-card">
        <div class="dlg-header">
          <IconChecklist
            :size="15"
            :stroke-width="1.7"
            color="white"
            class="mr-2"
          />
          <span
            >{{ isNewMode ? "Tambah" : "Ubah" }} Butir Penilaian QC ·
            Spanduk</span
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
          <div class="f-row">
            <div class="f-field f-nomor">
              <label class="f-label">Nomor <span class="req">*</span></label>
              <input
                v-model="form.nomor"
                v-select-on-focus
                type="text"
                inputmode="numeric"
                maxlength="2"
                :readonly="terkunci"
                :class="[
                  'f-inp f-right',
                  terkunci ? 'f-readonly' : '',
                  nomorOk ? '' : 'f-invalid',
                ]"
              />
            </div>
            <div class="f-field f-grow">
              <label class="f-label">Butir <span class="req">*</span></label>
              <input
                v-model="form.nama"
                maxlength="40"
                :readonly="terkunci"
                :class="[
                  'f-inp',
                  terkunci ? 'f-readonly' : '',
                  namaOk ? '' : 'f-invalid',
                ]"
              />
            </div>
          </div>

          <div class="f-field">
            <label class="f-label"
              >Nilai Standar <span class="req">*</span></label
            >
            <input
              v-model="form.nilaiStandar"
              v-select-on-focus
              type="text"
              inputmode="decimal"
              :class="['f-inp f-right f-standar', standarOk ? '' : 'f-invalid']"
            />
          </div>

          <span v-if="terkunci" class="f-hint f-warn">
            Butir ini sudah dipakai di
            {{ jumlahPakai.toLocaleString("id-ID") }} penilaian QC. Nomor dan
            Butir dikunci; hanya Nilai Standar yang bisa diubah, dan butir ini
            tidak bisa dihapus.
          </span>
          <span v-else class="f-hint">
            Nomor dan nama tidak boleh sama dengan butir lain di Spanduk. Koma =
            desimal (0 - 99,99).
          </span>
          <span v-if="!isNewMode" class="f-hint">
            Mengubah Nilai Standar ikut mengubah pembanding di laporan QC,
            termasuk untuk penilaian yang sudah ada.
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
.f-nomor {
  width: 80px;
}
.f-grow {
  flex: 1;
}
.f-standar {
  width: 110px;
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
.f-warn {
  color: #e65100;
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
.f-right {
  text-align: right;
}
.f-invalid {
  border-color: #e53935;
}
.f-readonly {
  background: #f5f5f5;
  color: #757575;
  cursor: default;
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
