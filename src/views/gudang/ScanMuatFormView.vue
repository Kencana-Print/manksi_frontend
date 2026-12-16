<script setup lang="ts">
import { ref, computed, nextTick, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useToast } from "vue-toastification";
import { isAxiosError } from "axios";
import { useAuthStore } from "@/stores/authStore";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import {
  approvalSjService,
  type ScanMuatResult,
  type ScanKoliResult,
} from "@/services/penjualan/approvalSjService";
import { formatTanggal } from "@/utils/dateFormat";
import { IconScan } from "@tabler/icons-vue";

const MENU_ID = "574";

const route = useRoute();
const toast = useToast();
const authStore = useAuthStore();

const pesanError = (e: unknown) =>
  isAxiosError(e)
    ? (e.response?.data?.message ?? e.message)
    : e instanceof Error
      ? e.message
      : "Terjadi kesalahan.";

const defaultData: ScanMuatResult = {
  nomor: "",
  tanggal: "",
  approve: 0,
  divisi: "",
  kodeCustomer: "",
  customer: "",
  alamat: "",
  kota: "",
  keterangan: null,
  spk: [],
  baris: [],
  scan: [],
};

// Scan, lepas, approve, dan pending langsung ke server (bukan lewat tombol Simpan)
const {
  isLoading,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  originalData,
  isDirty,
  goBack,
} = useForm<ScanMuatResult>({
  menuId: MENU_ID,
  initialData: JSON.parse(JSON.stringify(defaultData)),
  fetchApi: async () => {
    const res = await approvalSjService.muatScanMuat(
      String(route.params.nomor ?? ""),
    );
    return res.data.data as ScanMuatResult;
  },
  submitApi: async () => undefined,
});

// ── Hak akses (menu 574) ──
const bisaScan = computed(() => authStore.can(MENU_ID, "save"));
const bisaApprove = computed(() => authStore.can(MENU_ID, "insert"));
const bisaPending = computed(() => authStore.can(MENU_ID, "edit"));

// ── Data turunan ──
const d = computed(() => formData.value);
const siap = computed(() => !!d.value.nomor);
const belumApprove = computed(() => Number(d.value.approve) === 0);
const sudahApprove = computed(() => Number(d.value.approve) === 1);

const totalSj = computed(() =>
  d.value.spk.reduce((s, x) => s + Number(x.koliSj), 0),
);
const totalScan = computed(() =>
  d.value.spk.reduce((s, x) => s + Number(x.koliScan), 0),
);
const lengkap = computed(
  () =>
    d.value.spk.length > 0 &&
    d.value.spk.every((x) => Number(x.koliScan) === Number(x.koliSj)),
);
const bisaApproveSekarang = computed(
  () => belumApprove.value && lengkap.value && bisaApprove.value,
);

const statusLabel = computed(() => {
  const a = Number(d.value.approve);
  return a === 0 ? "Belum Muat" : a === 1 ? "Sudah Muat" : "Batal";
});

// ── Muat ulang tanpa overlay (supaya input scan tidak ikut hilang) ──
const sedangMemuat = ref(false);
const muatUlang = async () => {
  if (!d.value.nomor) return;
  sedangMemuat.value = true;
  try {
    const res = await approvalSjService.muatScanMuat(d.value.nomor);
    formData.value = res.data.data as ScanMuatResult;
    originalData.value = JSON.parse(JSON.stringify(formData.value));
    isDirty.value = false;
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangMemuat.value = false;
  }
};

// ── Scan ──
const scanInput = ref("");
const scanRef = ref<HTMLInputElement | null>(null);
const pesanScan = ref<{ ok: boolean; teks: string } | null>(null);
const fokusScan = () => nextTick(() => scanRef.value?.focus());

// Bunyi: scanner gudang biasanya tidak dilihat terus, jadi penolakan dibuat terdengar
const bunyi = (ok: boolean) => {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    osc.frequency.value = ok ? 880 : 220;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.08 : 0.35));
    osc.onended = () => ctx.close();
  } catch {
    /* bunyi opsional */
  }
};

// Antrean: scanner bisa mengirim beberapa koli berurutan cepat
let antrean: Promise<void> = Promise.resolve();

