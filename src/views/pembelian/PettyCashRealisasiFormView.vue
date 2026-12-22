<script setup lang="ts">
import { computed } from "vue";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { IconCashBanknote } from "@tabler/icons-vue";
import {
  pettyCashService,
  type SumberDana,
  type BankSumber,
  type RealisasiPettyCashResult,
} from "@/services/pembelian/pettyCashService";

interface PcRealisasiForm {
  pum_nomor: string;
  pum_tanggal: string;
  pum_keterangan: string;
  pum_user_create: string;
  nominal: number;
  nominal_kas: number;
  nominal_atm: number;
  rek_atm: string;
  rek_atm_nama: string;
  saldo_atm: number;
  mandiri: boolean;
  boleh_realisasi: boolean;
  validasi_ok: boolean;
  laci_kode: string;
  laci_nama: string;
  saldo_laci: number;
  batas: number;
  sumber_options: SumberDana[];
  bank_options: BankSumber[];
  aksi: "REALISASI" | "TOLAK";
  alasan: string;
  sumber: string;
  atm_via: "KAS" | "BANK" | "";
  bank_atm: string;
  tanggal: string;
}

const toast = useToast();
const pad = (n: number) => String(n).padStart(2, "0");
const now = new Date();
// Tanggal lokal (toISOString memakai UTC dan salah hari pada 00:00–06:59 WIB)
const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

const initialData: PcRealisasiForm = {
  pum_nomor: "",
  pum_tanggal: "",
  pum_keterangan: "",
  pum_user_create: "",
  nominal: 0,
  nominal_kas: 0,
  nominal_atm: 0,
  rek_atm: "",
  rek_atm_nama: "",
  saldo_atm: 0,
  mandiri: false,
  boleh_realisasi: false,
  validasi_ok: false,
  laci_kode: "",
  laci_nama: "",
  saldo_laci: 0,
  batas: 0,
  sumber_options: [],
  bank_options: [],
  aksi: "REALISASI",
  alasan: "",
  sumber: "",
  atm_via: "",
  bank_atm: "",
  tanggal: todayStr,
};

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  goBack,
  executeSave,
  executeCancel,
  executeClose,
  params,
} = useForm<PcRealisasiForm>({
  menuId: "973",
  initialData,
  fetchApi: async () => {
    const res = await pettyCashService.getRealisasiDetail(params.nomor);
    const d = res.data;
    return {
      pum_nomor: d.pum_nomor,
      pum_tanggal: d.pum_tanggal,
      pum_keterangan: d.pum_keterangan || "",
      pum_user_create: d.pum_user_create,
      nominal: d.nominal,
      nominal_kas: d.nominal_kas,
      nominal_atm: d.nominal_atm,
      rek_atm: d.rek_atm,
      rek_atm_nama: d.rek_atm_nama,
      saldo_atm: d.saldo_atm,
      mandiri: d.mandiri,
      boleh_realisasi: d.boleh_realisasi,
      validasi_ok: d.validasi_ok,
      laci_kode: d.laci_kode,
      laci_nama: d.laci_nama,
      saldo_laci: d.saldo_laci,
      batas: d.batas,
      sumber_options: d.sumber_options,
      bank_options: d.bank_options || [],
      aksi: "REALISASI",
      alasan: "",
      sumber: d.sumber_default,
      atm_via: "",
      bank_atm: "",
      tanggal: todayStr,
    };
  },
  submitApi: (data) =>
    pettyCashService.saveRealisasi(data.pum_nomor, {
      aksi: data.aksi,
      sumber: data.sumber,
      bank_atm: data.atm_via === "BANK" ? data.bank_atm : "",
      atm_via: data.atm_via,
      tanggal: data.tanggal,
      alasan: data.alasan,
    }),
  onSuccess: (response: unknown) => {
    const hasil = response as RealisasiPettyCashResult;
    if (hasil?.status === "DITOLAK") {
      toast.success("Petty Cash ditolak.");
    } else {
      const nomorJurnal = [hasil?.transferJurNo, hasil?.transferJurNoAtm]
        .filter(Boolean)
        .join(", ");
      toast.success(
        `Petty Cash direalisasi. No. Jurnal: ${nomorJurnal || "-"}`,
      );
    }
    goBack();
  },
});

const numFmt = (v: number | null | undefined) =>
  v != null ? Number(v).toLocaleString("id-ID") : "0";

