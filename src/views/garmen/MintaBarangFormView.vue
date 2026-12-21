<script setup lang="ts">
import {
  computed,
  ref,
  onMounted,
  onBeforeUnmount,
  watch,
  nextTick,
} from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { useTabsStore } from "@/stores/tabsStore";
import { useForm } from "@/composables/useForm";
import { useAuthStore } from "@/stores/authStore";
import { mintaBarangFormService } from "@/services/garmen/mintaBarangFormService";
import api from "@/services/api";
import BaseForm from "@/components/BaseForm.vue";
import {
  IconPackage,
  IconListDetails,
  IconPlus,
  IconSearch,
  IconTrash,
} from "@tabler/icons-vue";

// Komponen Modal
import GudangProduksiSearchModal from "@/components/lookups/GudangProduksiSearchModal.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import BarangGarmenSearchModal from "@/components/lookups/BarangGarmenSearchModal.vue";

const jenisSlugReverseMap: Record<string, string> = {
  ACCESORIES: "ACCESORIES",
  OBAT: "OBAT",
  SPAREPART: "SPAREPART",
  "ATK-RTK": "ATK/RTK",
  ASET: "ASET",
};
const jenisFromParam = computed(() => {
  const raw = route.params.jenis as string;
  if (!raw) return "";
  return jenisSlugReverseMap[raw] || raw;
});
const route = useRoute();
const router = useRouter();
const tabsStore = useTabsStore();
const toast = useToast();
const authStore = useAuthStore();

const isEdit = computed(() => !!route.params.nomor);
const nomorParam = computed(() => route.params.nomor as string);
const formTitle = computed(() =>
  isEdit.value
    ? `Ubah Permintaan ${formData.value.jenis || "Barang"} Garmen`
    : `Permintaan ${formData.value.jenis || "Barang"} Garmen`,
);

// State untuk memunculkan Modal
const showGudangModal = ref(false);
const showSpkModal = ref(false);
const showBarangModal = ref(false);
const activeRowIndex = ref(0);
const showPrintDialog = ref(false);
const savedNomor = ref("");
// ─────────────────────────────────────────────
// FOKUS ANTAR FIELD DI GRID (Kode -> Jumlah -> Keterangan -> Kode baris berikutnya)
// ─────────────────────────────────────────────
const detailFieldRefs = ref<Record<string, HTMLInputElement>>({});
const setDetailFieldRef = (el: any, index: number, col: string) => {
  if (el) detailFieldRefs.value[`${index}_${col}`] = el as HTMLInputElement;
};
const focusDetailField = async (index: number, col: string) => {
  await nextTick();
  const el = detailFieldRefs.value[`${index}_${col}`];
  if (el) {
    el.focus();
    if (el instanceof HTMLInputElement) el.select();
  }
};

