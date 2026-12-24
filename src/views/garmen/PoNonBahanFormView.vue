<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { poNonBahanFormService } from "@/services/garmen/poNonBahanFormService";
import type { SatuanExtOpsi } from "@/services/pembelian/poBahanFormService";
import api from "@/services/api";
import { IconFileInvoice, IconSearch, IconPrinter } from "@tabler/icons-vue";

// Import komponen lookup search modal yang sudah ada di proyek Anda
import PermintaanBeliSearchModal from "@/components/lookups/PermintaanBeliSearchModal.vue";
import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";
import BarangGarmenSearchModal from "@/components/lookups/BarangGarmenSearchModal.vue";

const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const tabsStore = useTabsStore();

const isEditMode = computed(() => !!route.params.nomor);
const formJenis = ref(
  typeof route.params.jenis === "string" ? route.params.jenis : "ACCESORIES",
);
const todayLocal = new Date().toLocaleDateString("sv-SE");

// --- LOOKUP CONTROL STATE ---
const showMintaModal = ref(false);
const showSupModal = ref(false);
const showBarangModal = ref(false);
const KECAB_ASET = "P04"; // sama dengan backend: Aset selalu masuk P04
const MAX_KET = 200; // sama dengan backend (pod_ket)

const defaultData = {
  header: {
    po_nomor: "",
    po_jenis: formJenis.value,
    po_tanggal: todayLocal,
    po_kecab: "",
    po_tujuan_turun: "P04",
    po_direksi: 0,
    po_sup_kode: "",
    sup_nama: "",
    sup_alamat: "",
    sup_kota: "",
    po_ppn: 0,
    po_disc_tipe: "N",
    po_disc_nilai: 0,
    po_mata_uang: "IDR",
    po_kurs: 0,
    po_kurs_inv_nomor: "",
    po_kurs_inv_tgl: "",
    bolehUbahKurs: 1,
    po_ket: "",
    po_status: "",
    pin_status: "",
    isTutupBuku: false,
    hasBpb: false,
  },
  items: [] as any[],
};

// Input "Panggil Permintaan" (bukan bagian formData)
const mintaInput = ref("");

interface CabangTujuan {
  Kode: string;
  Nama: string;
  Alamat?: string | null;
}

const tujuanTurunOptions = ref<{ value: string; label: string }[]>([]);
// Gudang garmen penerima BPB; Tujuan Turun lain hanya referensi supplier
const GUDANG_GARMEN = ["P02", "P04"];

onMounted(async () => {
  try {
    const res = await api.get<{ data: CabangTujuan[] }>(
      "/lookups/cabang-pabrik",
      { params: { type: "po-tujuan-turun" } },
    );
    tujuanTurunOptions.value = (res.data.data || []).map((c) => ({
      value: c.Kode,
      label: `${c.Kode} - ${c.Nama}`,
    }));
  } catch {
    toast.error("Gagal memuat daftar Tujuan Turun.");
  }
});

const showPrintDialog = ref(false);
const nomorToPrint = ref("");

// Hak Akses Flags dari Token User
// ⚠️ Sama pola PO Bahan: panel Supplier disembunyikan (bukan
// dihapus dari formData) kalau user gak punya izin lihatSup —
// replikasi semangat `if zLihatSup=0` di ufrmBrowsePO (walau form
// PO Garmen sendiri di Delphi tidak eksplisit nge-toggle gbsup.Visible,
// diseragamkan dengan pola PO Bahan sesuai keputusan). TIDAK ada
// bypass tambahan berdasarkan bagian user (mis. "FINANCE") — cukup
// flag lihatSup murni, konsisten sama semua modul lain yang sudah
// diaudit.
const canSeeSup = computed(() => authStore.user?.flags.lihatSup === 1);
const canSeeBeli = computed(() => authStore.user?.flags.lihatBeli === 1);

// --- HELPER FORMATTING UTK METRIC DAN KATA DI TEMPLATE ---
const formatQty = (val: any) => {
  return Number(val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const subtotal = computed(() =>
  formData.value.items.reduce(
    (sum: number, item: any) => sum + (Number(item.total) || 0),
    0,
  ),
);
const diskonNilai = computed(() => {
  const h = formData.value.header;
  const n = Number(h.po_disc_nilai) || 0;
  return h.po_disc_tipe === "P" ? Math.round(subtotal.value * n) / 100 : n;
});
const dasarPpn = computed(() => subtotal.value - diskonNilai.value);
const ppnNilai = computed(
  () => (dasarPpn.value * (Number(formData.value.header.po_ppn) || 0)) / 100,
);
const grandTotal = computed(() => dasarPpn.value + ppnNilai.value);

// Ganti tipe diskon: nilai dikosongkan supaya angka Rp tidak terbawa jadi persen
const setDiscTipe = (t: "N" | "P") => {
  if (!bolehPanggil.value || formData.value.header.po_disc_tipe === t) return;
  formData.value.header.po_disc_tipe = t;
  formData.value.header.po_disc_nilai = 0;
};

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);

// Angka gaya id-ID: "." pemisah ribuan, "," desimal
const bulat = (n: number, desimal: number) =>
  Math.round(n * 10 ** desimal) / 10 ** desimal;

// Titik dan koma sama-sama diterima sebagai pemisah desimal.
// - Ada dua-duanya: yang paling kanan = desimal, satunya = ribuan ("1.234,56" / "1,234.56")
// - Hanya koma: satu koma = desimal, beberapa koma = ribuan
// - Hanya titik: beberapa titik = ribuan ("1.234.567"); satu titik = desimal,
//   KECUALI polanya jelas ribuan (1-3 digit tanpa awalan 0 + tepat 3 digit di
//   belakang titik, mis. "1.500" = 1500, sama seperti tampilan hasil format)
// Teks tidak valid → null (harga dianggap belum diisi), bukan 0 / "barang gratis".
const parseAngka = (raw: string): number | null => {
  const t = raw.replace(/\s/g, "");
  if (t === "") return null;

  const iKoma = t.lastIndexOf(",");
  const iTitik = t.lastIndexOf(".");
  let s = t;

  if (iKoma >= 0 && iTitik >= 0) {
    s =
      iKoma > iTitik
        ? t.replace(/\./g, "").replace(",", ".")
        : t.replace(/,/g, "");
  } else if (iKoma >= 0) {
    s = t.split(",").length > 2 ? t.replace(/,/g, "") : t.replace(",", ".");
  } else if (iTitik >= 0) {
    const bagian = t.split(".");
    const ribuan =
      bagian.length > 2 ||
      (/^[1-9]\d{0,2}$/.test(bagian[0]) && bagian[1].length === 3);
    s = ribuan ? t.replace(/\./g, "") : t;
  }

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const toEditText = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : String(v).replace(".", ",");

const formatHarga = (val: any) => {
  if (val === null || val === undefined || val === "") return "";
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6 }).format(
    Number(val) || 0,
  );
};

// Teks yang sedang diketik disimpan di hargaEdit/totalEdit supaya koma
// tidak hilang saat di-render ulang; null = tampilkan versi terformat.
const onHargaInput = (e: Event, idx: number) => {
  const row = formData.value.items[idx];
  const raw = (e.target as HTMLInputElement).value;
  row.hargaEdit = raw;
  const n = parseAngka(raw);
  row.harga = n === null ? null : bulat(n, 4);
  recalcTotal(idx);
};

const onHargaFocus = (e: Event, idx: number) => {
  const input = e.target as HTMLInputElement;
  const row = formData.value.items[idx];
  const teks = toEditText(row.harga);
  input.value = teks;
  row.hargaEdit = teks;
  input.select();
};

const onHargaBlur = (e: Event, idx: number) => {
  const row = formData.value.items[idx];
  row.hargaEdit = null;
  (e.target as HTMLInputElement).value = formatHarga(row.harga);
};

// Total diisi langsung → harga menyesuaikan (total / qty, 4 desimal)
const onTotalInput = (e: Event, idx: number) => {
  const row = formData.value.items[idx];
  const raw = (e.target as HTMLInputElement).value;
  row.totalEdit = raw;
  const n = parseAngka(raw);
  row.total = n === null ? 0 : bulat(n, 2);
  const qty = Number(row.jumlah) || 0;
  if (n !== null && qty > 0) {
    row.harga = bulat(row.total / qty, 4);
    row.hargaEdit = null;
  }
};

