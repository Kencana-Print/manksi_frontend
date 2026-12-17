<script setup lang="ts">
import { ref, computed } from "vue";
import { useRoute } from "vue-router";
import { useToast } from "vue-toastification";
import { isAxiosError } from "axios";
import { useAuthStore } from "@/stores/authStore";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import SpkFgSearchModal from "@/components/lookups/SpkFgSearchModal.vue";
import KoliFgPickerModal from "@/components/lookups/KoliFgPickerModal.vue";
import {
  koreksiFgFormService as svc,
  type MuatKfg,
  type DokumenKfg,
  type JenisKoreksi,
  type StatusKoliBaru,
  type SpkFgItem,
  type KoliTersedia,
} from "@/services/gudang/koreksiFgFormService";
import { formatTanggal } from "@/utils/dateFormat";
import { IconClipboardCheck } from "@tabler/icons-vue";

interface BarisUi {
  spk: string;
  nama: string | null;
  size: string;
  stok: number | null;
  dipesanSj: number;
  pcs: string; // KOLI: pcs keluar (positif); OPNAME: selisih bertanda
  alasan: string;
}
interface KoliUi {
  koliId: string;
  spk: string;
  urut: number | null;
  status: StatusKoliBaru;
}
interface FormState {
  dokumen: DokumenKfg | null;
  jenis: JenisKoreksi;
  keterangan: string;
  baris: BarisUi[];
  koli: KoliUi[];
}

const MENU_ID = "575";
const TOL = 0.001;

const route = useRoute();
const toast = useToast();
const authStore = useAuthStore();

const pesanError = (e: unknown) =>
  isAxiosError(e)
    ? (e.response?.data?.message ?? e.message)
    : e instanceof Error
      ? e.message
      : "Terjadi kesalahan.";

const stateDari = (m: MuatKfg): FormState => {
  const jenis = m.dokumen.jenis;
  const live = new Map(
    m.live.map((l) => [`${l.spk}|${l.size}`.toUpperCase(), l]),
  );
  return {
    dokumen: m.dokumen,
    jenis,
    keterangan: m.dokumen.keterangan,
    baris: m.detail.map((d) => {
      const l = live.get(`${d.spk}|${d.size}`.toUpperCase());
      return {
        spk: d.spk,
        nama: d.nama,
        size: d.size,
        stok: d.stokSebelum ?? l?.stok ?? null,
        dipesanSj: l?.dipesanSj ?? 0,
        pcs: String(jenis === "KOLI" ? Math.abs(d.pcs) : d.pcs),
        alasan: d.alasan,
      };
    }),
    koli: m.koli.map((k) => ({
      koliId: k.koliId,
      spk: k.spk,
      urut: k.urut,
      status: k.statusBaru,
    })),
  };
};

const defaultData: FormState = {
  dokumen: null,
  jenis: "KOLI",
  keterangan: "",
  baris: [],
  koli: [],
};

// Tanda tangan isi form → deteksi perubahan (tidak bergantung isDirty useForm)
const sig = (s: FormState) =>
  JSON.stringify({
    k: s.keterangan,
    b: s.baris.map((b) => [b.spk, b.size, b.pcs, b.alasan]),
    c: s.koli.map((k) => [k.koliId, k.status]),
  });
const snapshot = ref(sig(defaultData));

const payloadDari = (s: FormState) => ({
  nomor: s.dokumen?.nomor,
  jenis: s.jenis,
  keterangan: s.keterangan,
  detail: s.baris
    .filter((b) => b.pcs !== "" && Math.abs(Number(b.pcs)) >= TOL)
    .map((b) => ({
      spk: b.spk,
      size: b.size,
      pcs: s.jenis === "KOLI" ? -Math.abs(Number(b.pcs)) : Number(b.pcs),
      alasan: b.alasan,
    })),
  koli: s.koli.map((k) => ({ koliId: k.koliId, status: k.status })),
});

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  originalData,
  executeSave,
  executeCancel,
  executeClose,
} = useForm<FormState>({
  menuId: MENU_ID,
  initialData: JSON.parse(JSON.stringify(defaultData)),
  fetchApi: async () => {
    const state = stateDari(await svc.muat(String(route.params.nomor ?? "")));
    snapshot.value = sig(state);
    return state;
  },
  submitApi: async (state) => svc.simpan(payloadDari(state)),
  onSuccess: async (response) => {
    const r = response as { nomor: string };
    toast.success(`${r.nomor} tersimpan sebagai DRAFT.`);
    await muatUlang(r.nomor);
  },
  onFormReset: () => {
    snapshot.value = sig(defaultData);
  },
});

