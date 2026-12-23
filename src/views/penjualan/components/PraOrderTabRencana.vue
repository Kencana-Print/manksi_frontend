<script setup lang="ts">
import { ref, watch, computed, onMounted } from "vue";
import api from "@/services/api";
import { praOrderService } from "@/services/penjualan/praOrderService";
import {
  WORKSHOP_DEFAULT,
  DIVISI_BER_WORKSHOP,
} from "@/services/penjualan/praOrderService";
import { useToast } from "vue-toastification";
import CustomerSearchModal from "@/components/lookups/CustomerSearchModal.vue";
import SalesSearchModal from "@/components/lookups/SalesSearchModal.vue";
import JenisOrderSearchModal from "@/components/lookups/JenisOrderSearchModal.vue";
import KapasitasAlert from "@/components/ppic/KapasitasAlert.vue";
import { useKapasitasTanggal } from "@/composables/useKapasitasTanggal";
import { penjadwalanPpicService } from "@/services/ppic/penjadwalanPpicService";
import {
  IconLock,
  IconSearch,
  IconPhotoOff,
  IconDiscountCheck,
  IconClock,
  IconX,
  IconTrash,
  IconPlus,
} from "@tabler/icons-vue";

const props = defineProps<{ formData: any; isEdit: boolean }>();
const toast = useToast();
const emit = defineEmits<{ (e: "file-selected", file: File | null): void }>();

const showCustModal = ref(false);
const showSalesModal = ref(false);
const showJoModal = ref(false);
const isOpeningModal = ref(false);
const fileRef = ref<HTMLInputElement | null>(null);

const divisiOptions = ref<any[]>([]);
const bahanMaster = ref<any[]>([]);
interface BahanSpandukItem {
  Kode: string;
  Nama: string;
  Satuan: string;
  Konstruksi?: string | null;
  Panjang?: number | string | null;
  Lebar?: number | string | null;
}
const bahanSpandukMaster = ref<BahanSpandukItem[]>([]);
type FinishingSpanduk = { Kode: string; Nama: string };
const finishingSpandukMaster = ref<FinishingSpanduk[]>([]);

