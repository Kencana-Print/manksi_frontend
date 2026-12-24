<script setup lang="ts">
import { ref, computed, nextTick } from "vue";
import { useRoute, onBeforeRouteLeave } from "vue-router";
import { useToast } from "vue-toastification";
import { isAxiosError } from "axios";
import { useAuthStore } from "@/stores/authStore";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import StbjSearchModal, {
  type StbjLookupItem,
} from "@/components/lookups/StbjSearchModal.vue";
import {
  validasiTerimaStbjFormService as svc,
  type MuatResult,
  type KoliRow,
} from "@/services/gudang/validasiTerimaStbjFormService";
import { IconScan } from "@tabler/icons-vue";

interface AntrianKoli {
  koliId: string;
  spk: string;
  urut: number;
}
interface DraftPcs {
  pcs: string;
  alasan: string;
}
interface FormState {
  data: MuatResult | null;
  keterangan: string;
  antrian: AntrianKoli[];
  draftPcs: Record<string, DraftPcs>;
}

const MENU_ID = "573";

const route = useRoute();
const toast = useToast();
const authStore = useAuthStore();

const pesanError = (e: unknown) =>
  isAxiosError(e)
    ? (e.response?.data?.message ?? e.message)
    : e instanceof Error
      ? e.message
      : "Terjadi kesalahan.";

const stateDari = (d: MuatResult): FormState => {
  const draftPcs: Record<string, DraftPcs> = {};
  for (const s of d.spk) {
    draftPcs[s.spk] = {
      pcs: s.pcsFisik === null ? "" : String(s.pcsFisik),
      alasan: s.alasan ?? "",
    };
  }
  return {
    data: d,
    keterangan: d.dokumen?.keterangan ?? "",
    antrian: [],
    draftPcs,
  };
};

const defaultData: FormState = {
  data: null,
  keterangan: "",
  antrian: [],
  draftPcs: {},
};

// ── useForm: simpan = simpan antrian koli hasil scan ──
const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  originalData,
  isDirty,
  executeSave,
  executeCancel,
  executeClose,
} = useForm<FormState>({
  menuId: MENU_ID,
  initialData: JSON.parse(JSON.stringify(defaultData)),
  fetchApi: async () => {
    const nomor = String(route.params.nomor ?? "");
    return stateDari(await svc.muat({ ktrNomor: nomor }));
  },
  submitApi: async (state) => {
    if (!state.data) throw new Error("STBJ belum dipilih.");
    return svc.simpan({
      stbjNomor: state.data.stbj.nomor,
      koliIds: state.antrian.map((a) => a.koliId),
      keterangan: state.keterangan,
    });
  },
  onSuccess: async (response) => {
    const r = response as { ktrNomor: string; status: string; jumlah: number };
    toast.success(`${r.ktrNomor}: ${r.jumlah} koli diterima (${r.status}).`);
    pesanScan.value = null;
    await muatUlang({ ktrNomor: r.ktrNomor });
  },
  onFormReset: () => {
    pesanScan.value = null;
    scanInput.value = "";
    showStbjModal.value = true;
  },
});

// ── Hak akses (menu 573) ──
const bisaSave = computed(() => authStore.can(MENU_ID, "save"));
const bisaBatal = computed(() => authStore.can(MENU_ID, "edit"));
const bisaHapus = computed(() => authStore.can(MENU_ID, "delete"));

// ── Muat ulang tanpa overlay (jangan pakai isLoading useForm: grid ikut unmount) ──
const sedangMemuat = ref(false);
const muatUlang = async (p: { ktrNomor?: string; stbjNomor?: string }) => {
  sedangMemuat.value = true;
  try {
    const state = stateDari(await svc.muat(p));
    formData.value = state;
    originalData.value = JSON.parse(JSON.stringify(state));
    isDirty.value = false;
    fokusScan();
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangMemuat.value = false;
  }
};

const dataForm = computed(() => formData.value.data);
const dokumen = computed(() => dataForm.value?.dokumen ?? null);
const stbjNomor = computed(() => dataForm.value?.stbj.nomor ?? "");

