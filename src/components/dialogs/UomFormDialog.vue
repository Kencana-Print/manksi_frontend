<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconRuler2 } from "@tabler/icons-vue";
import {
  getOpsi,
  muatUom,
  createUom,
  updateUom,
  pesanError,
  type UomRow,
  type UomOpsi,
  type UomDetail,
  type UomPayload,
} from "@/services/master/uomService";

const props = defineProps<{
  modelValue: boolean;
  isNewMode: boolean;
  editData: UomRow | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "saved"): void;
}>();

const toast = useToast();
const isSaving = ref(false);
const isLoading = ref(false);
const opsi = ref<UomOpsi[]>([]);
const detail = ref<UomDetail | null>(null);

const MAKS_FAKTOR = 1_000_000_000;
const MAKS_DESIMAL_FAKTOR = 8;

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit("update:modelValue", val),
});

const form = ref({
  kode: "",
  nama: "",
  dimensi: "",
  faktor: "",
  desimal: "2",
  alias: "",
  aktif: true,
});
// Faktor awal (teks) — dipakai mendeteksi apakah user menyentuh kolom faktor
const faktorAwal = ref("");

// ── Faktor: teks desimal <-> pembilang/penyebut ─────────────
interface Pecahan {
  pembilang: number;
  penyebut: number;
}

const parseFaktor = (s: string): Pecahan | null => {
  const t = s.trim().replace(",", ".");
  const m = /^(\d+)(?:\.(\d{1,8}))?$/.exec(t);
  if (!m) return null;
  const frac = (m[2] ?? "").replace(/0+$/, "");
  const pembilang = Number(`${m[1]}${frac}`);
  const penyebut = 10 ** frac.length;
  if (!Number.isFinite(pembilang) || pembilang < 1 || pembilang > MAKS_FAKTOR) {
    return null;
  }
  return { pembilang, penyebut };
};

const faktorKeTeks = (pembilang: number, penyebut: number): string => {
  const n = (pembilang / penyebut).toFixed(MAKS_DESIMAL_FAKTOR);
  return n.replace(/\.?0+$/, "").replace(".", ",");
};

// ── State turunan ────────────────────────────────────────────
const dimensiTerpilih = computed(() =>
  opsi.value.find((o) => o.Dimensi === form.value.dimensi),
);

// Satuan dasar dimensi terpilih; null = belum ada, satuan ini jadi dasar
const satuanDasar = computed<string | null>(() =>
  props.isNewMode
    ? (dimensiTerpilih.value?.SatuanDasar ?? null)
    : props.editData?.Dasar === 1
      ? null
      : props.editData?.SatuanDasar || null,
);

const jadiDasar = computed(() =>
  props.isNewMode
    ? form.value.dimensi !== "" && dimensiTerpilih.value?.SatuanDasar === null
    : props.editData?.Dasar === 1,
);

const isMandiri = computed(() => form.value.dimensi === "MANDIRI");

const labelDimensi = (o: UomOpsi): string => {
  if (o.Dimensi === "MANDIRI")
    return "MANDIRI (kemasan/hitungan, tanpa konversi otomatis)";
  return `${o.Dimensi} ${o.SatuanDasar ? `(dasar: ${o.SatuanDasar})` : "(belum ada satuan dasar)"}`;
};

const faktorTerkunci = computed(
  () => !props.isNewMode && (detail.value?.Dipakai ?? true),
);

const faktorParsed = computed(() => parseFaktor(form.value.faktor));
const faktorValid = computed(
  () => jadiDasar.value || faktorParsed.value !== null,
);

const kodeValid = computed(
  () => !props.isNewMode || /^[A-Za-z0-9]{1,10}$/.test(form.value.kode),
);
const desimalValid = computed(() => /^[0-6]$/.test(form.value.desimal));

const preview = computed(() => {
  if (jadiDasar.value) return "Satuan dasar dimensi ini (faktor 1)";
  const kode = form.value.kode.trim().toUpperCase() || "…";
  const f = form.value.faktor.trim() || "…";
  return `1 ${kode} = ${f} ${satuanDasar.value ?? "…"}`;
});

const canSave = computed(
  () =>
    !isSaving.value &&
    !isLoading.value &&
    kodeValid.value &&
    form.value.kode !== "" &&
    form.value.nama.trim() !== "" &&
    form.value.dimensi !== "" &&
    desimalValid.value &&
    faktorValid.value,
);

// ── Buka dialog ──────────────────────────────────────────────
watch(
  () => props.modelValue,
  async (isOpen) => {
    if (!isOpen) return;
    detail.value = null;
    isLoading.value = true;
    try {
      opsi.value = await getOpsi();
      if (props.isNewMode) {
        form.value = {
          kode: "",
          nama: "",
          dimensi: "",
          faktor: "",
          desimal: "2",
          alias: "",
          aktif: true,
        };
        faktorAwal.value = "";
      } else if (props.editData) {
        const ed = props.editData;
        detail.value = await muatUom(ed.Kode);
        const faktor =
          ed.Dasar === 1
            ? ""
            : faktorKeTeks(Number(ed.Pembilang), Number(ed.Penyebut));
        form.value = {
          kode: ed.Kode,
          nama: ed.Nama,
          dimensi: ed.Dimensi,
          faktor,
          desimal: String(ed.Desimal),
          alias: ed.Alias ?? "",
          aktif: ed.Aktif === 1,
        };
        faktorAwal.value = faktor;
      }
    } catch (e: unknown) {
      toast.error(pesanError(e, "Gagal memuat data satuan."));
      dialogVisible.value = false;
    } finally {
      isLoading.value = false;
    }
  },
);

