<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import { useForm } from "@/composables/useForm";
import { IconClipboardCheck, IconSearch } from "@tabler/icons-vue";
import * as formSvc from "@/services/spanduk/inputQcFormService";
import type {
  ButirQc,
  InputQcPayload,
  SimpanResult,
  SkalaQc,
} from "@/services/spanduk/inputQcFormService";

const MENU_ID = "2008";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEditMode = computed(() => !!route.params.nomor);

// ── Model data ──
interface RowState {
  no: number;
  nama: string;
  standar: number;
  bolehNol: boolean;
  // Teks apa adanya supaya "3,5" dan "3.5" sama-sama bisa diketik
  nilai: string;
}

interface FormState {
  header: {
    nomor: string;
    tanggal: string;
    spk: string;
    namaSpk: string;
    cabang: string;
  };
  rows: RowState[];
}

const toLocalDateStr = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const today = toLocalDateStr(new Date());

const defaultData = (): FormState => ({
  header: { nomor: "", tanggal: today, spk: "", namaSpk: "", cabang: "" },
  rows: [],
});

// Skala dari server; nilai awal hanya dipakai sebelum data termuat
const skala = ref<SkalaQc>({ Min: 1, Maks: 4, Langkah: 0.5 });

const isMuat = ref(false);
const showSpkModal = ref(false);
const showSelesai = ref(false);
const nomorTerakhir = ref("");

const fmtAngka = (v: number): string =>
  v.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const keRow = (b: ButirQc): RowState => ({
  no: b.No,
  nama: b.Nama,
  standar: b.NilaiStandar,
  bolehNol: b.BolehNol,
  nilai: b.Nilai === null ? "" : String(b.Nilai).replace(".", ","),
});

// ── Nilai ──
// Kosong atau bukan angka = null
const bacaNilai = (teks: string): number | null => {
  const s = teks.trim().replace(",", ".");
  if (s === "") {
    return null;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

// Aturan sama dengan server: 0 hanya untuk butir BolehNol, selain itu
// Min s.d. Maks dengan kelipatan Langkah.
const nilaiSah = (r: RowState): boolean => {
  const n = bacaNilai(r.nilai);
  if (n === null) {
    return false;
  }
  if (n === 0) {
    return r.bolehNol;
  }
  const { Min, Maks, Langkah } = skala.value;
  const kelipatan = n / Langkah;
  return (
    n >= Min && n <= Maks && Math.abs(kelipatan - Math.round(kelipatan)) < 1e-9
  );
};

const nilaiSalah = (r: RowState): boolean =>
  r.nilai.trim() !== "" && !nilaiSah(r);

const bangunPayload = (data: FormState): InputQcPayload => ({
  tanggal: data.header.tanggal,
  nomorSpk: data.header.spk,
  butir: data.rows.map((r) => ({ no: r.no, nilai: bacaNilai(r.nilai) ?? 0 })),
});

// ── Form ──
const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  executeSave,
  executeCancel,
  executeClose,
  goBack,
} = useForm({
  menuId: MENU_ID,
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await formSvc.getById(String(route.params.nomor));
    skala.value = d.Skala;
    return {
      header: {
        nomor: d.Nomor,
        tanggal: (d.Tanggal ?? "").slice(0, 10),
        spk: d.Nomor_SPK,
        namaSpk: d.Nama_SPK,
        cabang: d.Cabang,
      },
      rows: d.Butir.map(keRow),
    };
  },
  submitApi: async (data: FormState): Promise<SimpanResult> => {
    const payload = bangunPayload(data);
    return isEditMode.value
      ? formSvc.update(String(route.params.nomor), payload)
      : formSvc.create(payload);
  },
  onSuccess: (response: unknown) => {
    const res = response as SimpanResult;
    nomorTerakhir.value = res.Nomor ?? "";
    formData.value.header.nomor = res.Nomor ?? "";
    showSelesai.value = true;
  },
  onFormReset: () => {
    muatButirBaru();
  },
});

// Daftar butir untuk penilaian baru (dari master)
const muatButirBaru = async () => {
  isMuat.value = true;
  try {
    const d = await formSvc.getBaru();
    skala.value = d.Skala;
    formData.value.rows = d.Butir.map(keRow);
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Gagal memuat daftar butir penilaian."));
  } finally {
    isMuat.value = false;
  }
};