const onTotalFocus = (e: Event, idx: number) => {
  const input = e.target as HTMLInputElement;
  const row = formData.value.items[idx];
  const teks = toEditText(Number(row.total) || 0);
  input.value = teks;
  row.totalEdit = teks;
  input.select();
};

const onTotalBlur = (e: Event, idx: number) => {
  const row = formData.value.items[idx];
  const kosong = parseAngka(String(row.totalEdit ?? "")) === null; // kosong atau tidak valid
  row.totalEdit = null;
  if (kosong) recalcTotal(idx); // total dikosongkan → kembali dari harga × qty
  (e.target as HTMLInputElement).value = formatCurrency(Number(row.total) || 0);
};
// Enter di kolom Harga → pindah ke Harga baris berikutnya yang bisa diedit
const onHargaEnter = (e: KeyboardEvent) => {
  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>(
      "input.harga-inp:not([readonly])",
    ),
  );
  const i = inputs.indexOf(e.target as HTMLInputElement);
  if (i >= 0 && i < inputs.length - 1) inputs[i + 1].focus();
};

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  fetchData,
  executeSave,
  executeCancel,
  executeClose,
} = useForm({
  menuId: "66",
  initialData: defaultData,
  onFormReset: () => {
    formJenis.value =
      typeof route.params.jenis === "string"
        ? route.params.jenis
        : "ACCESORIES";
    formData.value.header = {
      po_nomor: "",
      po_jenis: formJenis.value,
      po_tanggal: todayLocal,
      po_kecab: "",
      po_tujuan_turun: "P04",
      po_direksi: 0,
      po_sup_kode: "",
      sup_nama: "",
      sup_alamat: "",
      sup_kota: "",
      po_ppn: 0,
      po_disc_tipe: "N",
      po_disc_nilai: 0,
      po_mata_uang: "IDR",
      po_kurs: 0,
      po_kurs_inv_nomor: "",
      po_kurs_inv_tgl: "",
      bolehUbahKurs: 1,
      po_ket: "",
      po_status: "",
      pin_status: "",
      isTutupBuku: false,
      hasBpb: false,
    };
    formData.value.items = [];
    mintaInput.value = "";
    showMintaModal.value = false;
    showSupModal.value = false;
    showBarangModal.value = false;
    showPrintDialog.value = false;
    nomorToPrint.value = "";
  },
  fetchApi: async () => {
    const res = await poNonBahanFormService.getDetail(
      route.params.nomor as string,
    );
    const d = res.data.data;
    formJenis.value = d.header.po_jenis;

    return {
      header: {
        ...d.header,
        po_ppn: Number(d.header.po_ppn) || 0,
        po_disc_tipe: d.header.po_disc_tipe === "P" ? "P" : "N",
        po_disc_nilai: Number(d.header.po_disc_nilai) || 0,
        po_direksi: Number(d.header.po_direksi) || 0,
        po_mata_uang: d.header.po_mata_uang === "USD" ? "USD" : "IDR",
        po_kurs: Number(d.header.po_kurs) || 0,
        po_kurs_inv_nomor: d.header.po_kurs_inv_nomor || "",
        po_kurs_inv_tgl: d.header.po_kurs_inv_tgl
          ? String(d.header.po_kurs_inv_tgl).slice(0, 10)
          : "",
        bolehUbahKurs: Number(d.header.bolehUbahKurs) === 1 ? 1 : 0,
      },
      items: d.detail.map((item: any) => ({
        mbNomor: item.mbNomor || "",
        Kode: item.Kode || item.kode || "",
        Nama: item.Nama,
        Satuan: item.Satuan,
        namaExt: item.namaExt || item.Nama,
        ket: item.ket,
        kegunaan: item.kegunaan,
        minta: item.minta,
        sudah: item.sudah,
        belum: item.belum,
        bpb: item.bpb,
        jumlah: item.jumlah,
        harga: item.harga,
        satuanExt: item.satuanExt || "",
        qtyExt: Number(item.qtyExt) || null,
        hargaExt: Number(item.hargaExt) || null,
        hargaUsd:
          item.hargaUsd === null || item.hargaUsd === undefined
            ? null
            : Number(item.hargaUsd),
        // Faktor tidak disimpan: diturunkan dari Jumlah master / Qty Ext
        faktorExt:
          Number(item.qtyExt) > 0 && Number(item.jumlah) > 0
            ? bulat(Number(item.jumlah) / Number(item.qtyExt), 8)
            : null,
        total:
          Number(item.qtyExt) > 0
            ? bulat(
                (Number(item.qtyExt) || 0) * (Number(item.hargaExt) || 0),
                2,
              )
            : bulat((Number(item.jumlah) || 0) * (Number(item.harga) || 0), 2),
      })),
    };
  },
  submitApi: async (data: any) => {
    return await poNonBahanFormService.saveData({
      isEdit: isEditMode.value,
      po_nomor: data.header.po_nomor,
      po_jenis: formJenis.value,
      po_tanggal: data.header.po_tanggal,
      po_kecab: data.header.po_kecab,
      po_tujuan_turun: data.header.po_tujuan_turun,
      po_direksi: Number(data.header.po_direksi) || 0,
      po_ppn: Number(data.header.po_ppn) || 0,
      po_disc_tipe: data.header.po_disc_tipe === "P" ? "P" : "N",
      po_disc_nilai: Number(data.header.po_disc_nilai) || 0,
      po_ket: data.header.po_ket,
      po_sup_kode: data.header.po_sup_kode,
      po_mata_uang: data.header.po_mata_uang === "USD" ? "USD" : "IDR",
      po_kurs: Number(data.header.po_kurs) || 0,
      detail: data.items,
    });
  },
  onSuccess: (res: any) => {
    toast.success("PO Berhasil disimpan!");
    const noTersimpan =
      res.data?.data?.po_nomor || formData.value.header.po_nomor;
    nomorToPrint.value = noTersimpan;
    showPrintDialog.value = true;
  },
});

const isDetailRinci = computed(() =>
  ["SPAREPART", "ATK/RTK", "ASET"].includes(String(formJenis.value)),
);

// --- LOOKUP CALLBACKS ---
const isDireksi = computed(
  () => Number(formData.value.header.po_direksi) === 1,
);

// Flag terkunci: mode Ubah, sudah ada BPB / tutup buku, atau grid sudah berisi
const direksiTerkunci = computed(
  () =>
    isEditMode.value ||
    !!formData.value.header.hasBpb ||
    !!formData.value.header.isTutupBuku ||
    formData.value.items.length > 0,
);

// PO terkunci (BPB/CLOSE) yang sudah di-ACC lewat pengajuan ubah: isi baris dibuka sekali
const bukaKunciPin = computed(() => formData.value.header.pin_status === "ACC");
const barisKunci = (item: any) => Number(item.bpb) > 0 && !bukaKunciPin.value;
const kunciIsi = computed(
  () =>
    (!!formData.value.header.hasBpb && !bukaKunciPin.value) ||
    !!formData.value.header.isTutupBuku,
);

const bolehPanggil = computed(() => !kunciIsi.value);
const bolehPanggilMinta = computed(
  () => bolehPanggil.value && !isDireksi.value,
);
const bolehCariBarang = computed(() => bolehPanggil.value && isDireksi.value);

// PO direksi tidak punya permintaan: cabang penerima = Tujuan Turun bila gudang garmen,
// selain itu (dan Aset) selalu P04. Sama dengan backend.
const kecabDireksi = computed(() => {
  if (String(formJenis.value) === "ASET") return KECAB_ASET;
  const tujuan = formData.value.header.po_tujuan_turun;
  return GUDANG_GARMEN.includes(tujuan) ? tujuan : KECAB_ASET;
});

watch(
  [isDireksi, () => formData.value.header.po_tujuan_turun, formJenis],
  () => {
    if (isDireksi.value) formData.value.header.po_kecab = kecabDireksi.value;
    else if (!formData.value.items.length) formData.value.header.po_kecab = "";
  },
);

interface BarangPilihan {
  Kode: string;
  Nama: string;
  Satuan: string;
}