// ── Simpan ───────────────────────────────────────────────────
const handleSave = async () => {
  if (!canSave.value) return;

  const payload: UomPayload = {
    nama: form.value.nama.trim(),
    desimal: Number(form.value.desimal),
    alias: form.value.alias.trim(),
  };

  if (!jadiDasar.value) {
    const faktorDiubah = form.value.faktor.trim() !== faktorAwal.value;
    if (!props.isNewMode && !faktorDiubah && props.editData) {
      // faktor tidak disentuh: kirim ulang nilai asli supaya tidak dianggap berubah
      payload.pembilang = Number(props.editData.Pembilang);
      payload.penyebut = Number(props.editData.Penyebut);
    } else if (faktorParsed.value) {
      payload.pembilang = faktorParsed.value.pembilang;
      payload.penyebut = faktorParsed.value.penyebut;
    }
  }

  isSaving.value = true;
  try {
    if (props.isNewMode) {
      await createUom({
        ...payload,
        kode: form.value.kode.trim().toUpperCase(),
        dimensi: form.value.dimensi,
      });
      toast.success("Satuan berhasil ditambahkan.");
    } else {
      await updateUom(form.value.kode, {
        ...payload,
        aktif: form.value.aktif,
      });
      toast.success("Satuan berhasil diperbarui.");
    }
    dialogVisible.value = false;
    emit("saved");
  } catch (e: unknown) {
    toast.error(pesanError(e, "Gagal menyimpan satuan."));
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <v-dialog v-model="dialogVisible" persistent max-width="520px">
    <form @submit.prevent="handleSave">
      <div class="dlg-card">
        <div class="dlg-header">
          <IconRuler2
            :size="15"
            :stroke-width="1.7"
            color="white"
            class="mr-2"
          />
          <span>{{ isNewMode ? "Tambah" : "Ubah" }} Satuan (UoM)</span>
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
            <div class="f-field f-kode">
              <label class="f-label">Kode <span class="req">*</span></label>
              <input
                v-model="form.kode"
                maxlength="10"
                :readonly="!isNewMode"
                :class="[
                  'f-inp',
                  !isNewMode ? 'f-readonly' : '',
                  kodeValid ? '' : 'f-invalid',
                ]"
              />
            </div>
            <div class="f-field f-grow">
              <label class="f-label">Nama <span class="req">*</span></label>
              <input v-model="form.nama" maxlength="50" class="f-inp" />
            </div>
          </div>

          <div class="f-field-full">
            <label class="f-label">Dimensi <span class="req">*</span></label>
            <input
              v-if="!isNewMode"
              :value="form.dimensi"
              readonly
              class="f-inp f-readonly"
            />
            <select v-else v-model="form.dimensi" class="f-inp f-select">
              <option value="" disabled>Pilih dimensi</option>
              <option v-for="o in opsi" :key="o.Dimensi" :value="o.Dimensi">
                {{ labelDimensi(o) }}
              </option>
            </select>
            <span class="f-hint">
              Satuan hanya bisa dikonversi otomatis dengan satuan sedimensi.
              Dimensi tidak bisa diubah setelah satuan dibuat.
            </span>
          </div>

          <div v-if="jadiDasar" class="f-note">
            {{
              isMandiri
                ? "Satuan mandiri: tidak ada konversi otomatis ke satuan lain. Faktor konversi diisi manual di transaksi."
                : isNewMode
                  ? "Satuan pertama dalam dimensi ini otomatis menjadi satuan dasar (faktor 1)."
                  : "Satuan dasar: faktor selalu 1 dan tidak bisa diubah."
            }}
          </div>

          <div v-else class="f-field-full">
            <label class="f-label"
              >Faktor ke {{ satuanDasar ?? "satuan dasar" }}
              <span class="req">*</span></label
            >
            <input
              v-model="form.faktor"
              type="text"
              inputmode="decimal"
              :readonly="faktorTerkunci"
              :class="[
                'f-inp',
                'f-kanan',
                faktorTerkunci ? 'f-readonly' : '',
                form.faktor !== '' && !faktorParsed ? 'f-invalid' : '',
              ]"
              v-select-on-focus
            />
            <span class="f-hint">{{ preview }}</span>
            <span v-if="faktorTerkunci" class="f-hint f-warn">
              Faktor terkunci karena satuan sudah dipakai
              {{ detail?.DipakaiDi ? `di ${detail.DipakaiDi}` : "" }}.
            </span>
            <span v-else class="f-hint">
              Boleh memakai koma, maksimal 8 angka di belakang koma.
            </span>
          </div>

          <div class="f-field-full">
            <label class="f-label">Alias (nama lain di data lama)</label>
            <input
              v-model="form.alias"
              maxlength="100"
              class="f-inp"
              placeholder="contoh: METER"
            />
            <span class="f-hint">
              Pisahkan dengan koma. Dipakai sistem untuk mengenali penulisan
              lain satuan ini di data yang sudah ada.
            </span>
          </div>

          <div class="f-row">
            <div class="f-field f-desimal">
              <label class="f-label">Desimal Qty</label>
              <select v-model="form.desimal" class="f-inp f-select">
                <option v-for="n in 7" :key="n" :value="String(n - 1)">
                  {{ n - 1 }}
                </option>
              </select>
            </div>
            <label v-if="!isNewMode" class="f-check">
              <input v-model="form.aktif" type="checkbox" />
              <span>Aktif</span>
            </label>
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
.f-kode {
  width: 110px;
}
.f-grow {
  flex: 1;
}
.f-desimal {
  width: 100px;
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
  color: #b86500;
}
.f-note {
  font-size: 11px;
  color: #1565c0;
  background: #e3f2fd;
  border-radius: 4px;
  padding: 6px 8px;
  line-height: 1.4;
}
.f-check {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: #555;
  height: 28px;
  cursor: pointer;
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
.f-kanan {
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
