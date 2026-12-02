<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import { useForm } from "@/composables/useForm";
import { IconBoxMultiple, IconSearch } from "@tabler/icons-vue";
import * as formSvc from "@/services/spanduk/pemakaianBahanFormService";
import type {
  BahanOption,
  PemakaianPayload,
  RollOption,
} from "@/services/spanduk/pemakaianBahanFormService";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEditMode = computed(() => !!route.params.nomor);

const formatDateLocal = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const todayLocal = formatDateLocal(new Date());

// ── Model data ──
interface RowState {
  barcode: string;
  bhnKode: string;
  namaBahan: string;
  saldoYard: number; // saldo roll sebelum dokumen ini
  pakai: number;
  waste: number;
  ket: string;
}

interface FormState {
  header: {
    nomor: string;
    tanggal: string;
    spk: string;
    namaSpk: string;
    jumlahOrder: number;
    keterangan: string;
  };
  kebutuhanYard: number | null;
  kumulatif: { pakai: number; waste: number }; // dokumen lain pada SPK yang sama
  rows: RowState[];
}

interface SaveResult {
  nomor: string;
}

const num = (v: unknown) => Number(v) || 0;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const TOLERANSI = 0.01;

const defaultData = (): FormState => ({
  header: {
    nomor: "",
    tanggal: todayLocal,
    spk: "",
    namaSpk: "",
    jumlahOrder: 0,
    keterangan: "",
  },
  kebutuhanYard: null,
  kumulatif: { pakai: 0, waste: 0 },
  rows: [],
});

const rolls = ref<RollOption[]>([]);
const showSpkModal = ref(false);
const showSelesai = ref(false);
const nomorTerakhir = ref("");
const scanInput = ref("");
const pilihRoll = ref("");
const bahanSpk = ref<BahanOption[]>([]);
const tanggalWajibRoll = ref("");
const pilihBahan = ref("");

const bangunPayload = (data: FormState): PemakaianPayload => ({
  tanggal: data.header.tanggal,
  spk: data.header.spk,
  keterangan: data.header.keterangan.trim(),
  details: data.rows.map((r) => ({
    barcode: r.barcode,
    bhn_kode: r.bhnKode,
    pakai: num(r.pakai),
    waste: num(r.waste),
    ket: r.ket.trim(),
  })),
});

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
  menuId: "2001",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await formSvc.getById(String(route.params.nomor));
    rolls.value = d.rolls;
    bahanSpk.value = d.bahan;
    tanggalWajibRoll.value = d.tanggal_wajib_roll;
    const peta = new Map(d.rolls.map((r) => [r.barcode, r]));
    return {
      header: {
        nomor: d.header.pmb_nomor,
        tanggal: d.header.pmb_tanggal,
        spk: d.header.pmb_spk_nomor,
        namaSpk: d.spk.nama ?? "",
        jumlahOrder: num(d.spk.jumlah),
        keterangan: d.header.pmb_keterangan ?? "",
      },
      kebutuhanYard: d.spk.kebutuhan_yard,
      kumulatif: {
        pakai: num(d.kumulatif.pakai_yard),
        waste: num(d.kumulatif.waste_yard),
      },
      rows: d.details.map((x) => ({
        barcode: x.barcode,
        bhnKode: x.bhn_kode,
        namaBahan: x.nama_bahan ?? "",
        saldoYard: peta.get(x.barcode)?.saldo_yard ?? 0,
        pakai: num(x.pakai),
        waste: num(x.waste),
        ket: x.ket ?? "",
      })),
    };
  },
  submitApi: async (data: FormState): Promise<SaveResult> => {
    const payload = bangunPayload(data);
    return isEditMode.value
      ? formSvc.update(String(route.params.nomor), payload)
      : formSvc.create(payload);
  },
  onSuccess: (response: unknown) => {
    const res = response as SaveResult;
    nomorTerakhir.value = res.nomor ?? "";
    formData.value.header.nomor = res.nomor ?? "";
    showSelesai.value = true;
  },
  onFormReset: () => {
    rolls.value = [];
    scanInput.value = "";
    pilihRoll.value = "";
  },
});

