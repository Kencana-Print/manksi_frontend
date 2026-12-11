<script setup lang="ts">
import { ref, watch, onMounted, computed, nextTick } from "vue";
import api from "@/services/api";
import { useToast } from "vue-toastification";
import { useAuthStore } from "@/stores/authStore";
import MintaHargaSearchModal from "@/components/lookups/MintaHargaSearchModal.vue";
import PraOrderSearchModal from "@/components/lookups/PraOrderSearchModal.vue";
import CustomerSearchModal from "@/components/lookups/CustomerSearchModal.vue";
import SalesSearchModal from "@/components/lookups/SalesSearchModal.vue";
import JenisOrderSearchModal from "@/components/lookups/JenisOrderSearchModal.vue";
import KapasitasAlert from "@/components/ppic/KapasitasAlert.vue";
import { useKapasitasTanggal } from "@/composables/useKapasitasTanggal";
import {
  IconLock,
  IconSearch,
  IconPhoto,
  IconDiscountCheck,
  IconClock,
  IconX,
  IconPhotoOff,
  IconExternalLink,
} from "@tabler/icons-vue";

const props = defineProps<{ formData: any; isEdit: boolean }>();
const toast = useToast();
const authStore = useAuthStore();
const emit = defineEmits(["image-selected"]);

const showCustModal = ref(false);
const showSalesModal = ref(false);
const showJoModal = ref(false);
const showProOrderModal = ref(false);
const isLoadingProOrder = ref(false);
const proOrderWarning = ref("");
const fileRef = ref<HTMLInputElement | null>(null);
const uploadName = ref("");
const isOpeningModal = ref(false);

const imageError = ref(false);
const imgCacheBuster = ref(Date.now());

watch(
  () => props.formData.PathImage,
  () => {
    imageError.value = false;
    imgCacheBuster.value = Date.now();
  },
);

// ── STATE UNTUK MODAL PREVIEW ──
const showPreviewDialog = ref(false);

// ── COMPUTED UNTUK URL GAMBAR (Lokal Backend atau VPS Server) ──
const displayImageUrl = computed(() => {
  if (imageError.value || !props.formData.PathImage) return "";
  if (props.formData.PathImage.startsWith("blob:")) {
    return props.formData.PathImage;
  }
  const cacheBust = `v=${imgCacheBuster.value}`;
  if (
    props.formData.PathImage.startsWith("http://") ||
    props.formData.PathImage.startsWith("https://")
  ) {
    const secured = props.formData.PathImage.replace(/^http:\/\//, "https://");
    const sep = secured.includes("?") ? "&" : "?";
    return `${secured}${sep}${cacheBust}`;
  }
  const rawBase = api.defaults.baseURL || import.meta.env.VITE_API_URL || "";
  const base = rawBase.replace(/\/api\/?$/, "");
  if (
    props.formData.PathImage.startsWith("/file-gambar/") ||
    props.formData.PathImage.startsWith("/images/")
  ) {
    return `${base}${props.formData.PathImage}?${cacheBust}`;
  }
  const cleanName = props.formData.PathImage.replace(/^\/+/, "");
  return `${base}/file-gambar/mintaharga/${cleanName}?${cacheBust}`;
});

const handleImageError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  if (img.dataset.fallbackTried === "true") {
    imageError.value = true;
    return;
  }
  img.dataset.fallbackTried = "true";
  const nomorMh = props.formData.Nomor;
  if (!nomorMh) {
    imageError.value = true;
    return;
  }
  img.src = `/file-gambar/mintaharga/${encodeURIComponent(nomorMh)}.jpg?v=${Date.now()}`;
};

const divisiOptions = ref<any[]>([]);
const statusOptions = ["BELUM", "MINTA", "NEGO", "WAIT", "CANCEL", "DONE"];
const perfectOptions = ["Y", "N", ""];

watch(
  () => props.formData.Divisi,
  (newDiv) => {
    if (!props.isEdit) {
      props.formData.JoKode = "";
      props.formData.JenisOrder = "";
      if (newDiv === "3") {
        props.formData.CustKode = "DC";
        props.formData.CustNama = "KAOSAN DC";
      } else {
        props.formData.CustKode = "";
        props.formData.CustNama = "";
      }
    }
  },
);