const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";

  const d = new Date(value);

  if (isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const normalizeCabang = (cab?: string) => (cab === "HO" ? "HO-" : cab || "");

// Initial Data Structure (Tambah field Jumlah, Divisi, MKA)
const MINTA_KE_DEFAULT: Record<string, string> = { P02: "P02" };

const mintaKeOptions = [
  { title: "P04 (Garmen)", value: "P04" },
  { title: "P05 (MMT)", value: "P05" },
  { title: "HO", value: "HO-" },
  { title: "P01", value: "P01" },
  { title: "P02", value: "P02" },
  { title: "P03", value: "P03" },
];

// Cabang yang pilihan "Minta Ke"-nya dibatasi
const MINTA_KE_BOLEH: Record<string, string[]> = { P02: ["P02", "P04"] };

const initialData = {
  nomor: "",
  tanggal: formatDateLocal(new Date()),
  jenis: jenisFromParam.value || "ACCESORIES",
  cabang: authStore.userCabang === "ALL" ? "" : authStore.userCabang,
  mintaKe: normalizeCabang(
    MINTA_KE_DEFAULT[authStore.userCabang || ""] ||
      (authStore.userCabang === "ALL" ? "P04" : authStore.userCabang || "P04"),
  ),
  gudangPeminta: "",
  namaGudangPeminta: "",
  spk: "",
  namaSpk: "",
  jumlahSpk: 0,
  divisiSpk: "",
  mkaNomor: "",
  mkaTanggal: "",
  keterangan: "BARU",
  bagian: "",
  spkFlags: {
    isPendingSebagian: false,
    accPending: "Y",
    potong: "N",
    cetak: "N",
    bordir: "N",
    jahit: "N",
    finishing: "N",
  },
  details: [
    {
      kode: "",
      nama: "",
      satuan: "",
      butuh: 0,
      pemakaian: 0,
      pcs: 0,
      jumlah: 0,
      ket: "",
    },
  ] as any[],
};

// ASET boleh diminta semua bagian; realisasi dan pembelian dibatasi di backend.
const jenisOptions = ["ACCESORIES", "OBAT", "SPAREPART", "ATK/RTK", "ASET"];

// ---- GAMBAR (opsional, 1 gambar per baris barang) ----
const activeTab = ref<"transaksi" | "gambar">("transaksi");
const gambarRowIndex = ref(0);
const gambarFileInputRef = ref<HTMLInputElement | null>(null);
const gambarCacheBust = ref(Date.now());
const isUploadingGambar = ref(false);
const MAKS_GAMBAR = 1000000;

// Gambar yang dipilih sebelum dokumen disimpan. Key = kode barang.
const pendingGambar = ref<Record<string, { file: File; preview: string }>>({});

const hapusPending = (kode: string): void => {
  const p = pendingGambar.value[kode];
  if (!p) return;
  URL.revokeObjectURL(p.preview);
  delete pendingGambar.value[kode];
};

const bersihkanPending = (): void => {
  Object.values(pendingGambar.value).forEach((p) =>
    URL.revokeObjectURL(p.preview),
  );
  pendingGambar.value = {};
};

onBeforeUnmount(bersihkanPending);

const activeItem = computed(
  () => formData.value.details[gambarRowIndex.value] || null,
);

const pendingAktif = computed(() => {
  const kode = activeItem.value?.kode;
  return kode ? pendingGambar.value[kode] || null : null;
});

const punyaGambar = computed(
  (): boolean => !!pendingAktif.value || activeItem.value?.foto === "YA",
);

const gambarUrl = computed((): string => {
  if (pendingAktif.value) return pendingAktif.value.preview;
  const nomor = formData.value.nomor;
  const kode = activeItem.value?.kode;
  if (!nomor || !kode) return "";
  return `/images/permintaan-barang/${nomor}_${encodeURIComponent(kode)}.jpg?t=${gambarCacheBust.value}`;
});

const pesanError = (err: unknown, fallback: string): string => {
  const msg =
    err && typeof err === "object" && "response" in err
      ? (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message
      : undefined;
  return msg || fallback;
};

const uploadKeServer = async (
  nomor: string,
  kode: string,
  file: File,
): Promise<void> => {
  const form = new FormData();
  form.append("gambar", file);
  await mintaBarangFormService.uploadGambar(nomor, kode, form);
};

// Dipanggil setelah simpan berhasil. Gambar milik baris yang kodenya sudah
// diganti/dihapus dilewati (server menolak kode yang tidak ada di dokumen).
const uploadPending = async (nomor: string): Promise<void> => {
  const kodeAda = new Set(
    formData.value.details.map((d: { kode?: string }) => d.kode),
  );
  const gagal: string[] = [];
  isUploadingGambar.value = true;
  try {
    for (const [kode, p] of Object.entries(pendingGambar.value)) {
      if (!kodeAda.has(kode)) continue;
      try {
        await uploadKeServer(nomor, kode, p.file);
      } catch {
        gagal.push(kode);
      }
    }
  } finally {
    isUploadingGambar.value = false;
    bersihkanPending();
    gambarCacheBust.value = Date.now();
  }
  if (gagal.length > 0) {
    toast.warning(
      `Dokumen tersimpan, tetapi gambar ${gagal.join(", ")} gagal diupload. Buka menu Ubah lalu upload ulang.`,
    );
  }
};

const triggerGambarUpload = (): void => {
  if (!activeItem.value?.kode) {
    toast.warning("Pilih baris barang terlebih dahulu.");
    return;
  }
  gambarFileInputRef.value?.click();
};

const onGambarFileSelected = async (e: Event): Promise<void> => {
  const resetInput = (): void => {
    if (gambarFileInputRef.value) gambarFileInputRef.value.value = "";
  };
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;

  if (file.size > MAKS_GAMBAR) {
    toast.error("Ukuran gambar tidak boleh > 1 Mb.");
    resetInput();
    return;
  }
  if (!file.type.startsWith("image/")) {
    toast.error("File harus berupa gambar.");
    resetInput();
    return;
  }

  const nomor = formData.value.nomor;
  const kode = activeItem.value?.kode;
  if (!kode) {
    resetInput();
    return;
  }

  // Dokumen belum disimpan: tahan di browser, upload setelah simpan berhasil
  if (!nomor) {
    hapusPending(kode);
    pendingGambar.value[kode] = { file, preview: URL.createObjectURL(file) };
    toast.info("Gambar akan diupload otomatis setelah dokumen disimpan.");
    resetInput();
    return;
  }

  try {
    isUploadingGambar.value = true;
    await uploadKeServer(nomor, kode, file);
    if (activeItem.value) activeItem.value.foto = "YA";
    gambarCacheBust.value = Date.now();
    toast.success("Gambar berhasil diupload");
  } catch (err: unknown) {
    toast.error(pesanError(err, "Gagal upload gambar"));
  } finally {
    isUploadingGambar.value = false;
    resetInput();
  }
};

const onHapusGambarItem = async (): Promise<void> => {
  const nomor = formData.value.nomor;
  const kode = activeItem.value?.kode;
  if (!kode) return;

  if (pendingAktif.value) {
    hapusPending(kode);
    return;
  }
  if (!nomor) return;
  if (!confirm("Hapus gambar?")) return;

  try {
    await mintaBarangFormService.hapusGambar(nomor, kode);
    if (activeItem.value) activeItem.value.foto = "";
    gambarCacheBust.value = Date.now();
    toast.success("Gambar berhasil dihapus");
  } catch (err: unknown) {
    toast.error(pesanError(err, "Gagal hapus gambar"));
  }
};

const {
  formData,
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  canSave,
  executeSave,
  executeCancel,
  executeClose,
} = useForm({
  menuId: "60",
  initialData,
  onFormReset: () => {
    // Bersihkan state lokal di luar formData saat tab di-reuse untuk
    // transaksi baru (mis. klik "Baru" lagi setelah tutup tab lama).
    showGudangModal.value = false;
    showSpkModal.value = false;
    showBarangModal.value = false;
    activeRowIndex.value = 0;
    showPrintDialog.value = false;
    savedNomor.value = "";
    detailFieldRefs.value = {};
    bersihkanPending();
    activeTab.value = "transaksi";
    gambarRowIndex.value = 0;
    previousMintaKe.value = normalizeCabang(
      MINTA_KE_DEFAULT[authStore.userCabang || ""] ||
        (authStore.userCabang === "ALL"
          ? "P04"
          : authStore.userCabang || "P04"),
    );
  },
  fetchApi: async () => {
    const res = await mintaBarangFormService.getDetail(nomorParam.value);
    const { header, details } = res.data.data;

    return {
      nomor: header.min_nomor,
      tanggal: formatDateLocal(header.min_tanggal),
      jenis: header.min_jenis,
      cabang: header.min_cab,
      mintaKe: normalizeCabang(
        header.min_mintake ||
          header.min_cab_tujuan ||
          header.min_tujuan ||
          MINTA_KE_DEFAULT[header.min_cab] ||
          header.min_cab ||
          "P04",
      ),
      gudangPeminta: header.min_gp,
      namaGudangPeminta: header.nama_gdg,
      spk: header.min_spk_nomor,
      namaSpk: header.namaspk,
      jumlahSpk: header.jumlahspk || 0,
      divisiSpk: header.nama_divisi || "",
      mkaNomor: header.mkb_nomor || "",
      mkaTanggal: formatDateLocal(header.mkb_tanggal),
      keterangan: header.min_ket,
      bagian: header.min_bagian,

      spkFlags: {
        isPendingSebagian: false,
        accPending: "Y",
        potong: "N",
        cetak: "N",
        bordir: "N",
        jahit: "N",
        finishing: "N",
      },

      details: details.length
        ? details
        : [
            {
              kode: "",
              nama: "",
              satuan: "",
              butuh: 0,
              pemakaian: 0,
              pcs: 0,
              jumlah: 0,
              ket: "",
            },
          ],
    };
  },
  submitApi: async (payload: any): Promise<any> => {
    const finalPayload: Record<string, any> = {
      ...payload,
      mintake: formData.value.mintaKe,
      min_mintake: formData.value.mintaKe,
    };
    return await mintaBarangFormService.saveData(finalPayload);
  },
  onSuccess: async (res: any) => {
    toast.success("Permintaan barang berhasil disimpan.");
    savedNomor.value = res?.data?.data?.nomor || formData.value.nomor;
    if (Object.keys(pendingGambar.value).length > 0) {
      await uploadPending(savedNomor.value);
    }
    showPrintDialog.value = true;
  },
});

const mintaKeItems = computed(() => {
  const boleh = MINTA_KE_BOLEH[formData.value.cabang];
  return boleh
    ? mintaKeOptions.filter((o) => boleh.includes(o.value))
    : mintaKeOptions;
});

onMounted(() => {
  if (!isEdit.value) {
    const bag = (authStore.user?.bagian || "").toUpperCase();
    if (jenisFromParam.value) {
      formData.value.jenis = jenisFromParam.value;
    } else if (bag === "GA") {
      formData.value.jenis = "ATK/RTK";
    } else if (bag === "TEKNISI" || bag === "IT") {
      formData.value.jenis = "SPAREPART";
      formData.value.bagian = bag;
    }

    if (!formData.value.mintaKe) {
      formData.value.mintaKe = normalizeCabang(
        MINTA_KE_DEFAULT[formData.value.cabang] ||
          (formData.value.cabang === "ALL"
            ? "P04"
            : formData.value.cabang || "P04"),
      );
      previousMintaKe.value = formData.value.mintaKe;
    }
  }
});

const targetCabang = computed(() =>
  normalizeCabang(formData.value.mintaKe || formData.value.cabang || "P04"),
);

const previousMintaKe = ref(initialData.mintaKe);

const onMintaKeChange = (val: string) => {
  const hasDetailContent = formData.value.details.some(
    (d: any) => d.kode && d.kode.trim() !== "",
  );
  if (hasDetailContent) {
    const confirmed = confirm(
      "Mengubah cabang tujuan 'Minta Ke' akan mereset rincian barang. Lanjutkan?",
    );
    if (!confirmed) {
      formData.value.mintaKe = previousMintaKe.value;
      return;
    }
    formData.value.details = [
      {
        kode: "",
        nama: "",
        satuan: "",
        butuh: 0,
        pemakaian: 0,
        pcs: 0,
        jumlah: 0,
        ket: "",
      },
    ];
  }
  previousMintaKe.value = val;
};

const isAccesories = computed(() => formData.value.jenis === "ACCESORIES");
const isSparepart = computed(() => formData.value.jenis === "SPAREPART");

// Cabang tanpa Gudang Produksi, SPK, dan MKA (sama dengan backend)
const CABANG_TANPA_SPK = ["P02", "P03", "P05"];
const tanpaSpk = computed(() =>
  CABANG_TANPA_SPK.includes(formData.value.cabang),
);

const showKolomButuh = computed(() => isAccesories.value && !tanpaSpk.value);

// -- HANDLER EVENT DARI MODAL --
const openGudangModal = () => {
  showGudangModal.value = true;
};
// Mengecek apakah gudang yang dipilih sedang dipending sebagian
const validateGudangPending = (gudangKode: string, flags: any) => {
  if (!flags.isPendingSebagian || flags.accPending === "Y") return null;

  if (
    (gudangKode === "GP001" || gudangKode === "GP015") &&
    flags.potong === "Y"
  )
    return "Cuting";
  if ((gudangKode === "GP002" || gudangKode === "GP017") && flags.cetak === "Y")
    return "Cetak";
  if (
    (gudangKode === "GP014" || gudangKode === "GP016") &&
    flags.bordir === "Y"
  )
    return "Bordir";
  if ((gudangKode === "GP003" || gudangKode === "GP018") && flags.jahit === "Y")
    return "Jahit";
  if (
    (gudangKode === "GP004" || gudangKode === "GP019") &&
    flags.finishing === "Y"
  )
    return "Finishing";

  return null;
};

const openSpkModal = () => {
  showSpkModal.value = true;
};
// Fungsi untuk memproses respon pemanggilan API validasi SPK
const onGudangSelected = (item: any) => {
  // Jika SPK sudah terisi, cek apakah gudang ini diblokir
  if (!tanpaSpk.value && formData.value.spk) {
    const pendingPart = validateGudangPending(
      item.Kode,
      formData.value.spkFlags,
    );
    if (pendingPart) {
      return toast.warning(
        `No.Spk tsb di pending dibagian ${pendingPart}.\nHubungi marketing jika akan tetap melanjutkan transaksi.`,
      );
    }
  }

  formData.value.gudangPeminta = item.Kode;
  formData.value.namaGudangPeminta = item.Nama;
};

// Fungsi untuk memproses respon pemanggilan API validasi SPK
const processSpkData = (
  resData: any,
  selectedSpkNomor: string,
  selectedSpkNama: string,
  selectedSpkJml: number,
) => {
  const { spk, mka, details, isBaruDobel, referensiBaru } = resData;

  formData.value.spk = selectedSpkNomor;
  formData.value.namaSpk = selectedSpkNama;
  formData.value.jumlahSpk = selectedSpkJml;

  if (spk && spk.Divisi) {
    formData.value.divisiSpk = spk.Divisi;
  }

  // Simpan data pending per-departemen
  if (spk) {
    formData.value.spkFlags = {
      isPendingSebagian: spk.Pending === "PENDING SEBAGIAN",
      accPending: spk.AccPending || "N",
      potong: spk.spk_ppotong || "N",
      cetak: spk.spk_pcetak || "N",
      bordir: spk.spk_pbordir || "N",
      jahit: spk.spk_pjahit || "N",
      finishing: spk.spk_pfinishing || "N",
    };
  }

  // Jika Gudang sudah dipilih sebelumnya, validasi dengan data SPK yang baru ditarik
  if (formData.value.gudangPeminta && !tanpaSpk.value) {
    const pendingPart = validateGudangPending(
      formData.value.gudangPeminta,
      formData.value.spkFlags,
    );
    if (pendingPart) {
      toast.warning(
        `No.Spk tsb di pending dibagian ${pendingPart}.\nHubungi marketing jika akan tetap melanjutkan transaksi.`,
      );
      // Kosongkan gudang karena bentrok dengan SPK yg pending
      formData.value.gudangPeminta = "";
      formData.value.namaGudangPeminta = "";
    }
  }

  if (mka) {
    formData.value.mkaNomor = mka.mkb_nomor;
    formData.value.mkaTanggal = formatDateLocal(mka.mkb_tanggal);
    toast.success("Data MKA berhasil ditarik otomatis.");
  } else {
    formData.value.mkaNomor = "";
    formData.value.mkaTanggal = "";
  }

  if (
    !isEdit.value &&
    formData.value.keterangan.toUpperCase().includes("BARU")
  ) {
    if (isBaruDobel) {
      toast.warning(
        `SPK dgn Divisi tsb sudah dibuatkan permintaan baru dengan nomor: ${referensiBaru}.\nAlihkan ke tambahan atau lainnya.`,
      );
      formData.value.keterangan = "TAMBAHAN";
    }
  }

  if (details && details.length > 0) {
    formData.value.details = details;
  }
};
const onSpkSelected = async (item: any) => {
  // Pengecekan: Apakah user mengganti SPK padahal tabel detail sudah ada isinya?
  const hasDetailContent = formData.value.details.some(
    (d: any) => d.kode && d.kode.trim() !== "",
  );

  if (hasDetailContent && formData.value.spk !== item.Nomor) {
    // Jika di Delphi: MessageDlg('Detail sudah ada! Yakin akan dilanjutkan?', ...)
    const confirmed = confirm(
      "Detail barang sudah ada!\nYakin ingin melanjutkan ganti SPK? (Detail akan ditimpa)",
    );
    if (!confirmed) return; // Batal ganti SPK
  }

  // Validasi SPK dan Tarik MKA dari Backend
  try {
    const res = await api.get(
      `/garmen/barang/permintaan/form/validate-spk/${encodeURIComponent(item.Nomor)}`,
    );

    // Lanjutkan proses data
    processSpkData(res.data.data, item.Nomor, item.Nama, item.Jumlah);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memvalidasi SPK.");
    // Kosongkan ulang form SPK karena gagal validasi (Misal pending / blm diACC CMO)
    formData.value.spk = "";
    formData.value.namaSpk = "";
    formData.value.jumlahSpk = 0;
    formData.value.divisiSpk = "";
    formData.value.mkaNomor = "";
    formData.value.mkaTanggal = "";
  }
};

// Fungsi untuk memvalidasi SPK (Sesuai Delphi) sebelum modal terbuka
const openBarangModal = (index: number) => {
  // Validasi khusus Accesories (Pengecualian untuk P03 dan P05)
  if (isAccesories.value && !tanpaSpk.value) {
    if (!formData.value.spk) {
      return toast.warning("SPK harus diisi dulu ya!");
    }
  }

  activeRowIndex.value = index;
  showBarangModal.value = true;
};

// Menangkap item barang yang dipilih
const onBarangSelected = (item: any) => {
  const i = activeRowIndex.value;
  const isDuplicate = formData.value.details.some(
    (d: any, idx: number) => idx !== i && d.kode === item.Kode,
  );
  if (isDuplicate) {
    return toast.error(`Kode ${item.Kode} sudah diinput di baris lain.`);
  }
  formData.value.details[i].kode = item.Kode;
  formData.value.details[i].nama = item.Nama;
  formData.value.details[i].satuan = item.Satuan;
  // [BARU] Sama seperti onBarangEnter — pindah fokus ke Jumlah
  focusDetailField(i, "jumlah");
};

const onBarangMultiSelected = async (list: any[]) => {
  const terisi = formData.value.details.filter(
    (d: any) => d.kode && d.kode.trim() !== "",
  );
  const sudahAda = new Set(terisi.map((d: any) => d.kode));
  const baru = list.filter((b) => !sudahAda.has(b.Kode));
  const dilewati = list.length - baru.length;

  if (!baru.length) {
    return toast.warning("Semua barang yang dipilih sudah ada di detail.");
  }

  formData.value.details = [
    ...terisi,
    ...baru.map((b) => ({
      kode: b.Kode,
      nama: b.Nama,
      satuan: b.Satuan,
      butuh: 0,
      pemakaian: 0,
      pcs: 0,
      jumlah: 0,
      ket: "",
    })),
  ];

  if (dilewati > 0) {
    toast.info(`${dilewati} barang dilewati karena sudah ada di detail.`);
  }

  // fokus ke Jumlah barang pertama yang baru masuk
  focusDetailField(terisi.length, "jumlah");
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: GUDANG PRODUKSI
// ─────────────────────────────────────────────

const onGudangKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    showGudangModal.value = true;
  }
};

const onGudangEnter = async () => {
  const kode = (formData.value.gudangPeminta || "").trim().toUpperCase();
  if (!kode) return;

  try {
    isLoading.value = true;
    const res = await mintaBarangFormService.getGudangByKode(
      kode,
      formData.value.cabang,
    );
    const item = res.data.data;
    onGudangSelected(item);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Kode gudang tidak ditemukan.");
    formData.value.gudangPeminta = "";
    formData.value.namaGudangPeminta = "";
  } finally {
    isLoading.value = false;
  }
};

const onJumlahEnter = async (index: number) => {
  const nextIndex = index + 1;
  // Baris berikutnya biasanya sudah ada (auto-trailing-row nambah baris
  // kosong begitu Kode baris ini terisi) — tapi jaga-jaga kalau belum
  // ke-render, tunggu sebentar.
  await nextTick();
  if (nextIndex < formData.value.details.length) {
    focusDetailField(nextIndex, "jumlah");
  }
};
const onKetEnter = async (index: number) => {
  // Baris terakhir: watcher auto-trailing-row sudah nambah baris kosong
  // baru di belakangnya — tunggu itu selesai, baru fokus ke Kode baris berikutnya
  await nextTick();
  const nextIndex = index + 1;
  if (nextIndex < formData.value.details.length) {
    focusDetailField(nextIndex, "kode");
  }
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: NO. SPK / MEMO
// ─────────────────────────────────────────────

const onSpkKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    showSpkModal.value = true;
  }
};