// Finishing Spanduk boleh lebih dari satu; disimpan sebagai teks "A, B"
const pecahFinishing = (v: unknown): string[] =>
  String(v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const finishingTerpilih = computed<string[]>({
  get: () => pecahFinishing(props.formData.Finishing),
  set: (v) => {
    // urutan mengikuti master, bukan urutan klik
    props.formData.Finishing = finishingSpandukMaster.value
      .map((f) => f.Nama)
      .filter((n) => v.includes(n))
      .join(", ");
  },
});

// Data lama Spanduk berisi teks bebas yang tidak ada di daftar
const finishingLama = computed(() => {
  if (!isDivisiSpanduk.value || !finishingSpandukMaster.value.length) return "";
  return finishingTerpilih.value
    .filter((n) => !finishingSpandukMaster.value.some((f) => f.Nama === n))
    .join(", ");
});

// Peringatan lunak (tidak memblokir): finishing lebih banyak dari jumlah motif
const finishingMelebihiMotif = computed(() => {
  const motif = Number(props.formData.JmlDesain) || 0;
  return (
    isDivisiSpanduk.value && motif > 0 && finishingTerpilih.value.length > motif
  );
});
const selectedBahanToAdd = ref("");
const previewFile = ref<{ name: string; url: string } | null>(null);
const showPreviewDialog = ref(false);
const previewUrl = ref("");

const loadDivisi = async () => {
  try {
    const res = await api.get("/penjualan/pra-order/divisi");
    // ⬅ DIUBAH: buang kode "6" (FIT U) — "0" (ALL) memang tidak pernah
    // muncul di endpoint ini (beda dari browse yang nambah "0-ALL" secara
    // manual), jadi cukup filter kode 6 saja di sini.
    divisiOptions.value = res.data.data
      .filter((d: any) => String(d.Kode) !== "6")
      .map((d: any) => ({
        value: String(d.Kode),
        title: `${d.Kode} - ${d.Nama}`,
      }));
  } catch {
    console.error("Gagal load divisi");
  }
};

const workshopOptions = ref<{ value: string; title: string }[]>([]);

const loadWorkshop = async () => {
  try {
    const res = await penjadwalanPpicService.getCabang();
    workshopOptions.value = (res.data.data ?? []).map(
      (c: { Kode: string; Nama: string }) => ({
        value: c.Kode,
        title: `${c.Kode} - ${c.Nama}`,
      }),
    );
  } catch {
    console.error("Gagal load workshop");
  }
};

// ⬅ BARU: Bahan Alternatif cuma relevan untuk Divisi Garmen (kode "4")
const isDivisiGarmen = computed(() => String(props.formData.Divisi) === "4");

const isDivisiSpanduk = computed(() => String(props.formData.Divisi) === "1");

const tampilWorkshop = computed(() =>
  DIVISI_BER_WORKSHOP.includes(String(props.formData.Divisi)),
);

// Judul memuat kode: master Spanduk punya nama kembar dengan kode berbeda
const detailBahan = (b: BahanSpandukItem) => {
  const p = Number(b.Panjang) || 0;
  const l = Number(b.Lebar) || 0;
  return [b.Konstruksi, p > 0 && l > 0 ? `${p} x ${l}` : ""]
    .filter(Boolean)
    .join(", ");
};

const bahanSpandukOptions = computed(() => {
  const opts = bahanSpandukMaster.value.map((b) => {
    const d = detailBahan(b);
    return {
      value: b.Kode,
      title: `${b.Kode} - ${b.Nama}${d ? ` [${d}]` : ""}${b.Satuan ? ` (${b.Satuan})` : ""}`,
    };
  });
  // Pra Order lama dengan bahan yang kini nonaktif tetap terbaca namanya
  const kode = props.formData.BrgKode;
  if (kode && !opts.some((o) => o.value === kode)) {
    opts.unshift({
      value: kode,
      title: `${kode} - ${props.formData.BahanSpandukNama || "(nonaktif)"}`,
    });
  }
  return opts;
});

const kebutuhanBahan = computed(() => {
  const p = Number(props.formData.Panjang) || 0;
  const q = Number(props.formData.QtyRencana) || 0;
  return Math.round(p * q * 1000) / 1000;
});

const kebutuhanBahanText = computed(() =>
  kebutuhanBahan.value > 0
    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(
        kebutuhanBahan.value,
      )
    : "—",
);

const satuanBahanTerpilih = computed(
  () =>
    bahanSpandukMaster.value.find((b) => b.Kode === props.formData.BrgKode)
      ?.Satuan || "",
);

const statusBahanLabel = (s: string) => (s ? s : "MENUNGGU KONFIRMASI");

// ⬅ BARU: kalau user ganti Divisi keluar dari Garmen, kosongkan Bahan
// supaya data bahan yang sudah dipilih tidak nyangkut kepakai/kesave
// buat divisi yang bahan alternatifnya nggak relevan.
watch(
  () => props.formData.Divisi,
  (newVal, oldVal) => {
    // Workshop: Spanduk -> P02, MMT -> P05 (bawaan, boleh diganti); Garmen
    // dipilih manual; divisi lain tidak dipakai. Di form baru, bawaan divisi
    // lama ikut diganti; pilihan yang sudah diubah user dipertahankan.
    {
      const baru = String(newVal ?? "");
      const lama = String(oldVal ?? "");
      if (!DIVISI_BER_WORKSHOP.includes(baru)) {
        props.formData.Workshop = "";
      } else {
        const ws = props.formData.Workshop;
        const bawaanLama = WORKSHOP_DEFAULT[lama] ?? "";
        if (!ws || (!props.formData.Nomor && ws === bawaanLama)) {
          props.formData.Workshop = WORKSHOP_DEFAULT[baru] ?? "";
        }
      }
    }
    if (String(newVal) !== "4" && props.formData.Bahan?.length) {
      props.formData.Bahan = [];
    }
    // Daftar jenis order bergantung divisi: kosongkan saat divisi diganti di
    // form baru (Nomor masih kosong). Saat load data edit jangan dikosongkan.
    if (oldVal && !props.formData.Nomor) {
      props.formData.JoKode = "";
      props.formData.JenisOrder = "";
    }
    if (String(newVal) !== "1") {
      props.formData.BrgKode = null;
      props.formData.Panjang = 0;
      props.formData.Lebar = 0;
      props.formData.JmlDesain = null;
    } else {
      // Spanduk tidak memakai rincian ukuran per size
      for (const u of props.formData.Ukuran ?? []) u.Qty = 0;
    }
  },
);

// Kosong = null (bukan 0); dikosongkan lagi di backend untuk non-Spanduk
const onJmlDesain = (e: Event) => {
  const v = (e.target as HTMLInputElement).value.trim();
  props.formData.JmlDesain = v === "" ? null : Math.trunc(Number(v));
};

const loadInitGrids = async () => {
  try {
    const res = await praOrderService.getInitGrids();
    bahanMaster.value = res.data.data.bahan || [];
    finishingSpandukMaster.value = res.data.data.finishingSpanduk || [];
    bahanSpandukMaster.value = res.data.data.bahanSpanduk || [];
  } catch {
    console.error("Gagal load master bahan");
  }
};

onMounted(() => {
  loadDivisi();
  loadWorkshop();
  loadInitGrids();
});

// ── Customer / Sales lookup (identik pola Minta Harga) ──
const onCustKodeEnter = async () => {
  if (isOpeningModal.value) return;
  const kode = props.formData.CustKode?.trim();
  if (!kode) {
    props.formData.CustNama = "";
    return;
  }
  try {
    const res = await api.get("/lookups/customer", {
      params: { q: kode, limit: 1 },
    });
    const items = res.data.data.items || res.data.data || [];
    const exact = items.find(
      (c: any) =>
        (c.cus_kode || c.Kode || "").toUpperCase() === kode.toUpperCase(),
    );
    if (exact) {
      props.formData.CustKode = exact.cus_kode || exact.Kode;
      props.formData.CustNama = exact.cus_nama || exact.Nama;
    } else {
      toast.error("Kode customer tidak ditemukan.");
      props.formData.CustKode = "";
      props.formData.CustNama = "";
    }
  } catch {
    toast.error("Gagal memvalidasi kode customer.");
  }
};

const handleCustSelected = (item: any) => {
  props.formData.CustKode = item.cus_kode || item.Kode || item.kode;
  props.formData.CustNama = item.cus_nama || item.Nama || item.nama;
};

const onSalesKodeEnter = async () => {
  if (isOpeningModal.value) return;
  const kode = props.formData.SalesKode?.trim();
  if (!kode) {
    props.formData.SalesNama = "";
    return;
  }
  try {
    const res = await api.get("/lookups/sales", {
      params: { q: kode, limit: 1 },
    });
    const items = res.data.data.items || res.data.data || [];
    const exact = items.find(
      (s: any) =>
        (s.sal_kode || s.Kode || "").toUpperCase() === kode.toUpperCase(),
    );
    if (exact) {
      props.formData.SalesKode = exact.sal_kode || exact.Kode;
      props.formData.SalesNama = exact.sal_nama || exact.Nama;
    } else {
      toast.error("Kode sales tidak ditemukan.");
      props.formData.SalesKode = "";
      props.formData.SalesNama = "";
    }
  } catch {
    toast.error("Gagal memvalidasi kode sales.");
  }
};

const handleSalesSelected = (item: any) => {
  props.formData.SalesKode = item.sal_kode || item.Kode || item.kode;
  props.formData.SalesNama = item.sal_nama || item.Nama || item.nama;
};

const setJo = (v: any) => {
  props.formData.JoKode = v.Kode || v.jo_kode || "";
  props.formData.JenisOrder = v.Nama || v.jo_nama || "";
};

const { alert: kapasitasAlert } = useKapasitasTanggal(() => ({
  aktif: props.formData.Status !== "CLOSE" && !!props.formData.Workshop,
  divisi: String(props.formData.Divisi ?? ""),
  tanggal: props.formData.TglKirim || "",
  qty: Number(props.formData.QtyRencana) || 0,
  joKode: props.formData.JoKode || "",
  proNomor: props.formData.Nomor || "",
  cab: props.formData.Workshop || "",
}));

// ── Bahan alternatif (chip list) ──
// Ganti computed title supaya bisa dicari lewat kode ATAU nama
const bahanOptions = computed(() =>
  bahanMaster.value.map((b: any) => ({
    value: b.Kode,
    title: b.Nama,
    raw: b,
  })),
);

// dipanggil otomatis begitu user pilih dari prediksi (v-model:model-value)
const onBahanPicked = (kode: string | null) => {
  if (!kode) return;
  const exists = props.formData.Bahan.some((b: any) => b.Kode === kode);
  if (exists) {
    toast.warning("Bahan ini sudah ditambahkan.");
    selectedBahanToAdd.value = "";
    return;
  }
  const master = bahanMaster.value.find((b: any) => b.Kode === kode);
  props.formData.Bahan.push({
    Kode: kode,
    Nama: master?.Nama || kode,
    StatusReady: "",
  });
  // reset field supaya siap ketik bahan berikutnya
  selectedBahanToAdd.value = "";
};

const removeBahan = (idx: number) => {
  props.formData.Bahan.splice(idx, 1);
};

const readyBadgeClass = (status: string) => {
  if (status === "READY") return "ready-yes";
  if (status === "TIDAK READY") return "ready-no";
  return "ready-pending";
};

// ── Gambar upload (multi) ──
// ── Gambar desain (satu saja) ──
const onFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast.error("File harus berupa gambar.");
    return;
  }
  if (file.size > 2_000_000) {
    toast.error("Ukuran gambar tidak boleh > 2 Mb.");
    return;
  }
  if (previewFile.value) URL.revokeObjectURL(previewFile.value.url);
  previewFile.value = { name: file.name, url: URL.createObjectURL(file) };
  emit("file-selected", file);
};