const loadDivisi = async () => {
  try {
    const res = await api.get("/penjualan/minta-harga/divisi");
    const bagian = (authStore.user?.bagian || "").toUpperCase();
    const cab = (authStore.user?.cabang || "").toUpperCase(); // <-- Ambil data cabang
    const isMarketing = bagian === "MARKETING";

    divisiOptions.value = res.data.data
      .filter((d: any) => {
        // Jika user adalah Marketing dari cabang SELAIN P03, sembunyikan divisi 3 & 6
        if (isMarketing && cab !== "P03" && (d.Kode === 3 || d.Kode === 6)) {
          return false;
        }
        return true;
      })
      .map((d: any) => ({
        value: String(d.Kode),
        title: `${d.Kode} - ${d.Nama}`,
      }));
  } catch {
    console.error("Gagal load divisi");
  }
};
onMounted(loadDivisi);

const fillFromProOrder = async (kode: string) => {
  proOrderWarning.value = "";
  if (!kode) return;
  isLoadingProOrder.value = true;
  try {
    const res = await api.get(
      `/penjualan/pra-order-form/lookup/${encodeURIComponent(kode)}`,
    );
    const d = res.data.data;
    if (d.divisi != null) props.formData.Divisi = String(d.divisi);
    await nextTick();
    props.formData.ProNomor = d.nomor;
    props.formData.CustKode = d.cusKode;
    props.formData.CustNama = d.cusNama;
    props.formData.SalesKode = d.salKode;
    props.formData.SalesNama = d.salNama;
    props.formData.NamaPekerjaan = d.namaPekerjaan;
    props.formData.Divisi = d.divisi;
    props.formData.Finishing = d.finishing;
    props.formData.RencanaOrder = d.rencanaOrder;
    props.formData.Kain = d.kain;
    props.formData.Ukuran = d.ukuran;
    props.formData.Panjang = Number(d.panjang) || 0;
    props.formData.Lebar = Number(d.lebar) || 0;
    props.formData.JoKode = d.joKode || "";
    props.formData.JenisOrder = d.joNama || "";
    props.formData.TglKirim = d.tglKirim || "";
    // ⬅ BARU: Keterangan & gambar referensi dari Pra Order
    if (d.keterangan) props.formData.Keterangan = d.keterangan;
    if (d.imageUrl) props.formData.PathImage = d.imageUrl;
    if (d.sudahDipakaiOleh) {
      proOrderWarning.value = `Pra Order ini sudah pernah dipakai untuk Minta Harga ${d.sudahDipakaiOleh}.`;
      toast.warning(proOrderWarning.value);
    } else {
      toast.success("Data berhasil diisi otomatis dari Pra Order.");
    }
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Nomor Pra Order tidak ditemukan.",
    );
    props.formData.ProNomor = "";
  } finally {
    isLoadingProOrder.value = false;
  }
};

const onProNomorEnter = () => {
  if (isOpeningModal.value) return;
  fillFromProOrder(props.formData.ProNomor?.trim());
};

const handleProOrderSelected = (item: any) => {
  fillFromProOrder(item.Nomor);
};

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
      const aktif = exact.cus_aktif ?? exact.Aktif ?? 0;
      if (aktif === 1 || aktif === "1" || aktif === "N") {
        toast.warning("Status Customer Pasif.");
        props.formData.CustKode = "";
        props.formData.CustNama = "";
        return;
      }
      props.formData.CustKode = exact.cus_kode || exact.Kode;
      props.formData.CustNama = exact.cus_nama || exact.Nama;
      props.formData.Perfect = exact.cus_perfect || exact.Perfect || "";
    } else {
      toast.error("Kode customer tidak ditemukan.");
      props.formData.CustKode = "";
      props.formData.CustNama = "";
    }
  } catch {
    toast.error("Gagal memvalidasi kode customer.");
  }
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