// ── Hak akses (menu 575): save = DRAFT, insert = setujui, delete = batal ──
const bisaSave = computed(() => authStore.can(MENU_ID, "save"));
const bisaSetuju = computed(() => authStore.can(MENU_ID, "insert"));
const bisaBatal = computed(() => authStore.can(MENU_ID, "delete"));

const sedangMemuat = ref(false);
const muatUlang = async (nomor: string) => {
  sedangMemuat.value = true;
  try {
    const state = stateDari(await svc.muat(nomor));
    formData.value = state;
    originalData.value = JSON.parse(JSON.stringify(state));
    snapshot.value = sig(state);
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangMemuat.value = false;
  }
};

const dokumen = computed(() => formData.value.dokumen);
const terkunci = computed(
  () => !!dokumen.value && dokumen.value.status !== "DRAFT",
);
const bisaEdit = computed(() => bisaSave.value && !terkunci.value);
const adaPerubahan = computed(() => sig(formData.value) !== snapshot.value);
const isKoli = computed(() => formData.value.jenis === "KOLI");
const bisaSimpan = computed(
  () => bisaEdit.value && (adaPerubahan.value || !dokumen.value),
);
const itemName = computed(
  () => dokumen.value?.nomor ?? `koreksi ${formData.value.jenis}`,
);

// ── Jenis ──
const ubahJenis = (j: JenisKoreksi) => {
  if (dokumen.value || formData.value.jenis === j) return;
  formData.value.jenis = j;
  formData.value.baris = [];
  formData.value.koli = [];
};

// ── Grid stok per SPK ──
const tambahBarisSpk = async (spk: string) => {
  try {
    const d = await svc.stokSpk(spk);
    const ada = new Set(
      formData.value.baris.map((b) => `${b.spk}|${b.size}`.toUpperCase()),
    );
    for (const s of d.size) {
      if (ada.has(`${spk}|${s.size}`.toUpperCase())) continue;
      formData.value.baris.push({
        spk,
        nama: d.nama,
        size: s.size,
        stok: s.stok,
        dipesanSj: s.dipesanSj,
        pcs: "",
        alasan: "",
      });
    }
    formData.value.baris.sort(
      (a, b) => a.spk.localeCompare(b.spk) || a.size.localeCompare(b.size),
    );
  } catch (e) {
    toast.error(pesanError(e));
  }
};

const showSpkModal = ref(false);
const onSpkSelected = (item: SpkFgItem) => tambahBarisSpk(item.spk);

const hapusBaris = (i: number) => formData.value.baris.splice(i, 1);

// ── Koli ──
const showKoliModal = ref(false);
const onKoliSelected = async (items: KoliTersedia[]) => {
  for (const k of items) {
    if (formData.value.koli.some((x) => x.koliId === k.koliId)) continue;
    formData.value.koli.push({
      koliId: k.koliId,
      spk: k.spk,
      urut: k.urut,
      status: "HILANG",
    });
  }
  const spkBaru = [...new Set(items.map((k) => k.spk))];
  for (const s of spkBaru) {
    if (!formData.value.baris.some((b) => b.spk === s)) await tambahBarisSpk(s);
  }
};
const hapusKoli = (id: string) => {
  const k = formData.value.koli.find((x) => x.koliId === id);
  formData.value.koli = formData.value.koli.filter((x) => x.koliId !== id);
  if (k && !formData.value.koli.some((x) => x.spk === k.spk)) {
    formData.value.baris = formData.value.baris.filter((b) => b.spk !== k.spk);
  }
};
const koliIds = computed(() => formData.value.koli.map((k) => k.koliId));
const koliPerSpk = (spk: string) =>
  formData.value.koli.filter((k) => k.spk === spk).length;