const tambahBarang = (list: BarangPilihan[]) => {
  if (!bolehCariBarang.value) return;
  const ada = new Set(
    formData.value.items.map((i: { Kode: string }) => i.Kode),
  );
  const baru = list
    .filter((b) => !ada.has(b.Kode))
    .map((b) => ({
      mbNomor: "",
      Kode: b.Kode,
      Nama: b.Nama,
      Satuan: b.Satuan,
      namaExt: b.Nama,
      ket: "",
      kegunaan: "",
      minta: 0,
      sudah: 0,
      belum: 0,
      bpb: 0,
      jumlah: 0,
      harga: null,
      hargaUsd: null,
      total: 0,
      satuanExt: "",
      qtyExt: null,
      hargaExt: null,
      faktorExt: null,
    }));
  if (!baru.length) {
    toast.info("Semua barang yang dipilih sudah ada di PO.");
    return;
  }
  formData.value.items.push(...baru);
};

const onBarangKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (bolehCariBarang.value) showBarangModal.value = true;
  }
};

// Tambah item satu nomor permintaan ke grid. Boleh berkali-kali dengan nomor
// berbeda; item yang sudah ada di grid (permintaan + kode) dilewati.
const tambahPermintaan = async (nomorInput: string) => {
  const nomor = nomorInput.trim();
  const hdr = formData.value.header;
  if (!nomor || !bolehPanggilMinta.value) return;

  try {
    isLoading.value = true;
    const res = await poNonBahanFormService.getPermintaanDetail(
      nomor,
      hdr.po_nomor,
    );
    const rows: any[] = res.data.data || [];
    const kecab = rows[0]?.kecab || "";
    if (hdr.po_kecab && kecab && hdr.po_kecab !== kecab) {
      toast.warning(
        `Cabang tujuan permintaan ${nomor} (${kecab}) berbeda dengan PO ini (${hdr.po_kecab}). Tidak bisa digabung.`,
      );
      return;
    }
    const ada = new Set(
      formData.value.items.map((i: any) => `${i.mbNomor}|${i.Kode}`),
    );
    const baru = rows
      .filter((r) => !ada.has(`${r.mbNomor}|${r.Kode}`))
      .map((r) => ({
        ...r,
        hargaUsd: null,
        satuanExt: "",
        qtyExt: null,
        hargaExt: null,
        faktorExt: null,
      }));
    if (!baru.length) {
      toast.info("Semua item permintaan ini sudah ada di PO.");
      return;
    }
    if (!hdr.po_kecab) hdr.po_kecab = kecab;

    // Permintaan pertama jadi usulan tujuan; setelah itu user PO yang menentukan
    const tujuan = rows[0]?.tujuanTurun || "";
    if (!formData.value.items.length) {
      if (tujuan) hdr.po_tujuan_turun = tujuan;
    } else if (tujuan && tujuan !== hdr.po_tujuan_turun) {
      toast.info(
        `Tujuan penurunan permintaan ${nomor} (${tujuan}) berbeda dengan PO ini (${hdr.po_tujuan_turun}). Cek kembali tujuan di PO.`,
      );
    }
    formData.value.items.push(...baru);
    mintaInput.value = "";
  } catch (e: any) {
    toast.error(e.response?.data?.message || "No. Permintaan tidak ditemukan.");
  } finally {
    isLoading.value = false;
  }
};

// Pilihan dari modal
const setPermintaan = (v: any) => tambahPermintaan(v.Nomor);

const setSupplier = (v: any) => {
  formData.value.header.po_sup_kode = v.Kode;
  formData.value.header.sup_nama = v.Nama;
  formData.value.header.sup_alamat = v.Alamat;
  formData.value.header.sup_kota = v.Kota;
};

// F1 → buka modal
const onMintaKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (bolehPanggilMinta.value) showMintaModal.value = true;
  }
};

// Enter → panggil nomor yang diketik
const onMintaEnter = () => tambahPermintaan(mintaInput.value);

// Hapus baris; kalau grid kosong, cabang tujuan dilepas supaya bisa pilih permintaan cabang lain
const removeRow = (idx: number) => {
  formData.value.items.splice(idx, 1);
  if (!formData.value.items.length && !isDireksi.value)
    formData.value.header.po_kecab = "";
};

// F1 → buka modal supplier
const onSupKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    if (!formData.value.header.hasBpb) showSupModal.value = true;
  }
};

// Enter → fetch supplier langsung dari input kode
const onSupEnter = async () => {
  const kode = formData.value.header.po_sup_kode.trim();
  if (!kode || formData.value.header.hasBpb) return;

  try {
    isLoading.value = true;
    const res = await poNonBahanFormService.getSupplierByKode(kode);
    const sup = res.data.data;
    if (!sup) throw new Error("Supplier tidak ditemukan.");
    setSupplier(sup);
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Kode supplier tidak ditemukan.");
    formData.value.header.po_sup_kode = "";
    formData.value.header.sup_nama = "";
    formData.value.header.sup_alamat = "";
    formData.value.header.sup_kota = "";
  } finally {
    isLoading.value = false;
  }
};

const pakaiExt = (row: any) =>
  String(row.satuanExt || "").trim() !== "" ||
  Number(row.qtyExt) > 0 ||
  Number(row.hargaExt) > 0;

const recalcTotal = (idx: number) => {
  const row = formData.value.items[idx];
  if (pakaiExt(row)) {
    row.total = bulat(
      (Number(row.qtyExt) || 0) * (Number(row.hargaExt) || 0),
      2,
    );
    const qty = Number(row.jumlah) || 0;
    row.harga = qty > 0 ? bulat(row.total / qty, 6) : null;
    row.hargaEdit = null;
    row.totalEdit = null;
    return;
  }
  row.total = bulat((Number(row.jumlah) || 0) * (Number(row.harga) || 0), 2);
};

// --- MATA UANG USD (khusus PO OBAT) ---
// Harga rupiah per satuan = harga USD x kurs, dibulatkan 2 desimal. Rumus sama
// dengan backend; server tetap menghitung ulang saat simpan.
interface BarisKurs {
  jumlah?: number | string | null;
  hargaUsd?: number | string | null;
  satuanExt?: string | null;
  qtyExt?: number | string | null;
}

const isObat = computed(() => String(formJenis.value) === "OBAT");
const isUsd = computed(
  () => isObat.value && formData.value.header.po_mata_uang === "USD",
);
const mataUangTerkunci = computed(
  () => isEditMode.value || !!formData.value.header.hasBpb,
);
const kursTerkunci = computed(() => {
  const h = formData.value.header;
  return (
    kunciIsi.value ||
    !!h.hasBpb ||
    !!h.po_kurs_inv_nomor ||
    (isEditMode.value && Number(h.bolehUbahKurs) !== 1)
  );
});
const bolehSesuaikanKurs = computed(() => {
  const h = formData.value.header;
  return (
    isEditMode.value &&
    isUsd.value &&
    Number(h.bolehUbahKurs) === 1 &&
    !h.hasBpb &&
    !h.isTutupBuku &&
    String(h.po_status || "").trim() === ""
  );
});

const bulatSen = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const hargaRpDariUsd = (usd: number, kurs: number) => bulatSen(usd * kurs);
const extUsd = (r: BarisKurs) =>
  String(r.satuanExt || "").trim() !== "" || Number(r.qtyExt) > 0;
const formatKurs = (v: number) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 }).format(v);

// Baris PO USD: harga, harga ext, dan total tidak diketik, selalu hasil hitung
const hargaTerkunci = (item: { bpb?: number } & BarisKurs) =>
  Number(item.bpb) > 0 ||
  !!formData.value.header.isTutupBuku ||
  pakaiExt(item) ||
  isUsd.value;

const terapkanKursRow = (idx: number) => {
  if (!isUsd.value) return;
  const row = formData.value.items[idx];
  const kurs = Number(formData.value.header.po_kurs) || 0;
  const usd = Number(row.hargaUsd);
  const lengkap =
    kurs > 0 &&
    row.hargaUsd !== null &&
    row.hargaUsd !== undefined &&
    row.hargaUsd !== "" &&
    Number.isFinite(usd);
  if (!lengkap) {
    if (extUsd(row)) row.hargaExt = null;
    else row.harga = null;
    row.total = 0;
    return;
  }
  const rp = hargaRpDariUsd(usd, kurs);
  if (extUsd(row)) row.hargaExt = rp;
  else row.harga = rp;
  row.hargaEdit = null;
  row.totalEdit = null;
  recalcTotal(idx);
};
const terapkanKursSemua = () => {
  formData.value.items.forEach((_: unknown, i: number) => terapkanKursRow(i));
};