const handleCustSelected = (item: any) => {
  const kode = item.cus_kode || item.Kode || item.kode;
  const nama = item.cus_nama || item.Nama || item.nama;
  const aktif = item.cus_aktif ?? item.Aktif ?? 0;
  if (aktif === 1 || aktif === "1" || aktif === "N") {
    toast.warning("Status Customer Pasif.");
    return;
  }
  props.formData.CustKode = kode;
  props.formData.CustNama = nama;
  props.formData.Perfect = item.cus_perfect || item.Perfect || "";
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
  aktif: !["CANCEL", "DONE"].includes(String(props.formData.Status)),
  divisi: String(props.formData.Divisi ?? ""),
  tanggal: props.formData.TglKirim || "",
  qty: Number(props.formData.RencanaOrder) || 0,
  joKode: props.formData.JoKode || "",
  proNomor: props.formData.ProNomor || "",
}));

const showMhModal = ref(false);
const isLoadingMhRef = ref(false);
const refMhNomor = ref("");

const handleMhSelected = async (item: any) => {
  if (props.isEdit) return;
  isLoadingMhRef.value = true;
  try {
    const res = await api.get(
      `/penjualan/minta-harga-form/${encodeURIComponent(item.Nomor)}`,
    );
    const d = res.data.data;
    const f = props.formData;

    // 1) Divisi dulu. Watcher Divisi mengosongkan Customer di mode baru,
    //    jadi tunggu selesai sebelum Customer diisi.
    const divisiOk = divisiOptions.value.some(
      (o) => o.value === String(d.mh_divisi),
    );
    if (divisiOk) {
      f.Divisi = String(d.mh_divisi);
      await nextTick();
    } else {
      toast.warning(
        `Divisi ${d.mh_divisi} tidak tersedia untuk akun Anda, divisi tidak diubah.`,
      );
    }

    // 2) Customer lewat validator supaya status aktif dan Perfect ikut terisi.
    f.CustKode = d.mh_cus_kode || "";
    f.CustNama = d.mh_cus_nama || "";
    await onCustKodeEnter();

    // 3) Sisa data spesifikasi. Nomor, Tanggal, Status, Kalkulasi, Gambar
    //    sengaja tidak disalin.
    f.SalesKode = d.mh_sal_kode || "";
    f.SalesNama = d.SalesNama || "";
    f.NamaPekerjaan = d.mh_nama || "";
    f.RencanaOrder = Number(d.mh_jmlorder) || 0;
    f.HargaLama = Number(d.mh_harga) || 0;
    f.HargaBudget = Number(d.mh_budget) || 0;
    f.Kain = d.mh_kain || "";
    f.Ukuran = d.mh_ukuran || "";
    f.Panjang = Number(d.mh_panjang) || 0;
    f.Lebar = Number(d.mh_lebar) || 0;
    f.Gramasi = d.mh_gramasi || "";
    f.Finishing = d.mh_finishing || "";
    f.Sublim = d.mh_sublim || "";
    f.CabKaos = d.mh_cabkaos || "";
    if (divisiOk) {
      f.JoKode = d.mh_jo_kode || "";
      f.JenisOrder = d.JenisOrderNama || "";
    }

    // Opsional: jejak referensi tersimpan lewat Keterangan. Hapus bila tidak mau.
    if (!f.Keterangan) f.Keterangan = `Ref. ${d.mh_nomor}`;

    refMhNomor.value = d.mh_nomor;
    toast.success(`Data referensi diambil dari ${d.mh_nomor}.`);
  } catch (e: any) {
    toast.error(
      e.response?.data?.message || "Gagal memuat Permintaan Harga referensi.",
    );
  } finally {
    isLoadingMhRef.value = false;
  }
};

const onFileChange = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (file.size > 1_000_000) {
    toast.error("Ukuran gambar tidak boleh > 1 Mb.");
    return;
  }
  uploadName.value = file.name;
  props.formData.PathImage = URL.createObjectURL(file); // Ini menghasilkan "blob:http..."
  emit("image-selected", file);
};
</script>

