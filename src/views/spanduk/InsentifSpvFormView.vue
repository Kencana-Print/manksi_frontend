<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import {
  IconArrowBackUp,
  IconAward,
  IconLock,
  IconPrinter,
  IconRefresh,
} from "@tabler/icons-vue";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import * as formSvc from "@/services/spanduk/insentifSpvFormService";
import type {
  AksiResult,
  DetailInsentif,
  SpvOpsi,
} from "@/services/spanduk/insentifSpvFormService";
import type { StatusInsentif } from "@/services/spanduk/insentifSpvService";
import { formatTanggal } from "@/utils/dateFormat";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();
const tabsStore = useTabsStore();

// Sama dengan BAGIAN_SUPERADMIN di backend (lhkCommon.js)
const BAGIAN_SUPERADMIN = ["EDP", "DIREKSI", "AUDIT"];
const HARI_MS = 86400000;
const MAKS_HARI_PERIODE = 31;

const isEditMode = computed(() => !!route.params.kode);
const idInsentif = computed(() => Number(route.params.kode) || 0);
const isSuperadmin = computed(() =>
  BAGIAN_SUPERADMIN.includes(
    (authStore.user?.bagian || "").toUpperCase().trim(),
  ),
);

interface FormState {
  header: {
    nomor: string;
    nik: string;
    tglAwal: string;
    tglAkhir: string;
    potKoperasi: string;
    keterangan: string;
  };
}

interface Konfirmasi {
  judul: string;
  isi: string;
  tombol: string;
  jalankan: () => Promise<void>;
}

const defaultData = (): FormState => ({
  header: {
    nomor: "",
    nik: "",
    tglAwal: "",
    tglAkhir: "",
    potKoperasi: "",
    keterangan: "",
  },
});