// ── Angka turunan ──
const totalPakai = computed(() =>
  round2(formData.value.rows.reduce((a, r) => a + num(r.pakai), 0)),
);
const totalWaste = computed(() =>
  round2(formData.value.rows.reduce((a, r) => a + num(r.waste), 0)),
);
const pakaiReal = computed(() =>
  round2(formData.value.kumulatif.pakai + totalPakai.value),
);
const wasteReal = computed(() =>
  round2(formData.value.kumulatif.waste + totalWaste.value),
);
// Selisih = Kebutuhan - Pemakaian real (waste ditampilkan terpisah)
const selisih = computed<number | null>(() =>
  formData.value.kebutuhanYard === null
    ? null
    : round2(formData.value.kebutuhanYard - pakaiReal.value),
);

const sisaRoll = (r: RowState): number =>
  round2(r.saldoYard - num(r.pakai) - num(r.waste));

const rollTersisa = computed(() =>
  rolls.value.filter(
    (r) =>
      r.saldo_yard > 0 &&
      !formData.value.rows.some(
        (x) => x.barcode.toUpperCase() === r.barcode.toUpperCase(),
      ),
  ),
);

const fmt = (v: number | null): string =>
  v === null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 2 });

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

// ── SPK ──
const muatSpk = async (nomorInput: string): Promise<boolean> => {
  const nomor = nomorInput.trim();
  if (!nomor) {
    return false;
  }
  try {
    const d = await formSvc.getSpk(nomor);
    const f = formData.value;
    f.header.spk = d.spk.nomor;
    f.header.namaSpk = d.spk.nama ?? "";
    f.header.jumlahOrder = num(d.spk.jumlah);
    f.kebutuhanYard = d.spk.kebutuhan_yard;
    f.kumulatif = {
      pakai: num(d.kumulatif.pakai_yard),
      waste: num(d.kumulatif.waste_yard),
    };
    f.rows = []; // roll milik SPK sebelumnya tidak berlaku
    rolls.value = d.rolls;
    bahanSpk.value = d.bahan;
    tanggalWajibRoll.value = d.tanggal_wajib_roll;
    if (d.rolls.length === 0) {
      toast.warning("SPK ini belum punya roll di Realisasi Permintaan Bahan.");
    }
    return true;
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Gagal memuat data SPK."));
    return false;
  }
};

const openLookupSpk = () => {
  if (!isEditMode.value) {
    showSpkModal.value = true;
  }
};

const onSpkSelected = async (v: { Nomor?: string }) => {
  if (await muatSpk(String(v?.Nomor ?? ""))) {
    await fokusKunci("scan");
  }
};

const onEnterSpk = async (e: KeyboardEvent) => {
  if (isEditMode.value) {
    return;
  }
  const el = e.target as HTMLInputElement;
  if (!el.value.trim()) {
    return;
  }
  if (await muatSpk(el.value)) {
    await fokusKunci("scan");
  } else {
    el.value = formData.value.header.spk;
    el.select();
  }
};

// Keluar dari field tanpa Enter: buang ketikan yang belum divalidasi
const onBlurSpk = (e: FocusEvent) => {
  (e.target as HTMLInputElement).value = formData.value.header.spk;
};

// ── Roll ──
const tambahRoll = async (barcodeInput: string): Promise<boolean> => {
  const kode = barcodeInput.trim().toUpperCase();
  if (!kode) {
    return false;
  }
  if (!formData.value.header.spk) {
    toast.warning("Pilih SPK terlebih dahulu.");
    return false;
  }
  const r = rolls.value.find((x) => x.barcode.toUpperCase() === kode);
  if (!r) {
    toast.warning(`Roll ${kode} tidak ada di Realisasi aktif SPK ini.`);
    return false;
  }
  if (formData.value.rows.some((x) => x.barcode.toUpperCase() === kode)) {
    toast.warning(`Roll ${kode} sudah ada di tabel.`);
    return false;
  }
  if (r.saldo_yard <= 0) {
    toast.warning(`Roll ${kode} sudah tidak punya saldo.`);
    return false;
  }
  formData.value.rows.push({
    barcode: r.barcode,
    bhnKode: r.bhn_kode,
    namaBahan: r.nama_bahan ?? "",
    saldoYard: r.saldo_yard,
    pakai: 0,
    waste: 0,
    ket: "",
  });
  await fokusKunci(`${formData.value.rows.length - 1}_pakai`);
  return true;
};