const onMataUangChange = () => {
  if (formData.value.header.po_mata_uang !== "USD") {
    formData.value.header.po_kurs = 0;
    formData.value.items.forEach((r: BarisKurs) => {
      r.hargaUsd = null;
    });
  }
  terapkanKursSemua();
};

// Kurs diketik gaya id-ID ("18.149" = 18149), seperti kolom Harga
const kursEdit = ref<string | null>(null);
const onKursInput = (e: Event) => {
  const raw = (e.target as HTMLInputElement).value;
  kursEdit.value = raw;
  const n = parseAngka(raw);
  formData.value.header.po_kurs = n === null ? 0 : bulat(n, 4);
  terapkanKursSemua();
};
const onKursFocus = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const k = Number(formData.value.header.po_kurs) || 0;
  const teks = k > 0 ? toEditText(k) : "";
  input.value = teks;
  kursEdit.value = teks;
  input.select();
};
const onKursBlur = (e: Event) => {
  kursEdit.value = null;
  const k = Number(formData.value.header.po_kurs) || 0;
  (e.target as HTMLInputElement).value = k > 0 ? formatKurs(k) : "";
};

// --- SESUAIKAN KURS DENGAN TAGIHAN SUPPLIER ---
const showKursDialog = ref(false);
const kursSaving = ref(false);
const kursPerluKonfirmasi = ref(false);
const kursPesan = ref("");
const kursForm = ref({
  kurs: "",
  noInvoice: "",
  tglInvoice: todayLocal,
  totalTagihan: "",
});

watch(
  kursForm,
  () => {
    kursPerluKonfirmasi.value = false;
    kursPesan.value = "";
  },
  { deep: true },
);

const bukaDialogKurs = () => {
  const k = Number(formData.value.header.po_kurs) || 0;
  kursForm.value = {
    kurs: k > 0 ? toEditText(k) : "",
    noInvoice: "",
    tglInvoice: todayLocal,
    totalTagihan: "",
  };
  kursPerluKonfirmasi.value = false;
  kursPesan.value = "";
  showKursDialog.value = true;
};

const kursPreview = computed(() => {
  const kurs = parseAngka(kursForm.value.kurs) ?? 0;
  if (!(kurs > 0)) return null;
  let sub = 0;
  for (const r of formData.value.items as BarisKurs[]) {
    const jml = Number(r.jumlah) || 0;
    const usd = Number(r.hargaUsd);
    if (!(jml > 0) || !Number.isFinite(usd)) continue;
    const rp = hargaRpDariUsd(usd, kurs);
    sub += jml * (extUsd(r) ? ((Number(r.qtyExt) || 0) * rp) / jml : rp);
  }
  const h = formData.value.header;
  const n = Number(h.po_disc_nilai) || 0;
  const disc = h.po_disc_tipe === "P" ? (sub * n) / 100 : n;
  const dpp = bulatSen(sub - disc);
  const tagihan = parseAngka(kursForm.value.totalTagihan);
  return {
    dpp,
    selisih: tagihan === null ? null : bulatSen(dpp - tagihan),
  };
});

const submitKurs = async () => {
  const kurs = parseAngka(kursForm.value.kurs);
  if (kurs === null || !(kurs > 0))
    return toast.warning("Kurs tagihan harus diisi.");
  if (kurs < 1000 || kurs > 100000)
    return toast.warning("Kurs tampak tidak wajar. Periksa angkanya.");
  if (!kursForm.value.noInvoice.trim())
    return toast.warning("Nomor invoice supplier wajib diisi.");
  if (!kursForm.value.tglInvoice)
    return toast.warning("Tanggal invoice supplier wajib diisi.");

  kursSaving.value = true;
  try {
    const res = await poNonBahanFormService.sesuaikanKursTagihan(
      formData.value.header.po_nomor,
      {
        kurs,
        noInvoice: kursForm.value.noInvoice.trim(),
        tglInvoice: kursForm.value.tglInvoice,
        totalTagihan: parseAngka(kursForm.value.totalTagihan),
        konfirmasiSelisih: kursPerluKonfirmasi.value,
      },
    );
    const d = res.data.data;
    if (d.perluKonfirmasi) {
      kursPerluKonfirmasi.value = true;
      kursPesan.value = `Total hasil hitung Rp ${formatCurrency(d.dppBaru)} berbeda Rp ${formatCurrency(Math.abs(d.selisih ?? 0))} dari total tagihan. Periksa kurs dan harga USD, atau tetap simpan.`;
      return;
    }
    toast.success("Kurs berhasil disesuaikan dengan tagihan.");
    showKursDialog.value = false;
    await fetchData();
  } catch (e) {
    const err = e as { response?: { data?: { message?: string } } };
    toast.error(err.response?.data?.message || "Gagal menyesuaikan kurs.");
  } finally {
    kursSaving.value = false;
  }
};

// --- SATUAN EXTERNAL (dropdown master UoM) ---
const satuanExtList = ref<SatuanExtOpsi[]>([]);
const petaSatuan = computed(() => {
  const m = new Map<string, SatuanExtOpsi>();
  for (const s of satuanExtList.value) {
    m.set(s.Kode.toUpperCase(), s);
    for (const a of String(s.Alias || "").split(",")) {
      const t = a.trim().toUpperCase();
      if (t && !m.has(t)) m.set(t, s);
    }
  }
  return m;
});
const cariSatuan = (teks?: string): SatuanExtOpsi | null =>
  petaSatuan.value.get(
    String(teks ?? "")
      .trim()
      .toUpperCase(),
  ) ?? null;

// Faktor otomatis: berapa satuan master dalam 1 satuan external (1 YARD = 0,9144 MTR).
// null = tidak bisa otomatis (beda dimensi, satuan MANDIRI, atau tidak dikenal).
const faktorOtomatis = (
  asal: SatuanExtOpsi | null,
  tujuan: SatuanExtOpsi | null,
): number | null => {
  if (!asal || !tujuan) return null;
  if (asal.Kode === tujuan.Kode) return 1;
  if (asal.Dimensi !== tujuan.Dimensi || asal.Dimensi === "MANDIRI")
    return null;
  return (
    (Number(asal.Pembilang) * Number(tujuan.Penyebut)) /
    (Number(asal.Penyebut) * Number(tujuan.Pembilang))
  );
};

const punyaSatExt = (row: any) => String(row.satuanExt || "").trim() !== "";
const terkunciExt = (row: any) =>
  row.bpb > 0 || formData.value.header.isTutupBuku;

// Pilihan dropdown: satuan sedimensi dengan satuan master dulu (faktor otomatis),
// sisanya di grup terpisah (faktor diisi manual).
const opsiSatuanExt = (row: any) => {
  const master = cariSatuan(row.Satuan);
  const sama: string[] = [];
  const lain: string[] = [];
  for (const s of satuanExtList.value) {
    if (master && s.Kode === master.Kode) continue;
    if (master && s.Dimensi !== "MANDIRI" && s.Dimensi === master.Dimensi)
      sama.push(s.Kode);
    else lain.push(s.Kode);
  }
  const terpilih = String(row.satuanExt || "");
  if (terpilih && !sama.includes(terpilih) && !lain.includes(terpilih))
    lain.push(terpilih); // satuan lama (teks bebas) tetap tampil
  return { sama, lain };
};

// Jumlah (satuan master) tetap acuan; Qty Ext dihitung darinya lewat faktor.
const hitungQtyExt = (row: any) => {
  const f = Number(row.faktorExt) || 0;
  const jml = Number(row.jumlah) || 0;
  row.qtyExt = f > 0 && jml > 0 ? bulat(jml / f, 4) : null;
};

const onSatuanExtChange = (idx: number) => {
  const row = formData.value.items[idx];
  if (!punyaSatExt(row)) {
    row.faktorExt = null;
    row.qtyExt = null;
    row.hargaExt = null;
    recalcTotal(idx);
    return;
  }
  const f = faktorOtomatis(cariSatuan(row.satuanExt), cariSatuan(row.Satuan));
  row.faktorExt = f ? bulat(f, 8) : null;
  hitungQtyExt(row);
  recalcTotal(idx);
};