const kerjakanScan = async (id: string) => {
  try {
    const res = await approvalSjService.scanKoli(d.value.nomor, id);
    const r = res.data.data as ScanKoliResult & {
      koli?: { koliId: string; spk: string; urut: number };
    };
    if (r.ok) {
      pesanScan.value = {
        ok: true,
        teks: r.koli
          ? `${r.koli.koliId} — ${r.koli.spk} koli ke-${r.koli.urut}`
          : `${id} diterima.`,
      };
      bunyi(true);
      await muatUlang();
    } else {
      pesanScan.value = { ok: false, teks: r.pesan ?? "Koli ditolak." };
      bunyi(false);
    }
  } catch (e) {
    pesanScan.value = { ok: false, teks: pesanError(e) };
    bunyi(false);
  }
  fokusScan();
};

const prosesScan = () => {
  const id = scanInput.value.trim();
  scanInput.value = "";
  if (!id || !siap.value || !belumApprove.value || !bisaScan.value) return;
  antrean = antrean.then(() => kerjakanScan(id));
};

const lepas = async (koliId: string) => {
  try {
    await approvalSjService.lepasKoli(d.value.nomor, koliId);
    pesanScan.value = { ok: true, teks: `${koliId} dilepas dari SJ.` };
    await muatUlang();
  } catch (e) {
    toast.error(pesanError(e));
  }
  fokusScan();
};

// ── Approve / Pending ──
const dialogAksi = ref<"" | "approve" | "pending">("");
const sedangProses = ref(false);

const eksekusiAksi = async () => {
  const aksi = dialogAksi.value;
  if (!aksi || sedangProses.value) return;
  sedangProses.value = true;
  try {
    if (aksi === "approve") {
      await approvalSjService.approveScanMuat(d.value.nomor);
      toast.success(
        `SJ ${d.value.nomor} di-approve. Stok Gudang FG berkurang.`,
      );
    } else {
      await approvalSjService.pendingScanMuat(d.value.nomor);
      toast.success(
        `SJ ${d.value.nomor} dikembalikan ke Pending, scan dikosongkan.`,
      );
    }
    dialogAksi.value = "";
    pesanScan.value = null;
    await muatUlang();
    fokusScan();
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangProses.value = false;
  }
};

// ── Revisi SJ (sesuaikan SJ dengan hasil scan) ──
interface BarisRevisi {
  spk: string;
  ukuran: string;
  pcsLama: number;
  pcs: number | null;
  adaScan: boolean;
}
const dialogRevisi = ref(false);
const revisiAlasan = ref("");
const revisiBaris = ref<BarisRevisi[]>([]);
const sedangRevisi = ref(false);

const bisaRevisi = computed(
  () => belumApprove.value && bisaApprove.value && totalScan.value > 0,
);

const bukaRevisi = () => {
  const scanPerSpk = new Map(
    d.value.spk.map((s) => [s.spk.toUpperCase(), Number(s.koliScan)]),
  );
  revisiBaris.value = d.value.baris.map((b) => {
    const ada = (scanPerSpk.get(b.spk.toUpperCase()) ?? 0) > 0;
    return {
      spk: b.spk,
      ukuran: b.ukuran,
      pcsLama: Number(b.pcs),
      pcs: ada ? Number(b.pcs) : 0,
      adaScan: ada,
    };
  });
  revisiAlasan.value = "";
  dialogRevisi.value = true;
};

const revisiError = computed(() => {
  if (revisiAlasan.value.trim().length < 5) return "Alasan minimal 5 karakter.";
  for (const b of revisiBaris.value) {
    if (!b.adaScan) continue;
    if (b.pcs === null || Number.isNaN(Number(b.pcs)))
      return `Pcs ${b.spk} ${b.ukuran} belum diisi.`;
    if (Number(b.pcs) < 0) return `Pcs ${b.spk} ${b.ukuran} tidak boleh minus.`;
    if (Number(b.pcs) > b.pcsLama)
      return `Pcs ${b.spk} ${b.ukuran} melebihi pcs SJ.`;
  }
  const berubah = revisiBaris.value.some(
    (b) => !b.adaScan || Number(b.pcs) !== b.pcsLama,
  );
  const koliBerubah = totalScan.value !== totalSj.value;
  if (!berubah && !koliBerubah) return "Tidak ada perubahan dari SJ.";
  return "";
});

