<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import {
  IconArrowBackUp,
  IconBan,
  IconCheck,
  IconPrinter,
  IconReportMoney,
  IconSend,
  IconShieldCheck,
  IconX,
} from "@tabler/icons-vue";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { useTabsStore } from "@/stores/tabsStore";
import * as formSvc from "@/services/spanduk/pengajuanGajiBoronganFormService";
import type {
  AksiResult,
  DetailPengajuan,
  PeriodeFinalOpsi,
  PengajuanPayload,
} from "@/services/spanduk/pengajuanGajiBoronganFormService";
import type {
  DivisiPengajuan,
  StatusPengajuan,
} from "@/services/spanduk/pengajuanGajiBoronganService";
import { formatTanggal } from "@/utils/dateFormat";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const tabsStore = useTabsStore();

const isEditMode = computed(() => !!route.params.kode);
const idPengajuan = computed(() => Number(route.params.kode) || 0);

const DAFTAR_DIVISI: { kode: DivisiPengajuan; label: string }[] = [
  { kode: "CETAK", label: "Cetak" },
  { kode: "JAHIT", label: "Jahit" },
  { kode: "LIPAT", label: "Lipat" },
  { kode: "QUIRING", label: "Quiring (Cuiring)" },
];

interface FormState {
  header: {
    nomor: string;
    tanggal: string;
    keterangan: string;
    periode: Record<DivisiPengajuan, string>;
  };
}

interface Konfirmasi {
  judul: string;
  isi: string;
  tombol: string;
  jalankan: () => Promise<void>;
}

interface DialogAlasan {
  judul: string;
  tombol: string;
  jalankan: (alasan: string) => Promise<AksiResult>;
  pesanSukses: string;
}

const hariIni = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const defaultData = (): FormState => ({
  header: {
    nomor: "",
    tanggal: hariIni(),
    keterangan: "",
    periode: { CETAK: "", JAHIT: "", LIPAT: "", QUIRING: "" },
  },
});

const detail = ref<DetailPengajuan | null>(null); // data tersimpan (mode ubah)
const hasil = ref<DetailPengajuan | null>(null); // yang tampil di kolom kanan
const opsiPeriode = ref<PeriodeFinalOpsi[]>([]);
const peringatan = ref<string[]>([]);
const sedangAksi = ref(false);
const konfirmasi = ref<Konfirmasi | null>(null);
const dialogAlasan = ref<DialogAlasan | null>(null);
const teksAlasan = ref("");
const showSelesai = ref(false);
const idBaru = ref(0);
const nomorBaru = ref("");
const tersimpan = ref("");
const tersimpanPeriode = ref("");
const sedangPratinjau = ref(false);
const pesanPratinjau = ref("");

const status = computed<StatusPengajuan | null>(
  () => detail.value?.Status ?? null,
);
const bolehEdit = computed(() => !isEditMode.value || status.value === "DRAFT");

const periodeDipilih = (p: FormState["header"]["periode"]) => {
  const hasilPilih: Partial<Record<DivisiPengajuan, number>> = {};
  for (const d of DAFTAR_DIVISI) {
    const id = Number(p[d.kode]);
    if (id > 0) {
      hasilPilih[d.kode] = id;
    }
  }
  return hasilPilih;
};

const bangunPayload = (h: FormState["header"]): PengajuanPayload => ({
  tanggal: h.tanggal,
  keterangan: h.keterangan.trim(),
  periode: periodeDipilih(h.periode),
});

const jsonHeader = (h: FormState["header"]) => JSON.stringify(bangunPayload(h));
const jsonPeriode = (h: FormState["header"]) =>
  JSON.stringify(periodeDipilih(h.periode));

const jumlahPeriode = (h: FormState["header"]) =>
  Object.keys(periodeDipilih(h.periode)).length;

const muatOpsiPeriode = async () => {
  try {
    opsiPeriode.value = await formSvc.periodeFinal(idPengajuan.value);
  } catch (e) {
    opsiPeriode.value = [];
    toast.error(formSvc.pesanError(e, "Gagal memuat daftar periode FINAL."));
  }
};