// ── Angka turunan ──
const jumlahTerisi = computed(
  () => formData.value.rows.filter((r) => nilaiSah(r)).length,
);

// ── Fokus dan Enter ──
const fieldRefs = ref<Record<string, HTMLInputElement>>({});

const simpanRef = (el: unknown, kunci: string) => {
  if (el instanceof HTMLInputElement) {
    fieldRefs.value[kunci] = el;
  }
};

const fokusKunci = async (kunci: string) => {
  await nextTick();
  const el = fieldRefs.value[kunci];
  if (el) {
    el.focus();
    el.select();
  }
};

const kunciNilai = (no: number): string => `nilai_${no}`;

// Enter pindah ke butir berikutnya
const onEnterNilai = (idx: number) => {
  const berikut = formData.value.rows[idx + 1];
  return berikut ? fokusKunci(kunciNilai(berikut.no)) : undefined;
};

// ── SPK / MAP (hanya lewat lookup, supaya nama dan validasinya pasti) ──
const openLookupSpk = () => {
  if (!isEditMode.value) {
    showSpkModal.value = true;
  }
};

const onSpkSelected = async (v: { Nomor?: string; Nama?: string }) => {
  formData.value.header.spk = String(v?.Nomor ?? "");
  formData.value.header.namaSpk = String(v?.Nama ?? "");
  const pertama = formData.value.rows[0];
  if (pertama) {
    await fokusKunci(kunciNilai(pertama.no));
  }
};

// ── Validasi sebelum konfirmasi simpan ──
const validateSave = () => {
  const h = formData.value.header;
  if (!h.tanggal) {
    toast.warning("Tanggal belum diisi.");
    return;
  }
  if (h.tanggal > today) {
    toast.warning("Tanggal penilaian tidak boleh lebih dari hari ini.");
    return;
  }
  if (!isEditMode.value && !h.spk) {
    toast.warning("SPK/MAP belum dipilih.");
    return;
  }
  if (formData.value.rows.length === 0) {
    toast.warning("Daftar butir penilaian kosong. Cek Master Nilai QC.");
    return;
  }
  for (const r of formData.value.rows) {
    if (r.nilai.trim() === "") {
      toast.warning(`Nilai "${r.nama}" belum diisi.`);
      return;
    }
    if (!nilaiSah(r)) {
      const { Min, Maks, Langkah } = skala.value;
      toast.warning(
        `Nilai "${r.nama}" harus ${fmtAngka(Min)} sampai ${fmtAngka(Maks)} kelipatan ${fmtAngka(Langkah)}${r.bolehNol ? ", atau 0" : ""}.`,
      );
      return;
    }
  }
  showSaveDialog.value = true;
};

// ── Setelah simpan: tutup, atau input baru ──
const resetBaru = async () => {
  showSelesai.value = false;
  if (isEditMode.value) {
    router.replace({ name: "SpandukInputQcCreate" });
    return;
  }
  // Tanggal dipertahankan: penilaian biasanya dimasukkan per batch tanggal
  const tanggal = formData.value.header.tanggal;
  formData.value = defaultData();
  formData.value.header.tanggal = tanggal;
  await muatButirBaru();
  await fokusKunci("spk");
};

const tutupSetelahSimpan = () => {
  showSelesai.value = false;
  goBack();
};