const onEnterScan = async () => {
  if (await tambahRoll(scanInput.value)) {
    scanInput.value = "";
  } else {
    fieldRefs.value["scan"]?.select();
  }
};

const onPilihRoll = async () => {
  const kode = pilihRoll.value;
  pilihRoll.value = "";
  await tambahRoll(kode);
};

// Sebelum tanggal wajib roll, baris boleh tanpa roll (pilih bahan SPK)
const bolehTanpaRoll = computed(
  () =>
    !tanggalWajibRoll.value ||
    formData.value.header.tanggal < tanggalWajibRoll.value,
);

const tambahTanpaRoll = async () => {
  const kode = pilihBahan.value;
  pilihBahan.value = "";
  if (!kode) {
    return;
  }
  if (!bolehTanpaRoll.value) {
    toast.warning("Pada tanggal ini pemakaian wajib memilih roll.");
    return;
  }
  if (formData.value.rows.some((r) => !r.barcode && r.bhnKode === kode)) {
    toast.warning("Bahan ini sudah ada di tabel (tanpa roll).");
    return;
  }
  const b = bahanSpk.value.find((x) => x.kode === kode);
  formData.value.rows.push({
    barcode: "",
    bhnKode: kode,
    namaBahan: b?.nama ?? "",
    saldoYard: 0,
    pakai: 0,
    waste: 0,
    ket: "",
  });
  await fokusKunci(`${formData.value.rows.length - 1}_pakai`);
};

const removeRow = (idx: number) => {
  formData.value.rows.splice(idx, 1);
};

// Urutan Enter: Pakai → Waste → Keterangan → kembali ke scan
const onEnterPakai = (i: number) => fokusKunci(`${i}_waste`);
const onEnterWaste = (i: number) => fokusKunci(`${i}_ket`);
const onEnterKet = () => fokusKunci("scan");

// ── Validasi sebelum konfirmasi simpan ──
const validateSave = () => {
  const { tanggal, spk } = formData.value.header;
  if (!tanggal) {
    toast.warning("Tanggal tidak boleh kosong.");
    return;
  }
  if (tanggal > todayLocal) {
    toast.warning("Tanggal pemakaian tidak boleh lebih dari hari ini.");
    return;
  }
  if (!spk) {
    toast.warning("SPK belum dipilih.");
    return;
  }
  if (formData.value.rows.length === 0) {
    toast.warning("Pilih minimal satu roll.");
    return;
  }
  for (const [i, r] of formData.value.rows.entries()) {
    const no = i + 1;
    if (!r.barcode && !bolehTanpaRoll.value) {
      toast.warning(`Baris ${no}: pada tanggal ini wajib memilih roll.`);
      return;
    }
    if (num(r.pakai) < 0 || num(r.waste) < 0) {
      toast.warning(`Baris ${no}: nilai tidak boleh negatif.`);
      return;
    }
    if (num(r.pakai) + num(r.waste) <= 0) {
      toast.warning(`Baris ${no}: isi pakai atau waste.`);
      return;
    }
    if (r.barcode && sisaRoll(r) < -TOLERANSI) {
      toast.warning(
        `Baris ${no}: pakai + waste melebihi saldo roll ${r.barcode}.`,
      );
      return;
    }
  }
  showSaveDialog.value = true;
};

// ── Setelah simpan: tutup, atau input baru ──
const resetBaru = () => {
  showSelesai.value = false;
  if (isEditMode.value) {
    router.replace({ name: "SpandukPemakaianBahanCreate" });
    return;
  }
  formData.value = defaultData();
  rolls.value = [];
  scanInput.value = "";
};