const angka = (v: string | number): number => {
  const n = Number(String(v).trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const detail = ref<DetailInsentif | null>(null);
const opsiSpv = ref<SpvOpsi[]>([]);
const peringatan = ref<string[]>([]);
const sedangAksi = ref(false);
const konfirmasi = ref<Konfirmasi | null>(null);
const showSelesai = ref(false);
const idBaru = ref(0);
const nomorBaru = ref("");
const tersimpan = ref("");
const sedangPratinjau = ref(false);
const pesanPratinjau = ref("");

const status = computed<StatusInsentif | null>(
  () => detail.value?.Status ?? null,
);
const bolehEdit = computed(() => !isEditMode.value || status.value === "DRAFT");

const bangunPayload = (h: FormState["header"]) => ({
  nik: h.nik,
  tglAwal: h.tglAwal,
  tglAkhir: h.tglAkhir,
  keterangan: h.keterangan.trim(),
  potKoperasi: angka(h.potKoperasi),
});

const jsonHeader = (h: FormState["header"]) => JSON.stringify(bangunPayload(h));

const jumlahHari = (awal: string, akhir: string): number => {
  const [y1, m1, d1] = awal.split("-").map(Number);
  const [y2, m2, d2] = akhir.split("-").map(Number);
  return (
    Math.round(
      (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / HARI_MS,
    ) + 1
  );
};

const muatOpsiSpv = async (tanggal: string, nikTerpilih: string) => {
  if (!tanggal) {
    opsiSpv.value = [];
    return;
  }
  try {
    const daftar = await formSvc.daftarSpv(tanggal);
    // SPV yang sudah tersimpan tetap tampil walau tarif berlaku sudah berganti
    if (nikTerpilih && !daftar.some((s) => s.Nik === nikTerpilih)) {
      daftar.push({
        Nik: nikTerpilih,
        Nama: detail.value?.Nama ?? nikTerpilih,
      });
    }
    opsiSpv.value = daftar;
  } catch (e) {
    opsiSpv.value = [];
    toast.error(formSvc.pesanError(e, "Gagal memuat daftar SPV."));
  }
};

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  canSave,
  executeSave,
  executeCancel,
  executeClose,
  fetchData,
  goBack,
} = useForm({
  menuId: "2004",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await formSvc.getById(idInsentif.value);
    detail.value = d;
    const state: FormState = {
      header: {
        nomor: d.Nomor,
        nik: d.Nik,
        tglAwal: d.TglAwal,
        tglAkhir: d.TglAkhir,
        potKoperasi: d.PotKoperasi > 0 ? String(d.PotKoperasi) : "",
        keterangan: d.Keterangan ?? "",
      },
    };
    tersimpan.value = jsonHeader(state.header);
    await muatOpsiSpv(d.TglAwal, d.Nik);
    return state;
  },
  submitApi: async (data: FormState): Promise<AksiResult> => {
    const payload = bangunPayload(data.header);
    return isEditMode.value
      ? formSvc.update(idInsentif.value, payload)
      : formSvc.create(payload);
  },
  onSuccess: async (response: unknown) => {
    const res = response as AksiResult;
    peringatan.value = res.Peringatan ?? [];
    if (!isEditMode.value) {
      idBaru.value = res.Id;
      nomorBaru.value = res.Nomor;
      formData.value.header.nomor = res.Nomor;
      showSelesai.value = true;
      return;
    }
    toast.success("Insentif SPV berhasil disimpan.");
    await fetchData();
  },
  onFormReset: () => {
    detail.value = null;
    peringatan.value = [];
  },
});

const adaPerubahan = computed(
  () =>
    isEditMode.value && jsonHeader(formData.value.header) !== tersimpan.value,
);

const disabledSave = computed(
  () =>
    !canSave.value ||
    sedangAksi.value ||
    sedangPratinjau.value ||
    (!isEditMode.value && !detail.value) ||
    status.value === "FINAL" ||
    (isEditMode.value && !adaPerubahan.value),
);

// Daftar SPV mengikuti tanggal awal (tarif berlaku pada tanggal itu)
watch(
  () => formData.value.header.tglAwal,
  (tgl) => {
    if (!tgl || isLoading.value) {
      return;
    }
    void muatOpsiSpv(tgl, formData.value.header.nik).then(() => {
      const h = formData.value.header;
      if (!isEditMode.value && !h.nik && opsiSpv.value.length === 1) {
        h.nik = opsiSpv.value[0].Nik;
      }
    });
  },
  { immediate: true },
);

// ── Pratinjau (mode tambah): dihitung otomatis sebelum disimpan ──
let tundaPratinjau: ReturnType<typeof setTimeout> | null = null;
let urutanPratinjau = 0;

const jalankanPratinjau = async () => {
  const urutan = ++urutanPratinjau;
  try {
    const d = await formSvc.pratinjau(bangunPayload(formData.value.header));
    if (urutan !== urutanPratinjau) {
      return;
    }
    pesanPratinjau.value = "";
    detail.value = d;
  } catch (e) {
    if (urutan !== urutanPratinjau) {
      return;
    }
    detail.value = null;
    console.error("Pratinjau insentif SPV gagal:", e);
    pesanPratinjau.value = formSvc.pesanError(e, "Gagal menghitung pratinjau.");
  } finally {
    if (urutan === urutanPratinjau) {
      sedangPratinjau.value = false;
    }
  }
};

watch(
  () => [
    formData.value.header.nik,
    formData.value.header.tglAwal,
    formData.value.header.tglAkhir,
    formData.value.header.potKoperasi,
  ],
  () => {
    if (isEditMode.value) {
      return;
    }
    if (tundaPratinjau) {
      clearTimeout(tundaPratinjau);
      tundaPratinjau = null;
    }
    urutanPratinjau++;
    detail.value = null;
    pesanPratinjau.value = "";
    sedangPratinjau.value = false;

    const h = formData.value.header;
    if (!h.nik || !h.tglAwal || !h.tglAkhir) {
      return;
    }
    if (h.tglAwal > h.tglAkhir) {
      pesanPratinjau.value =
        "Tanggal awal tidak boleh lebih besar dari tanggal akhir.";
      return;
    }
    if (jumlahHari(h.tglAwal, h.tglAkhir) > MAKS_HARI_PERIODE) {
      pesanPratinjau.value = `Periode maksimal ${MAKS_HARI_PERIODE} hari.`;
      return;
    }
    sedangPratinjau.value = true;
    tundaPratinjau = setTimeout(() => {
      tundaPratinjau = null;
      void jalankanPratinjau();
    }, 400);
  },
);

onBeforeUnmount(() => {
  if (tundaPratinjau) {
    clearTimeout(tundaPratinjau);
  }
  urutanPratinjau++;
});

const onTglAwal = () => {
  const h = formData.value.header;
  if (!h.tglAkhir || h.tglAkhir < h.tglAwal) {
    const [y, m, d] = h.tglAwal.split("-").map(Number);
    h.tglAkhir = new Date(Date.UTC(y, m - 1, d + 6)).toISOString().slice(0, 10);
  }
};

// ── Format ──
const fmtRp = (v: number | null | undefined): string =>
  v === null || v === undefined
    ? "-"
    : Math.round(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });

const fmtDes = (v: number | null | undefined, des = 2): string =>
  v === null || v === undefined
    ? "-"
    : v.toLocaleString("id-ID", { maximumFractionDigits: des });

const fmtWaktu = (v: string | null | undefined): string =>
  v ? `${formatTanggal(v.slice(0, 10))} ${v.slice(11, 16)}` : "-";

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const namaHari = (tgl: string): string => {
  const [y, m, d] = tgl.split("-").map(Number);
  return NAMA_HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};

const keteranganHari = (h: DetailInsentif["Hari"][number]): string => {
  if (h.Kurang) return "Tidak masuk (dikurangkan)";
  if (h.Libur) return "Libur";
  return "Hadir";
};

const totalMeterTabel = computed(() =>
  (detail.value?.Hari ?? []).reduce((a, h) => a + h.Meter, 0),
);
const totalBiayaTabel = computed(() =>
  (detail.value?.Hari ?? []).reduce((a, h) => a + h.Biaya, 0),
);

// ── Validasi sebelum konfirmasi simpan ──
const validateSave = () => {
  const h = formData.value.header;
  if (!h.nik) {
    toast.warning("SPV wajib dipilih.");
    return;
  }
  if (!h.tglAwal || !h.tglAkhir) {
    toast.warning("Tanggal awal dan akhir wajib diisi.");
    return;
  }
  if (h.tglAwal > h.tglAkhir) {
    toast.warning("Tanggal awal tidak boleh lebih besar dari tanggal akhir.");
    return;
  }
  if (jumlahHari(h.tglAwal, h.tglAkhir) > MAKS_HARI_PERIODE) {
    toast.warning(`Periode maksimal ${MAKS_HARI_PERIODE} hari.`);
    return;
  }
  if (angka(h.potKoperasi) < 0) {
    toast.warning("Potongan koperasi tidak boleh negatif.");
    return;
  }
  if (!isEditMode.value && !detail.value) {
    toast.warning(
      pesanPratinjau.value || "Belum ada hasil hitung untuk disimpan.",
    );
    return;
  }
  if (isEditMode.value && !adaPerubahan.value) {
    toast.info("Tidak ada perubahan untuk disimpan.");
    return;
  }
  showSaveDialog.value = true;
};

// ── Aksi (hitung ulang, status) ──
const showKonfirmasi = computed({
  get: () => konfirmasi.value !== null,
  set: (v: boolean) => {
    if (!v) {
      konfirmasi.value = null;
    }
  },
});

const eksekusiKonfirmasi = async () => {
  const k = konfirmasi.value;
  if (!k || sedangAksi.value) {
    return;
  }
  sedangAksi.value = true;
  try {
    await k.jalankan();
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Aksi gagal dijalankan."));
  } finally {
    sedangAksi.value = false;
    konfirmasi.value = null;
  }
};

const tanyaHitungUlang = () => {
  konfirmasi.value = {
    judul: "Hitung ulang",
    isi: "Meter dan biaya ditarik ulang dari periode Upah Borongan Cetak P02, kehadiran dicek ulang, dan tarif disegarkan dari master.",
    tombol: "Ya, Hitung Ulang",
    jalankan: async () => {
      const r = await formSvc.hitungUlang(idInsentif.value);
      peringatan.value = r.Peringatan ?? [];
      toast.success("Insentif berhasil dihitung ulang.");
      await fetchData();
    },
  };
};

const tanyaStatus = (
  tujuan: StatusInsentif,
  judul: string,
  isi: string,
  tombol: string,
) => {
  konfirmasi.value = {
    judul,
    isi,
    tombol,
    jalankan: async () => {
      await formSvc.ubahStatus(idInsentif.value, tujuan);
      peringatan.value = [];
      toast.success(`Status insentif menjadi ${tujuan}.`);
      await fetchData();
    },
  };
};