const sumberItems = computed(() =>
  formData.value.sumber_options.map((o) => ({
    title: `${o.kode} — ${o.nama}`,
    value: o.kode,
  })),
);
const saldoSetelah = computed(
  () => formData.value.saldo_laci + formData.value.nominal_kas,
);
const saldoAtmSetelah = computed(
  () => formData.value.saldo_atm + formData.value.nominal_atm,
);
// Batas realisasi mandiri hanya berlaku untuk bagian Kas (ATM tidak masuk laci)
const melebihiBatas = computed(
  () =>
    formData.value.mandiri &&
    formData.value.nominal_kas > 0 &&
    saldoSetelah.value > formData.value.batas,
);
const viaBank = computed(
  () => formData.value.nominal_atm > 0 && formData.value.atm_via === "BANK",
);
// Laci Finance dipakai untuk Kas, dan untuk ATM bila tidak lewat bank
const atmViaKas = computed(
  () => formData.value.nominal_atm > 0 && formData.value.atm_via === "KAS",
);
const perluLaci = computed(
  () => formData.value.nominal_kas > 0 || atmViaKas.value,
);
const nominalDariLaci = computed(
  () =>
    formData.value.nominal_kas +
    (atmViaKas.value ? formData.value.nominal_atm : 0),
);
const bankItems = computed(() =>
  formData.value.bank_options.map((o) => ({
    title: `${o.kode} — ${o.nama} · saldo ${numFmt(o.saldo)}`,
    value: o.kode,
  })),
);
const bankTerpilih = computed(() =>
  formData.value.bank_options.find((o) => o.kode === formData.value.bank_atm),
);
// Sementara: saldo bank boleh minus untuk bagian ATM (samakan dengan backend)
const BOLEH_SALDO_BANK_MINUS = true;
const saldoBankKurang = computed(
  () =>
    viaBank.value &&
    !!bankTerpilih.value &&
    bankTerpilih.value.saldo < formData.value.nominal_atm,
);

const onValidateSave = () => {
  const f = formData.value;
  if (!f.boleh_realisasi) {
    toast.error("Anda tidak berwenang memproses Petty Cash milik user lain.");
    return;
  }
  if (f.aksi === "TOLAK") {
    if (f.alasan.trim().length < 3) {
      toast.error("Alasan penolakan wajib diisi (min. 3 karakter).");
      return;
    }
  } else {
    if (f.nominal_atm > 0 && !f.atm_via) {
      toast.error("Pilih sumber bagian ATM: Kas (laci Finance) atau Bank.");
      return;
    }
    if (perluLaci.value && !f.sumber) {
      toast.error("Pilih account sumber dana.");
      return;
    }
    if (viaBank.value && !f.bank_atm) {
      toast.error("Pilih bank sumber untuk bagian ATM.");
      return;
    }
    if (saldoBankKurang.value && !BOLEH_SALDO_BANK_MINUS) {
      toast.error("Saldo bank yang dipilih tidak cukup untuk bagian ATM.");
      return;
    }
    if (!f.mandiri && !f.validasi_ok) {
      toast.error("Petty Cash ini belum divalidasi.");
      return;
    }
    if (melebihiBatas.value) {
      toast.error(
        "Melebihi batas saldo laci untuk realisasi mandiri. Minta user Finance merealisasi setelah validasi.",
      );
      return;
    }
  }
  showSaveDialog.value = true;
};
</script>