onMounted(async () => {
  if (!isEditMode.value) {
    await muatButirBaru();
    await fokusKunci("spk");
  }
});
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah Input QC' : 'Tambah Input QC'"
    :menu-id="MENU_ID"
    :icon="IconClipboardCheck"
    :is-loading="isLoading"
    :is-saving="isSaving"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <!-- ══ KOLOM KIRI ══ -->
    <template #left-column>
      <div class="qc-left">
        <div class="fr">
          <label class="lbl">Nomor</label>
          <input
            :value="formData.header.nomor"
            readonly
            class="inp ro grow"
            placeholder="Otomatis"
          />
        </div>

        <div class="fr">
          <label class="lbl">Tanggal</label>
          <input
            v-model="formData.header.tanggal"
            type="date"
            :max="today"
            class="inp bg-yellow-light w-130"
          />
        </div>

        <div class="fr">
          <label class="lbl">Cabang</label>
          <input
            :value="formData.header.cabang"
            readonly
            class="inp ro w-130"
            placeholder="Otomatis"
            title="Mengikuti cabang SPK/MAP"
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">SPK / MAP</label>
          <div class="grp">
            <input
              :value="formData.header.spk"
              readonly
              class="inp ro"
              :placeholder="isEditMode ? '' : 'Enter / F1 / klik untuk cari'"
              :ref="(el) => simpanRef(el, 'spk')"
              @keydown.enter.prevent="openLookupSpk"
              @keydown.f1.prevent="openLookupSpk"
              @click="openLookupSpk"
            />
            <button
              v-if="!isEditMode"
              type="button"
              class="ci-btn"
              title="Cari SPK/MAP"
              @click="openLookupSpk"
            >
              <IconSearch :size="12" />
            </button>
          </div>
        </div>

        <div class="fr">
          <label class="lbl">Nama Order</label>
          <input
            :value="formData.header.namaSpk"
            readonly
            class="inp ro grow"
            :title="formData.header.namaSpk"
          />
        </div>

        <div v-if="isEditMode" class="info">
          SPK/MAP tidak bisa diganti. Bila salah SPK, hapus penilaian ini lalu
          input ulang.
        </div>

        <div class="sep" />

        <div class="grp-title">Ringkasan</div>
        <div class="duo">
          <div class="duo-col">
            <div class="duo-h">Butir terisi</div>
            <div class="duo-v">
              {{ jumlahTerisi }} / {{ formData.rows.length }}
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="qc-right">
        <div class="tbl-header">
          <span class="tbl-title">Nilai per butir penilaian</span>
          <span class="tbl-hint">
            Skala {{ fmtAngka(skala.Min) }} - {{ fmtAngka(skala.Maks) }},
            kelipatan {{ fmtAngka(skala.Langkah) }}
          </span>
        </div>

        <div class="tbl-wrap">
          <v-skeleton-loader v-if="isMuat" type="table-row@8" />
          <table v-else class="gt">
            <colgroup>
              <col class="c-no" />
              <col />
              <col class="c-num" />
              <col class="c-in" />
            </colgroup>
            <thead>
              <tr>
                <th class="tc">No</th>
                <th>Butir Penilaian</th>
                <th class="tr" title="Nilai Standar dari Master Nilai QC">
                  Standar
                </th>
                <th class="tr bg-yellow">Nilai</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, idx) in formData.rows" :key="row.no">
                <td class="tc gt-lbl">{{ row.no }}</td>
                <td class="nama" :title="row.nama">
                  {{ row.nama }}
                  <span
                    v-if="row.bolehNol"
                    class="tag-nol"
                    title="Boleh diisi 0 (tidak ada / belum dinilai)"
                  >
                    boleh 0
                  </span>
                </td>
                <td class="tr gt-lbl">{{ fmtAngka(row.standar) }}</td>
                <td class="p0">
                  <input
                    v-model="row.nilai"
                    type="text"
                    inputmode="decimal"
                    autocomplete="off"
                    class="ci tr bg-yellow-light"
                    :class="{ 'ci-salah': nilaiSalah(row) }"
                    :ref="(el) => simpanRef(el, kunciNilai(row.no))"
                    @keydown.enter.prevent="onEnterNilai(idx)"
                    v-select-on-focus
                  />
                </td>
              </tr>
              <tr v-if="formData.rows.length === 0">
                <td colspan="4" class="kosong">
                  Belum ada butir penilaian. Isi dulu di Master Nilai QC.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </BaseForm>

  <SpkSearchModal
    v-model="showSpkModal"
    filter-mode="lhk-design"
    :divisi="1"
    @selected="onSpkSelected"
  />

  <!-- Setelah simpan: pengganti Save & New / Save & Close -->
  <v-dialog v-model="showSelesai" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconClipboardCheck class="mr-2" :size="20" />
        <span>Simpan Berhasil</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-2">
          Input QC <b>{{ nomorTerakhir }}</b> telah disimpan.
        </div>
        <div class="text-body-2 text-grey-darken-1">Mau input QC baru?</div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" @click="tutupSetelahSimpan">Tidak, Tutup</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="elevated" @click="resetBaru">
          Ya, Input Baru
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.qc-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 12px;
  box-sizing: border-box;
  overflow: hidden;
  min-width: 0;
  width: 100%;
}
.qc-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 12px;
  box-sizing: border-box;
  min-height: 0;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  gap: 6px;
}