const tanyaFinal = () =>
  tanyaStatus(
    "FINAL",
    "Finalisasi insentif",
    "Hasil dicek ulang terhadap data sumber, lalu dikunci. Insentif FINAL tidak bisa diubah atau dihapus.",
    "Ya, Finalkan",
  );
const tanyaKeDraft = () =>
  tanyaStatus(
    "DRAFT",
    "Kembalikan ke Draft",
    "Kunci dibuka dan insentif bisa diubah atau dihitung ulang. Hanya superadmin yang diizinkan.",
    "Ya, Kembalikan",
  );

const aksiTerkunci = computed(
  () => adaPerubahan.value || sedangAksi.value || isSaving.value,
);

// ── Cetak ──
const cetak = () => {
  const { href } = router.resolve({
    name: "InsentifSpvLaporan",
    params: { kode: String(idInsentif.value) },
  });
  window.open(href, "_blank");
};

// ── Setelah tambah ──
const bukaInsentif = async () => {
  const pathSekarang = route.path;
  showSelesai.value = false;
  await router.push({
    name: "InsentifSpvEdit",
    params: { kode: String(idBaru.value) },
  });
  tabsStore.closeTab(pathSekarang);
};

const tutupSetelahTambah = () => {
  showSelesai.value = false;
  goBack();
};
</script>