// ── Hitung sisa & peringatan (server tetap penentu) ──
const sisaDari = (b: BarisUi): number | null => {
  if (b.stok === null || b.pcs === "") return null;
  const n = Number(b.pcs);
  if (!Number.isFinite(n)) return null;
  return b.stok + (isKoli.value ? -Math.abs(n) : n);
};
const bermasalah = (b: BarisUi) => {
  const s = sisaDari(b);
  if (s === null || terkunci.value) return false;
  const kurang = isKoli.value || Number(b.pcs) < 0;
  return kurang && (s < -TOL || s < b.dipesanSj - TOL);
};
const totalPcs = computed(() =>
  formData.value.baris.reduce((t, b) => {
    const n = Number(b.pcs);
    return Number.isFinite(n) ? t + (isKoli.value ? -Math.abs(n) : n) : t;
  }, 0),
);

// ── Simpan lewat BaseForm ──
const validasiSimpan = () => {
  if (!bisaEdit.value) {
    toast.error("Dokumen tidak bisa diubah.");
    return;
  }
  const p = payloadDari(formData.value);
  if (p.keterangan.trim().length < 5) {
    toast.warning("Keterangan wajib diisi (minimal 5 karakter).");
    return;
  }
  if (isKoli.value && !p.koli.length) {
    toast.warning("Pilih minimal satu koli.");
    return;
  }
  if (!p.detail.length) {
    toast.warning("Isi pcs pada minimal satu baris.");
    return;
  }
  if (!isKoli.value && p.detail.some((d) => d.alasan.trim().length < 5)) {
    toast.warning(
      "Alasan setiap baris opname wajib diisi (minimal 5 karakter).",
    );
    return;
  }
  showSaveDialog.value = true;
};

// ── Setujui ──
const dialogSetuju = ref(false);
const sedangSetuju = ref(false);
const eksekusiSetuju = async () => {
  if (!dokumen.value || sedangSetuju.value) return;
  sedangSetuju.value = true;
  try {
    const r = await svc.setujui(dokumen.value.nomor);
    toast.success(`${r.nomor} disetujui, stok Gudang FG diperbarui.`);
    dialogSetuju.value = false;
    await muatUlang(r.nomor);
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangSetuju.value = false;
  }
};

// ── Batal dokumen (alasan wajib) ──
const dialogBatal = ref(false);
const alasanBatal = ref("");
const sedangBatal = ref(false);
const bukaBatal = () => {
  alasanBatal.value = "";
  dialogBatal.value = true;
};
const eksekusiBatal = async () => {
  if (!dokumen.value || sedangBatal.value) return;
  sedangBatal.value = true;
  try {
    const r = await svc.batal({
      nomor: dokumen.value.nomor,
      alasan: alasanBatal.value,
    });
    toast.success(`${r.nomor} dibatalkan.`);
    dialogBatal.value = false;
    await muatUlang(r.nomor);
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangBatal.value = false;
  }
};

const warnaStatus: Record<string, string> = {
  DRAFT: "proses",
  DISETUJUI: "ok",
  BATAL: "batal",
};
</script>