const tutupSetelahSimpan = () => {
  showSelesai.value = false;
  goBack();
};

onMounted(() => {
  if (!isEditMode.value) {
    fokusKunci("spk");
  }
});
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah Pemakaian Bahan' : 'Tambah Pemakaian Bahan'"
    menu-id="2001"
    :icon="IconBoxMultiple"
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
      <div class="pmb-left">
        <div class="fr">
          <label class="lbl">Nomor</label>
          <input
            :value="formData.header.nomor"
            readonly
            class="inp ro"
            style="flex: 1"
            placeholder="Otomatis"
          />
        </div>

        <div class="fr">
          <label class="lbl">Tanggal</label>
          <input
            type="date"
            v-model="formData.header.tanggal"
            :max="todayLocal"
            class="idate"
            style="width: 150px"
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">SPK</label>
          <div class="spk-grp">
            <input
              :value="formData.header.spk"
              class="inp"
              :class="{ ro: isEditMode }"
              :readonly="isEditMode"
              placeholder="Ketik nomor + Enter / F1 cari"
              autocomplete="off"
              :ref="(el) => simpanRef(el, 'spk')"
              @keydown.enter.prevent="onEnterSpk"
              @keydown.f1.prevent="openLookupSpk"
              @blur="onBlurSpk"
            />
            <button
              v-if="!isEditMode"
              type="button"
              class="ci-btn"
              title="Cari SPK"
              @click="openLookupSpk"
            >
              <IconSearch :size="11" />
            </button>
          </div>
        </div>

        <div class="fr">
          <label class="lbl">Nama SPK</label>
          <input
            :value="formData.header.namaSpk"
            readonly
            class="inp ro"
            style="flex: 1"
            :title="formData.header.namaSpk"
          />
        </div>

        <div class="fr">
          <label class="lbl">Jml Order</label>
          <input
            :value="formData.header.jumlahOrder"
            readonly
            class="inp ro tr"
            style="width: 90px"
          />
        </div>

        <div class="fr">
          <label class="lbl">Keterangan</label>
          <input
            v-model="formData.header.keterangan"
            class="inp bg-yellow-light"
            style="flex: 1"
            maxlength="255"
          />
        </div>

        <div class="sep" />

        <div class="grp-title">Kebutuhan vs Pemakaian (Yard)</div>
        <div class="tri">
          <div class="tri-col">
            <div class="tri-h">Kebutuhan</div>
            <div class="tri-v">{{ fmt(formData.kebutuhanYard) }}</div>
          </div>
          <div class="tri-col">
            <div class="tri-h">Pemakaian real</div>
            <div
              class="tri-v"
              :class="{
                over:
                  formData.kebutuhanYard !== null &&
                  pakaiReal > formData.kebutuhanYard,
              }"
            >
              {{ fmt(pakaiReal) }}
            </div>
            <small class="tri-s">
              lalu {{ fmt(formData.kumulatif.pakai) }} + ini
              {{ fmt(totalPakai) }}
            </small>
          </div>
          <div class="tri-col">
            <div class="tri-h">Waste</div>
            <div class="tri-v">{{ fmt(wasteReal) }}</div>
            <small class="tri-s">
              lalu {{ fmt(formData.kumulatif.waste) }} + ini
              {{ fmt(totalWaste) }}
            </small>
          </div>
        </div>
        <div class="fr">
          <label class="lbl">Selisih</label>
          <span
            class="fw"
            :class="{ 'txt-over': selisih !== null && selisih < 0 }"
            title="Kebutuhan - Pemakaian real"
          >
            {{ fmt(selisih) }}
          </span>
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="pmb-right">
        <div class="tbl-header">
          <span class="tbl-title">Roll yang dipakai</span>
        </div>

        <div class="scan-bar">
          <label class="lbl">Scan roll</label>
          <input
            v-model="scanInput"
            class="inp"
            style="width: 190px"
            placeholder="Scan / ketik barcode + Enter"
            autocomplete="off"
            :disabled="!formData.header.spk"
            :ref="(el) => simpanRef(el, 'scan')"
            @keydown.enter.prevent="onEnterScan"
          />
          <span class="scan-atau">atau</span>
          <select
            v-model="pilihRoll"
            class="inp"
            style="width: 260px"
            :disabled="!formData.header.spk"
            @change="onPilihRoll"
          >
            <option value="">Pilih dari daftar roll...</option>
            <option
              v-for="r in rollTersisa"
              :key="r.barcode"
              :value="r.barcode"
            >
              {{ r.barcode }} — {{ r.nama_bahan }} (saldo
              {{ fmt(r.saldo_yard) }}
              yd)
            </option>
          </select>

          <template v-if="bolehTanpaRoll">
            <span class="scan-atau">atau tanpa roll</span>
            <select
              v-model="pilihBahan"
              class="inp"
              style="width: 220px"
              :disabled="!formData.header.spk"
              @change="tambahTanpaRoll"
            >
              <option value="">Pilih bahan SPK...</option>
              <option v-for="b in bahanSpk" :key="b.kode" :value="b.kode">
                {{ b.kode }} — {{ b.nama }}
              </option>
            </select>
          </template>
        </div>

        <div class="tbl-wrap" style="flex: 1; min-height: 200px">
          <table class="gt" style="min-width: 960px">
            <thead>
              <tr>
                <th style="width: 32px" class="tc">No</th>
                <th style="width: 150px">Barcode</th>
                <th style="width: 110px">Kode Bahan</th>
                <th style="width: 220px">Nama Bahan</th>
                <th style="width: 90px" class="tr">Saldo (Yd)</th>
                <th style="width: 90px" class="tr bg-yellow">Pakai (Yd)</th>
                <th style="width: 90px" class="tr bg-yellow">Waste (Yd)</th>
                <th style="width: 90px" class="tr">Sisa Roll</th>
                <th style="width: 200px" class="bg-yellow">Keterangan</th>
                <th style="width: 32px" class="tc"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, idx) in formData.rows"
                :key="`${row.barcode}|${row.bhnKode}`"
              >
                <td class="tc gt-lbl">{{ idx + 1 }}</td>
                <td class="gt-lbl">{{ row.barcode || "tanpa roll" }}</td>
                <td class="gt-lbl">{{ row.bhnKode }}</td>
                <td class="gt-lbl" :title="row.namaBahan">
                  {{ row.namaBahan }}
                </td>
                <td class="tr gt-lbl">
                  {{ row.barcode ? fmt(row.saldoYard) : "-" }}
                </td>
                <td class="p0">
                  <input
                    v-model.number="row.pakai"
                    type="number"
                    min="0"
                    step="0.01"
                    class="ci tr bg-yellow-light"
                    :ref="(el) => simpanRef(el, `${idx}_pakai`)"
                    @keydown.enter.prevent="onEnterPakai(idx)"
                    v-select-on-focus
                  />
                </td>
                <td class="p0">
                  <input
                    v-model.number="row.waste"
                    type="number"
                    min="0"
                    step="0.01"
                    class="ci tr bg-yellow-light"
                    :ref="(el) => simpanRef(el, `${idx}_waste`)"
                    @keydown.enter.prevent="onEnterWaste(idx)"
                    v-select-on-focus
                  />
                </td>
                <td
                  class="tr gt-lbl"
                  :class="{
                    'txt-over': row.barcode && sisaRoll(row) < -TOLERANSI,
                  }"
                >
                  {{ row.barcode ? fmt(sisaRoll(row)) : "-" }}
                </td>
                <td class="p0">
                  <input
                    v-model="row.ket"
                    class="ci bg-yellow-light"
                    maxlength="255"
                    :title="row.ket"
                    :ref="(el) => simpanRef(el, `${idx}_ket`)"
                    @keydown.enter.prevent="onEnterKet"
                  />
                </td>
                <td class="tc">
                  <button type="button" class="btn-del" @click="removeRow(idx)">
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="formData.rows.length === 0">
                <td colspan="10" class="kosong">
                  {{
                    formData.header.spk
                      ? "Scan atau pilih roll (atau bahan) untuk mulai mengisi."
                      : "Pilih SPK terlebih dahulu."
                  }}
                </td>
              </tr>
            </tbody>
            <tfoot v-if="formData.rows.length > 0">
              <tr>
                <td colspan="5" class="tr fw">Total</td>
                <td class="tr fw">{{ fmt(totalPakai) }}</td>
                <td class="tr fw">{{ fmt(totalWaste) }}</td>
                <td colspan="3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </template>
  </BaseForm>

  <SpkSearchModal
    v-model="showSpkModal"
    filter-mode="all"
    :divisi="1"
    @selected="onSpkSelected"
  />

  <!-- Setelah simpan: pengganti Save & New / Save & Close -->
  <v-dialog v-model="showSelesai" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconBoxMultiple class="mr-2" :size="20" />
        <span>Simpan Berhasil</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-2">
          Pemakaian Bahan <b>{{ nomorTerakhir }}</b> telah disimpan.
        </div>
        <div class="text-body-2 text-grey-darken-1">
          Mau input Pemakaian Bahan baru?
        </div>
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
.pmb-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  overflow: hidden;
  min-width: 0;
  width: 100%;
}
.pmb-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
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
  min-height: 24px;
  gap: 4px;
  width: 100%;
}
.lbl {
  width: 80px;
  flex-shrink: 0;
  font-weight: 600;
  color: #333;
  font-size: 11px;
  white-space: nowrap;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
  width: 100%;
}
.fw {
  font-weight: 700;
}
.tr {
  text-align: right;
}
.tc {
  text-align: center;
}