<template>
  <BaseForm
    :title="
      isEditMode
        ? `Insentif SPV ${formData.header.nomor}`
        : 'Tambah Insentif SPV'
    "
    menu-id="2004"
    :icon="IconAward"
    :is-loading="isLoading"
    :is-saving="isSaving"
    :disabled-save="disabledSave"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #dialog-warning>
      <div class="warn">
        Insentif dihitung ulang dari Upah Borongan Cetak P02 saat disimpan.
      </div>
    </template>

    <!-- ══ KOLOM KIRI ══ -->
    <template #left-column>
      <div class="is-left">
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
          <label class="lbl">Cabang</label>
          <input value="P02" readonly class="inp ro grow" />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">Tgl. Awal</label>
          <input
            v-model="formData.header.tglAwal"
            type="date"
            :readonly="!bolehEdit"
            class="inp w-130"
            :class="{ ro: !bolehEdit }"
            @change="onTglAwal"
          />
        </div>

        <div class="fr">
          <label class="lbl">Tgl. Akhir</label>
          <input
            v-model="formData.header.tglAkhir"
            type="date"
            :readonly="!bolehEdit"
            class="inp w-130"
            :class="{ ro: !bolehEdit }"
          />
        </div>

        <div class="fr">
          <label class="lbl">SPV</label>
          <select
            v-model="formData.header.nik"
            :disabled="!bolehEdit"
            class="inp grow"
            :class="bolehEdit ? 'bg-yellow-light' : 'ro'"
          >
            <option value="" disabled>Pilih SPV</option>
            <option v-for="s in opsiSpv" :key="s.Nik" :value="s.Nik">
              {{ s.Nama }} ({{ s.Nik }})
            </option>
          </select>
        </div>

        <div class="fr">
          <label class="lbl">Pot. Koperasi</label>
          <input
            v-model="formData.header.potKoperasi"
            :readonly="!bolehEdit"
            inputmode="decimal"
            class="inp w-130 tr"
            :class="bolehEdit ? 'bg-yellow-light' : 'ro'"
            placeholder="0"
          />
        </div>

        <div class="fr">
          <label class="lbl">Keterangan</label>
          <input
            v-model="formData.header.keterangan"
            :readonly="!bolehEdit"
            class="inp grow"
            :class="bolehEdit ? 'bg-yellow-light' : 'ro'"
            maxlength="200"
          />
        </div>

        <div v-if="!isEditMode" class="info">
          Insentif = biaya upah cetak P02 (tanpa hari SPV tidak masuk) x persen
          tarif sesuai output meter, dikalikan pengali SPV, dibulatkan ke atas
          per Rp 100. Hasilnya tampil otomatis sebagai pratinjau; nomor dibuat
          setelah Simpan.
        </div>

        <template v-if="detail">
          <div class="sep" />
          <div class="fr">
            <label class="lbl">Status</label>
            <span class="badge" :class="`st-${detail.Status.toLowerCase()}`">
              {{ detail.Status }}
            </span>
          </div>
          <div class="fr">
            <label class="lbl">Adm Produksi</label>
            <input :value="detail.AdmProduksi" readonly class="inp ro grow" />
          </div>

          <div v-if="detail.PerluHitungUlang" class="warn">
            Data sumber berubah sejak perhitungan terakhir. Hitung ulang sebelum
            Final.
          </div>

          <div class="ringkas">
            <div class="rg">
              <span>Total meter</span><b>{{ fmtDes(detail.TotalMeter) }}</b>
            </div>
            <div class="rg">
              <span>Dikurangi (tidak masuk)</span>
              <b>{{ fmtDes(detail.MeterKurang) }}</b>
            </div>
            <div class="rg">
              <span>Output meter</span><b>{{ fmtDes(detail.OutputMeter) }}</b>
            </div>
            <div class="rg">
              <span>Total biaya cetak</span>
              <b>{{ fmtRp(detail.TotalBiaya) }}</b>
            </div>
            <div class="rg">
              <span>Dikurangi (tidak masuk)</span>
              <b>{{ fmtRp(detail.BiayaKurang) }}</b>
            </div>
            <div class="rg">
              <span>Dasar biaya</span><b>{{ fmtRp(detail.DasarBiaya) }}</b>
            </div>
            <div class="rg">
              <span>% insentif</span><b>{{ fmtDes(detail.Persen, 3) }}</b>
            </div>
            <div class="rg">
              <span>Pengali</span><b>{{ fmtDes(detail.Pengali) }}</b>
            </div>
            <div class="rg">
              <span>Insentif (hitung)</span>
              <b>{{ fmtDes(detail.Insentif, 2) }}</b>
            </div>
            <div class="rg">
              <span>Pembulatan</span><b>{{ fmtRp(detail.Pembulatan) }}</b>
            </div>
            <div class="rg">
              <span>Pot. koperasi</span><b>{{ fmtRp(detail.PotKoperasi) }}</b>
            </div>
            <div class="rg rg-total">
              <span>Terima</span><b>{{ fmtRp(detail.Terima) }}</b>
            </div>
          </div>
        </template>

        <template v-if="isEditMode && detail">
          <div class="sep" />
          <div class="grp-title">Aksi</div>

          <div v-if="adaPerubahan" class="info">
            Ada isian yang belum disimpan. Simpan dulu sebelum menjalankan aksi.
          </div>

          <button
            v-if="detail.Status === 'DRAFT'"
            type="button"
            class="btn-aksi"
            :disabled="aksiTerkunci"
            @click="tanyaHitungUlang"
          >
            <IconRefresh :size="12" />
            <span>Hitung ulang</span>
          </button>

          <button
            v-if="detail.Status === 'DRAFT'"
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="tanyaFinal"
          >
            <IconLock :size="12" />
            <span>Finalisasi</span>
          </button>

          <button
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="cetak"
          >
            <IconPrinter :size="12" />
            <span>Cetak laporan</span>
          </button>

          <button
            v-if="detail.Status === 'FINAL' && isSuperadmin"
            type="button"
            class="btn-aksi btn-peringatan"
            :disabled="aksiTerkunci"
            @click="tanyaKeDraft"
          >
            <IconArrowBackUp :size="12" />
            <span>Kembalikan ke Draft (superadmin)</span>
          </button>
          <div v-if="detail.Status === 'FINAL' && !isSuperadmin" class="info">
            Insentif FINAL terkunci. Membukanya hanya bisa oleh superadmin.
          </div>

          <div class="sep" />
          <div class="grp-title">Riwayat</div>
          <div class="riwayat">
            <div>Dibuat: {{ detail.UserCreate ?? "-" }}</div>
            <div>Dihitung: {{ fmtWaktu(detail.DihitungDate) }}</div>
            <div v-if="detail.FinalDate">
              Final: {{ fmtWaktu(detail.FinalDate) }}
            </div>
          </div>
        </template>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="is-right">
        <v-skeleton-loader v-if="sedangPratinjau" type="table" />
        <div v-else-if="!detail" class="kosong-besar">
          {{
            pesanPratinjau ||
            "Pilih SPV dan isi periode. Meter dan biaya harian ditarik dari Upah Borongan Cetak P02, hari SPV tidak masuk dikurangkan, dan hasilnya dihitung otomatis di sini sebelum disimpan."
          }}
        </div>

        <template v-else>
          <div v-if="peringatan.length > 0 || detail.Peringatan.length > 0">
            <div class="grp-title">
              Peringatan ({{
                (peringatan.length > 0 ? peringatan : detail.Peringatan).length
              }})
            </div>
            <div class="warn-list">
              <div
                v-for="(p, i) in peringatan.length > 0
                  ? peringatan
                  : detail.Peringatan"
                :key="i"
                class="warn-item"
              >
                {{ p }}
              </div>
            </div>
          </div>

          <div class="grp-title">Rincian harian</div>
          <div class="tbl-wrap">
            <table class="gt">
              <thead>
                <tr>
                  <th class="c-tgl">Tanggal</th>
                  <th class="c-hari">Hari</th>
                  <th class="c-ket">Keterangan</th>
                  <th class="c-num">Meter</th>
                  <th class="c-num">Biaya cetak</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="h in detail.Hari"
                  :key="h.Tanggal"
                  :class="{ kurang: h.Kurang, libur: h.Libur && !h.Kurang }"
                >
                  <td>{{ formatTanggal(h.Tanggal) }}</td>
                  <td class="tc">{{ namaHari(h.Tanggal) }}</td>
                  <td>{{ keteranganHari(h) }}</td>
                  <td class="tr">{{ fmtDes(h.Meter) }}</td>
                  <td class="tr">{{ fmtRp(h.Biaya) }}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="3" class="fw">Total</td>
                  <td class="tr fw">{{ fmtDes(totalMeterTabel) }}</td>
                  <td class="tr fw">{{ fmtRp(totalBiayaTabel) }}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div class="grp-title">Tarif berlaku (output meter per periode)</div>
          <div class="tier">
            <span
              v-for="t in detail.Tier"
              :key="t.min"
              class="tier-chip"
              :class="{
                aktif:
                  detail.Persen === t.persen && detail.OutputMeter >= t.min,
              }"
            >
              {{ fmtDes(t.min, 0) }} m = {{ fmtDes(t.persen, 3) }}%
            </span>
          </div>
        </template>

        <v-dialog v-model="showKonfirmasi" max-width="440px" persistent>
          <v-card v-if="konfirmasi" class="rounded-lg">
            <v-card-title class="text-h6 pa-4">{{
              konfirmasi.judul
            }}</v-card-title>
            <v-card-text class="pa-4 pt-0">{{ konfirmasi.isi }}</v-card-text>
            <v-card-actions class="pa-4">
              <v-spacer></v-spacer>
              <v-btn
                variant="text"
                :disabled="sedangAksi"
                @click="showKonfirmasi = false"
                >Batal</v-btn
              >
              <v-btn
                color="primary"
                variant="elevated"
                :loading="sedangAksi"
                :disabled="sedangAksi"
                @click="eksekusiKonfirmasi"
                >{{ konfirmasi.tombol }}</v-btn
              >
            </v-card-actions>
          </v-card>
        </v-dialog>

        <v-dialog v-model="showSelesai" max-width="520px" persistent>
          <v-card class="rounded-lg">
            <v-card-title class="text-h6 pa-4">Insentif dibuat</v-card-title>
            <v-card-text class="pa-4 pt-0">
              <div class="mb-2">
                Nomor <b>{{ nomorBaru }}</b> dibuat dan sudah dihitung.
              </div>
              <div v-if="peringatan.length > 0" class="warn-list">
                <div class="grp-title">
                  Peringatan hitung ({{ peringatan.length }})
                </div>
                <div v-for="(p, i) in peringatan" :key="i" class="warn-item">
                  {{ p }}
                </div>
              </div>
            </v-card-text>
            <v-card-actions class="pa-4">
              <v-spacer></v-spacer>
              <v-btn variant="text" @click="tutupSetelahTambah">Tutup</v-btn>
              <v-btn color="primary" variant="elevated" @click="bukaInsentif"
                >Buka Insentif</v-btn
              >
            </v-card-actions>
          </v-card>
        </v-dialog>
      </div>
    </template>
  </BaseForm>