// Faktor boleh diubah per baris; dikosongkan = kembali ke faktor otomatis.
const onFaktorBlur = (idx: number) => {
  const row = formData.value.items[idx];
  if (!(Number(row.faktorExt) > 0)) {
    const f = faktorOtomatis(cariSatuan(row.satuanExt), cariSatuan(row.Satuan));
    row.faktorExt = f ? bulat(f, 8) : null;
  }
  hitungQtyExt(row);
  recalcTotal(idx);
};

// Qty Ext boleh diketik langsung; faktor ikut diturunkan dari Jumlah / Qty Ext.
const onQtyExtInput = (idx: number) => {
  const row = formData.value.items[idx];
  const q = Number(row.qtyExt) || 0;
  const jml = Number(row.jumlah) || 0;
  if (q > 0 && jml > 0) row.faktorExt = bulat(jml / q, 8);
  recalcTotal(idx);
};

const onJumlahInput = (idx: number) => {
  const row = formData.value.items[idx];
  if (punyaSatExt(row) && Number(row.faktorExt) > 0) hitungQtyExt(row);
  recalcTotal(idx);
};

onMounted(async () => {
  try {
    const res = await poNonBahanFormService.getSatuanExt();
    satuanExtList.value = res.data.data || [];
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat daftar satuan.");
  }
});

// --- VALIDATION BEFORE SAVE (1:1 Delphi Logic) ---
const validateSave = () => {
  const hdr = formData.value.header;
  if (hdr.isTutupBuku) {
    return toast.error(
      "Transaksi tsb sudah diclose.\nSilahkan minta approve PIN untuk bisa menyimpan perubahan data.",
    );
  }
  if (!hdr.po_sup_kode) {
    toast.warning("Supplier harus di isi. Tidak bisa disimpan.");
    return;
  }
  if (!hdr.po_tujuan_turun) {
    toast.warning("Tujuan Penurunan Bahan harus dipilih.");
    return;
  }
  if (hdr.po_status && hdr.po_status.trim() !== "" && !bukaKunciPin.value) {
    return toast.warning(`Sudah ${hdr.po_status}, tidak dapat diubah.`);
  }
  if (hdr.hasBpb && !bukaKunciPin.value) {
    return toast.error(
      "PO tsb sudah ada penerimaan BPB.\nTidak bisa disimpan.",
    );
  }
  const ppn = Number(hdr.po_ppn) || 0;
  if (ppn < 0 || ppn > 100) {
    return toast.warning("PPN harus antara 0 sampai 100.");
  }
  const discNilai = Number(hdr.po_disc_nilai) || 0;
  if (discNilai < 0) {
    return toast.warning("Diskon tidak boleh negatif.");
  }
  if (hdr.po_disc_tipe === "P" && discNilai > 100) {
    return toast.warning("Diskon persen harus antara 0 sampai 100.");
  }
  if (hdr.po_disc_tipe !== "P" && discNilai > subtotal.value) {
    return toast.warning("Diskon melebihi subtotal PO.");
  }

  if (isUsd.value) {
    terapkanKursSemua();
    const k = Number(hdr.po_kurs) || 0;
    if (!(k > 0))
      return toast.warning("Kurs harus diisi untuk PO bermata uang USD.");
    if (k < 1000 || k > 100000)
      return toast.warning("Kurs tampak tidak wajar. Periksa angkanya.");
  }

  const validDetails = formData.value.items.filter(
    (d: any) => d.Kode && d.jumlah > 0,
  );
  if (validDetails.length === 0)
    return toast.warning("Detail jumlah barang harus diisi.");

  for (let i = 0; i < validDetails.length; i++) {
    const row = validDetails[i];
    if (isDireksi.value) {
      if (row.mbNomor) {
        return toast.warning(
          `Baris ke-${i + 1} berasal dari permintaan pembelian. PO permintaan direksi tidak boleh berisi baris dari permintaan.`,
        );
      }
    } else if (!row.mbNomor) {
      return toast.warning(
        `Barang pada baris ke-${i + 1} tidak punya No. Permintaan. Panggil ulang permintaannya.`,
      );
    }
    if (pakaiExt(row)) {
      const hx = row.hargaExt;
      if (
        !String(row.satuanExt || "").trim() ||
        !(Number(row.qtyExt) > 0) ||
        hx === null ||
        hx === undefined ||
        hx === "" ||
        Number(hx) < 0
      ) {
        return toast.warning(
          `Baris ke-${i + 1}: Satuan, Qty, dan Harga external harus diisi semua (harga 0 jika barang gratis).`,
        );
      }
    }
    if (isUsd.value) {
      const usd = row.hargaUsd;
      if (
        usd === null ||
        usd === undefined ||
        usd === "" ||
        !(Number(usd) >= 0)
      ) {
        return toast.warning(
          `Baris ke-${i + 1}: harga USD harus diisi (isi 0 jika barang gratis).`,
        );
      }
      if (Math.abs(Number(usd) * 100 - Math.round(Number(usd) * 100)) > 1e-6) {
        return toast.warning(
          `Baris ke-${i + 1}: harga USD maksimal 2 desimal.`,
        );
      }
    }
    const h = row.harga;
    if (h === null || h === undefined || h === "" || Number(h) < 0) {
      return toast.warning(
        `Harga harus di isi untuk barang pada baris ke-${i + 1} (isi 0 jika barang gratis)`,
      );
    }
  }

  formData.value.items = validDetails;
  showSaveDialog.value = true;
};

const onPrintConfirm = () => {
  const currentPath = route.path;
  window.open(
    `/garmen/barang/po-nonbahan/print/${encodeURIComponent(nomorToPrint.value)}`,
    "_blank",
  );
  showPrintDialog.value = false;
  router
    .push({ name: "PoNonBahanGarmenBrowse" })
    .catch(() => {})
    .then(() => {
      tabsStore.closeTab(currentPath);
    });
};

const onPrintCancel = () => {
  const currentPath = route.path;
  showPrintDialog.value = false;
  router
    .push({ name: "PoNonBahanGarmenBrowse" })
    .catch(() => {})
    .then(() => {
      tabsStore.closeTab(currentPath);
    });
};
</script>