<template>
  <div class="tp-wrapper">
    <!-- Alert di atas -->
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
          <!-- Divisi + Status -->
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
            <label class="tp-lbl" style="width: 50px; margin-left: 20px"
              >Status</label
            >
            <v-select
              v-model="formData.Status"
              :items="statusOptions"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 110px"
            />
          </div>

          <!-- Nomor -->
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
              @keydown.f1.prevent="!isEdit && (showMhModal = true)"
            >
              <template #append-inner>
                <span v-if="!isEdit" class="hint-new"
                  >Baru= Nomor Otomatis</span
                >
              </template>
            </v-text-field>
            <button
              v-if="!isEdit"
              type="button"
              class="tp-lkp-solo"
              title="Cari Permintaan Harga lama sebagai referensi (F1)"
              @click="showMhModal = true"
            >
              <IconSearch :size="13" />
            </button>
            <span v-if="isLoadingMhRef" style="font-size: 10px; color: #757575">
              Memuat...
            </span>
          </div>
          <div v-if="refMhNomor" class="tp-row" style="margin-top: -2px">
            <label class="tp-lbl"></label>
            <span style="font-size: 10px; color: #1565c0">
              Referensi dari {{ refMhNomor }}. Data disalin, nomor tetap baru.
            </span>
          </div>

          <!-- Nomor Pra Order (opsional) -->
          <div class="tp-row">
            <label class="tp-lbl">No. Pra Order</label>
            <div class="tp-inp-grp" style="width: 160px">
              <input
                v-model="formData.ProNomor"
                class="tp-inp-field"
                placeholder="Opsional..."
                :readonly="isEdit && !!formData.ProNomor"
                @keydown.enter.prevent="onProNomorEnter"
                @keydown.f1.prevent="
                  isOpeningModal = true;
                  showProOrderModal = true;
                "
                @blur="onProNomorEnter"
              />
              <button
                type="button"
                class="tp-lkp-btn"
                @mousedown.prevent="
                  isOpeningModal = true;
                  showProOrderModal = true;
                "
                @click="isOpeningModal = false"
              >
                <IconSearch :size="13" />
              </button>
            </div>
            <span
              v-if="isLoadingProOrder"
              style="font-size: 10px; color: #757575"
            >
              Memuat...
            </span>
          </div>
          <div v-if="proOrderWarning" class="tp-row" style="margin-top: -2px">
            <label class="tp-lbl"></label>
            <span style="font-size: 10px; color: #f57f17">{{
              proOrderWarning
            }}</span>
          </div>

          <!-- Tanggal + Created sejajar -->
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

          <!-- User + Customer Perfect sejajar -->
          <div class="tp-row">
            <label class="tp-lbl">User</label>
            <input
              :value="formData.User || '—'"
              readonly
              class="tp-inp-ro"
              style="width: 130px"
            />
            <label class="tp-lbl" style="margin-left: 20px; width: 120px"
              >Customer Perfect</label
            >
            <v-select
              v-model="formData.Perfect"
              :items="perfectOptions"
              variant="outlined"
              density="compact"
              readonly
              hide-details
              class="f-inp"
              style="max-width: 80px"
              bg-color="grey-lighten-4"
            />
          </div>

          <!-- Customer -->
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

          <!-- Sales -->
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

          <!-- Jenis Order  -->
          <div class="tp-row">
            <label class="tp-lbl">Jenis Order</label>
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

          <!-- Nama Pekerjaan -->
          <div class="tp-row">
            <label class="tp-lbl">Nama Pekerjaan</label>
            <v-text-field
              v-model="formData.NamaPekerjaan"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
            />
          </div>

          <!-- Rencana Order -->
          <div class="tp-row">
            <label class="tp-lbl">Rencana Order</label>
            <v-text-field
              v-model.number="formData.RencanaOrder"
              type="number"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 100px"
              v-select-on-focus
            />
          </div>

          <!-- Tgl Rencana Kirim -->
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

          <!-- Harga Lama + Budget -->
          <div class="tp-row">
            <label class="tp-lbl">Harga Lama</label>
            <v-text-field
              v-model.number="formData.HargaLama"
              type="number"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 130px"
              v-select-on-focus
            />
            <label class="tp-lbl" style="margin-left: 20px; width: 90px"
              >Harga Budget</label
            >
            <v-text-field
              v-model.number="formData.HargaBudget"
              type="number"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 130px"
              v-select-on-focus
            />
          </div>

          <!-- Tgl Order Terakhir -->
          <div class="tp-row">
            <label class="tp-lbl">Tgl Order Terakhir</label>
            <input
              type="date"
              v-model="formData.TanggalOrderTerakhir"
              class="tp-date"
            />
          </div>

          <!-- Kain -->
          <div class="tp-row">
            <label class="tp-lbl">Kain</label>
            <v-text-field
              v-model="formData.Kain"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
            />
          </div>

          <!-- Ukuran P x L + Ket -->
          <div class="tp-row">
            <label class="tp-lbl">Ukuran (PxL)</label>
            <v-text-field
              v-model.number="formData.Panjang"
              type="number"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 72px"
              v-select-on-focus
            />
            <span class="tp-sep">x</span>
            <v-text-field
              v-model.number="formData.Lebar"
              type="number"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 72px"
              v-select-on-focus
            />
            <span class="tp-sep">Mtr</span>
            <label class="tp-lbl" style="width: 70px; margin-left: 12px"
              >Ket. Ukuran</label
            >
            <v-text-field
              v-model="formData.Ukuran"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
            />
          </div>

          <!-- Gramasi -->
          <div class="tp-row">
            <label class="tp-lbl">Gramasi</label>
            <v-text-field
              v-model="formData.Gramasi"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
              style="max-width: 180px"
            />
          </div>

          <!-- Finishing -->
          <div class="tp-row">
            <label class="tp-lbl">Finishing</label>
            <v-text-field
              v-model="formData.Finishing"
              variant="outlined"
              density="compact"
              hide-details
              class="f-inp"
            />
          </div>

          <!-- Sublim -->
          <div class="tp-row">
            <label class="tp-lbl">Sublim</label>
            <label class="chk-label">
              <input
                type="checkbox"
                :checked="formData.Sublim === 'PREMIUM'"
                @change="
                  formData.Sublim = ($event.target as HTMLInputElement).checked
                    ? 'PREMIUM'
                    : ''
                "
              />
              Premium
            </label>
            <label class="chk-label" style="margin-left: 12px">
              <input
                type="checkbox"
                :checked="formData.Sublim === 'MEDIUM'"
                @change="
                  formData.Sublim = ($event.target as HTMLInputElement).checked
                    ? 'MEDIUM'
                    : ''
                "
              />
              Medium
            </label>
          </div>
        </div>
      </div>

      <!-- ── Kolom kanan: Design + Keterangan ── -->
      <div class="tp-right">
        <!-- Design (Dipindah ke atas, tingginya menyesuaikan isi/gambar) -->
        <div
          class="tp-section"
          style="flex-shrink: 0; display: flex; flex-direction: column"
        >
          <div class="tp-sec-title">Design</div>
          <div class="tp-img-box">
            <img
              v-if="displayImageUrl"
              :src="displayImageUrl"
              class="tp-img"
              style="cursor: pointer"
              title="Klik untuk melihat ukuran penuh"
              @click="showPreviewDialog = true"
              @error="handleImageError"
            />
            <div v-else class="tp-img-empty">
              <IconPhotoOff :size="28" color="#bdbdbd" />
              <div class="mt-1">Belum ada gambar / Gambar tidak ditemukan</div>
            </div>
          </div>
          <div class="tp-upload-row">
            <input
              ref="fileRef"
              type="file"
              accept="image/*"
              style="display: none"
              @change="onFileChange"
            />
            <div class="tp-upload-name">
              {{ uploadName || "Pilih file..." }}
            </div>
            <button
              class="tp-upload-btn"
              type="button"
              @click="fileRef?.click()"
            >
              Upload
            </button>
          </div>
          <div class="tp-img-hint">Ukuran Maksimal 1 Mb</div>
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

        <!-- Keterangan (Dipindah ke bawah, mengisi sisa ruang) -->
        <div
          class="tp-section"
          style="flex: 1; display: flex; flex-direction: column; min-height: 0"
        >
          <div class="tp-sec-title">Keterangan</div>
          <v-textarea
            v-model="formData.Keterangan"
            variant="outlined"
            density="compact"
            hide-details
            class="f-inp flex-1 text-area-fill"
          />
        </div>
      </div>
    </div>
  </div>

  <PraOrderSearchModal
    v-model="showProOrderModal"
    @selected="handleProOrderSelected"
  />
  <CustomerSearchModal v-model="showCustModal" @selected="handleCustSelected" />
  <SalesSearchModal v-model="showSalesModal" @selected="handleSalesSelected" />
  <JenisOrderSearchModal
    v-model="showJoModal"
    :divisi="formData.Divisi"
    @selected="setJo"
  />
  <MintaHargaSearchModal
    v-model="showMhModal"
    :cust-kode="formData.CustKode || undefined"
    @selected="handleMhSelected"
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
          :src="displayImageUrl"
          max-height="600"
          contain
          class="bg-white rounded border"
        >
          <template v-slot:placeholder>
            <div
              class="d-flex flex-column align-center justify-center fill-height"
            >
              <v-progress-circular
                indeterminate
                color="primary"
                size="40"
              ></v-progress-circular>
            </div>
          </template>
          <template v-slot:error>
            <div
              class="d-flex flex-column align-center justify-center fill-height text-grey"
            >
              <IconPhotoOff :size="48" color="#bdbdbd" />
              <div class="text-subtitle-2 mt-2">Gagal memuat gambar</div>
            </div>
          </template>
        </v-img>
      </v-card-text>
      <v-card-actions class="bg-white pa-2 border-t">
        <v-spacer></v-spacer>
        <v-btn
          color="primary"
          variant="text"
          :href="displayImageUrl"
          target="_blank"
        >
          <template #prepend
            ><IconExternalLink :size="15" :stroke-width="1.7"
          /></template>
          Buka di Tab Baru
        </v-btn>
      </v-card-actions>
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