<template>
  <BaseForm
    title="Realisasi Petty Cash"
    menu-id="973"
    :icon="IconCashBanknote"
    :is-loading="isLoading"
    :is-saving="isSaving"
    :item-name="formData.pum_nomor"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="onValidateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #left-column>
      <div class="desktop-form-section">
        <div class="section-label">Info Pengajuan</div>
        <div class="info-row">
          <span>No. Petty Cash</span
          ><b class="mono">{{ formData.pum_nomor }}</b>
        </div>
        <div class="info-row">
          <span>Tanggal</span><b>{{ formData.pum_tanggal }}</b>
        </div>
        <div class="info-row">
          <span>Diajukan Oleh</span><b>{{ formData.pum_user_create }}</b>
        </div>
        <div class="info-row">
          <span>Total Nominal</span
          ><b class="text-success">{{ numFmt(formData.nominal) }}</b>
        </div>
        <div class="info-row">
          <span>Nominal Kas</span><b>{{ numFmt(formData.nominal_kas) }}</b>
        </div>
        <div class="info-row">
          <span>Nominal ATM</span
          ><b
            >{{ numFmt(formData.nominal_atm) }}
            <template v-if="formData.rek_atm"
              >· {{ formData.rek_atm_nama || formData.rek_atm }}</template
            ></b
          >
        </div>
        <div class="info-row">
          <span>Keterangan</span><b>{{ formData.pum_keterangan || "-" }}</b>
        </div>
      </div>
    </template>

    <template #right-column>
      <div class="desktop-form-section">
        <div v-if="!formData.boleh_realisasi" class="warn-box mb-3">
          Petty Cash ini milik user lain. Hanya Finance/EDP/Audit yang dapat
          memprosesnya.
        </div>

        <div class="section-label">Keputusan</div>
        <v-radio-group
          v-model="formData.aksi"
          inline
          hide-details
          density="compact"
          class="mb-3"
        >
          <v-radio label="Realisasi" value="REALISASI" />
          <v-radio label="Tolak" value="TOLAK" />
        </v-radio-group>

        <template v-if="formData.aksi === 'REALISASI'">
          <template v-if="formData.nominal_atm > 0">
            <div class="sub-label">
              Bagian ATM direalisasi lewat: (wajib dipilih)
            </div>
            <v-radio-group
              v-model="formData.atm_via"
              inline
              hide-details
              density="compact"
              class="mb-2"
            >
              <v-radio label="Kas (laci Finance)" value="KAS" />
              <v-radio label="Bank" value="BANK" />
            </v-radio-group>
            <v-select
              v-if="viaBank"
              v-model="formData.bank_atm"
              :items="bankItems"
              item-title="title"
              item-value="value"
              label="Bank sumber (untuk ATM)"
              variant="outlined"
              density="compact"
              class="mb-3"
              hide-details
            />
          </template>
          <v-select
            v-if="perluLaci"
            v-model="formData.sumber"
            :items="sumberItems"
            item-title="title"
            item-value="value"
            label="Account sumber dana (Kas Finance)"
            variant="outlined"
            density="compact"
            class="mb-3"
            hide-details
          />
          <v-text-field
            v-model="formData.tanggal"
            type="date"
            label="Tanggal"
            variant="outlined"
            density="compact"
            class="mb-3"
            hide-details
          />
          <div v-if="formData.nominal_kas > 0" class="laci-info mb-2">
            Laci tujuan (Kas):
            <b>{{ formData.laci_kode }} — {{ formData.laci_nama }}</b
            ><br />
            Saldo laci: <b>{{ numFmt(formData.saldo_laci) }}</b> → setelah
            realisasi: <b>{{ numFmt(saldoSetelah) }}</b>
          </div>
          <div v-if="formData.nominal_atm > 0" class="laci-info mb-2">
            Akun ATM:
            <b>{{ formData.rek_atm }} — {{ formData.rek_atm_nama }}</b
            ><br />
            Saldo ATM: <b>{{ numFmt(formData.saldo_atm) }}</b> → setelah
            realisasi: <b>{{ numFmt(saldoAtmSetelah) }}</b>
          </div>
          <div class="laci-info mb-2">
            <template v-if="perluLaci"
              >Account sumber dana menanggung
              <b>{{ numFmt(nominalDariLaci) }}</b
              >.
            </template>
            <template v-if="viaBank"
              >Bank sumber menanggung ATM
              <b>{{ numFmt(formData.nominal_atm) }}</b
              ><template v-if="bankTerpilih">
                (saldo {{ numFmt(bankTerpilih.saldo) }} → setelah
                {{
                  numFmt(bankTerpilih.saldo - formData.nominal_atm)
                }})</template
              >.
            </template>
            Jurnal: Kas lewat BKK/BKM, ATM lewat BBK/BBM.
            <template v-if="viaBank"
              >Nomor Petty Cash ini nanti dipanggil di Pengajuan Transfer
              sebagai bukti transfer; saldo tidak berpindah lagi di
              sana.</template
            >
          </div>
          <div v-if="saldoBankKurang" class="warn-box mb-2">
            Saldo bank tidak cukup untuk bagian ATM.
            <template v-if="BOLEH_SALDO_BANK_MINUS"
              >Realisasi tetap diproses dan saldo bank akan minus.</template
            >
          </div>
          <div v-if="formData.mandiri" class="laci-info mb-2">
            Realisasi mandiri: tanpa validasi dan tanpa konfirmasi terima. Saldo
            laci setelah realisasi maksimal
            {{ numFmt(formData.batas) }}.
          </div>
          <div v-else class="laci-info mb-2">
            Validasi:
            <b :class="formData.validasi_ok ? 'text-success' : 'text-error'">{{
              formData.validasi_ok ? "Sudah divalidasi" : "Belum divalidasi"
            }}</b
            >.
            <template v-if="formData.nominal_kas > 0"
              >Pemilik laci perlu mengonfirmasi penerimaan setelah
              transfer.</template
            >
          </div>
          <div v-if="melebihiBatas" class="warn-box">
            Saldo laci setelah realisasi melebihi batas
            {{ numFmt(formData.batas) }}. Realisasi mandiri tidak diizinkan.
          </div>
        </template>

        <v-textarea
          v-else
          v-model="formData.alasan"
          label="Alasan penolakan (wajib)"
          variant="outlined"
          density="compact"
          rows="3"
          hide-details
        />
      </div>
    </template>
  </BaseForm>
</template>

<style scoped>
.section-label {
  font-size: 11px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin-bottom: 10px;
}
.info-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  border-bottom: 1px dashed #e0e0e0;
  font-size: 11px;
}
.mono {
  font-family: monospace;
  font-weight: 600;
}
.sub-label {
  font-size: 11px;
  font-weight: 600;
  color: #455a64;
  margin-bottom: 2px;
}
.laci-info {
  font-size: 11px;
  line-height: 1.6;
  color: #546e7a;
  background: #eceff1;
  border-radius: 4px;
  padding: 6px 8px;
}
.warn-box {
  font-size: 11px;
  background: #fff3e0;
  border: 1px solid #ffcc80;
  border-radius: 4px;
  padding: 8px 10px;
  color: #e65100;
}
</style>