const onSpkEnter = async () => {
  const nomor = (formData.value.spk || "").trim().toUpperCase();
  if (!nomor) return;

  try {
    isLoading.value = true;
    const res = await api.get(
      `/garmen/barang/permintaan/form/validate-spk/${encodeURIComponent(nomor)}`,
    );
    const d = res.data.data;
    processSpkData(res.data.data, nomor, d.spk?.Nama || "", d.spk?.Jumlah || 0);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Nomor SPK tidak ditemukan.");
    formData.value.spk = "";
    formData.value.namaSpk = "";
    formData.value.jumlahSpk = 0;
    formData.value.divisiSpk = "";
    formData.value.mkaNomor = "";
    formData.value.mkaTanggal = "";
  } finally {
    isLoading.value = false;
  }
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: KODE BARANG DI GRID
// ─────────────────────────────────────────────

const onBarangKeydown = (e: KeyboardEvent, index: number) => {
  if (e.key === "F1") {
    e.preventDefault();
    openBarangModal(index);
  }
};

const onBarangEnter = async (index: number) => {
  const kode = (formData.value.details[index]?.kode || "").trim().toUpperCase();
  if (!kode) {
    openBarangModal(index);
    return;
  }
  try {
    isLoading.value = true;
    const res = await mintaBarangFormService.getBarangByKode(
      kode,
      formData.value.jenis,
      targetCabang.value,
      authStore.user?.bagian || "",
    );
    const item = res.data.data;
    const isDuplicate = formData.value.details.some(
      (d: any, idx: number) => idx !== index && d.kode === item.Kode,
    );
    if (isDuplicate) {
      toast.error(`Kode ${item.Kode} sudah diinput di baris lain.`);
      formData.value.details[index].kode = "";
      return;
    }
    formData.value.details[index].kode = item.Kode;
    formData.value.details[index].nama = item.Nama;
    formData.value.details[index].satuan = item.Satuan;
    // [BARU] Kode berhasil ditemukan -> langsung pindah fokus ke Jumlah
    await focusDetailField(index, "jumlah");
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Kode barang tidak ditemukan.");
    formData.value.details[index].kode = "";
    formData.value.details[index].nama = "";
    formData.value.details[index].satuan = "";
  } finally {
    isLoading.value = false;
  }
};

// ─────────────────────────────────────────────
// AUTO TRAILING ROW
// ─────────────────────────────────────────────

watch(
  () => formData.value.details,
  (rows) => {
    if (!rows || rows.length === 0) {
      addRow();
      return;
    }
    const lastRow = rows[rows.length - 1];
    if (lastRow.kode && lastRow.kode.trim() !== "") {
      addRow();
    }
  },
  { deep: true, immediate: true },
);

// Fungsi untuk mereset data saat Jenis Permintaan diubah
const onJenisChange = () => {
  // 1. Kosongkan grid detail
  formData.value.details = [
    {
      kode: "",
      nama: "",
      satuan: "",
      butuh: 0,
      pemakaian: 0,
      pcs: 0,
      jumlah: 0,
      ket: "",
    },
  ];

  // 2. Kosongkan info SPK dan Gudang jika sebelumnya Accesories
  formData.value.spk = "";
  formData.value.namaSpk = "";
  formData.value.jumlahSpk = 0;
  formData.value.divisiSpk = "";
  formData.value.mkaNomor = "";
  formData.value.mkaTanggal = "";
  formData.value.gudangPeminta = "";
  formData.value.namaGudangPeminta = "";
};

const skipCetak = () => {
  const currentPath = route.path;
  showPrintDialog.value = false;
  router
    .push({ name: "GarmenPermintaanBarang" })
    .catch(() => {})
    .then(() => {
      tabsStore.closeTab(currentPath);
    });
};

const doCetak = () => {
  const currentPath = route.path;
  const url = router.resolve({
    name: "MintaBarangPrint",
    params: { nomor: savedNomor.value },
  }).href;
  window.open(url, "_blank");
  showPrintDialog.value = false;
  router
    .push({ name: "GarmenPermintaanBarang" })
    .catch(() => {})
    .then(() => {
      tabsStore.closeTab(currentPath);
    });
};

// -- VALIDASI SEBELUM SIMPAN --
const validateSave = () => {
  if (!canSave.value)
    return toast.error("Anda tidak memiliki hak akses simpan.");

  // Validasi SPK & Gudang khusus Accesories (Pengecualian P03 dan P05)
  if (isAccesories.value && !tanpaSpk.value) {
    if (!formData.value.spk) return toast.warning("SPK harus di isi.");
    if (!formData.value.gudangPeminta)
      return toast.warning("Gudang Produksi belum di isi.");
  }

  // Validasi khusus Sparepart
  // if (isSparepart.value) {
  //   const bagian = authStore.user?.bagian?.toUpperCase() || "";
  //   if (bagian !== "TEKNISI" && bagian !== "IT") {
  //     return toast.error(
  //       "Hanya bagian Teknisi/IT yg diizinkan untuk menyimpan.",
  //     );
  //   }
  // }

  // Filter baris yang valid (Kode ada)
  const validDetails = formData.value.details.filter(
    (d: any) => d.kode && d.kode.trim() !== "",
  );

  if (validDetails.length === 0) {
    return toast.warning("Detail harus diisi.");
  }

  // Cek apakah ada barang yang jumlahnya 0
  if (validDetails.some((d: any) => Number(d.jumlah) <= 0)) {
    return toast.warning("Jumlah harus di isi!");
  }

  formData.value.details = validDetails;
  showSaveDialog.value = true;
};

// -- FUNGSI MANIPULASI GRID --
const addRow = () => {
  formData.value.details.push({
    kode: "",
    nama: "",
    satuan: "",
    butuh: 0,
    pemakaian: 0,
    pcs: 0,
    jumlah: 0,
    ket: "",
  });
};

const removeRow = (index: number) => {
  formData.value.details.splice(index, 1);
  if (formData.value.details.length === 0) addRow();
};

const hitungJumlah = (item: any) => {
  const pemakaian = Number(item.pemakaian) || 0;
  const pcs = Number(item.pcs) || 0;
  if (pemakaian > 0 && pcs > 0) item.jumlah = pemakaian * pcs;
};

const numFormat = (val: any) =>
  Number(val || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });
</script>

<template>
  <div class="tab-bar">
    <button
      type="button"
      class="tab-btn"
      :class="{ active: activeTab === 'transaksi' }"
      @click="activeTab = 'transaksi'"
    >
      Transaksi
    </button>
    <button
      type="button"
      class="tab-btn"
      :class="{ active: activeTab === 'gambar' }"
      @click="activeTab = 'gambar'"
    >
      Gambar
    </button>
  </div>
  <BaseForm
    v-show="activeTab === 'transaksi'"
    :title="formTitle"
    menuId="60"
    :icon="IconPackage"
    :is-loading="isLoading"
    :is-saving="isSaving"
    v-model:showSaveDialog="showSaveDialog"
    v-model:showCancelDialog="showCancelDialog"
    v-model:showCloseDialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #left-column>
      <div class="desktop-form-section header-section">
        <div class="text-caption font-weight-bold text-primary mb-2">
          HEADER PERMINTAAN
        </div>

        <v-text-field
          v-model="formData.nomor"
          label="Nomor Permintaan"
          readonly
          hide-details
          variant="outlined"
          density="compact"
          class="mb-2 bg-grey-lighten-4"
          placeholder="<--Kosong=Baru"
        />

        <div class="d-flex gap-2 mb-2">
          <v-text-field
            v-model="formData.tanggal"
            label="Tanggal"
            type="date"
            hide-details
            variant="outlined"
            density="compact"
            style="flex: 1"
          />
          <v-text-field
            v-model="formData.cabang"
            label="Cabang"
            readonly
            hide-details
            variant="outlined"
            density="compact"
            class="bg-grey-lighten-4"
            style="flex: 1"
          />
        </div>

        <v-select
          v-model="formData.mintaKe"
          :items="mintaKeItems"
          item-title="title"
          item-value="value"
          label="Minta Ke"
          :readonly="isEdit"
          hide-details
          variant="outlined"
          density="compact"
          :class="['mb-2', isEdit ? 'bg-grey-lighten-4' : '']"
          @update:modelValue="onMintaKeChange"
        />

        <v-select
          v-model="formData.jenis"
          :items="jenisOptions"
          label="Jenis Permintaan"
          :readonly="isEdit"
          hide-details
          variant="outlined"
          density="compact"
          :class="['mb-2', isEdit ? 'bg-grey-lighten-4' : '']"
          @update:modelValue="onJenisChange"
        />

        <v-text-field
          v-if="isSparepart"
          v-model="formData.bagian"
          label="Bagian"
          readonly
          hide-details
          variant="outlined"
          density="compact"
          class="mb-2 bg-grey-lighten-4"
        />

        <v-textarea
          v-model="formData.keterangan"
          label="Keterangan"
          hide-details
          variant="outlined"
          density="compact"
          rows="2"
          class="mb-2"
        />
      </div>

      <!-- Section Gudang, SPK & MKA -->
      <div v-if="isAccesories && !tanpaSpk" class="desktop-form-section mt-2">
        <div class="tm-sec-title">INFO GUDANG, SPK & MKA</div>

        <!-- ── Gudang Produksi ── -->
        <div class="info-field-group">
          <label class="info-lbl">Gudang Produksi</label>
          <div class="info-inp-wrap">
            <div class="info-igrp">
              <input
                v-model="formData.gudangPeminta"
                class="info-inp info-inp-blue"
                placeholder="F1 / kode + Enter"
                @keydown="onGudangKeydown"
                @keydown.enter.prevent="onGudangEnter"
              />
              <button
                type="button"
                class="info-btn"
                title="Cari Gudang (F1)"
                @click="showGudangModal = true"
              >
                <IconSearch :size="13" color="#1565c0" />
              </button>
            </div>
            <div
              v-if="formData.namaGudangPeminta"
              class="info-nama"
              :title="formData.namaGudangPeminta"
            >
              {{ formData.namaGudangPeminta }}
            </div>
          </div>
        </div>

        <!-- ── No. SPK / Memo ── -->
        <div class="info-field-group">
          <label class="info-lbl">No. SPK / Memo</label>
          <div class="info-inp-wrap">
            <div class="info-igrp">
              <input
                v-model="formData.spk"
                class="info-inp info-inp-blue"
                placeholder="F1 / nomor + Enter"
                @keydown="onSpkKeydown"
                @keydown.enter.prevent="onSpkEnter"
              />
              <button
                type="button"
                class="info-btn"
                title="Cari SPK (F1)"
                @click="showSpkModal = true"
              >
                <IconSearch :size="13" color="#1565c0" />
              </button>
            </div>
            <div
              v-if="formData.namaSpk"
              class="info-nama"
              :title="formData.namaSpk"
            >
              {{ formData.namaSpk }}
            </div>
          </div>
        </div>

        <!-- ── Jml SPK ── -->
        <div class="info-field-group">
          <label class="info-lbl">Jml SPK</label>
          <div class="info-inp-wrap">
            <input
              :value="formData.jumlahSpk"
              readonly
              class="info-inp info-ro"
              style="width: 70px; text-align: right"
            />
          </div>
        </div>

        <!-- ── Divisi ── -->
        <div class="info-field-group">
          <label class="info-lbl">Divisi</label>
          <div class="info-inp-wrap">
            <input
              :value="formData.divisiSpk"
              readonly
              class="info-inp info-ro"
              style="width: 100%"
              :title="formData.divisiSpk"
            />
          </div>
        </div>

        <!-- ── No. MKA ── -->
        <div class="info-field-group">
          <label class="info-lbl">No. MKA</label>
          <div class="info-inp-wrap">
            <input
              :value="formData.mkaNomor || '—'"
              readonly
              class="info-inp info-ro"
              style="width: 100%"
            />
          </div>
        </div>

        <!-- ── Tgl. MKA ── -->
        <div class="info-field-group" style="margin-bottom: 0">
          <label class="info-lbl">Tgl. MKA</label>
          <div class="info-inp-wrap">
            <input
              :value="formData.mkaTanggal"
              type="date"
              readonly
              class="info-inp info-ro"
              style="width: 100%; box-sizing: border-box"
            />
          </div>
        </div>
      </div>
    </template>

    <template #right-column>
      <v-card border flat class="d-flex flex-column h-100">
        <div
          class="bg-blue-grey-darken-3 text-white px-3 py-2 font-weight-bold text-caption d-flex align-center justify-space-between"
        >
          <div class="d-flex align-center">
            <IconListDetails :size="14" :stroke-width="1.7" class="mr-2" />
            Detail Barang Diminta
          </div>
          <v-btn size="x-small" color="success" variant="flat" @click="addRow">
            <template #prepend
              ><IconPlus :size="13" :stroke-width="2"
            /></template>
            Tambah Baris
          </v-btn>
        </div>
        <div style="overflow: auto; flex-grow: 1; background: #fff">
          <table class="manksi-table">
            <thead>
              <tr>
                <th width="40">No.</th>
                <th width="140">Kode</th>
                <th>Nama Barang</th>
                <th width="60">Satuan</th>
                <th width="70" v-if="showKolomButuh">Butuh</th>
                <th width="90" class="bg-yellow-darken-2">Jumlah</th>
                <th width="200" class="bg-yellow-darken-2">Keterangan</th>
                <th width="40" class="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, index) in formData.details"
                :key="index"
                @focusin="gambarRowIndex = Number(index)"
                @click="gambarRowIndex = Number(index)"
              >
                <td class="text-center bg-grey-lighten-4">
                  {{ Number(index) + 1 }}
                </td>
                <td class="bg-yellow-lighten-5">
                  <div class="cell-kode-wrap">
                    <input
                      v-model="formData.details[Number(index)].kode"
                      class="cell-input"
                      placeholder="F1 / kode"
                      style="
                        text-transform: uppercase;
                        font-weight: 600;
                        color: #1565c0;
                      "
                      @keydown="onBarangKeydown($event, Number(index))"
                      @keydown.enter.prevent="onBarangEnter(Number(index))"
                    />
                    <button
                      type="button"
                      class="cell-search-btn"
                      @click="openBarangModal(Number(index))"
                      title="Cari Barang (F1)"
                    >
                      <IconSearch :size="12" color="#1565c0" />
                    </button>
                  </div>
                </td>
                <td
                  class="bg-grey-lighten-4 px-2 text-truncate"
                  style="max-width: 180px"
                >
                  {{ item.nama }}
                </td>
                <td class="text-center bg-grey-lighten-4">{{ item.satuan }}</td>

                <td
                  class="tr bg-grey-lighten-4 px-2 font-weight-bold"
                  v-if="showKolomButuh"
                >
                  {{ numFormat(item.butuh) }}
                </td>

                <!-- Input Pemakaian dan Pcs dihapus -->

                <td class="bg-yellow-lighten-5">
                  <input
                    type="number"
                    v-model.number="item.jumlah"
                    class="cell-input tr fw-bold"
                    min="0"
                    step="any"
                    v-select-on-focus
                    :ref="
                      (el) => setDetailFieldRef(el, Number(index), 'jumlah')
                    "
                    @keydown.enter.prevent="onJumlahEnter(Number(index))"
                  />
                </td>
                <td class="bg-yellow-lighten-5">
                  <input
                    v-model="item.ket"
                    class="cell-input"
                    placeholder="..."
                    :ref="(el) => setDetailFieldRef(el, Number(index), 'ket')"
                    @keydown.enter.prevent="onKetEnter(Number(index))"
                  />
                </td>
                <td class="text-center">
                  <v-btn
                    size="x-small"
                    variant="text"
                    color="error"
                    @click="removeRow(Number(index))"
                  >
                    <IconTrash :size="14" :stroke-width="1.7" />
                  </v-btn>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </v-card>
    </template>
  </BaseForm>

  <div v-show="activeTab === 'gambar'" class="gambar-tab-wrap">
    <div v-if="!activeItem?.kode" class="gambar-kosong">
      Pilih baris barang di tab Transaksi terlebih dahulu.
    </div>
    <template v-else>
      <p class="gambar-judul">
        Gambar untuk:
        <strong>{{ activeItem.kode }} - {{ activeItem.nama }}</strong>
      </p>
      <div class="gambar-preview-box">
        <img
          v-if="punyaGambar"
          :src="gambarUrl"
          class="gambar-preview"
          alt="Preview gambar"
        />
        <span v-else class="gambar-kosong">Belum ada gambar</span>
      </div>
      <p v-if="pendingAktif" class="gambar-info">
        Gambar ini belum diupload. Akan diupload otomatis setelah dokumen
        disimpan.
      </p>
      <div class="gambar-actions">
        <input
          ref="gambarFileInputRef"
          type="file"
          accept="image/*"
          hidden
          @change="onGambarFileSelected"
        />
        <v-btn
          size="small"
          color="primary"
          :loading="isUploadingGambar"
          @click="triggerGambarUpload"
        >
          Upload Gambar
        </v-btn>
        <v-btn
          v-if="punyaGambar"
          size="small"
          color="error"
          variant="outlined"
          @click="onHapusGambarItem"
        >
          Hapus Gambar
        </v-btn>
      </div>
    </template>
  </div>

  <!-- Pemasangan Modals -->
  <GudangProduksiSearchModal
    v-model="showGudangModal"
    :cabang="formData.cabang"
    @selected="onGudangSelected"
  />

  <SpkSearchModal v-model="showSpkModal" @selected="onSpkSelected" />

  <BarangGarmenSearchModal
    v-model="showBarangModal"
    :jenis="formData.jenis"
    :cabang="targetCabang"
    multiple
    @selected="onBarangSelected"
    @selected-multiple="onBarangMultiSelected"
  />

  <v-dialog v-model="showPrintDialog" max-width="400px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white pa-3">
        Simpan Berhasil
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        Permintaan barang <b>{{ savedNomor }}</b> berhasil disimpan.<br />
        Ingin mencetak transaksi ini sekarang?
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" color="error" @click="skipCetak">Tidak</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="elevated" @click="doCetak">
          Ya, Cetak
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.h-100 {
  height: 100%;
}
.gap-2 {
  gap: 8px;
}
.manksi-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 11px;
}
.manksi-table th {
  background: #f5f6f8;
  border-bottom: 2px solid #cfd8dc;
  border-right: 1px solid #e0e0e0;
  padding: 6px 8px;
  text-align: left;
  font-weight: 700;
  color: #37474f;
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 2;
}
.manksi-table td {
  border-bottom: 1px solid #eeeeee;
  border-right: 1px solid #eeeeee;
  padding: 0;
  height: 28px;
  vertical-align: middle;
}
.cell-input {
  width: 100%;
  height: 100%;
  border: none;
  background: transparent;
  padding: 0 8px;
  outline: none;
  font-family: inherit;
  font-size: inherit;
  color: inherit;
}
.cell-input:focus {
  background-color: #fff3e0;
  box-shadow: inset 0 0 0 1px #ff9800;
}
.tr {
  text-align: right;
}
.fw-bold {
  font-weight: 600;
  color: #1565c0;
}
.cursor-pointer {
  cursor: pointer;
}