const opsiDivisi = (divisi: DivisiPengajuan): PeriodeFinalOpsi[] => {
  const daftar = opsiPeriode.value.filter((o) => o.Divisi === divisi);
  // Periode yang sudah tersimpan tetap tampil walau di luar daftar FINAL terbaru
  const tersimpanBaris = detail.value?.Baris.find((b) => b.Divisi === divisi);
  if (tersimpanBaris && !daftar.some((o) => o.Id === tersimpanBaris.UprId)) {
    daftar.push({
      Id: tersimpanBaris.UprId,
      Nomor: tersimpanBaris.UprNomor,
      Divisi: divisi,
      TglAwal: tersimpanBaris.TglAwal,
      TglAkhir: tersimpanBaris.TglAkhir,
      TerpakaiOleh: null,
    });
  }
  return daftar;
};

const teksPeriode = (o: PeriodeFinalOpsi): string => {
  const dasar = `${o.Nomor} (${formatTanggal(o.TglAwal)} s/d ${formatTanggal(o.TglAkhir)})`;
  return o.TerpakaiOleh ? `${dasar} - dipakai ${o.TerpakaiOleh}` : dasar;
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
  menuId: "2005",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await formSvc.getById(idPengajuan.value);
    detail.value = d;
    hasil.value = d;
    const periode: FormState["header"]["periode"] = {
      CETAK: "",
      JAHIT: "",
      LIPAT: "",
      QUIRING: "",
    };
    for (const b of d.Baris) {
      periode[b.Divisi] = String(b.UprId);
    }
    const state: FormState = {
      header: {
        nomor: d.Nomor,
        tanggal: d.Tanggal,
        keterangan: d.Keterangan ?? "",
        periode,
      },
    };
    tersimpan.value = jsonHeader(state.header);
    tersimpanPeriode.value = jsonPeriode(state.header);
    await muatOpsiPeriode();
    return state;
  },
  submitApi: async (data: FormState): Promise<AksiResult> => {
    const payload = bangunPayload(data.header);
    return isEditMode.value
      ? formSvc.update(idPengajuan.value, payload)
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
    toast.success("Pengajuan berhasil disimpan.");
    await fetchData();
  },
  onFormReset: () => {
    detail.value = null;
    hasil.value = null;
    peringatan.value = [];
  },
});

if (!isEditMode.value) {
  void muatOpsiPeriode();
}

const adaPerubahan = computed(
  () =>
    isEditMode.value && jsonHeader(formData.value.header) !== tersimpan.value,
);

const disabledSave = computed(
  () =>
    !canSave.value ||
    sedangAksi.value ||
    sedangPratinjau.value ||
    !hasil.value ||
    (isEditMode.value && status.value !== "DRAFT") ||
    (isEditMode.value && !adaPerubahan.value),
);

// ── Pratinjau: dihitung otomatis saat periode berubah ──
let tundaPratinjau: ReturnType<typeof setTimeout> | null = null;
let urutanPratinjau = 0;

const jalankanPratinjau = async () => {
  const urutan = ++urutanPratinjau;
  try {
    const payload = bangunPayload(formData.value.header);
    if (isEditMode.value) {
      payload.id = idPengajuan.value;
    }
    const d = await formSvc.pratinjau(payload);
    if (urutan !== urutanPratinjau) {
      return;
    }
    pesanPratinjau.value = "";
    hasil.value = d;
  } catch (e) {
    if (urutan !== urutanPratinjau) {
      return;
    }
    hasil.value = null;
    console.error("Pratinjau pengajuan gaji borongan gagal:", e);
    pesanPratinjau.value = formSvc.pesanError(e, "Gagal menghitung pratinjau.");
  } finally {
    if (urutan === urutanPratinjau) {
      sedangPratinjau.value = false;
    }
  }
};