const antrianPerSpk = computed(() => {
  const m = new Map<string, number>();
  for (const a of formData.value.antrian) {
    m.set(a.spk, (m.get(a.spk) ?? 0) + 1);
  }
  return m;
});
const totalAktif = computed(() =>
  (dataForm.value?.spk ?? []).reduce((s, x) => s + x.koliAktif, 0),
);
const totalDiterima = computed(() =>
  (dataForm.value?.spk ?? []).reduce((s, x) => s + x.koliDiterima, 0),
);
const bisaSimpan = computed(
  () => bisaSave.value && formData.value.antrian.length > 0,
);
const itemName = computed(
  () => `${formData.value.antrian.length} koli STBJ ${stbjNomor.value}`,
);

// ── STBJ ──
const showStbjModal = ref(!route.params.nomor);
const onStbjSelected = async (item: StbjLookupItem) => {
  await muatUlang({ stbjNomor: item.Nomor });
};
const bisaGantiStbj = computed(
  () => !dokumen.value && formData.value.antrian.length === 0,
);

// ── Scan ──
const scanInput = ref("");
const scanRef = ref<HTMLInputElement | null>(null);
const pesanScan = ref<{ ok: boolean; teks: string } | null>(null);
const fokusScan = () => nextTick(() => scanRef.value?.focus());

const prosesScan = async () => {
  const id = scanInput.value.trim();
  scanInput.value = "";
  if (!id || !dataForm.value) return;

  if (formData.value.antrian.some((a) => a.koliId === id)) {
    pesanScan.value = {
      ok: false,
      teks: `Koli ${id} sudah ada di daftar scan.`,
    };
    fokusScan();
    return;
  }
  try {
    const r = await svc.validasiScan({
      stbjNomor: stbjNomor.value,
      koliId: id,
    });
    if (r.ok && r.koli) {
      formData.value.antrian.push(r.koli);
      pesanScan.value = {
        ok: true,
        teks: `${r.koli.koliId} — ${r.koli.spk} koli ke-${r.koli.urut}`,
      };
    } else {
      pesanScan.value = { ok: false, teks: r.pesan ?? "Koli ditolak." };
    }
  } catch (e) {
    pesanScan.value = { ok: false, teks: pesanError(e) };
  }
  fokusScan();
};

const hapusAntrian = (id: string) => {
  formData.value.antrian = formData.value.antrian.filter(
    (a) => a.koliId !== id,
  );
  fokusScan();
};

// ── Simpan lewat BaseForm ──
const validasiSimpan = () => {
  if (!bisaSave.value) {
    toast.error("Anda tidak punya hak simpan pada menu ini.");
    return;
  }
  if (!formData.value.antrian.length) {
    toast.warning("Belum ada koli yang di-scan.");
    return;
  }
  showSaveDialog.value = true;
};

// ── Pcs fisik per SPK ──
const selisihDraft = (spk: string, pcsStbj: number) => {
  const p = formData.value.draftPcs[spk]?.pcs;
  if (p === undefined || p === "") return false;
  return Math.abs(Number(p) - pcsStbj) >= 0.001;
};

const simpanPcs = async (spk: string) => {
  if (!dokumen.value) return;
  const d = formData.value.draftPcs[spk];
  if (!d || d.pcs === "") {
    toast.warning("Isi pcs fisik dulu.");
    return;
  }
  try {
    const r = await svc.simpanPcsFisik({
      ktrNomor: dokumen.value.nomor,
      spk,
      pcsFisik: Number(d.pcs),
      alasan: d.alasan,
    });
    toast.success(
      r.selisih
        ? `Pcs ${spk} disimpan (selisih dicatat).`
        : `Pcs ${spk} sesuai.`,
    );
    await muatUlang({ ktrNomor: dokumen.value.nomor });
  } catch (e) {
    toast.error(pesanError(e));
  }
};