.tm-sec-title {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #1565c0;
  margin-bottom: 6px;
}

/* Kode barang di grid */
.cell-kode-wrap {
  display: flex;
  align-items: center;
  height: 100%;
  width: 100%;
}
.cell-kode-wrap .cell-input {
  flex: 1;
}
.cell-search-btn {
  width: 24px;
  min-width: 24px;
  height: 100%;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #e0e0e0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.cell-search-btn:hover {
  background: #bbdefb;
}
.desktop-form-section:last-child {
  margin-bottom: 0;
}

.ml-1 {
  margin-left: 4px;
}

.w-100 {
  width: 100%;
}

/* ── Fix footer — tidak ada area kosong putih ── */
.desktop-form-section {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 10px 12px;
}

/* Pastikan section terakhir tidak ada margin extra */
.desktop-form-section.mt-2:last-child {
  margin-bottom: 0;
  padding-bottom: 10px;
}

/* Tgl MKA input penuh */
.info-field-group:last-child .info-inp {
  width: 100%;
  box-sizing: border-box;
}

/* Hapus gap kosong di bawah section terakhir */
.left-column > *:last-child,
aside > *:last-child {
  margin-bottom: 0 !important;
}

/* ── INFO GUDANG/SPK/MKA — Layout Responsif ── */
.info-field-group {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 6px;
  min-height: 28px;
  flex-wrap: wrap; /* wrap di layar kecil */
}