.fr {
  display: flex;
  align-items: center;
  min-height: 26px;
  gap: 4px;
  width: 100%;
}
.lbl {
  width: 80px;
  flex-shrink: 0;
  font-weight: 600;
  color: #333;
  font-size: 12px;
  white-space: nowrap;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
  width: 100%;
}
.grow {
  flex: 1;
}
.w-130 {
  width: 130px;
}
.tr {
  text-align: right;
}
.tc {
  text-align: center;
}

.inp {
  height: 26px;
  border: 1px solid #a0a0a0;
  padding: 0 5px;
  font-size: 12px;
  background: white;
  outline: none;
  box-sizing: border-box;
  font-family: inherit;
  color: #212121;
  min-width: 0;
}
.inp:focus {
  border-color: #1565c0;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.inp.bg-yellow-light {
  background: #fffde7;
}

.grp {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}
.grp .inp {
  flex: 1;
  cursor: pointer;
}
.ci-btn {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  background: #eeeeee;
  border: 1px solid #a0a0a0;
  border-left: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ci-btn:hover {
  background: #e0e0e0;
}

.info {
  border: 1px solid #90caf9;
  background: #e3f2fd;
  color: #1a4d80;
  padding: 4px 6px;
  font-size: 11px;
}

.grp-title {
  font-size: 11px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin: 2px 0;
}
.duo {
  display: grid;
  grid-template-columns: 1fr;
  width: 100%;
}
.duo-col {
  border: 1px solid #bdbdbd;
  background: #f5f7fa;
  padding: 4px 6px;
  text-align: center;
}
.duo-h {
  font-size: 11px;
  font-weight: 700;
  color: #546e7a;
}
.duo-v {
  font-size: 14px;
  font-weight: 700;
  color: #212121;
}

.tbl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #1565c0;
  color: white;
  padding: 5px 10px;
  border-radius: 3px 3px 0 0;
  flex-shrink: 0;
}
.tbl-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.tbl-hint {
  font-size: 11px;
  color: #bbdefb;
}

.tbl-wrap {
  flex: 1;
  min-height: 200px;
  overflow: auto;
  border: 1px solid #bdbdbd;
  background: white;
  border-radius: 0 0 3px 3px;
}
.gt {
  width: 100%;
  min-width: 520px;
  border-collapse: collapse;
  table-layout: fixed;
}
.c-no {
  width: 46px;
}
.c-num {
  width: 80px;
}
.c-in {
  width: 110px;
}
.gt thead th {
  background: #f0f4f8;
  border: 1px solid #bdbdbd;
  padding: 4px 5px;
  font-size: 11px;
  font-weight: 700;
  color: #37474f;
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
}
.gt thead th.bg-yellow {
  background: #fff9c4;
}
.gt tbody td {
  border: 1px solid #e8e8e8;
  height: 28px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 6px;
  font-size: 11px;
}
.gt tbody tr:hover td {
  background: #e3f2fd !important;
}
.nama {
  font-weight: 600;
  color: #263238;
}
.tag-nol {
  margin-left: 6px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 600;
  color: #e65100;
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 3px;
}
.p0 {
  padding: 0 !important;
}
.gt-lbl {
  background: #f5f5f5 !important;
  color: #555;
}
.kosong {
  padding: 14px 10px !important;
  color: #757575;
  font-style: italic;
  text-align: center;
}

.ci {
  width: 100%;
  height: 27px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 12px;
  padding: 0 6px;
  font-family: inherit;
  color: #212121;
}
.ci.bg-yellow-light {
  background: #fffde7 !important;
}
.ci:focus {
  background: #e3f2fd !important;
  outline: 1px solid #1976d2;
  outline-offset: -1px;
}
.ci.tr {
  text-align: right;
}
.ci.ci-salah {
  background: #ffebee !important;
  color: #c62828;
  font-weight: 700;
}
</style>