const simpanRevisi = async () => {
  if (revisiError.value || sedangRevisi.value) return;
  sedangRevisi.value = true;
  try {
    await approvalSjService.revisiScanMuat({
      sjNomor: d.value.nomor,
      alasan: revisiAlasan.value.trim(),
      detail: revisiBaris.value.map((b) => ({
        spk: b.spk,
        ukuran: b.ukuran,
        jumlah: b.adaScan ? Number(b.pcs) : 0,
      })),
    });
    toast.success(`SJ ${d.value.nomor} direvisi sesuai hasil scan.`);
    dialogRevisi.value = false;
    pesanScan.value = null;
    await muatUlang();
    fokusScan();
  } catch (e) {
    toast.error(pesanError(e));
  } finally {
    sedangRevisi.value = false;
  }
};

const tglOnly = (v: string | null | undefined) =>
  v ? formatTanggal(String(v).slice(0, 10)) : "-";

onMounted(fokusScan);
</script>

<template>
  <BaseForm
    :title="`Scan Muat${d.nomor ? ' - ' + d.nomor : ''}`"
    :menu-id="MENU_ID"
    :icon="IconScan"
    :is-loading="isLoading"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
  >
    <template #header-actions>
      <v-btn
        v-if="belumApprove"
        size="small"
        color="primary"
        variant="outlined"
        class="mr-2"
        :disabled="!bisaRevisi"
        @click="bukaRevisi"
      >
        Revisi SJ
      </v-btn>
      <v-btn
        v-if="belumApprove"
        size="small"
        color="success"
        class="mr-2"
        :disabled="!bisaApproveSekarang"
        @click="dialogAksi = 'approve'"
      >
        Approve Muat
      </v-btn>
      <v-btn
        v-if="sudahApprove"
        size="small"
        color="warning"
        variant="outlined"
        class="mr-2"
        :disabled="!bisaPending"
        @click="dialogAksi = 'pending'"
      >
        Kembalikan ke Pending
      </v-btn>
      <v-btn size="small" variant="tonal" color="error" @click="goBack">
        Tutup
      </v-btn>
    </template>

    <!-- ── KIRI: info SJ + scan ── -->
    <template #left-column>
      <div class="desktop-form-section">
        <div class="sm-field">
          <label>Customer</label>
          <div class="sm-besar">{{ d.customer || "-" }}</div>
        </div>
        <div class="sm-field">
          <label>Kota</label>
          <div class="sm-besar">{{ d.kota || "-" }}</div>
        </div>
        <div class="sm-field">
          <label>Alamat</label>
          <div class="sm-besar sm-alamat">{{ d.alamat || "-" }}</div>
        </div>
        <div class="sm-field">
          <label>Tanggal SJ / Divisi</label>
          <div class="sm-val">
            {{ tglOnly(d.tanggal) }} — {{ d.divisi || "-" }}
          </div>
        </div>
        <div class="sm-field">
          <label>Status</label>
          <div class="sm-val">
            <span class="sm-badge" :class="belumApprove ? 'proses' : 'ok'">{{
              statusLabel
            }}</span>
          </div>
        </div>
        <div v-if="d.keterangan" class="sm-field">
          <label>Keterangan</label>
          <div class="sm-val">{{ d.keterangan }}</div>
        </div>
      </div>

      <div class="desktop-form-section">
        <div class="sm-title">
          Scan Koli
          <span class="sm-progres" :class="{ penuh: lengkap }"
            >{{ totalScan }} / {{ totalSj }}</span
          >
        </div>
        <input
          ref="scanRef"
          v-model="scanInput"
          class="sm-input scan"
          placeholder="Scan QR koli lalu Enter..."
          autocomplete="off"
          :disabled="!belumApprove || !bisaScan"
          @keydown.enter.prevent="prosesScan"
          @blur="belumApprove && bisaScan && fokusScan()"
        />
        <div
          v-if="pesanScan"
          class="sm-pesan"
          :class="pesanScan.ok ? 'ok' : 'err'"
        >
          {{ pesanScan.teks }}
        </div>
        <div v-else-if="!belumApprove" class="sm-muted mt-2">
          SJ sudah di-approve. Scan dikunci; gunakan "Kembalikan ke Pending"
          bila perlu mengulang.
        </div>
      </div>
    </template>

    <!-- ── KANAN: progres per SPK + koli ter-scan ── -->
    <template #right-column>
      <div v-if="!siap" class="sm-state">
        {{ sedangMemuat ? "Memuat..." : "Data SJ tidak ditemukan." }}
      </div>
      <template v-else>
        <div class="desktop-form-section">
          <div class="sm-title">Progres per SPK</div>
          <table class="sm-table">
            <thead>
              <tr>
                <th>SPK</th>
                <th>NAMA</th>
                <th class="tr">PCS</th>
                <th class="tr">KOLI SJ</th>
                <th class="tr">KOLI SCAN</th>
                <th style="width: 90px">STATUS</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in d.spk" :key="s.spk">
                <td>{{ s.spk }}</td>
                <td>{{ s.nama }}</td>
                <td class="tr">{{ Number(s.pcs).toLocaleString("id-ID") }}</td>
                <td class="tr">{{ s.koliSj }}</td>
                <td class="tr">{{ s.koliScan }}</td>
                <td>
                  <span
                    :class="
                      Number(s.koliScan) === Number(s.koliSj)
                        ? 'st-ok'
                        : Number(s.koliScan) > Number(s.koliSj)
                          ? 'st-lebih'
                          : 'st-kurang'
                    "
                    >{{
                      Number(s.koliScan) === Number(s.koliSj)
                        ? "Lengkap"
                        : Number(s.koliScan) > Number(s.koliSj)
                          ? "Lebih"
                          : `Kurang ${Number(s.koliSj) - Number(s.koliScan)}`
                    }}</span
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="desktop-form-section">
          <div class="sm-title">Koli Ter-scan ({{ d.scan.length }})</div>
          <table class="sm-table">
            <thead>
              <tr>
                <th style="width: 120px">ID KOLI</th>
                <th>SPK</th>
                <th class="tr" style="width: 70px">KE</th>
                <th style="width: 120px">USER</th>
                <th style="width: 140px">WAKTU</th>
                <th style="width: 50px"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="k in d.scan" :key="k.KoliId">
                <td>{{ k.KoliId }}</td>
                <td>{{ k.Spk }}</td>
                <td class="tr">{{ k.Urut }} / {{ k.Total }}</td>
                <td>{{ k.User ?? "" }}</td>
                <td>{{ k.Waktu ?? "" }}</td>
                <td style="text-align: center">
                  <button
                    v-if="belumApprove && bisaScan"
                    type="button"
                    class="sm-link"
                    title="Lepas koli dari SJ ini"
                    @click="lepas(k.KoliId)"
                  >
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="!d.scan.length">
                <td colspan="6" class="sm-state">
                  Belum ada koli yang di-scan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </BaseForm>

  <v-dialog
    :model-value="dialogAksi !== ''"
    max-width="420px"
    @update:model-value="dialogAksi = ''"
  >
    <v-card class="rounded-lg pa-4 sm-dialog">
      <div class="sm-title">
        {{
          dialogAksi === "approve"
            ? `Approve muat ${d.nomor}?`
            : `Kembalikan ${d.nomor} ke Pending?`
        }}
      </div>
      <div class="sm-muted mb-2">
        {{
          dialogAksi === "approve"
            ? `${totalScan} koli akan ditandai DIMUAT dan stok Gudang FG berkurang sesuai SJ.`
            : "Stok dikembalikan, semua scan SJ ini dikosongkan, dan koli kembali bisa di-scan ulang."
        }}
      </div>
      <div class="d-flex justify-end ga-2 mt-3">
        <v-btn size="small" variant="text" @click="dialogAksi = ''"
          >Batal</v-btn
        >
        <v-btn
          size="small"
          :color="dialogAksi === 'approve' ? 'success' : 'warning'"
          variant="elevated"
          :loading="sedangProses"
          @click="eksekusiAksi"
        >
          Ya, Lanjutkan
        </v-btn>
      </div>
    </v-card>
  </v-dialog>

  <v-dialog v-model="dialogRevisi" max-width="640px" persistent>
    <v-card class="rounded-lg pa-4 sm-dialog">
      <div class="sm-title">Revisi SJ {{ d.nomor }} sesuai hasil scan</div>
      <div class="sm-muted mb-2">
        Koli tiap SPK otomatis mengikuti hasil scan. Isi pcs akhir per size
        (tidak boleh lebih dari pcs SJ). SPK tanpa koli ter-scan dikeluarkan
        dari SJ.
      </div>
      <table class="sm-table">
        <thead>
          <tr>
            <th>SPK</th>
            <th>SIZE</th>
            <th class="tr">PCS SJ</th>
            <th class="tr" style="width: 110px">PCS BARU</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(b, i) in revisiBaris" :key="i">
            <td>{{ b.spk }}</td>
            <td>{{ b.ukuran }}</td>
            <td class="tr">{{ b.pcsLama.toLocaleString("id-ID") }}</td>
            <td class="tr">
              <input
                v-if="b.adaScan"
                v-model.number="b.pcs"
                type="number"
                min="0"
                :max="b.pcsLama"
                class="sm-input tr"
              />
              <span v-else class="sm-muted">Keluar dari SJ</span>
            </td>
          </tr>
        </tbody>
      </table>
      <label class="sm-lbl mt-3">Alasan revisi (wajib)</label>
      <input
        v-model="revisiAlasan"
        class="sm-input"
        maxlength="200"
        placeholder="Mis. koli rusak / barang tidak lengkap saat muat"
        autocomplete="off"
      />
      <div v-if="revisiError" class="sm-pesan err mt-2">{{ revisiError }}</div>
      <div class="d-flex justify-end ga-2 mt-3">
        <v-btn size="small" variant="text" @click="dialogRevisi = false"
          >Batal</v-btn
        >
        <v-btn
          size="small"
          color="primary"
          variant="elevated"
          :loading="sedangRevisi"
          :disabled="!!revisiError"
          @click="simpanRevisi"
        >
          Simpan Revisi
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.sm-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}
.sm-field label {
  font-size: 10px;
  color: #757575;
}
.sm-val {
  min-height: 22px;
  display: flex;
  align-items: center;
  gap: 6px;
}
/* Nama customer / kota / alamat dibuat besar supaya terbaca dari jauh (PRD 8.5) */
.sm-besar {
  font-size: 16px;
  font-weight: 700;
  text-transform: uppercase;
  line-height: 1.25;
}
.sm-alamat {
  font-size: 14px;
}
.sm-title {
  font-weight: 700;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.sm-progres {
  font-size: 14px;
  color: #ef6c00;
}
.sm-progres.penuh {
  color: #2e7d32;
}
.sm-muted {
  color: #757575;
  font-size: 10px;
}
.sm-input {
  height: 26px;
  width: 100%;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 6px;
  outline: none;
  background: #fff;
}
.sm-input.scan {
  height: 34px;
  border: 2px solid #1976d2;
  font-size: 13px;
}
.sm-input:disabled {
  background: #f5f5f5;
  border-color: #bdbdbd;
}
.sm-pesan {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 3px;
  font-size: 13px;
  font-weight: 700;
}
.sm-pesan.ok {
  background: #e8f5e9;
  color: #2e7d32;
}
.sm-pesan.err {
  background: #ffebee;
  color: #c62828;
}
.sm-badge {
  padding: 1px 8px;
  border-radius: 10px;
  font-weight: 700;
}
.sm-badge.ok {
  background: #e8f5e9;
  color: #2e7d32;
}
.sm-badge.proses {
  background: #fff3e0;
  color: #e65100;
}
.sm-link {
  color: #c62828;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}
.sm-table {
  width: 100%;
  border-collapse: collapse;
}
.sm-table th {
  text-align: left;
  color: #616161;
  background: #fafafa;
  border-bottom: 1px solid #e0e0e0;
  padding: 4px 6px;
  white-space: nowrap;
}
.sm-table td {
  border-bottom: 1px solid #f0f0f0;
  padding: 3px 6px;
}
.tr {
  text-align: right !important;
}
.st-ok {
  color: #2e7d32;
  font-weight: 700;
}
.st-kurang {
  color: #e65100;
  font-weight: 700;
}
.st-lebih {
  color: #c62828;
  font-weight: 700;
}
.sm-state {
  padding: 16px;
  text-align: center;
  color: #757575;
}
.sm-dialog {
  font-size: 11px;
}
.sm-lbl {
  font-size: 10px;
  color: #757575;
  display: block;
}
</style>