watch(
  () => jsonPeriode(formData.value.header),
  (json) => {
    if (tundaPratinjau) {
      clearTimeout(tundaPratinjau);
      tundaPratinjau = null;
    }
    urutanPratinjau++;
    pesanPratinjau.value = "";
    sedangPratinjau.value = false;

    if (isEditMode.value) {
      if (isLoading.value || status.value !== "DRAFT") {
        return;
      }
      // Kembali ke pilihan tersimpan: pakai data tersimpan, tanpa hitung ulang
      if (json === tersimpanPeriode.value) {
        hasil.value = detail.value;
        return;
      }
    } else {
      hasil.value = null;
    }

    if (jumlahPeriode(formData.value.header) === 0) {
      hasil.value = null;
      pesanPratinjau.value = "Pilih minimal satu periode Upah Borongan FINAL.";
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

// ── Format ──
const fmtRp = (v: number | null | undefined): string =>
  v === null || v === undefined
    ? "-"
    : Math.round(v).toLocaleString("id-ID", { maximumFractionDigits: 0 });

const fmtWaktu = (v: string | null | undefined): string =>
  v ? `${formatTanggal(v.slice(0, 10))} ${v.slice(11, 16)}` : "-";

const kelasStatus = (s: StatusPengajuan): string => `st-${s.toLowerCase()}`;

const daftarPeringatan = computed<string[]>(() =>
  peringatan.value.length > 0
    ? peringatan.value
    : (hasil.value?.Peringatan ?? []),
);

// ── Validasi sebelum konfirmasi simpan ──
const validateSave = () => {
  const h = formData.value.header;
  if (!h.tanggal) {
    toast.warning("Tanggal surat wajib diisi.");
    return;
  }
  if (jumlahPeriode(h) === 0) {
    toast.warning("Pilih minimal satu periode Upah Borongan FINAL.");
    return;
  }
  if (!hasil.value) {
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

// ── Aksi status ──
const showKonfirmasi = computed({
  get: () => konfirmasi.value !== null,
  set: (v: boolean) => {
    if (!v) {
      konfirmasi.value = null;
    }
  },
});

const showAlasan = computed({
  get: () => dialogAlasan.value !== null,
  set: (v: boolean) => {
    if (!v) {
      dialogAlasan.value = null;
      teksAlasan.value = "";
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

const eksekusiAlasan = async () => {
  const k = dialogAlasan.value;
  const alasan = teksAlasan.value.trim();
  if (!k || sedangAksi.value) {
    return;
  }
  if (!alasan) {
    toast.warning("Alasan wajib diisi.");
    return;
  }
  sedangAksi.value = true;
  try {
    await k.jalankan(alasan);
    peringatan.value = [];
    toast.success(k.pesanSukses);
    dialogAlasan.value = null;
    teksAlasan.value = "";
    await fetchData();
  } catch (e) {
    toast.error(formSvc.pesanError(e, "Aksi gagal dijalankan."));
  } finally {
    sedangAksi.value = false;
  }
};

const tanyaAksi = (
  judul: string,
  isi: string,
  tombol: string,
  panggil: () => Promise<AksiResult>,
  pesanSukses: string,
) => {
  konfirmasi.value = {
    judul,
    isi,
    tombol,
    jalankan: async () => {
      await panggil();
      peringatan.value = [];
      toast.success(pesanSukses);
      await fetchData();
    },
  };
};

const tanyaAjukan = () =>
  tanyaAksi(
    "Ajukan ke Manager Produksi",
    "Angka ditarik ulang dari periode Upah Borongan FINAL lalu dibekukan, dan diperiksa terhadap netto Upah Borongan. Setelah diajukan, pengajuan tidak bisa diubah kecuali ditarik kembali.",
    "Ya, Ajukan",
    () => formSvc.ajukan(idPengajuan.value),
    "Pengajuan dikirim ke Manager Produksi.",
  );

const tanyaTarik = () =>
  tanyaAksi(
    "Tarik kembali",
    "Pengajuan kembali ke DRAFT dan bisa diubah.",
    "Ya, Tarik",
    () => formSvc.tarik(idPengajuan.value),
    "Pengajuan ditarik kembali ke DRAFT.",
  );

const tanyaSetujui = () =>
  tanyaAksi(
    "Setujui (tanda tangan digital)",
    "NIK dan nama Anda (data HRD) dan waktu persetujuan dicatat sebagai tanda tangan digital Manager Produksi pada cetakan.",
    "Ya, Setujui",
    () => formSvc.setujui(idPengajuan.value),
    "Pengajuan disetujui.",
  );

const tanyaKirim = () =>
  tanyaAksi(
    "Tandai dikirim ke Personalia",
    "Status menjadi DIKIRIM. Pastikan cetakan sudah ditandatangani dan diserahkan ke Personalia.",
    "Ya, Tandai Dikirim",
    () => formSvc.kirim(idPengajuan.value),
    "Pengajuan ditandai dikirim.",
  );

const mintaTolak = () => {
  teksAlasan.value = "";
  dialogAlasan.value = {
    judul: "Tolak pengajuan",
    tombol: "Tolak",
    jalankan: (alasan) => formSvc.tolak(idPengajuan.value, alasan),
    pesanSukses: "Pengajuan ditolak dan dikembalikan ke DRAFT.",
  };
};

const mintaBatal = () => {
  teksAlasan.value = "";
  dialogAlasan.value = {
    judul: "Batalkan pengajuan",
    tombol: "Batalkan Pengajuan",
    jalankan: (alasan) => formSvc.batal(idPengajuan.value, alasan),
    pesanSukses: "Pengajuan dibatalkan. Periode Upah Borongan dilepas.",
  };
};

const aksiTerkunci = computed(
  () => adaPerubahan.value || sedangAksi.value || isSaving.value,
);

// ── Cetak ──
const cetak = () => {
  const { href } = router.resolve({
    name: "PengajuanGajiBoronganLaporan",
    params: { kode: String(idPengajuan.value) },
  });
  window.open(href, "_blank");
};

// ── Setelah tambah ──
const bukaPengajuan = async () => {
  const pathSekarang = route.path;
  showSelesai.value = false;
  await router.push({
    name: "PengajuanGajiBoronganEdit",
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
        ? `Pengajuan Gaji Borongan ${formData.header.nomor}`
        : 'Tambah Pengajuan Gaji Borongan'
    "
    menu-id="2005"
    :icon="IconReportMoney"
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
        Angka pengajuan dihitung dari Upah Borongan FINAL saat disimpan, lalu
        dibekukan saat diajukan.
      </div>
    </template>

    <!-- ══ KOLOM KIRI ══ -->
    <template #left-column>
      <div class="pg-left">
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

        <div class="fr">
          <label class="lbl">Tgl. Surat</label>
          <input
            v-model="formData.header.tanggal"
            type="date"
            :readonly="!bolehEdit"
            class="inp w-130"
            :class="{ ro: !bolehEdit }"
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

        <div class="sep" />
        <div class="grp-title">Periode Upah Borongan (FINAL)</div>

        <div v-for="dv in DAFTAR_DIVISI" :key="dv.kode" class="fr">
          <label class="lbl">{{ dv.label }}</label>
          <select
            v-model="formData.header.periode[dv.kode]"
            :disabled="!bolehEdit"
            class="inp grow"
            :class="bolehEdit ? 'bg-yellow-light' : 'ro'"
          >
            <option value="">- tidak dipilih -</option>
            <option
              v-for="o in opsiDivisi(dv.kode)"
              :key="o.Id"
              :value="String(o.Id)"
              :disabled="!!o.TerpakaiOleh"
            >
              {{ teksPeriode(o) }}
            </option>
          </select>
        </div>

        <div v-if="!isEditMode" class="info">
          Pilih satu periode Upah Borongan FINAL untuk tiap bagian. Hasilnya
          tampil otomatis sebagai pratinjau; nomor dibuat setelah Simpan.
          Periode yang sudah dipakai pengajuan lain tidak bisa dipilih.
        </div>

        <template v-if="detail">
          <div class="sep" />
          <div class="fr">
            <label class="lbl">Status</label>
            <span class="badge" :class="kelasStatus(detail.Status)">
              {{ detail.Status }}
            </span>
          </div>
          <div class="fr">
            <label class="lbl">Adm Produksi</label>
            <input :value="detail.AdmProduksi" readonly class="inp ro grow" />
          </div>
          <div v-if="detail.Manager" class="fr">
            <label class="lbl">Manager</label>
            <input :value="detail.Manager" readonly class="inp ro grow" />
          </div>

          <div
            v-if="detail.TolakAlasan && detail.Status === 'DRAFT'"
            class="warn"
          >
            Ditolak Manager: {{ detail.TolakAlasan }}
          </div>
          <div v-if="detail.Status === 'BATAL'" class="warn">
            Dibatalkan: {{ detail.BatalAlasan }}
          </div>
        </template>

        <template v-if="isEditMode && detail && detail.Boleh">
          <div class="sep" />
          <div class="grp-title">Aksi</div>

          <div v-if="adaPerubahan" class="info">
            Ada isian yang belum disimpan. Simpan dulu sebelum menjalankan aksi.
          </div>

          <button
            v-if="detail.Boleh.Ajukan"
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="tanyaAjukan"
          >
            <IconSend :size="13" />
            <span>Ajukan ke Manager</span>
          </button>

          <button
            v-if="detail.Boleh.Setujui"
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="tanyaSetujui"
          >
            <IconShieldCheck :size="13" />
            <span>Setujui (ttd digital)</span>
          </button>

          <button
            v-if="detail.Boleh.Setujui"
            type="button"
            class="btn-aksi btn-peringatan"
            :disabled="aksiTerkunci"
            @click="mintaTolak"
          >
            <IconX :size="13" />
            <span>Tolak</span>
          </button>

          <button
            v-if="detail.Boleh.Tarik"
            type="button"
            class="btn-aksi"
            :disabled="aksiTerkunci"
            @click="tanyaTarik"
          >
            <IconArrowBackUp :size="13" />
            <span>Tarik kembali</span>
          </button>

          <button
            v-if="detail.Boleh.Kirim"
            type="button"
            class="btn-aksi btn-utama"
            :disabled="aksiTerkunci"
            @click="tanyaKirim"
          >
            <IconCheck :size="13" />
            <span>Tandai dikirim ke Personalia</span>
          </button>

          <button
            type="button"
            class="btn-aksi"
            :disabled="aksiTerkunci"
            @click="cetak"
          >
            <IconPrinter :size="13" />
            <span>Cetak pengajuan</span>
          </button>

          <button
            v-if="detail.Boleh.Batal"
            type="button"
            class="btn-aksi btn-peringatan"
            :disabled="aksiTerkunci"
            @click="mintaBatal"
          >
            <IconBan :size="13" />
            <span>Batalkan (superadmin)</span>
          </button>

          <div v-if="detail.Status === 'MENUNGGU'" class="info">
            Menunggu persetujuan Manager Produksi P02. Selama menunggu, isian
            terkunci.
          </div>

          <div class="sep" />
          <div class="grp-title">Riwayat</div>
          <div class="riwayat">
            <div>Diajukan: {{ fmtWaktu(detail.DiajukanDate) }}</div>
            <div v-if="detail.TglSetuju">
              Disetujui: {{ fmtWaktu(detail.TglSetuju) }}
            </div>
            <div v-if="detail.TglKirim">
              Dikirim: {{ fmtWaktu(detail.TglKirim) }}
            </div>
            <div v-if="detail.TglBatal">
              Dibatalkan: {{ fmtWaktu(detail.TglBatal) }}
            </div>
          </div>
        </template>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="pg-right">
        <v-skeleton-loader v-if="sedangPratinjau" type="table" />
        <div v-else-if="!hasil" class="kosong-besar">
          {{
            pesanPratinjau ||
            "Pilih periode Upah Borongan FINAL untuk tiap bagian. Jumlah upah, potongan, dan gaji yang ditransfer dihitung otomatis di sini sebelum disimpan."
          }}
        </div>

        <template v-else>
          <div v-if="daftarPeringatan.length > 0">
            <div class="grp-title">
              Peringatan ({{ daftarPeringatan.length }})
            </div>
            <div class="warn-list">
              <div
                v-for="(p, i) in daftarPeringatan"
                :key="i"
                class="warn-item"
              >
                {{ p }}
              </div>
            </div>
          </div>

          <div class="grp-title">
            Rekap per bagian ({{ formatTanggal(hasil.TglAwal) }} s/d
            {{ formatTanggal(hasil.TglAkhir) }})
          </div>
          <div class="tbl-wrap">
            <table class="gt">
              <thead>
                <tr>
                  <th class="c-bagian">Bagian</th>
                  <th class="c-periode">Periode</th>
                  <th class="c-num">Jumlah Upah</th>
                  <th class="c-num">Lain-lain</th>
                  <th class="c-num">Pot. Kantor</th>
                  <th class="c-num">BPJS</th>
                  <th class="c-num">Diterima</th>
                  <th class="c-num">Pembulatan</th>
                  <th class="c-num">Kas BS</th>
                  <th class="c-num">Ditransfer</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in hasil.Baris" :key="b.Divisi">
                  <td>{{ b.Label }}</td>
                  <td>
                    {{ b.UprNomor }}
                    <div class="sub">
                      {{ formatTanggal(b.TglAwal) }} s/d
                      {{ formatTanggal(b.TglAkhir) }}
                    </div>
                  </td>
                  <td class="tr">{{ fmtRp(b.Jumlah) }}</td>
                  <td class="tr">{{ fmtRp(b.Lain) }}</td>
                  <td class="tr">{{ fmtRp(b.Kantor) }}</td>
                  <td class="tr">{{ fmtRp(b.Bpjs) }}</td>
                  <td class="tr" :class="{ neg: b.Diterima < 0 }">
                    {{ fmtRp(b.Diterima) }}
                  </td>
                  <td class="tr">{{ fmtRp(b.Pembulatan) }}</td>
                  <td class="tr">{{ fmtRp(b.KasBs) }}</td>
                  <td class="tr fw" :class="{ neg: b.Transfer < 0 }">
                    {{ fmtRp(b.Transfer) }}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="2" class="fw">Total</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Jumlah) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Lain) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Kantor) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Bpjs) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Diterima) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Pembulatan) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.KasBs) }}</td>
                  <td class="tr fw">{{ fmtRp(hasil.Total.Transfer) }}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div class="cat">
            Diterima = Jumlah - Lain-lain - Pot. Kantor - BPJS. Pembulatan (ke
            atas per Rp 100) hanya informasi; Ditransfer = Diterima - Kas BS,
            tanpa pembulatan.
          </div>
        </template>

        <v-dialog v-model="showKonfirmasi" max-width="460px" persistent>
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

        <v-dialog v-model="showAlasan" max-width="460px" persistent>
          <v-card v-if="dialogAlasan" class="rounded-lg">
            <v-card-title class="text-h6 pa-4">{{
              dialogAlasan.judul
            }}</v-card-title>
            <v-card-text class="pa-4 pt-0">
              <v-textarea
                v-model="teksAlasan"
                label="Alasan (wajib)"
                rows="3"
                auto-grow
                variant="outlined"
                density="compact"
                hide-details
                maxlength="250"
                :disabled="sedangAksi"
              />
            </v-card-text>
            <v-card-actions class="pa-4">
              <v-spacer></v-spacer>
              <v-btn
                variant="text"
                :disabled="sedangAksi"
                @click="showAlasan = false"
                >Batal</v-btn
              >
              <v-btn
                color="error"
                variant="elevated"
                :loading="sedangAksi"
                :disabled="sedangAksi || !teksAlasan.trim()"
                @click="eksekusiAlasan"
                >{{ dialogAlasan.tombol }}</v-btn
              >
            </v-card-actions>
          </v-card>
        </v-dialog>

        <v-dialog v-model="showSelesai" max-width="520px" persistent>
          <v-card class="rounded-lg">
            <v-card-title class="text-h6 pa-4">Pengajuan dibuat</v-card-title>
            <v-card-text class="pa-4 pt-0">
              <div class="mb-2">
                Nomor <b>{{ nomorBaru }}</b> dibuat sebagai DRAFT. Buka
                pengajuan untuk mengajukannya ke Manager Produksi.
              </div>
              <div v-if="peringatan.length > 0" class="warn-list">
                <div class="grp-title">
                  Peringatan ({{ peringatan.length }})
                </div>
                <div v-for="(p, i) in peringatan" :key="i" class="warn-item">
                  {{ p }}
                </div>
              </div>
            </v-card-text>
            <v-card-actions class="pa-4">
              <v-spacer></v-spacer>
              <v-btn variant="text" @click="tutupSetelahTambah">Tutup</v-btn>
              <v-btn color="primary" variant="elevated" @click="bukaPengajuan"
                >Buka Pengajuan</v-btn
              >
            </v-card-actions>
          </v-card>
        </v-dialog>
      </div>
    </template>
  </BaseForm>
</template>

<style scoped>
.pg-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  font-size: 12px;
  box-sizing: border-box;
  overflow: hidden;
  min-width: 0;
  width: 100%;
}
.pg-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Plus Jakarta Sans", system-ui, sans-serif;
  font-size: 12px;
  box-sizing: border-box;
  min-height: 0;
  min-width: 0;
  overflow: auto;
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
  width: 84px;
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
.fw {
  font-weight: 700;
}
.tr {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.neg {
  color: #c62828;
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
.grp-title {
  font-size: 11px;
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
  font-size: 11px;
  line-height: 1.45;
}
.warn {
  border: 1px solid #ef9a9a;
  background: #ffebee;
  color: #c62828;
  padding: 4px 6px;
  font-size: 11px;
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
  font-size: 11px;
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
  font-size: 11px;
  font-weight: 700;
  border-radius: 3px;
  border: 1px solid transparent;
}
.st-draft {
  color: #616161;
  background: #f5f5f5;
  border-color: #bdbdbd;
}
.st-menunggu {
  color: #e65100;
  background: #fff3e0;
  border-color: #ffb74d;
}
.st-disetujui {
  color: #1565c0;
  background: #e3f2fd;
  border-color: #90caf9;
}
.st-dikirim {
  color: #2e7d32;
  background: #e8f5e9;
  border-color: #a5d6a7;
}
.st-batal {
  color: #c62828;
  background: #ffebee;
  border-color: #ef9a9a;
}
.riwayat {
  font-size: 11px;
  color: #546e7a;
  line-height: 1.5;
}
.btn-aksi {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  border: 1px solid #1565c0;
  background: white;
  color: #1565c0;
  font-size: 12px;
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
  overflow: auto;
  border: 1px solid #bdbdbd;
  background: white;
}
.gt {
  width: 100%;
  min-width: 900px;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11px;
}
.gt th {
  background: #546e7a;
  color: white;
  font-weight: 700;
  padding: 4px 6px;
  text-align: left;
}
.gt td {
  padding: 3px 6px;
  border-bottom: 1px solid #eee;
}
.gt tfoot td {
  background: #e3f2fd;
  border-top: 1px solid #90caf9;
}
.sub {
  font-size: 10px;
  color: #78909c;
}
.c-bagian {
  width: 90px;
}
.c-periode {
  width: 170px;
}
.c-num {
  text-align: right !important;
}
.cat {
  font-size: 11px;
  color: #78909c;
  line-height: 1.45;
}
</style>