// ── Batal terima / hapus dokumen (dialog alasan) ──
const dialogAlasan = ref<"" | "batal" | "hapus">("");
const alasanTeks = ref("");
const koliDipilih = ref<string[]>([]);

const koliBisaBatal = (k: KoliRow) =>
  k.status === "DITERIMA_FG" && k.ktrNomor === dokumen.value?.nomor;

const bukaBatal = () => {
  if (!koliDipilih.value.length) {
    toast.warning("Centang koli yang akan dibatalkan.");
    return;
  }
  alasanTeks.value = "";
  dialogAlasan.value = "batal";
};
const bukaHapus = () => {
  alasanTeks.value = "";
  dialogAlasan.value = "hapus";
};

const eksekusiAlasan = async () => {
  if (!dokumen.value) return;
  const nomor = dokumen.value.nomor;
  try {
    if (dialogAlasan.value === "batal") {
      await svc.batalTerima({
        ktrNomor: nomor,
        koliIds: koliDipilih.value,
        alasan: alasanTeks.value,
      });
      toast.success("Penerimaan koli dibatalkan.");
      koliDipilih.value = [];
      dialogAlasan.value = "";
      await muatUlang({ ktrNomor: nomor });
    } else if (dialogAlasan.value === "hapus") {
      await svc.hapus({ ktrNomor: nomor, alasan: alasanTeks.value });
      toast.success(`Dokumen ${nomor} dihapus.`);
      dialogAlasan.value = "";
      formData.value.antrian = [];
      executeClose();
    }
  } catch (e) {
    toast.error(pesanError(e));
  }
};

const dialogTinggalkan = ref(false);
let resolveTinggalkan: ((boleh: boolean) => void) | null = null;

const jawabTinggalkan = (boleh: boolean) => {
  dialogTinggalkan.value = false;
  resolveTinggalkan?.(boleh);
  resolveTinggalkan = null;
};

onBeforeRouteLeave(() => {
  if (!formData.value.antrian.length) return true;
  // guard dipanggil ulang saat dialog masih terbuka: batalkan yang lama
  resolveTinggalkan?.(false);
  return new Promise<boolean>((resolve) => {
    resolveTinggalkan = resolve;
    dialogTinggalkan.value = true;
  });
});

const formatTgl = (val?: string | null) => {
  if (!val) return "-";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
};

const warnaPcs: Record<string, string> = {
  BELUM_ISI: "#757575",
  SESUAI: "#2e7d32",
  SELISIH: "#e65100",
  STBJ_BERUBAH: "#c62828",
};
const labelPcs: Record<string, string> = {
  BELUM_ISI: "Ikut STBJ",
  SESUAI: "Sesuai",
  SELISIH: "Selisih",
  STBJ_BERUBAH: "STBJ berubah",
};
</script>