.info-lbl {
  width: 110px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #37474f;
  white-space: nowrap;
  padding-top: 5px;
}

.info-inp-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

/* Baris inline (jml + divisi) */
.info-row-inline {
  flex-direction: row;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
  overflow: hidden;
}
.info-row-inline .info-inp:first-child {
  width: 55px !important;
  min-width: 55px;
  flex-shrink: 0;
}

.info-sep {
  font-size: 11px;
  font-weight: 500;
  color: #555;
  white-space: nowrap;
  flex-shrink: 0;
  padding: 0 2px;
}

.info-row-inline .info-inp:last-child {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-igrp {
  display: flex;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  height: 28px;
  width: 100%;
}

.info-inp {
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 0 7px;
  font-size: 11px;
  outline: none;
  background: white;
  color: #212121;
  box-sizing: border-box;
  font-family: inherit;
  min-width: 0;
}

/* Di dalam igrp, hapus border karena sudah dari wrapper */
.info-igrp .info-inp {
  border: none;
  border-radius: 0;
  flex: 1;
  height: 100%;
}

.info-inp-blue {
  background: #ddeeff !important;
  font-weight: 600;
  text-transform: uppercase;
}
.info-inp-blue::placeholder {
  font-weight: 400;
  text-transform: none;
  color: #90a4ae;
}

.info-ro {
  background: #f0f0f0 !important;
  color: #555 !important;
}

/* Tombol search — selalu terlihat, tidak terpotong */
.info-btn {
  width: 30px;
  min-width: 30px;
  height: 100%;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.info-btn:hover {
  background: #bbdefb;
}

/* Nama hasil lookup — tampil di bawah input */
.info-nama {
  font-size: 11px;
  color: #1565c0;
  font-weight: 600;
  padding: 2px 6px;
  background: #f0f7ff;
  border: 1px solid #bbdefb;
  border-radius: 3px;
  min-height: 20px;
  /* Izinkan wrap agar nama panjang tidak terpotong */
  white-space: normal;
  overflow: visible;
  word-break: break-word;
  line-height: 1.4;
}

/* ── Responsif: layar < 480px ── */
@media (max-width: 480px) {
  .info-field-group {
    flex-direction: column;
    gap: 3px;
  }
  .info-lbl {
    width: 100%;
    padding-top: 0;
  }
  .info-inp-wrap {
    width: 100%;
  }
  .info-row-inline {
    flex-direction: row; /* tetap inline untuk jml+divisi */
  }
}

/* ── Fix cell kode di grid — tidak terpotong ── */
.cell-kode-wrap {
  display: flex;
  align-items: center;
  height: 100%;
  width: 100%;
  overflow: hidden;
}
.cell-kode-wrap .cell-input {
  flex: 1;
  min-width: 0;
}
.cell-search-btn {
  width: 26px;
  min-width: 26px;
  height: 100%;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #e0e0e0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.cell-search-btn:hover {
  background: #bbdefb;
}
.tab-bar {
  display: flex;
  gap: 4px;
  padding: 6px 8px 0;
  background: #f5f5f5;
}
.tab-btn {
  padding: 6px 16px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid #e0e0e0;
  border-bottom: none;
  background: #eee;
  color: #666;
  border-radius: 4px 4px 0 0;
  cursor: pointer;
}
.tab-btn.active {
  background: white;
  color: #1565c0;
  border-color: #1565c0;
}
.gambar-tab-wrap {
  background: white;
  border: 1px solid #e0e0e0;
  padding: 16px;
  min-height: 400px;
  font-size: 11px;
}
.gambar-judul {
  margin-bottom: 8px;
}
.gambar-kosong {
  color: #9e9e9e;
  text-align: center;
  padding: 32px 0;
}
.gambar-preview-box {
  width: 100%;
  max-width: 500px;
  min-height: 300px;
  border: 1px solid #ccc;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 12px;
  background: #fafafa;
}
.gambar-preview {
  max-width: 100%;
  max-height: 400px;
  object-fit: contain;
}
.gambar-info {
  text-align: center;
  color: #f57c00;
  margin-bottom: 8px;
}
.gambar-actions {
  display: flex;
  gap: 8px;
  justify-content: center;
}
</style>