<template>
  <BaseForm
    :title="(isEditMode ? 'Ubah PO ' : 'PO ') + formJenis"
    menu-id="66"
    :icon="IconFileInvoice"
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
    <template #left-column>
      <div class="desktop-form-section header-section hide-details">
        <div class="fr">
          <label class="lbl">Nomor PO</label>
          <input
            :value="formData.header.po_nomor"
            class="inp ro text-primary font-weight-bold"
            placeholder="<-- Otomatis"
            readonly
          />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Tanggal</label>
          <input
            type="date"
            v-model="formData.header.po_tanggal"
            class="idate"
            :readonly="formData.header.isTutupBuku"
          />
        </div>

        <div class="sep mt-2 mb-2" />

        <div class="fr">
          <label class="lbl">Permintaan Direksi</label>
          <label class="chk">
            <input
              type="checkbox"
              v-model="formData.header.po_direksi"
              :true-value="1"
              :false-value="0"
              :disabled="direksiTerkunci"
            />
            <span>Tanpa permintaan pembelian</span>
          </label>
        </div>

        <div v-if="!isDireksi" class="fr mt-1">
          <label class="lbl">Panggil Permintaan</label>
          <div class="cell-grp">
            <input
              v-model="mintaInput"
              class="inp"
              :class="{ ro: !bolehPanggilMinta }"
              placeholder="F1 / ketik + Enter"
              :readonly="!bolehPanggilMinta"
              @keydown="onMintaKeydown"
              @keydown.enter.prevent="onMintaEnter"
            />
            <button
              type="button"
              class="ci-btn"
              :disabled="!bolehPanggilMinta"
              @click="showMintaModal = true"
              title="Cari No. Permintaan (F1)"
            >
              <IconSearch :size="13" />
            </button>
          </div>
        </div>

        <div v-else class="fr mt-1">
          <label class="lbl">Cari Barang</label>
          <div class="cell-grp">
            <input
              class="inp"
              :class="{ ro: !bolehCariBarang }"
              placeholder="F1 / klik tombol cari"
              readonly
              @keydown="onBarangKeydown"
              @click="bolehCariBarang && (showBarangModal = true)"
            />
            <button
              type="button"
              class="ci-btn"
              :disabled="!bolehCariBarang"
              @click="showBarangModal = true"
              title="Cari Barang (F1)"
            >
              <IconSearch :size="13" />
            </button>
          </div>
        </div>
        <div class="fr mt-1">
          <label class="lbl">Cabang Tujuan</label>
          <input :value="formData.header.po_kecab" class="inp ro" readonly />
        </div>

        <div class="fr mt-1">
          <label class="lbl">Tujuan Turun</label>
          <select
            v-model="formData.header.po_tujuan_turun"
            class="inp"
            :class="{
              ro: formData.header.hasBpb || formData.header.isTutupBuku,
            }"
            :disabled="formData.header.hasBpb || formData.header.isTutupBuku"
          >
            <option
              v-for="t in tujuanTurunOptions"
              :key="t.value"
              :value="t.value"
            >
              {{ t.label }}
            </option>
          </select>
        </div>

        <template v-if="canSeeSup">
          <div class="sep mt-2 mb-2" />
          <div class="fr">
            <label class="lbl">Supplier</label>
            <div class="cell-grp">
              <input
                v-model="formData.header.po_sup_kode"
                class="inp font-weight-bold text-primary"
                :class="{ ro: formData.header.hasBpb }"
                placeholder="F1 / kode + Enter"
                :readonly="formData.header.hasBpb"
                @keydown="onSupKeydown"
                @keydown.enter.prevent="onSupEnter"
              />
              <button
                type="button"
                class="ci-btn"
                :disabled="formData.header.hasBpb"
                @click="showSupModal = true"
                title="Cari Supplier (F1)"
              >
                <IconSearch :size="13" />
              </button>
            </div>
          </div>
          <div class="fr mt-1">
            <label class="lbl">Nama Supplier</label>
            <input :value="formData.header.sup_nama" class="inp ro" readonly />
          </div>
          <div class="fr mt-1">
            <label class="lbl">Alamat / Kota</label>
            <input
              :value="
                formData.header.sup_alamat
                  ? `${formData.header.sup_alamat}, ${formData.header.sup_kota}`
                  : ''
              "
              class="inp ro"
              readonly
            />
          </div>
        </template>

        <template v-if="canSeeBeli">
          <div class="fr mt-1">
            <label class="lbl">PPN %</label>
            <input
              v-model.number="formData.header.po_ppn"
              type="number"
              min="0"
              max="100"
              step="any"
              class="inp"
              :class="{ ro: !bolehPanggil }"
              style="max-width: 90px; flex: none"
              :readonly="!bolehPanggil"
              v-select-on-focus
            />
          </div>
        </template>

        <template v-if="canSeeBeli && isObat">
          <div class="fr mt-1">
            <label class="lbl">Mata Uang</label>
            <select
              v-model="formData.header.po_mata_uang"
              class="inp inp-sm"
              :class="{ ro: mataUangTerkunci }"
              :disabled="mataUangTerkunci"
              @change="onMataUangChange"
            >
              <option value="IDR">IDR (Rupiah)</option>
              <option value="USD">USD (Dolar)</option>
            </select>
          </div>
          <div v-if="isUsd" class="fr mt-1">
            <label class="lbl">Kurs (Rp/USD)</label>
            <input
              :value="
                kursEdit ??
                (Number(formData.header.po_kurs) > 0
                  ? formatKurs(Number(formData.header.po_kurs))
                  : '')
              "
              type="text"
              inputmode="decimal"
              class="inp inp-sm"
              :class="{ ro: kursTerkunci }"
              :readonly="kursTerkunci"
              placeholder="mis. 18.149"
              @focus="onKursFocus"
              @blur="onKursBlur"
              @input="onKursInput"
            />
            <button
              v-if="bolehSesuaikanKurs"
              type="button"
              class="btn-kurs"
              @click="bukaDialogKurs"
            >
              Sesuaikan Kurs Tagihan
            </button>
          </div>
          <div v-if="isUsd && formData.header.po_kurs_inv_nomor" class="fr">
            <span class="kurs-info"
              >Kurs sesuai tagihan {{ formData.header.po_kurs_inv_nomor }}
              <template v-if="formData.header.po_kurs_inv_tgl">
                ({{ formData.header.po_kurs_inv_tgl }})</template
              ></span
            >
          </div>
        </template>

        <div class="sep mt-2 mb-2" />
        <div class="fr" style="align-items: flex-start">
          <label class="lbl pt-1">Keterangan</label>
          <textarea
            v-model="formData.header.po_ket"
            class="ta"
            rows="3"
            placeholder="Notes PO..."
            :readonly="formData.header.isTutupBuku"
          />
        </div>
      </div>
    </template>

    <template #right-column>
      <div class="right-content-wrapper d-flex flex-column h-100 gap-2 pa-2">
        <div class="tbl-header blue">
          <span class="font-weight-bold"
            >Rincian Komponen / Barang Non-Baku</span
          >
          <span
            v-if="formData.header.hasBpb"
            class="text-amber-lighten-4 text-caption font-italic"
            >{{
              bukaKunciPin
                ? "* Dibuka lewat pengajuan ubah (berlaku sekali simpan)"
                : "* Sebagian baris terkunci BPB"
            }}</span
          >
        </div>
        <div class="tbl-wrap flex-grow-1">
          <table class="gt">
            <thead>
              <tr>
                <th style="width: 40px" class="text-center">No</th>
                <th style="width: 130px">No. Permintaan</th>
                <th style="width: 100px">Kode</th>
                <th style="width: 200px">Nama Barang</th>
                <th style="width: 200px">Nama External</th>
                <th style="width: 60px" class="text-center">Satuan</th>
                <th style="width: 80px" class="text-right">Qty Minta</th>
                <th style="width: 80px" class="text-right">Sudah PO</th>
                <th style="width: 80px" class="text-right">Belum PO</th>
                <th style="width: 80px" class="text-right">Qty BPB</th>
                <th
                  style="width: 90px; background: #ffeb3b"
                  class="text-right text-dark"
                >
                  Qty PO
                </th>
                <template v-if="canSeeBeli">
                  <th
                    style="width: 90px; background: #e1bee7"
                    class="text-dark"
                  >
                    Satuan Ext
                  </th>
                  <th class="th-faktor text-right text-dark">Faktor</th>
                  <th
                    style="width: 90px; background: #e1bee7"
                    class="text-right text-dark"
                  >
                    Qty Ext
                  </th>
                  <th
                    style="width: 110px; background: #e1bee7"
                    class="text-right text-dark"
                  >
                    Harga Ext
                  </th>
                </template>
                <th v-if="canSeeBeli && isUsd" class="th-usd">Harga USD</th>
                <th
                  v-if="canSeeBeli"
                  style="width: 110px; background: #ffeb3b"
                  class="text-right text-dark"
                >
                  Harga
                </th>
                <th v-if="canSeeBeli" style="width: 130px" class="text-right">
                  Total
                </th>
                <th v-if="isDetailRinci" style="min-width: 240px">
                  Spesifikasi
                </th>
                <th v-if="isDetailRinci" style="min-width: 130px">Kegunaan</th>
                <th style="width: 36px" class="text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, idx) in formData.items"
                :key="`${item.mbNomor}|${item.Kode}`"
              >
                <td class="text-center gt-lbl">{{ Number(idx) + 1 }}</td>
                <td class="fw-mono px-2 text-grey-darken-2">
                  {{ item.mbNomor }}
                </td>
                <td class="fw-mono text-primary px-2 font-weight-bold">
                  {{ item.Kode }}
                </td>
                <td class="px-2 font-weight-bold nama-wrap">{{ item.Nama }}</td>
                <td class="p0">
                  <input
                    v-model="item.namaExt"
                    class="ci"
                    :class="{ ro: kunciIsi }"
                    :readonly="kunciIsi"
                    maxlength="100"
                    placeholder="Nama di PO..."
                  />
                </td>
                <td class="text-center text-grey-darken-1">
                  {{ item.Satuan }}
                </td>
                <td class="text-right px-2 ro text-grey">
                  {{ isDireksi ? "-" : formatQty(item.minta) }}
                </td>
                <td class="text-right px-2 ro text-grey">
                  {{ isDireksi ? "-" : formatQty(item.sudah) }}
                </td>
                <td class="text-right px-2 ro text-blue font-weight-bold">
                  {{ isDireksi ? "-" : formatQty(item.belum) }}
                </td>
                <td class="text-right px-2 ro font-weight-bold text-success">
                  {{ formatQty(item.bpb) }}
                </td>

                <td class="p0">
                  <input
                    v-model.number="item.jumlah"
                    type="number"
                    class="ci text-right font-weight-bold"
                    :class="{ ro: item.bpb > 0 || formData.header.isTutupBuku }"
                    :readonly="item.bpb > 0 || formData.header.isTutupBuku"
                    @input="onJumlahInput(Number(idx))"
                    v-select-on-focus
                  />
                </td>
                <template v-if="canSeeBeli">
                  <td class="p0">
                    <select
                      v-model="item.satuanExt"
                      class="ci"
                      :class="{ ro: terkunciExt(item) }"
                      :disabled="terkunciExt(item)"
                      @change="onSatuanExtChange(Number(idx))"
                    >
                      <option value="">-</option>
                      <optgroup label="Faktor otomatis">
                        <option
                          v-for="k in opsiSatuanExt(item).sama"
                          :key="k"
                          :value="k"
                        >
                          {{ k }}
                        </option>
                      </optgroup>
                      <optgroup label="Faktor manual">
                        <option
                          v-for="k in opsiSatuanExt(item).lain"
                          :key="k"
                          :value="k"
                        >
                          {{ k }}
                        </option>
                      </optgroup>
                    </select>
                  </td>
                  <td class="p0">
                    <input
                      v-model.number="item.faktorExt"
                      type="number"
                      step="any"
                      min="0"
                      class="ci text-right"
                      :class="{ ro: !punyaSatExt(item) || terkunciExt(item) }"
                      :readonly="!punyaSatExt(item) || terkunciExt(item)"
                      :title="`1 ${item.satuanExt} = ${item.faktorExt || '?'} ${item.Satuan}`"
                      @blur="onFaktorBlur(Number(idx))"
                      v-select-on-focus
                    />
                  </td>
                  <td class="p0">
                    <input
                      v-model.number="item.qtyExt"
                      type="number"
                      step="any"
                      min="0"
                      class="ci text-right"
                      :class="{
                        ro: item.bpb > 0 || formData.header.isTutupBuku,
                      }"
                      :readonly="item.bpb > 0 || formData.header.isTutupBuku"
                      @input="onQtyExtInput(Number(idx))"
                      v-select-on-focus
                    />
                  </td>
                  <td class="p0">
                    <input
                      v-model.number="item.hargaExt"
                      type="number"
                      step="any"
                      min="0"
                      class="ci text-right"
                      :class="{
                        ro:
                          item.bpb > 0 || formData.header.isTutupBuku || isUsd,
                      }"
                      :readonly="
                        item.bpb > 0 || formData.header.isTutupBuku || isUsd
                      "
                      @input="recalcTotal(Number(idx))"
                      v-select-on-focus
                    />
                  </td>
                </template>
                <td v-if="canSeeBeli && isUsd" class="p0">
                  <input
                    v-model.number="item.hargaUsd"
                    type="number"
                    step="0.01"
                    min="0"
                    class="ci text-right"
                    :class="{
                      ro:
                        item.bpb > 0 || formData.header.isTutupBuku || kunciIsi,
                    }"
                    :readonly="
                      item.bpb > 0 || formData.header.isTutupBuku || kunciIsi
                    "
                    title="Harga per satuan dalam USD (maks. 2 desimal)"
                    @input="terapkanKursRow(Number(idx))"
                    v-select-on-focus
                  />
                </td>
                <td v-if="canSeeBeli" class="p0">
                  <input
                    :value="item.hargaEdit ?? formatHarga(item.harga)"
                    type="text"
                    inputmode="decimal"
                    class="ci text-right harga-inp"
                    :class="{ ro: hargaTerkunci(item) }"
                    :readonly="hargaTerkunci(item)"
                    @focus="onHargaFocus($event, Number(idx))"
                    @blur="onHargaBlur($event, Number(idx))"
                    @input="onHargaInput($event, Number(idx))"
                    @keydown.enter.prevent="onHargaEnter"
                    title="Harga per satuan master, dihitung dari total external"
                  />
                </td>
                <td v-if="canSeeBeli" class="p0">
                  <input
                    :value="
                      item.totalEdit ?? formatCurrency(Number(item.total) || 0)
                    "
                    type="text"
                    inputmode="decimal"
                    class="ci text-right font-weight-bold text-error"
                    :class="{ ro: hargaTerkunci(item) }"
                    :readonly="hargaTerkunci(item)"
                    title="Isi total sesungguhnya, harga dihitung otomatis (maks. 4 desimal)"
                    @focus="onTotalFocus($event, Number(idx))"
                    @blur="onTotalBlur($event, Number(idx))"
                    @input="onTotalInput($event, Number(idx))"
                  />
                </td>

                <td v-if="isDetailRinci" class="p0">
                  <input
                    v-model="item.ket"
                    class="ci"
                    placeholder="..."
                    :maxlength="MAX_KET"
                    :title="item.ket"
                  />
                </td>
                <td v-if="isDetailRinci" class="p0">
                  <input v-model="item.kegunaan" class="ci" placeholder="..." />
                </td>

                <td class="text-center p0">
                  <button
                    type="button"
                    class="btn-del"
                    title="Hapus baris (bisa dipanggil lagi dari permintaannya)"
                    :disabled="barisKunci(item) || formData.header.isTutupBuku"
                    @click="removeRow(Number(idx))"
                  >
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="!formData.items.length">
                <td colspan="19" class="empty-row">
                  {{
                    isDireksi
                      ? "Klik Cari Barang untuk memilih barang permintaan direksi"
                      : "Panggil No. Permintaan terlebih dahulu (boleh lebih dari satu)"
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="canSeeBeli" class="sum-box">
          <div>
            <span>Subtotal</span><b>{{ formatCurrency(subtotal) }}</b>
          </div>
          <div class="sum-disc">
            <div class="sum-disc-ctrl">
              <span>Diskon</span>
              <div class="seg">
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ on: formData.header.po_disc_tipe !== 'P' }"
                  :disabled="!bolehPanggil"
                  @click="setDiscTipe('N')"
                >
                  Rp
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ on: formData.header.po_disc_tipe === 'P' }"
                  :disabled="!bolehPanggil"
                  @click="setDiscTipe('P')"
                >
                  %
                </button>
              </div>
              <input
                v-model.number="formData.header.po_disc_nilai"
                type="number"
                min="0"
                :max="formData.header.po_disc_tipe === 'P' ? 100 : undefined"
                step="any"
                class="inp sum-disc-inp"
                :class="{ ro: !bolehPanggil }"
                :readonly="!bolehPanggil"
                v-select-on-focus
              />
            </div>
            <b class="sum-disc-val">{{
              diskonNilai > 0
                ? "-" + formatCurrency(diskonNilai)
                : formatCurrency(0)
            }}</b>
          </div>
          <div>
            <span>PPN {{ Number(formData.header.po_ppn) || 0 }}%</span
            ><b>{{ formatCurrency(ppnNilai) }}</b>
          </div>
          <div class="sum-grand">
            <span>GRAND TOTAL</span><b>{{ formatCurrency(grandTotal) }}</b>
          </div>
        </div>
      </div>
    </template>
  </BaseForm>

  <PermintaanBeliSearchModal
    v-model="showMintaModal"
    :jenis="formJenis"
    @selected="setPermintaan"
  />
  <SupplierSearchModal
    v-model="showSupModal"
    :jenis="formJenis"
    @selected="setSupplier"
  />
  <BarangGarmenSearchModal
    v-model="showBarangModal"
    :jenis="formJenis"
    :cabang="kecabDireksi"
    multiple
    @selected-multiple="tambahBarang"
  />

  <v-dialog v-model="showPrintDialog" max-width="400px" persistent>
    <v-card rounded="lg">
      <v-card-title
        class="bg-primary text-white pa-3 text-subtitle-1 d-flex align-center"
      >
        <IconPrinter :size="18" class="mr-2" /> Konfirmasi Cetak
      </v-card-title>
      <v-card-text class="pa-4 text-body-2">
        PO Non-Bahan berhasil disimpan dengan nomor
        <span class="font-weight-bold text-primary">{{ nomorToPrint }}</span
        >.<br /><br />
        Apakah Anda ingin langsung mencetak dokumen PO ini?
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="onPrintCancel">Tidak</v-btn>
        <v-btn color="primary" variant="elevated" @click="onPrintConfirm"
          >Ya, Cetak PO</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="showKursDialog" max-width="520px" persistent>
    <v-card rounded="lg">
      <div class="kurs-dlg-head">Sesuaikan Kurs dengan Tagihan Supplier</div>
      <div class="kurs-dlg-body">
        <div class="kurs-dlg-box">
          <div class="kurs-dlg-row">
            <span class="kurs-dlg-lbl">Kurs PO sekarang</span>
            <b>Rp {{ formatKurs(Number(formData.header.po_kurs) || 0) }}</b>
          </div>
          <div class="kurs-dlg-row">
            <span class="kurs-dlg-lbl">DPP PO sekarang</span>
            <b>Rp {{ formatCurrency(dasarPpn) }}</b>
          </div>
        </div>

        <div class="kurs-dlg-row">
          <span class="kurs-dlg-lbl">Kurs tagihan (Rp/USD)</span>
          <input
            v-model="kursForm.kurs"
            class="inp"
            inputmode="decimal"
            placeholder="mis. 18.149"
          />
        </div>
        <div class="kurs-dlg-row">
          <span class="kurs-dlg-lbl">No. invoice supplier</span>
          <input v-model="kursForm.noInvoice" class="inp" maxlength="50" />
        </div>
        <div class="kurs-dlg-row">
          <span class="kurs-dlg-lbl">Tgl invoice</span>
          <input v-model="kursForm.tglInvoice" type="date" class="inp" />
        </div>
        <div class="kurs-dlg-row">
          <span class="kurs-dlg-lbl">Total tagihan (DPP)</span>
          <input
            v-model="kursForm.totalTagihan"
            class="inp"
            inputmode="decimal"
            placeholder="Amount di invoice, sebelum PPN"
          />
        </div>

        <div v-if="kursPreview" class="kurs-dlg-box">
          <div class="kurs-dlg-row">
            <span class="kurs-dlg-lbl">DPP dengan kurs baru</span>
            <b>Rp {{ formatCurrency(kursPreview.dpp) }}</b>
          </div>
          <div v-if="kursPreview.selisih !== null" class="kurs-dlg-row">
            <span class="kurs-dlg-lbl">Selisih ke tagihan</span>
            <b
              :class="
                Math.abs(kursPreview.selisih) <= 1
                  ? 'kurs-dlg-ok'
                  : 'kurs-dlg-bad'
              "
              >{{
                Math.abs(kursPreview.selisih) <= 1
                  ? "Cocok"
                  : "Rp " + formatCurrency(kursPreview.selisih)
              }}</b
            >
          </div>
        </div>

        <div v-if="kursPesan" class="kurs-dlg-warn">{{ kursPesan }}</div>
        <div class="kurs-dlg-note">
          Harga rupiah semua baris dihitung ulang dari harga USD. Perubahan yang
          belum disimpan di form ini akan hilang setelah penyesuaian. Tidak bisa
          dilakukan setelah PO punya BPB.
        </div>
      </div>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn
          variant="text"
          :disabled="kursSaving"
          @click="showKursDialog = false"
          >Batal</v-btn
        >
        <v-btn
          color="primary"
          variant="elevated"
          :loading="kursSaving"
          @click="submitKurs"
          >{{ kursPerluKonfirmasi ? "Tetap simpan" : "Simpan" }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* Layouting Mandiri Menggunakan Standar Form Garmen */
.header-section {
  display: flex;
  flex-direction: column;
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e0e0e0;
}
.header-section :deep(.fr) {
  margin-bottom: 6px;
}
.fr {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
  min-height: 26px;
}
.lbl {
  width: 110px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: #424242;
}
.inp,
.idate,
.ta {
  flex: 1;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 12px;
  outline: none;
  background: white;
  box-sizing: border-box;
}
.inp:focus,
.idate:focus,
.ta:focus {
  border-color: #1565c0;
}
.ro {
  background: #eeeeee !important;
  color: #555555 !important;
}
.ta {
  resize: vertical;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  width: 100%;
}
.tbl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  font-size: 12px;
  border-radius: 4px 4px 0 0;
}
.tbl-header.blue {
  background: #1565c0;
  color: white;
}
.tbl-wrap {
  border: 1px solid #bdbdbd;
  border-top: none;
  background: white;
  overflow: auto;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 12px;
  min-width: 1830px;
}
.gt thead th {
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  padding: 6px 8px;
  font-weight: 700;
  color: #424242;
  position: sticky;
  top: 0;
  z-index: 1;
}
.gt thead th.th-faktor {
  width: 80px;
  background: #e1bee7;
}
.gt tbody td {
  border: 1px solid #e0e0e0;
  height: 28px;
}
.p0 {
  padding: 0 !important;
}
.ci {
  width: 100%;
  height: 27px;
  border: none;
  background: transparent;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
  box-sizing: border-box;
}
.ci:focus:not(.ro) {
  background: #fffde7;
}
.cell-grp {
  display: flex;
  align-items: stretch;
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  background: white;
  flex: 1;
  min-width: 0;
}
.cell-grp .inp {
  border: none;
  height: 100%;
  flex: 1;
  min-width: 0;
  padding: 0 6px;
  background: transparent;
}
.ci-btn {
  width: 28px;
  min-width: 28px;
  height: 100%;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #1565c0;
}
.ci-btn:hover:not(:disabled) {
  background: #bbdefb;
}
.ci-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.det-wrap {
  padding: 8px 12px;
  background: #f5f6f8;
}
.table-scroll-x {
  overflow-x: auto;
  max-width: 100%;
}
.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Nama barang wrap di layar kecil */
.nama-wrap {
  white-space: normal;
  word-break: break-word;
  line-height: 1.3;
  padding-top: 3px;
  padding-bottom: 3px;
}
.btn-del {
  width: 100%;
  height: 27px;
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  font-weight: bold;
}
.btn-del:hover:not(:disabled) {
  background: #ffebee;
}
.btn-del:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 12px 8px;
}
.sum-box {
  align-self: flex-end;
  min-width: 340px;
  background: #e8f5e9;
  border: 1px solid #a5d6a7;
  border-radius: 4px;
  padding: 6px 12px;
  font-size: 12px;
}
.sum-box > div {
  display: flex;
  justify-content: space-between;
  gap: 24px;
}
.sum-grand {
  border-top: 1px solid #a5d6a7;
  margin-top: 3px;
  padding-top: 3px;
  color: #b71c1c;
}
.sum-disc {
  align-items: center;
  margin: 2px 0;
}
.sum-disc-ctrl {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sum-disc-inp {
  flex: none;
  width: 110px;
  height: 24px;
  text-align: right;
  padding: 2px 8px;
}
.sum-disc-val {
  color: #e65100;
}
.seg {
  display: inline-flex;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  background: white;
}
.seg-btn {
  min-width: 30px;
  height: 22px;
  padding: 0 8px;
  border: none;
  background: white;
  color: #616161;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.seg-btn + .seg-btn {
  border-left: 1px solid #bdbdbd;
}
.seg-btn.on {
  background: #1565c0;
  color: white;
}
.seg-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.chk {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #424242;
}
.inp-sm {
  max-width: 130px;
  flex: none;
}
.btn-kurs {
  margin-left: 8px;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: #1565c0;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
}
.btn-kurs:hover {
  background: #0d47a1;
}
.kurs-info {
  font-size: 11px;
  color: #2e7d32;
  padding-left: 4px;
}
.gt thead th.th-usd {
  width: 100px;
  background: #bbdefb;
  color: #0d47a1;
  text-align: right;
}
.kurs-dlg-head {
  background: #1565c0;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  padding: 10px 14px;
}
.kurs-dlg-body {
  padding: 14px;
  font-size: 12px;
}
.kurs-dlg-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.kurs-dlg-lbl {
  width: 150px;
  flex: none;
  font-weight: 600;
  color: #0d47a1;
}
.kurs-dlg-box {
  background: #e3f2fd;
  border-radius: 4px;
  padding: 8px 10px 2px;
  margin-bottom: 10px;
}
.kurs-dlg-warn {
  background: #fff3e0;
  color: #e65100;
  border-radius: 4px;
  padding: 8px 10px;
  margin-top: 8px;
  font-weight: 600;
}
.kurs-dlg-ok {
  color: #2e7d32;
  font-weight: 700;
}
.kurs-dlg-bad {
  color: #c62828;
  font-weight: 700;
}
.kurs-dlg-note {
  font-size: 11px;
  color: #757575;
  margin-top: 8px;
}
</style>