<template>
  <BaseForm
    title="Koreksi FG"
    :menu-id="MENU_ID"
    :icon="IconClipboardCheck"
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
        v-if="dokumen && dokumen.status === 'DRAFT' && bisaSetuju"
        size="small"
        variant="elevated"
        color="success"
        class="mr-2"
        :disabled="adaPerubahan"
        :title="adaPerubahan ? 'Simpan perubahan dulu' : ''"
        @click="dialogSetuju = true"
      >
        Setujui
      </v-btn>
      <v-btn
        v-if="dokumen && dokumen.status !== 'BATAL' && bisaBatal"
        size="small"
        variant="outlined"
        color="error"
        class="mr-2"
        @click="bukaBatal"
      >
        Batalkan Dokumen
      </v-btn>
    </template>

    <!-- ── KIRI: header dokumen + koli ── -->
    <template #left-column>
      <div class="desktop-form-section header-section">
        <div class="kfg-field">
          <label>No. Dokumen</label>
          <div class="kfg-val">{{ dokumen?.nomor ?? "(baru)" }}</div>
        </div>
        <div class="kfg-field">
          <label>Status</label>
          <div class="kfg-val">
            <span
              v-if="dokumen"
              class="kfg-badge"
              :class="warnaStatus[dokumen.status]"
              >{{ dokumen.status }}</span
            >
            <span v-else>-</span>
          </div>
        </div>
        <div class="kfg-field">
          <label>Tanggal</label>
          <div class="kfg-val">
            {{ dokumen ? formatTanggal(dokumen.tanggal) : "Hari ini" }}
          </div>
        </div>
        <div class="kfg-field">
          <label>Jenis Koreksi</label>
          <div class="kfg-val">
            <label class="kfg-radio">
              <input
                type="radio"
                :checked="formData.jenis === 'KOLI'"
                :disabled="!!dokumen"
                @change="ubahJenis('KOLI')"
              />
              Koli hilang / rusak
            </label>
            <label class="kfg-radio">
              <input
                type="radio"
                :checked="formData.jenis === 'OPNAME'"
                :disabled="!!dokumen"
                @change="ubahJenis('OPNAME')"
              />
              Selisih opname
            </label>
          </div>
        </div>
        <div class="kfg-field">
          <label>Keterangan</label>
          <input
            v-model="formData.keterangan"
            class="kfg-input"
            maxlength="200"
            :disabled="!bisaEdit"
            placeholder="Wajib, minimal 5 karakter"
          />
        </div>
        <div v-if="dokumen?.status === 'DISETUJUI'" class="kfg-field">
          <label>Disetujui</label>
          <div class="kfg-val">
            {{ dokumen.userSetuju }} — {{ dokumen.tglSetuju }}
          </div>
        </div>
        <div v-if="dokumen?.status === 'BATAL'" class="kfg-field">
          <label>Dibatalkan</label>
          <div class="kfg-val">
            {{ dokumen.userBatal }} — {{ dokumen.alasanBatal }}
          </div>
        </div>
      </div>

      <div v-if="isKoli" class="desktop-form-section">
        <div class="kfg-title">
          Koli Terpilih ({{ formData.koli.length }})
          <button
            v-if="bisaEdit"
            type="button"
            class="kfg-btn"
            @click="showKoliModal = true"
          >
            + Pilih Koli
          </button>
        </div>
        <div v-if="!formData.koli.length" class="kfg-muted">
          Belum ada koli. Pilih koli yang hilang atau rusak.
        </div>
        <table v-else class="kfg-table">
          <thead>
            <tr>
              <th>ID KOLI</th>
              <th>SPK</th>
              <th style="text-align: right">KE</th>
              <th style="width: 90px">STATUS</th>
              <th style="width: 24px"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="k in formData.koli" :key="k.koliId">
              <td>{{ k.koliId }}</td>
              <td class="kfg-ellipsis" :title="k.spk">{{ k.spk }}</td>
              <td style="text-align: right">{{ k.urut ?? "-" }}</td>
              <td>
                <select
                  v-model="k.status"
                  class="kfg-input"
                  :disabled="!bisaEdit"
                >
                  <option value="HILANG">HILANG</option>
                  <option value="RUSAK">RUSAK</option>
                </select>
              </td>
              <td style="text-align: center">
                <button
                  v-if="bisaEdit"
                  type="button"
                  class="kfg-link"
                  @click="hapusKoli(k.koliId)"
                >
                  ✕
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- ── KANAN: detail pcs per SPK + size ── -->
    <template #right-column>
      <div class="desktop-form-section">
        <div class="kfg-title">
          {{
            isKoli
              ? "Pcs Keluar per SPK + Size"
              : "Selisih Opname per SPK + Size"
          }}
          <button
            v-if="bisaEdit && !isKoli"
            type="button"
            class="kfg-btn"
            @click="showSpkModal = true"
          >
            + Tambah SPK
          </button>
        </div>

        <div v-if="sedangMemuat" class="kfg-state">Memuat...</div>
        <div v-else-if="!formData.baris.length" class="kfg-state">
          {{
            isKoli
              ? "Pilih koli di sebelah kiri; baris size SPK-nya muncul otomatis."
              : "Klik + Tambah SPK untuk memilih SPK dari Gudang FG."
          }}
        </div>

        <table v-else class="kfg-table">
          <thead>
            <tr>
              <th>SPK</th>
              <th>SIZE</th>
              <th style="text-align: right">
                {{ terkunci ? "STOK SEBELUM" : "STOK FG" }}
              </th>
              <th v-if="!terkunci" style="text-align: right">DIPESAN SJ</th>
              <th style="width: 100px">
                {{ isKoli ? "PCS KELUAR" : "SELISIH (+/−)" }}
              </th>
              <th v-if="!terkunci" style="text-align: right">SISA</th>
              <th style="width: 220px">ALASAN</th>
              <th v-if="bisaEdit && !isKoli" style="width: 24px"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(b, i) in formData.baris"
              :key="`${b.spk}|${b.size}`"
              :class="{ 'kfg-bad': bermasalah(b) }"
            >
              <td class="kfg-ellipsis" :title="`${b.spk} ${b.nama ?? ''}`">
                {{ b.spk }}
                <span v-if="isKoli" class="kfg-muted">
                  ({{ koliPerSpk(b.spk) }} koli)
                </span>
              </td>
              <td>{{ b.size }}</td>
              <td style="text-align: right">
                {{ b.stok === null ? "-" : b.stok.toLocaleString("id-ID") }}
              </td>
              <td v-if="!terkunci" style="text-align: right">
                {{ b.dipesanSj ? b.dipesanSj.toLocaleString("id-ID") : "-" }}
              </td>
              <td>
                <input
                  v-model="b.pcs"
                  class="kfg-input"
                  type="number"
                  :min="isKoli ? 0 : undefined"
                  step="any"
                  :disabled="!bisaEdit"
                />
              </td>
              <td v-if="!terkunci" style="text-align: right">
                {{
                  sisaDari(b) === null
                    ? "-"
                    : (sisaDari(b) as number).toLocaleString("id-ID")
                }}
              </td>
              <td>
                <input
                  v-model="b.alasan"
                  class="kfg-input"
                  maxlength="200"
                  :disabled="!bisaEdit"
                  :placeholder="isKoli ? 'Opsional' : 'Wajib (min 5 karakter)'"
                />
              </td>
              <td v-if="bisaEdit && !isKoli" style="text-align: center">
                <button type="button" class="kfg-link" @click="hapusBaris(i)">
                  ✕
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td :colspan="terkunci ? 3 : 4" style="text-align: right">
                Total
              </td>
              <td colspan="4" style="font-weight: 700">
                {{ totalPcs.toLocaleString("id-ID") }} pcs
              </td>
            </tr>
          </tfoot>
        </table>
        <div v-if="!terkunci && formData.baris.length" class="kfg-muted mt-2">
          Baris dengan pcs kosong diabaikan. Baris merah: stok kurang atau di
          bawah pesanan SJ; server tetap memeriksa ulang saat disetujui.
        </div>
      </div>
    </template>
  </BaseForm>

  <SpkFgSearchModal
    v-model="showSpkModal"
    :endpoint="svc.endpointSpk"
    @selected="onSpkSelected"
  />
  <KoliFgPickerModal
    v-model="showKoliModal"
    :kfg-nomor="dokumen?.nomor"
    :sudah-dipilih="koliIds"
    @selected="onKoliSelected"
  />

  <!-- Dialog setujui -->
  <v-dialog v-model="dialogSetuju" max-width="420px" persistent>
    <v-card class="rounded-lg pa-4 kfg-dlg">
      <div class="kfg-dlg-title">Setujui {{ dokumen?.nomor }}?</div>
      <div class="kfg-dlg-info">
        Stok Gudang FG langsung berubah
        <template v-if="isKoli">
          dan status koli menjadi HILANG/RUSAK
        </template>
        . Pembatalan masih bisa dilakukan, selama stok belum terpakai.
      </div>
      <div class="d-flex justify-end ga-2 mt-3">
        <v-btn size="small" variant="text" @click="dialogSetuju = false"
          >Tidak</v-btn
        >
        <v-btn
          size="small"
          color="success"
          variant="elevated"
          :loading="sedangSetuju"
          @click="eksekusiSetuju"
        >
          Ya, Setujui
        </v-btn>
      </div>
    </v-card>
  </v-dialog>

  <!-- Dialog batal (alasan wajib) -->
  <v-dialog v-model="dialogBatal" max-width="420px" persistent>
    <v-card class="rounded-lg pa-4 kfg-dlg">
      <div class="kfg-dlg-title">Batalkan {{ dokumen?.nomor }}</div>
      <div class="kfg-dlg-info">
        <template v-if="dokumen?.status === 'DISETUJUI'">
          Stok Gudang FG dikembalikan
          <template v-if="isKoli"> dan koli kembali ke status semula</template>
          (koli ditemukan kembali). Ditolak bila stok sudah terpakai.
        </template>
        <template v-else>Dokumen DRAFT ditandai BATAL.</template>
      </div>
      <input
        v-model="alasanBatal"
        class="kfg-input"
        style="height: 28px"
        maxlength="200"
        placeholder="Alasan (minimal 5 karakter)"
      />
      <div class="d-flex justify-end ga-2 mt-3">
        <v-btn size="small" variant="text" @click="dialogBatal = false"
          >Tutup</v-btn
        >
        <v-btn
          size="small"
          color="error"
          variant="elevated"
          :loading="sedangBatal"
          :disabled="alasanBatal.trim().length < 5"
          @click="eksekusiBatal"
        >
          Ya, Batalkan
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.kfg-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 6px;
}
.kfg-field > label {
  font-size: 10px;
  color: #757575;
}
.kfg-val {
  min-height: 22px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.kfg-radio {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #212121;
}
.kfg-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  margin-bottom: 6px;
}
.kfg-muted {
  color: #757575;
  font-size: 10px;
  font-weight: 400;
}
.kfg-input {
  height: 24px;
  width: 100%;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 6px;
  outline: none;
  background: #fff;
  font-size: 11px;
}
.kfg-input:focus {
  border-color: #1976d2;
}
.kfg-input:disabled {
  background: #f5f5f5;
}
.kfg-btn {
  height: 22px;
  padding: 0 10px;
  border: 1px solid #1976d2;
  background: #fff;
  color: #1976d2;
  border-radius: 3px;
  cursor: pointer;
  font-size: 11px;
}
.kfg-btn:hover {
  background: #e3f2fd;
}
.kfg-link {
  color: #c62828;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.kfg-badge {
  padding: 1px 8px;
  border-radius: 10px;
  font-weight: 700;
}
.kfg-badge.ok {
  background: #e8f5e9;
  color: #2e7d32;
}
.kfg-badge.proses {
  background: #fff3e0;
  color: #e65100;
}
.kfg-badge.batal {
  background: #ffebee;
  color: #c62828;
}
.kfg-table {
  width: 100%;
  border-collapse: collapse;
}
.kfg-table th {
  text-align: left;
  color: #616161;
  background: #fafafa;
  border-bottom: 1px solid #e0e0e0;
  padding: 4px 6px;
  white-space: nowrap;
}
.kfg-table td {
  border-bottom: 1px solid #f0f0f0;
  padding: 3px 6px;
}
.kfg-table tr.kfg-bad td {
  background: #ffebee;
}
.kfg-table tfoot td {
  border-top: 1px solid #e0e0e0;
  border-bottom: none;
}
.kfg-ellipsis {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kfg-state {
  padding: 24px;
  text-align: center;
  color: #757575;
}
.kfg-dlg {
  font-size: 11px;
}
.kfg-dlg-title {
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 6px;
}
.kfg-dlg-info {
  color: #616161;
  margin-bottom: 8px;
}
</style>