const batalPilih = () => {
  if (previewFile.value) URL.revokeObjectURL(previewFile.value.url);
  previewFile.value = null;
  emit("file-selected", null);
};

const getBaseUrl = () => api.defaults.baseURL?.replace(/\/api\/?$/, "") || "";
const gambarUrl = (path: string) => {
  if (!path) return "";
  return `${getBaseUrl()}${path}`;
};

// Yang tampil: gambar baru yang dipilih, kalau tidak ada gambar yang sudah tersimpan
const gambarTampil = computed(
  () =>
    previewFile.value?.url ||
    (props.formData.Gambar?.[0]
      ? gambarUrl(props.formData.Gambar[0].Path)
      : ""),
);

const openPreview = (url: string) => {
  previewUrl.value = url;
  showPreviewDialog.value = true;
};
</script>

<template>
  <div class="tp-wrapper">
    <div v-if="formData.isTutupBuku" class="tp-alert-wrap">
      <div class="tp-alert warning">
        <IconLock :size="13" class="mr-1" />
        Periode ini sudah ditutup. Anda tidak dapat mengubah data ini.
      </div>
    </div>

    <div
      class="tp-inner"
      :style="formData.isTutupBuku ? 'pointer-events:none;opacity:0.8' : ''"
    >
      <div class="tp-left">
        <div class="tp-section">
          <div class="tp-row">
            <label class="tp-lbl">Divisi</label>
            <v-select
              v-model="formData.Divisi"
              :items="divisiOptions"
              variant="outlined"
              density="compact"
              :readonly="isEdit"
              hide-details
              class="f-inp"
              style="max-width: 170px"
            />
            <label class="tp-lbl" style="width: 80px; margin-left: 20px"
              >Status</label
            >
            <span
              class="status-chip"
              :class="formData.Status === 'CLOSE' ? 'st-close' : 'st-open'"
            >
              {{ formData.Status }}
            </span>
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Nomor</label>
            <v-text-field
              v-model="formData.Nomor"
              variant="outlined"
              density="compact"
              readonly
              bg-color="grey-lighten-4"
              hide-details
              class="f-inp"
              style="max-width: 180px"
            >
              <template #append-inner>
                <span v-if="!isEdit" class="hint-new"
                  >Baru= Nomor Otomatis</span
                >
              </template>
            </v-text-field>
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Tanggal</label>
            <input
              type="date"
              v-model="formData.Tanggal"
              class="tp-date"
              style="width: 130px"
              :disabled="isEdit"
            />
            <label class="tp-lbl" style="margin-left: 20px; width: 55px"
              >Created</label
            >
            <input
              :value="formData.Created || '—'"
              readonly
              class="tp-inp-ro"
              style="width: 180px"
            />
          </div>

          <div class="tp-row">
            <label class="tp-lbl">User</label>
            <input
              :value="formData.User || '—'"
              readonly
              class="tp-inp-ro"
              style="width: 130px"
            />
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Customer</label>
            <div class="tp-inp-grp" style="width: 100px">
              <input
                v-model="formData.CustKode"
                class="tp-inp-field"
                style="background: #ddeeff; font-weight: 600"
                placeholder="Kode..."
                @keydown.enter.prevent="
                  ($event.target as HTMLInputElement).blur()
                "
                @blur="onCustKodeEnter"
              />
              <button
                type="button"
                class="tp-lkp-btn"
                @mousedown.prevent="
                  isOpeningModal = true;
                  showCustModal = true;
                "
                @click="isOpeningModal = false"
              >
                <IconSearch :size="13" />
              </button>
            </div>
            <input
              v-model="formData.CustNama"
              class="tp-inp-field flex-1"
              :readonly="!!formData.CustKode"
            />
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Sales</label>
            <div class="tp-inp-grp" style="width: 100px">
              <input
                v-model="formData.SalesKode"
                class="tp-inp-field"
                style="background: #ddeeff; font-weight: 600"
                placeholder="Kode..."
                @keydown.enter.prevent="
                  ($event.target as HTMLInputElement).blur()
                "
                @blur="onSalesKodeEnter"
              />
              <button
                type="button"
                class="tp-lkp-btn"
                @mousedown.prevent="
                  isOpeningModal = true;
                  showSalesModal = true;
                "
                @click="isOpeningModal = false"
              >
                <IconSearch :size="13" />
              </button>
            </div>
            <input
              v-model="formData.SalesNama"
              class="tp-inp-field flex-1"
              readonly
              style="background: #f5f5f5"
            />
          </div>

          <div class="tp-row">
            <label class="tp-lbl"
              >Jenis Order
              <b v-if="isDivisiGarmen" style="color: #e53935">*</b></label
            >
            <div class="tp-inp-grp" style="width: 100px">
              <input
                :value="formData.JoKode"
                class="tp-inp-field"
                style="background: #ddeeff; font-weight: 600"
                placeholder="Pilih..."
                readonly
                @click="showJoModal = true"
              />
              <button
                type="button"
                class="tp-lkp-btn"
                @click="showJoModal = true"
              >
                <IconSearch :size="13" />
              </button>
            </div>
            <input
              :value="formData.JenisOrder"
              class="tp-inp-field flex-1"
              readonly
              style="background: #f5f5f5"
            />
          </div>

          <div v-if="tampilWorkshop" class="tp-row">
            <label class="tp-lbl"
              >Workshop <b style="color: #e53935">*</b></label
            >
            <v-select
              v-model="formData.Workshop"
              :items="workshopOptions"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 170px"
              placeholder="Pilih..."
            />
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Nama Pekerjaan</label>
            <v-text-field
              v-model="formData.NamaPekerjaan"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              placeholder="mis. Jersey Vneck Lengan Pendek Kalsi"
            />
          </div>

          <div class="tp-row">
            <label class="tp-lbl"
              >Rencana Order <b style="color: #e53935">*</b></label
            >
            <input
              v-model.number="formData.QtyRencana"
              type="number"
              min="0"
              class="tp-inp-field tp-num"
              v-select-on-focus
            />
            <span class="tp-unit">pcs</span>
            <template v-if="isDivisiSpanduk">
              <label class="tp-lbl" style="width: 90px; margin-left: 20px"
                >Jumlah Motif</label
              >
              <input
                :value="formData.JmlDesain ?? ''"
                type="number"
                min="0"
                step="1"
                class="tp-inp-field tp-num"
                v-select-on-focus
                @input="onJmlDesain"
              />
              <span class="tp-unit">motif</span>
            </template>
          </div>

          <!-- Spanduk: urutan mengikuti Sales Order (ukuran, bahan, deadline) -->
          <template v-if="isDivisiSpanduk">
            <div class="tp-row">
              <label class="tp-lbl"
                >Ukuran (P x L) <b style="color: #e53935">*</b></label
              >
              <input
                v-model.number="formData.Panjang"
                type="number"
                min="0"
                step="any"
                class="tp-inp-field tp-num"
                style="width: 90px"
                v-select-on-focus
              />
              <span class="tp-unit">x</span>
              <input
                v-model.number="formData.Lebar"
                type="number"
                min="0"
                step="any"
                class="tp-inp-field tp-num"
                style="width: 90px"
                v-select-on-focus
              />
              <span class="tp-unit">Mtr</span>
            </div>

            <div class="tp-row">
              <label class="tp-lbl">Kebutuhan Bahan</label>
              <v-autocomplete
                v-model="formData.BrgKode"
                :items="bahanSpandukOptions"
                item-title="title"
                item-value="value"
                variant="outlined"
                density="compact"
                hide-details
                clearable
                placeholder="Ketik kode atau nama bahan baku..."
                no-data-text="Bahan tidak ditemukan"
                class="f-inp"
              />
            </div>

            <div class="tp-row">
              <label class="tp-lbl">Qty Kebutuhan Bahan</label>
              <input
                :value="kebutuhanBahanText"
                readonly
                tabindex="-1"
                class="tp-inp-field tp-num"
                style="width: 120px; background: #f0f0f0"
              />
              <span class="tp-unit">{{ satuanBahanTerpilih }}</span>
            </div>

            <div v-if="isEdit" class="tp-row">
              <label class="tp-lbl">Konfirmasi Bahan</label>
              <span
                class="status-chip"
                :class="{
                  'st-sanggup': formData.BahanStatus === 'READY',
                  'st-tidak': formData.BahanStatus === 'TIDAK READY',
                  'st-pending': !formData.BahanStatus,
                }"
              >
                {{ statusBahanLabel(formData.BahanStatus) }}
              </span>
            </div>
            <div
              class="tp-img-hint"
              style="margin-left: 136px; margin-bottom: 6px"
            >
              Opsional. Bila dikosongkan, bahan dipilih PPIC/Produksi Spanduk
              saat konfirmasi. Mengubah bahan akan mengulang konfirmasi.
            </div>
          </template>

          <div v-if="!isDivisiSpanduk" class="tp-row">
            <label class="tp-lbl">Finishing</label>
            <v-text-field
              v-model="formData.Finishing"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              placeholder="mis. Cetak Full Sublim"
            />
          </div>

          <div class="tp-row tp-row-area" style="align-items: flex-start">
            <label class="tp-lbl" style="padding-top: 6px">Ket. Bahan</label>
            <v-textarea
              v-model="formData.Spesifikasi"
              variant="outlined"
              density="compact"
              hide-details
              rows="2"
              class="f-inp tp-textarea-2row"
              placeholder="mis. Leher pakai rip jadi, tanpa manset lengan"
            />
          </div>

          <!-- Spanduk: finishing boleh lebih dari satu (sesuai jumlah motif) -->
          <div
            v-if="isDivisiSpanduk"
            class="tp-row"
            style="align-items: flex-start"
          >
            <label class="tp-lbl" style="padding-top: 4px">Finishing</label>
            <div class="fin-list">
              <v-checkbox
                v-for="f in finishingSpandukMaster"
                :key="f.Kode"
                v-model="finishingTerpilih"
                :value="f.Nama"
                :label="f.Nama"
                density="compact"
                hide-details
              />
            </div>
            <v-btn
              v-if="formData.Finishing"
              size="x-small"
              variant="text"
              @click="formData.Finishing = ''"
            >
              Hapus
            </v-btn>
          </div>
          <div v-if="finishingLama" class="tp-row" style="margin-top: -2px">
            <label class="tp-lbl"></label>
            <span class="tp-hint-warn">
              Nilai lama: "{{ finishingLama }}". Pilih dari daftar untuk
              menggantinya.
            </span>
          </div>
          <div
            v-if="finishingMelebihiMotif"
            class="tp-row"
            style="margin-top: -2px"
          >
            <label class="tp-lbl"></label>
            <span class="tp-hint-warn">
              Finishing dipilih {{ finishingTerpilih.length }}, melebihi Jumlah
              Motif ({{ formData.JmlDesain }}).
            </span>
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Sampel</label>
            <label class="chk-label">
              <input
                type="checkbox"
                :checked="formData.Sampel === 'Y'"
                @change="
                  formData.Sampel = ($event.target as HTMLInputElement).checked
                    ? 'Y'
                    : 'N'
                "
              />
              Perlu Sampel
            </label>
          </div>

          <div class="tp-row">
            <label class="tp-lbl">Tgl Rencana Kirim</label>
            <input
              type="date"
              v-model="formData.TglKirim"
              class="tp-date"
              style="width: 150px"
            />
            <KapasitasAlert :alert="kapasitasAlert" />
          </div>

          <div class="tp-row tp-row-area" style="align-items: flex-start">
            <label class="tp-lbl" style="padding-top: 6px"
              >Catatan Deadline</label
            >
            <v-textarea
              v-model="formData.CatatanDeadline"
              variant="outlined"
              density="compact"
              hide-details
              rows="2"
              class="f-inp tp-textarea-2row"
              placeholder="mis. Harus sampai Gresik tgl 13 Juli"
            />
          </div>

          <div v-if="!isDivisiSpanduk" class="tp-row">
            <label class="tp-lbl">Ket. Ukuran</label>
            <v-text-field
              v-model="formData.UkuranBebas"
              variant="outlined"
              density="compact"
              hide-details
              maxlength="100"
              class="f-inp"
              placeholder="mis. S-10, M-20, L-15 atau keterangan ukuran lainnya"
            />
          </div>

          <!-- Bahan Alternatif -->
          <div
            v-if="isDivisiGarmen"
            class="tp-row"
            style="align-items: flex-start; margin-top: 8px"
          >
            <label class="tp-lbl" style="padding-top: 6px"
              >Bahan Alternatif</label
            >
            <div class="flex-1">
              <div class="bahan-add-row">
                <v-autocomplete
                  v-model="selectedBahanToAdd"
                  :items="bahanOptions"
                  item-title="title"
                  item-value="value"
                  variant="outlined"
                  density="compact"
                  hide-details
                  clearable
                  placeholder="Ketik kode atau nama jenis bahan..."
                  no-data-text="Jenis bahan tidak ditemukan"
                  class="f-inp"
                  @update:model-value="onBahanPicked"
                />
              </div>
              <div class="bahan-chip-list">
                <div
                  v-for="(b, idx) in formData.Bahan"
                  :key="idx"
                  class="bahan-chip"
                >
                  <span
                    class="bahan-chip-badge"
                    :class="readyBadgeClass(b.StatusReady)"
                  ></span>
                  <span>{{ b.Nama }}</span>
                  <button
                    type="button"
                    class="bahan-chip-del"
                    @click="removeBahan(Number(idx))"
                  >
                    <IconTrash :size="12" />
                  </button>
                </div>
                <div v-if="!formData.Bahan.length" class="bahan-empty">
                  Belum ada bahan dipilih.
                </div>
              </div>
            </div>
          </div>

          <!-- Status PPIC (read only, diisi dari BrowseView) -->
          <div v-if="isEdit" class="tp-row" style="margin-top: 8px">
            <label class="tp-lbl">Status PPIC</label>
            <span
              class="status-chip"
              :class="{
                'st-sanggup': formData.StatusPpic === 'SANGGUP',
                'st-tidak': formData.StatusPpic === 'TIDAK SANGGUP',
                'st-pending': formData.StatusPpic === 'PENDING',
              }"
            >
              {{ formData.StatusPpic }}
            </span>
          </div>
          <div v-if="isEdit && formData.CatatanPpic" class="tp-row">
            <label class="tp-lbl">Catatan PPIC</label>
            <span class="tp-value-text">{{ formData.CatatanPpic }}</span>
          </div>
          <div
            v-if="isEdit && formData.SyaratKetentuan"
            class="tp-row"
            style="align-items: flex-start"
          >
            <label class="tp-lbl">Syarat &amp; Ketentuan</label>
            <span class="tp-value-text" style="white-space: pre-wrap">{{
              formData.SyaratKetentuan
            }}</span>
          </div>
          <div v-if="isEdit && formData.NomorMH" class="tp-row">
            <label class="tp-lbl">No. Permintaan Harga</label>
            <span class="tp-value-text fw">{{ formData.NomorMH }}</span>
          </div>
        </div>
      </div>

      <!-- ── Kolom kanan: Design + Status Edit ── -->
      <div class="tp-right">
        <div
          class="tp-section"
          style="flex-shrink: 0; display: flex; flex-direction: column"
        >
          <div class="tp-sec-title">Design</div>

          <div
            v-if="gambarTampil"
            class="tp-gambar-single"
            @click="openPreview(gambarTampil)"
          >
            <img :src="gambarTampil" />
            <span v-if="previewFile" class="tp-gambar-new-badge">Baru</span>
          </div>
          <div v-else class="tp-img-empty" style="height: 160px">
            <IconPhotoOff :size="28" color="#bdbdbd" />
            <div class="mt-1">Belum ada gambar desain</div>
          </div>

          <div
            class="tp-upload-row"
            style="margin-top: 6px; display: flex; gap: 6px"
          >
            <input
              ref="fileRef"
              type="file"
              accept="image/*"
              style="display: none"
              @change="onFileChange"
            />
            <button
              class="tp-upload-btn"
              type="button"
              style="flex: 1"
              @click="fileRef?.click()"
            >
              {{
                gambarTampil ? "Ganti Gambar Desain" : "+ Pilih Gambar Desain"
              }}
            </button>
            <button
              v-if="previewFile"
              class="tp-upload-btn tp-upload-cancel"
              type="button"
              @click="batalPilih"
            >
              Batal
            </button>
          </div>
          <div class="tp-img-hint">
            Satu gambar desain, ukuran maksimal 2 Mb.
          </div>

          <div
            v-if="formData.StatusEdit"
            class="tp-status-badge mt-2"
            :class="formData.StatusEdit === 'ACC' ? 'st-acc' : 'st-wait'"
          >
            <component
              :is="
                formData.StatusEdit === 'ACC' ? IconDiscountCheck : IconClock
              "
              :size="12"
              class="mr-1"
            />
            Status Approval: <strong>{{ formData.StatusEdit }}</strong>
          </div>
        </div>
      </div>
    </div>
  </div>

  <CustomerSearchModal v-model="showCustModal" @selected="handleCustSelected" />
  <SalesSearchModal v-model="showSalesModal" @selected="handleSalesSelected" />
  <JenisOrderSearchModal
    v-model="showJoModal"
    :divisi="formData.Divisi"
    @selected="setJo"
  />

  <v-dialog v-model="showPreviewDialog" max-width="800px">
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-primary text-white d-flex justify-space-between align-center pa-3"
      >
        <span class="text-subtitle-1 font-weight-bold">Preview Desain</span>
        <v-btn
          variant="text"
          size="small"
          color="white"
          @click="showPreviewDialog = false"
        >
          <IconX :size="18" :stroke-width="2" />
        </v-btn>
      </v-card-title>
      <v-card-text class="pa-4 text-center bg-grey-lighten-4">
        <v-img
          :src="previewUrl"
          max-height="600"
          contain
          class="bg-white rounded border"
        />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.tp-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 12px;
}
.tp-alert-wrap {
  margin-bottom: 8px;
  flex-shrink: 0;
}
.tp-alert {
  display: flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}