.inp {
  height: 24px;
  border: 1px solid #a0a0a0;
  padding: 0 5px;
  font-size: 11px;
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
.inp:disabled {
  background: #dde8f0;
  color: #444;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.inp.bg-yellow-light {
  background: #fffde7;
}
.idate {
  height: 24px;
  border: 1px solid #a0a0a0;
  padding: 0 4px;
  font-size: 11px;
  background: white;
  outline: none;
  box-sizing: border-box;
}
.idate:focus {
  border-color: #1565c0;
}

.spk-grp {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}
.spk-grp .inp {
  flex: 1;
}
.ci-btn {
  width: 24px;
  height: 24px;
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

.grp-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin: 2px 0;
}
.tri {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  width: 100%;
}
.tri-col {
  border: 1px solid #bdbdbd;
  background: #f5f7fa;
  padding: 4px 6px;
  text-align: center;
  min-width: 0;
}
.tri-h {
  font-size: 10px;
  font-weight: 700;
  color: #546e7a;
}
.tri-v {
  font-size: 13px;
  font-weight: 700;
  color: #212121;
}
.tri-v.over,
.txt-over {
  color: #d32f2f;
  font-weight: 700;
}
.tri-s {
  display: block;
  font-size: 9.5px;
  color: #757575;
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
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.scan-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.scan-atau {
  font-size: 10px;
  color: #757575;
}

.tbl-wrap {
  overflow: auto;
  border: 1px solid #bdbdbd;
  background: white;
  border-radius: 0 0 3px 3px;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.gt thead th {
  background: #f0f4f8;
  border: 1px solid #bdbdbd;
  padding: 4px 5px;
  font-size: 10px;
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
  height: 26px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
.gt tbody tr:hover td {
  background: #e3f2fd !important;
}
.gt tfoot td {
  background: #eceff1;
  border: 1px solid #bdbdbd;
  height: 26px;
  padding: 0 6px;
  font-size: 11px;
}
.p0 {
  padding: 0 !important;
}
.gt-lbl {
  background: #f5f5f5 !important;
  color: #555;
  padding: 0 4px;
  font-size: 10px;
}
.kosong {
  padding: 14px 10px !important;
  color: #757575;
  font-style: italic;
  text-align: center;
}

.ci {
  width: 100%;
  height: 25px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 11px;
  padding: 0 5px;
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

.btn-del {
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  padding: 3px 5px;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
}
.btn-del:hover {
  background: #ffebee;
  border-radius: 2px;
}
</style>