<template>
  <BaseForm
    title="Terima FG (Scan Koli)"
    :menu-id="MENU_ID"
    :icon="IconScan"
    :is-loading="isLoading"
    :is-saving="isSaving"
    :disabled-save="!bisaSimpan"
    :item-name="itemName"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validasiSimpan"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #header-actions-prepend>
      <v-btn
        v-if="dokumen && bisaHapus"
        size="small"
        variant="outlined"
        color="error"
        class="mr-2"
        @click="bukaHapus"
      >
        Hapus Dokumen
      </v-btn>
    </template>

    <!-- ── KIRI: dokumen + scan ── -->
    <template #left-column>
      <div class="desktop-form-section header-section">
        <div class="vts-field">
          <label>No. Dokumen</label>
          <div class="vts-val">{{ dokumen?.nomor ?? "(baru)" }}</div>
        </div>
        <div class="vts-field">
          <label>Status</label>
          <div class="vts-val">
            <span
              v-if="dokumen"
              class="vts-badge"
              :class="dokumen.status === 'SELESAI' ? 'ok' : 'proses'"
              >{{ dokumen.status }}</span
            >
            <span v-else>-</span>
          </div>
        </div>
        <div class="vts-field">
          <label>STBJ</label>
          <div class="vts-val">
            {{ dataForm?.stbj.nomor ?? "-" }}
            <button
              v-if="bisaGantiStbj"
              type="button"
              class="vts-link"
              @click="showStbjModal = true"
            >
              {{ dataForm ? "Ganti" : "Pilih" }}
            </button>
          </div>
        </div>
        <div class="vts-field">
          <label>Tgl STBJ / Gudang</label>
          <div class="vts-val">
            {{ formatTgl(dataForm?.stbj.tanggal) }} —
            {{ dataForm?.stbj.gudang ?? "-" }}
          </div>
        </div>
        <div class="vts-field">
          <label>Progres Koli</label>
          <div class="vts-val">
            {{ totalDiterima }} / {{ totalAktif }}
            <span v-if="formData.antrian.length" class="vts-muted">
              (+{{ formData.antrian.length }} belum disimpan)
            </span>
          </div>
        </div>
        <div class="vts-field">
          <label>Keterangan</label>
          <input
            v-model="formData.keterangan"
            class="vts-input"
            maxlength="200"
            :disabled="!!dokumen"
            placeholder="Opsional (saat dokumen dibuat)"
          />
        </div>
      </div>

      <div v-if="dataForm" class="desktop-form-section vts-scan">
        <div class="vts-title">Scan Koli</div>
        <input
          ref="scanRef"
          v-model="scanInput"
          class="vts-input scan"
          placeholder="Scan QR koli lalu Enter..."
          autocomplete="off"
          :disabled="!bisaSave"
          @keydown.enter.prevent="prosesScan"
        />
        <div
          v-if="pesanScan"
          class="vts-pesan"
          :class="pesanScan.ok ? 'ok' : 'err'"
        >
          {{ pesanScan.teks }}
        </div>

        <table v-if="formData.antrian.length" class="vts-table mt-2">
          <thead>
            <tr>
              <th>ID KOLI</th>
              <th>SPK</th>
              <th style="text-align: right">KE</th>
              <th style="width: 24px"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in formData.antrian" :key="a.koliId">
              <td>{{ a.koliId }}</td>
              <td class="vts-ellipsis" :title="a.spk">{{ a.spk }}</td>
              <td style="text-align: right">{{ a.urut }}</td>
              <td style="text-align: center">
                <button
                  type="button"
                  class="vts-link"
                  @click="hapusAntrian(a.koliId)"
                >
                  ✕
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- ── KANAN: ringkasan SPK + daftar koli ── -->
    <template #right-column>
      <div v-if="!dataForm" class="vts-state">
        {{
          sedangMemuat ? "Memuat..." : "Pilih STBJ untuk mulai menerima koli."
        }}
      </div>

      <template v-else>
        <div class="desktop-form-section">
          <div class="vts-title">Ringkasan per SPK</div>
          <div class="vts-muted mb-2">
            Pcs mengikuti STBJ. Isi pcs fisik hanya bila jumlah sebenarnya
            berbeda (alasan wajib).
          </div>
          <table class="vts-table">
            <thead>
              <tr>
                <th>SPK</th>
                <th style="text-align: right">KOLI DITERIMA</th>
                <th style="text-align: right">PCS STBJ</th>
                <th style="width: 150px">PCS FISIK (OPSIONAL)</th>
                <th style="width: 200px">ALASAN SELISIH</th>
                <th style="width: 90px">STATUS</th>
                <th style="width: 60px"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in dataForm.spk" :key="s.spk">
                <td>{{ s.spk }}</td>
                <td style="text-align: right">
                  {{ s.koliDiterima }} / {{ s.koliAktif }}
                  <span v-if="antrianPerSpk.get(s.spk)" class="vts-muted">
                    (+{{ antrianPerSpk.get(s.spk) }})
                  </span>
                </td>
                <td style="text-align: right">
                  {{ s.pcsStbj.toLocaleString("id-ID") }}
                </td>
                <td>
                  <input
                    v-if="formData.draftPcs[s.spk]"
                    v-model="formData.draftPcs[s.spk].pcs"
                    class="vts-input"
                    type="number"
                    min="0"
                    step="any"
                    :disabled="!s.bisaIsiPcs || !bisaSave"
                    :title="
                      s.bisaIsiPcs
                        ? ''
                        : 'Terima semua koli SPK ini dulu (dan simpan).'
                    "
                  />
                </td>
                <td>
                  <input
                    v-if="formData.draftPcs[s.spk]"
                    v-model="formData.draftPcs[s.spk].alasan"
                    class="vts-input"
                    maxlength="200"
                    :disabled="!s.bisaIsiPcs || !bisaSave"
                    :placeholder="
                      selisihDraft(s.spk, s.pcsStbj) ? 'Wajib diisi' : ''
                    "
                  />
                </td>
                <td>
                  <span :style="{ color: warnaPcs[s.statusPcs] }">{{
                    labelPcs[s.statusPcs]
                  }}</span>
                </td>
                <td style="text-align: center">
                  <button
                    type="button"
                    class="vts-btn"
                    :disabled="!s.bisaIsiPcs || !bisaSave"
                    @click="simpanPcs(s.spk)"
                  >
                    Simpan
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="desktop-form-section">
          <div class="d-flex align-center mb-2">
            <div class="vts-title" style="margin: 0">Daftar Koli</div>
            <v-spacer />
            <button
              v-if="dokumen && bisaBatal"
              type="button"
              class="vts-btn"
              :disabled="!koliDipilih.length"
              @click="bukaBatal"
            >
              Batal Terima ({{ koliDipilih.length }})
            </button>
          </div>
          <table class="vts-table">
            <thead>
              <tr>
                <th style="width: 30px"></th>
                <th style="width: 110px">ID KOLI</th>
                <th>SPK</th>
                <th style="width: 50px; text-align: right">KE</th>
                <th style="width: 100px">STATUS</th>
                <th style="width: 140px">PENERIMA</th>
                <th style="width: 140px">WAKTU</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="k in dataForm.koli" :key="k.koliId">
                <td style="text-align: center">
                  <input
                    v-if="koliBisaBatal(k) && bisaBatal"
                    v-model="koliDipilih"
                    type="checkbox"
                    :value="k.koliId"
                  />
                </td>
                <td>{{ k.koliId }}</td>
                <td>{{ k.spk }}</td>
                <td style="text-align: right">{{ k.urut }}</td>
                <td>{{ k.status }}</td>
                <td>{{ k.userTerimaNama ?? "" }}</td>
                <td>{{ k.tglTerima ?? "" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </BaseForm>

  <StbjSearchModal
    v-model="showStbjModal"
    :endpoint="svc.endpointStbjMenunggu"
    @selected="onStbjSelected"
  />

  <v-dialog
    :model-value="dialogAlasan !== ''"
    max-width="420px"
    @update:model-value="dialogAlasan = ''"
  >
    <v-card class="rounded-lg">
      <v-card-title
        class="pa-3 vts-dlg-head"
        :class="{ 'vts-dlg-head--danger': dialogAlasan === 'hapus' }"
      >
        {{
          dialogAlasan === "hapus"
            ? `Hapus dokumen ${dokumen?.nomor ?? ""}`
            : `Batal terima ${koliDipilih.length} koli`
        }}
      </v-card-title>
      <v-card-text class="pa-4 vts-dlg-body">
        <div class="mb-3">
          {{
            dialogAlasan === "hapus"
              ? "Semua koli dokumen ini kembali berstatus DIBUAT dan pcs fisik dihapus."
              : "Koli kembali berstatus DIBUAT; pcs fisik SPK terkait dikosongkan."
          }}
        </div>
        <v-text-field
          v-model="alasanTeks"
          density="compact"
          variant="outlined"
          hide-details
          maxlength="150"
          placeholder="Alasan (minimal 5 karakter)"
          autofocus
          @keyup.enter="alasanTeks.trim().length >= 5 && eksekusiAlasan()"
        />
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" size="small" @click="dialogAlasan = ''">
          Batal
        </v-btn>
        <v-spacer />
        <v-btn
          variant="flat"
          size="small"
          :color="dialogAlasan === 'hapus' ? 'error' : 'warning'"
          :disabled="alasanTeks.trim().length < 5"
          @click="eksekusiAlasan"
        >
          Lanjutkan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="dialogTinggalkan" max-width="380px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="pa-3 vts-dlg-head">
        Tinggalkan halaman?
      </v-card-title>
      <v-card-text class="pa-4 vts-dlg-body">
        Ada <b>{{ formData.antrian.length }}</b> koli yang sudah di-scan tapi
        belum disimpan. Jika ditinggalkan, hasil scan tersebut hilang.
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" size="small" @click="jawabTinggalkan(false)">
          Tetap di sini
        </v-btn>
        <v-spacer />
        <v-btn
          variant="flat"
          size="small"
          color="warning"
          @click="jawabTinggalkan(true)"
        >
          Ya, tinggalkan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.vts-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}
.vts-field label {
  color: #1565c0;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.vts-val {
  min-height: 22px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.vts-title {
  margin: -16px -16px 10px;
  padding: 7px 16px;
  border-radius: 8px 8px 0 0;
  background: #e3f2fd;
  border-bottom: 1px solid #bbdefb;
  color: #0d47a1;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.vts-muted {
  color: #757575;
}
.desktop-form-section.vts-scan {
  background-color: #f1f7fe !important;
  border-color: #90caf9;
}
.vts-input {
  height: 26px;
  width: 100%;
  border: 1px solid #90a4ae;
  border-radius: 3px;
  padding: 0 6px;
  outline: none;
  background: #fff;
}
.vts-input:focus {
  border-color: #1565c0;
  box-shadow: 0 0 0 2px #bbdefb;
}
.vts-input:disabled {
  background: #eceff1;
}
.vts-input.scan {
  height: 32px;
  border: 2px solid #1565c0;
  background: #fffde7;
}
.vts-table .vts-input {
  background: #fffde7;
  border-color: #f9a825;
}
.vts-table .vts-input:disabled {
  background: #eceff1;
  border-color: #b0bec5;
}
.vts-btn {
  height: 24px;
  padding: 0 10px;
  border: 1px solid #bdbdbd;
  background: #fafafa;
  border-radius: 3px;
  cursor: pointer;
}
.vts-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.vts-link {
  color: #1565c0;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.vts-badge {
  padding: 1px 8px;
  border-radius: 10px;
  font-weight: 700;
}
.vts-badge.ok {
  background: #e8f5e9;
  color: #2e7d32;
}
.vts-badge.proses {
  background: #fff8e1;
  color: #e65100;
  border: 1px solid #ffe082;
}
.vts-pesan {
  margin-top: 6px;
  padding: 4px 8px;
  border-radius: 3px;
}
.vts-pesan.ok {
  background: #e8f5e9;
  color: #2e7d32;
}
.vts-pesan.err {
  background: #ffebee;
  color: #c62828;
  font-weight: 700;
}
.vts-table {
  width: 100%;
  border-collapse: collapse;
}
.vts-table th {
  text-align: left;
  background: #1565c0;
  color: #fff;
  font-weight: 700;
  padding: 5px 6px;
  white-space: nowrap;
}
.vts-table td {
  border-bottom: 1px solid #e3eaf2;
  padding: 3px 6px;
}
.vts-table tbody tr:nth-child(even) td {
  background: #f5f9ff;
}
.vts-table tbody tr:hover td {
  background: #e3f2fd;
}
.vts-ellipsis {
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vts-state {
  padding: 24px;
  text-align: center;
  color: #757575;
}
/* Dialog (di luar BaseForm): teks umum 12px */
.vts-dlg-head {
  font-size: 13px;
  font-weight: 700;
  background: #f9a825;
  color: #3e2723;
}
.vts-dlg-head--danger {
  background: #c62828;
  color: #fff;
}
.vts-dlg-body {
  font-size: 12px;
}
</style>