.tp-alert.warning {
  background: #fff8e1;
  color: #f57f17;
  border: 1px solid #ffe082;
}
.tp-inner {
  flex: 1;
  display: flex;
  flex-direction: row;
  gap: 10px;
  align-items: stretch;
  min-height: 0;
}
.tp-left {
  flex: 1;
  min-width: 0;
}
.tp-right {
  width: 380px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tp-section {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 8px 10px;
}
.tp-sec-title {
  font-size: 10px;
  font-weight: 700;
  color: #555;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  margin-bottom: 5px;
}
.tp-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.tp-lbl {
  width: 130px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
  color: #333;
  white-space: nowrap;
}
.tp-row-area {
  margin-bottom: 10px;
}
.f-inp.tp-textarea-2row :deep(.v-input__control),
.f-inp.tp-textarea-2row :deep(.v-field) {
  height: auto !important;
  min-height: 56px !important;
}
.f-inp.tp-textarea-2row :deep(.v-field__input) {
  height: auto !important;
  min-height: 56px !important;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
  align-items: flex-start;
}
.f-inp {
  flex: 1;
  min-width: 0;
}
.f-inp :deep(.v-field) {
  font-size: 12px;
  min-height: 26px;
}
.f-inp :deep(.v-field__input) {
  min-height: 26px;
  padding-top: 0;
  padding-bottom: 0;
  font-size: 12px;
}
.tp-inp-ro {
  height: 26px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: #f5f5f5;
  color: #555;
  outline: none;
}
.tp-date {
  height: 26px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  outline: none;
  background: white;
  color: #212121;
}
.tp-date:focus {
  border-color: #1976d2;
}
.tp-date:disabled {
  background: #f5f5f5;
}
.hint-new {
  font-size: 10px;
  color: #e53935;
  font-style: italic;
  font-weight: 600;
  white-space: nowrap;
}
.chk-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.chk-label input[type="checkbox"] {
  accent-color: #1565c0;
  cursor: pointer;
}
.tp-inp-grp {
  display: flex;
  height: 26px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
}
.tp-inp-field {
  flex: 1;
  height: 26px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  outline: none;
  background: white;
  min-width: 0;
  box-sizing: border-box;
}
.tp-inp-field:focus {
  border-color: #1565c0;
}
.tp-inp-grp .tp-inp-field {
  border: none;
  border-radius: 0;
  height: 100%;
}
.tp-lkp-btn {
  width: 26px;
  height: 100%;
  background: #f0f0f0;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1565c0;
  flex-shrink: 0;
}
.tp-lkp-btn:hover {
  background: #e3f2fd;
}
.tp-inp-field.tp-num {
  flex: none;
  width: 110px;
  text-align: right;
}
.tp-unit {
  font-size: 11px;
  color: #757575;
}
.flex-1 {
  flex: 1;
  min-width: 0;
}
.tp-value-text {
  font-size: 12px;
  color: #212121;
}
.tp-value-text.fw {
  font-weight: 700;
}
.tp-note {
  font-size: 11px;
  color: #757575;
  line-height: 1.5;
}

.status-chip {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 700;
}
.st-open {
  background: #e3f2fd;
  color: #1565c0;
}
.st-close {
  background: #eeeeee;
  color: #616161;
}
.st-pending {
  background: #eeeeee;
  color: #616161;
}
.st-sanggup {
  background: #e8f5e9;
  color: #2e7d32;
}
.st-tidak {
  background: #ffebee;
  color: #c62828;
}

/* Bahan alternatif */
.bahan-add-row {
  display: flex;
  gap: 6px;
  margin-bottom: 6px;
}
.bahan-select {
  flex: 1;
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
}
.bahan-add-btn {
  width: 28px;
  height: 28px;
  background: #1565c0;
  color: white;
  border: none;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.bahan-add-btn:hover {
  background: #0d47a1;
}
.bahan-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.bahan-chip {
  display: flex;
  align-items: center;
  gap: 5px;
  background: #f0f4f8;
  border: 1px solid #dde3ea;
  border-radius: 20px;
  padding: 3px 10px;
  font-size: 11px;
}
.bahan-chip-badge {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #bdbdbd;
}
.bahan-chip-badge.ready-yes {
  background: #2e7d32;
}
.bahan-chip-badge.ready-no {
  background: #e53935;
}
.bahan-chip-badge.ready-pending {
  background: #bdbdbd;
}
.bahan-chip-del {
  background: transparent;
  border: none;
  color: #e53935;
  cursor: pointer;
  display: flex;
  align-items: center;
}
.bahan-empty {
  font-size: 11px;
  color: #9e9e9e;
}

/* Gambar grid */
.tp-gambar-single {
  position: relative;
  height: 200px;
  border-radius: 3px;
  overflow: hidden;
  border: 1px solid #e0e0e0;
  background: #fafafa;
  cursor: pointer;
}
.tp-gambar-single img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.tp-upload-cancel {
  background: #e0e0e0;
  color: #424242;
}
.tp-upload-cancel:hover {
  background: #bdbdbd;
}
.tp-gambar-new-badge {
  position: absolute;
  bottom: 2px;
  right: 2px;
  background: #1565c0;
  color: white;
  font-size: 8px;
  padding: 1px 4px;
  border-radius: 2px;
}
.tp-img-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #bdbdbd;
  font-size: 11px;
  border: 1px dashed #e0e0e0;
  border-radius: 3px;
  background: #fafafa;
}
.tp-upload-btn {
  background: #546e7a;
  color: white;
  border: none;
  border-radius: 3px;
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.tp-upload-btn:hover {
  background: #455a64;
}
.tp-img-hint {
  font-size: 10px;
  color: #9e9e9e;
  margin-top: 3px;
}
.fin-list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  column-gap: 14px;
}
.fin-list :deep(.v-label) {
  font-size: 12px;
}
.tp-hint-warn {
  font-size: 10px;
  color: #f57f17;
}

.tp-status-badge {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  border-radius: 3px;
  font-size: 11px;
}
.st-acc {
  background: #e8f5e9;
  color: #2e7d32;
  border: 1px solid #a5d6a7;
}
.st-wait {
  background: #fff8e1;
  color: #f57f17;
  border: 1px solid #ffe082;
}
</style>