/* Row utama kiri + kanan */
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
  width: 380px; /* Lebarkan sesuai kebutuhan, misalnya dari 320px ke 380px atau 400px */
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Section card */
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

/* Field row */
.tp-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.tp-lbl {
  width: 120px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 500;
  color: #333;
  white-space: nowrap;
}

/* Vuetify input compact */
.f-inp {
  flex: 1;
  min-width: 0;
}
.f-inp :deep(.v-field) {
  font-size: 12px;
  min-height: 26px;
  height: 26px;
}
.f-inp :deep(.v-field__input) {
  min-height: 26px;
  padding-top: 0;
  padding-bottom: 0;
  font-size: 12px;
}
.f-inp :deep(.v-input__control) {
  min-height: 26px;
}
/* textarea override - agar mengisi seluruh ruang sisa */
.v-textarea.f-inp.text-area-fill {
  display: flex;
  flex-direction: column;
}
.v-textarea.f-inp.text-area-fill :deep(.v-input__control),
.v-textarea.f-inp.text-area-fill :deep(.v-field) {
  flex: 1;
  height: 100% !important;
}
.v-textarea.f-inp.text-area-fill :deep(.v-field__input) {
  height: 100% !important;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
  overflow-y: auto; /* Biarkan bisa di-scroll jika teks sangat panjang */
}

/* Readonly native input (Created, User) */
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

/* Date */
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

.tp-sep {
  font-size: 12px;
  color: #555;
  white-space: nowrap;
  flex-shrink: 0;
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

/* Image */
.tp-img-box {
  width: 100%;
  height: 160px;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  margin-bottom: 6px;
}
.tp-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.tp-img-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #bdbdbd;
  font-size: 11px;
}

.tp-upload-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
}
.tp-upload-name {
  flex: 1;
  font-size: 11px;
  color: #757575;
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  padding: 3px 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.tp-upload-btn {
  background: #546e7a;
  color: white;
  border: none;
  border-radius: 3px;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}
.tp-upload-btn:hover {
  background: #455a64;
}
.tp-img-hint {
  font-size: 10px;
  color: #9e9e9e;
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
.tp-lkp-solo {
  width: 26px;
  height: 26px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  background: #f0f0f0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1565c0;
  flex-shrink: 0;
}
.tp-lkp-solo:hover {
  background: #e3f2fd;
}
.flex-1 {
  flex: 1;
  min-width: 0;
}
</style>