</template>

<style scoped>
.is-left {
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
.is-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  min-height: 0;
  min-width: 0;
  overflow: auto;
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
  width: 84px;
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
.grow {
  flex: 1;
}
.w-130 {
  width: 130px;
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
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.inp.bg-yellow-light {
  background: #fffde7;
}
.grp-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin: 2px 0;
}
.info {
  border: 1px solid #90caf9;
  background: #e3f2fd;
  color: #0d47a1;
  padding: 4px 6px;
  font-size: 10.5px;
  line-height: 1.45;
}
.warn {
  border: 1px solid #ef9a9a;
  background: #ffebee;
  color: #c62828;
  padding: 4px 6px;
  font-size: 10.5px;
  margin-top: 4px;
}
.warn-list {
  max-height: 200px;
  overflow-y: auto;
  border: 1px solid #ffcc80;
  background: #fff8e1;
  padding: 4px 6px;
}
.warn-item {
  color: #5d4037;
  font-size: 10.5px;
  line-height: 1.45;
  padding: 2px 0;
  border-bottom: 1px dotted #ffe0b2;
}
.warn-item:last-child {
  border-bottom: none;
}
.badge {
  display: inline-block;
  padding: 1px 8px;
  font-size: 10.5px;
  font-weight: 700;
  border-radius: 3px;
  border: 1px solid transparent;
}
.st-draft {
  color: #e65100;
  background: #fff3e0;
  border-color: #ffb74d;
}
.st-final {
  color: #2e7d32;
  background: #e8f5e9;
  border-color: #a5d6a7;
}
.ringkas {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rg {
  display: flex;
  justify-content: space-between;
  padding: 1px 4px;
  border-bottom: 1px dotted #cfd8dc;
}
.rg-total {
  background: #e3f2fd;
  font-size: 12px;
  border-bottom: 1px solid #90caf9;
}
.riwayat {
  font-size: 10.5px;
  color: #546e7a;
  line-height: 1.5;
}
.btn-aksi {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 26px;
  border: 1px solid #1565c0;
  background: white;
  color: #1565c0;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}
.btn-aksi:hover:not(:disabled) {
  background: #e3f2fd;
}
.btn-aksi:disabled {
  border-color: #bdbdbd;
  color: #9e9e9e;
  cursor: default;
}
.btn-utama {
  background: #1565c0;
  color: white;
}
.btn-utama:hover:not(:disabled) {
  background: #0d47a1;
}
.btn-utama:disabled {
  background: #eeeeee;
}
.btn-peringatan {
  border-color: #e65100;
  color: #e65100;
}
.btn-peringatan:hover:not(:disabled) {
  background: #fff3e0;
}
.kosong-besar {
  margin: 40px auto;
  max-width: 420px;
  text-align: center;
  color: #78909c;
  font-size: 12px;
  line-height: 1.5;
}
.tbl-wrap {
  max-height: 55vh;
  overflow: auto;
  border: 1px solid #bdbdbd;
  background: white;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.gt th {
  position: sticky;
  top: 0;
  background: #546e7a;
  color: white;
  font-weight: 700;
  padding: 3px 6px;
  text-align: left;
}
.gt td {
  padding: 2px 6px;
  border-bottom: 1px solid #eee;
}
.gt tfoot td {
  background: #e3f2fd;
  border-top: 1px solid #90caf9;
}
.gt tr.kurang td {
  background: #ffebee;
  color: #c62828;
}
.gt tr.libur td {
  background: #f5f5f5;
  color: #757575;
}
.c-tgl {
  width: 100px;
}
.c-hari {
  width: 50px;
  text-align: center !important;
}
.c-num {
  width: 120px;
  text-align: right !important;
}
.tier {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.tier-chip {
  padding: 1px 6px;
  border: 1px solid #b0bec5;
  background: #f5f7fa;
  color: #546e7a;
  font-size: 10px;
}
.tier-chip.aktif {
  border-color: #1565c0;
  background: #1565c0;
  color: white;
  font-weight: 700;
}
</style>
