<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRoute } from "vue-router";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import PoJenisSelect from "@/components/PoJenisSelect.vue";
import { useForm } from "@/composables/useForm";
import {
  poBahanFormService,
  type MbbOutstandingRow,
  type SatuanExtOpsi,
} from "@/services/pembelian/poBahanFormService";
import { pesanError } from "@/services/piutang/rekapPembayaranService";
import {
  IconShoppingCartPlus,
  IconPlus,
  IconTrash,
  IconSearch,
} from "@tabler/icons-vue";
import KonfirmasiDialog from "@/components/dialogs/KonfirmasiDialog.vue";
import { useKonfirmasi } from "@/composables/useKonfirmasi";

import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";
import MppbSearchModal from "@/components/lookups/MppbSearchModal.vue";
import PoGreigeSearchModal from "@/components/lookups/PoGreigeSearchModal.vue";
import BahanSearchModal from "@/components/lookups/BahanSearchModal.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import MkbSearchModal from "@/components/lookups/MkbSearchModal.vue";
import MbbSearchModal from "@/components/lookups/MbbSearchModal.vue";

const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();

const canLihatSup = computed(() => authStore.user?.flags.lihatSup === 1);
const canLihatBeli = computed(() => authStore.user?.flags.lihatBeli === 1);

const isEditMode = computed(() => !!route.params.nomor);
const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";

  // YYYY-MM-DD jangan diparse ulang
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const d = new Date(value);

  if (isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};
const todayLocal = formatDateLocal(new Date());

// ── Modal state ──
const showSupModal = ref(false);
const showMppbModal = ref(false);
const showPoGreigeModal = ref(false);
const showBahanModal = ref(false);
const showSpkModal = ref(false);
const showMkbModal = ref(false);
const showMbbModal = ref(false);
const showSupRowModal = ref(false);
const activeSupIdx = ref(-1);
const activeGridIndex = ref(-1);
// delivery bahan modal needs separate index
const activeDeliveryIdx = ref(-1);
const rollInputRefs = ref<(HTMLInputElement | null)[]>([]);

const setRollInputRef = (el: any, idx: number) => {
  rollInputRefs.value[idx] = el as HTMLInputElement | null;
};

const focusNextRollJumlah = (idx: number) => {
  const next = rollInputRefs.value[idx + 1];
  if (next) {
    next.focus();
    next.select();
  }
};

// Jenis PO dipilih di title bar; "MMT" berpindah ke form PO Bahan MMT.
const onPilihJenis = (v: number | "MMT") => {
  if (v === "MMT") {
    router.replace({ query: { ...route.query, jenis: "MMT" } });
  } else {
    formData.value.header.po_jenis = v;
  }
};

// ── Default data ──
const defaultData = {
  header: {
    po_nomor: "",
    po_greige: "",
    po_mbb_nomor: "",
    po_tanggal: todayLocal,
    // Dari pilihan Jenis PO di title bar (saat berpindah dari MMT)
    po_jenis: [1, 2, 3, 5].includes(Number(route.query.jenis))
      ? Number(route.query.jenis)
      : 3,
    po_keterangan: "",
    po_sup_kode: "",
    sup_nama: "",
    sup_alamat: "",
    sup_kota: "",
    po_status_ppn: 0,
    po_ppn: 0,
    po_harga_inc: 0,
    po_note: "",
    no_bpb: "",
  },
  items: [] as any[],
  delivery: [] as any[],
  rolls: [] as any[],
  statusNgedit: "AMAN",
  urutPin: 0,
  isTutupBuku: false,
  sudahBpb: false,
};

interface BarisHitung {
  jumlah?: number;
  harga?: number;
  hargaInc?: number;
  diskon?: number;
  ppn?: number;
}

interface BarisHarga {
  harga?: number;
  hargaInc?: number;
  hargaMaster?: number;
  hargaManual?: boolean;
}

function hitungTotal(r: BarisHitung): number {
  return (
    (Number(r.jumlah) || 0) *
    (Number(r.harga) || 0) *
    (1 - (Number(r.diskon) || 0) / 100)
  );
}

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
  menuId: "52",
  initialData: defaultData,
  fetchApi: async () => {
    const res = await poBahanFormService.getDetail(String(route.params.nomor));
    const d = res.data.data;
    return {
      header: {
        ...d.header,
        po_tanggal: formatDateLocal(d.header.po_tanggal || new Date()),
        po_jenis: Number(d.header.po_jenis) || 3,
        sup_nama: d.header.sup_nama || "",
        sup_alamat: d.header.sup_alamat || "",
        sup_kota: d.header.sup_kota || "",
        no_bpb: d.noBPB || "",
      },
      items: (d.items || []).map((row: any) => ({
        kode: row.pod_bhn_kode || "",
        nama: row.bhn_name || "",
        namaext: row.pod_namaext || row.bhn_name || "",
        satuan: row.pod_bhn_satuan || "",
        gramasiAwal: row.gramasiAwal || "",
        gramasi: row.gramasi || "",
        setting: row.setting || "",
        jenis: row.jenis || "",
        roll: Number(row.pod_roll) || 0,
        jumlah: Number(row.pod_Jumlah) || 0,
        harga: Number(row.pod_hargabeli) || 0,
        hargaInc: Number(row.pod_harga_inc) || 0,
        satuanExt: row.pod_satuan_ext || "",
        qtyExt: Number(row.pod_qty_ext) || 0,
        hargaExt: Number(row.pod_harga_ext) || 0,
        faktorExt: Number(row.pod_faktor_ext) || 0,
        // faktor yang tersimpan di PO dipertahankan, tidak dihitung ulang dari master
        faktorManual: Number(row.pod_faktor_ext) > 0,
        hargaMaster: 0,
        hargaManual: true,
        diskon: Number(row.pod_disc) || 0,
        spk: row.pod_spk_nomor || "",
        mkb: row.pod_mkb_nomor || "",
        ppn: Number(row.pod_ppn) || 0,
        supKode: row.pod_sup_kode || "",
        supNama: row.pod_sup_nama || "",
        keterangan: row.pod_keterangan || "",
        mppb: row.pod_mppb_nomor || "",
        tglMppb: row.tgl_mppb || "",
        jmlMppb: Number(row.jmlmppb) || 0,
      })),
      delivery: (d.delivery || []).map((row: any) => ({
        tanggal: formatDateLocal(row.pod2_tanggal || new Date()),
        jumlah: Number(row.pod2_jumlah) || 0,
        kode: row.pod2_bhn_kode || "",
        nama: row.bhn_name || "",
        supKode: row.pod2_sup_kode || "",
        supNama: row.pod2_sup_nama || "",
      })),
      rolls: (d.rolls || []).map((row: any) => ({
        no: Number(row.pod3_no) || 0,
        kode: row.pod3_bhn_kode || "",
        nama: row.bhn_name || "",
        satuan: row.bhn_satuan || "",
        jumlah: Number(row.pod3_jumlah) || 0,
      })),
      statusNgedit: d.statusNgedit || "AMAN",
      urutPin: d.urutPin || 0,
      isTutupBuku: d.isTutupBuku || false,
      sudahBpb: !!d.sudahBpb,
    };
  },
  submitApi: async (data: any) => {
    const cleanItems = data.items.filter(
      (r: any) => r.kode && r.kode.trim() !== "",
    );
    return await poBahanFormService.saveData({
      isEdit: isEditMode.value,
      header: data.header,
      items: cleanItems,
      delivery: data.delivery,
      rolls: data.rolls,
      statusNgedit: data.statusNgedit,
      urutPin: data.urutPin,
    });
  },
  onSuccess: (res: any) => {
    const nomor = res.data?.data?.nomor || res.data?.nomor || "";
    toast.success(`PO berhasil disimpan dengan nomor: ${nomor}`);
    formData.value = JSON.parse(JSON.stringify(defaultData)); // reset eksplisit
    goBack();
  },
});

const { tampilKonfirmasi, opsiKonfirmasi, tanyaKonfirmasi, jawabKonfirmasi } =
  useKonfirmasi();

const isGreige = computed(() => formData.value.header.po_jenis === 1);
const isCelup = computed(() => formData.value.header.po_jenis === 2);
const isBahan = computed(() => formData.value.header.po_jenis === 3);
const isLainLain = computed(() => formData.value.header.po_jenis === 4);
const isSpanduk = computed(() => formData.value.header.po_jenis === 5);
// Bahan & Lain-lain berbagi perilaku kolom gramasi dan Delivery Commitment
const isBahanLike = computed(() => isBahan.value || isLainLain.value);
// Kolom supplier per baris: hanya Rekap Belanja, dan hanya untuk user yang boleh lihat supplier
const showSupCol = computed(() => isLainLain.value && canLihatSup.value);
// PPN per baris: hanya Rekap Belanja, dan hanya untuk user yang boleh lihat harga
const showPpnCol = computed(() => isLainLain.value && canLihatBeli.value);
// ── Mode harga ──
// PO baru Greige/Bahan/Spanduk: input harga include PPN. PO lama (flag 0) dan
// PO Celup: input harga DPP seperti sebelumnya.
const MODE_INCLUDE = [1, 2, 3, 5];
const modeInc = computed(() =>
  isEditMode.value
    ? Number(formData.value.header.po_harga_inc) === 1
    : MODE_INCLUDE.includes(formData.value.header.po_jenis),
);
const ppnPersenHdr = computed(() =>
  formData.value.header.po_status_ppn === 1
    ? Number(formData.value.header.po_ppn) || 0
    : 0,
);
const hargaInclDari = (hargaExcl: number) =>
  Math.round(hargaExcl * (1 + ppnPersenHdr.value / 100) * 100) / 100;
const hargaDppRow = (r: BarisHitung) =>
  (Number(r.hargaInc) || 0) / (1 + ppnPersenHdr.value / 100);

// Harga dari master bahan/MKB/permintaan dianggap harga exclude (DPP).
const isiHarga = (row: BarisHarga, hargaExcl: number) => {
  row.harga = hargaExcl;
  row.hargaMaster = hargaExcl;
  row.hargaManual = false;
  row.hargaInc = modeInc.value ? hargaInclDari(hargaExcl) : 0;
};

// PPN diubah setelah bahan dipilih: harga include yang berasal dari master
// (belum diketik manual) ikut dihitung ulang.
watch(ppnPersenHdr, () => {
  if (!modeInc.value) return;
  for (const r of formData.value.items as BarisHarga[]) {
    if (!r.hargaManual && Number(r.hargaMaster) > 0)
      r.hargaInc = hargaInclDari(Number(r.hargaMaster));
  }
});

const totalBaris = (r: BarisHitung): number =>
  modeInc.value
    ? (Number(r.jumlah) || 0) *
      (Number(r.hargaInc) || 0) *
      (1 - (Number(r.diskon) || 0) / 100)
    : hitungTotal(r);

// ── Satuan external (satuan yang dipakai supplier, mis. YARD untuk bahan MTR) ──
// User mengetik Qty External dan Harga External. Jumlah (satuan master) dan harga
// per satuan master dihitung di sini sebagai pratinjau; server menghitung ulang
// dengan rumus yang sama saat simpan. PO Celup dan Lain-lain tidak memakainya.
interface BarisExt {
  satuan?: string;
  satuanExt?: string;
  qtyExt?: number;
  hargaExt?: number;
  faktorExt?: number;
  faktorManual?: boolean;
  jumlah?: number;
  harga?: number;
  hargaInc?: number;
  hargaMaster?: number;
  hargaManual?: boolean;
}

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

const extAktif = computed(() => !isCelup.value && !isLainLain.value);
const pakaiExt = (r: BarisExt) =>
  extAktif.value && String(r.satuanExt || "").trim() !== "";

const bulat = (n: number, desimal: number) => {
  const f = 10 ** desimal;
  return Math.round((Number(n) || 0) * f) / f;
};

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

const faktorBaris = (r: BarisExt): number | null => {
  if (r.faktorManual && Number(r.faktorExt) > 0) return Number(r.faktorExt);
  return faktorOtomatis(cariSatuan(r.satuanExt), cariSatuan(r.satuan));
};

const kosongkanExt = (r: BarisExt) => {
  r.satuanExt = "";
  r.qtyExt = 0;
  r.hargaExt = 0;
  r.faktorExt = 0;
  r.faktorManual = false;
};

// Hitung Jumlah (satuan master) dan harga per satuan master dari isian external.
// Total baris tetap Qty External x Harga External.
const hitungExt = (r: BarisExt) => {
  if (!pakaiExt(r)) return;
  const f = faktorBaris(r);
  const faktor = f && f > 0 ? bulat(f, 8) : 0;
  r.faktorExt = faktor;
  const qty = bulat(Number(r.qtyExt) || 0, 4);
  if (!(faktor > 0) || !(qty > 0)) return;
  const desimal = Number(cariSatuan(r.satuan)?.Desimal ?? 4);
  const jumlah = bulat(qty * faktor, desimal);
  r.jumlah = jumlah;
  if (!(jumlah > 0)) return;
  const hargaMaster = bulat(
    (qty * bulat(Number(r.hargaExt) || 0, 4)) / jumlah,
    6,
  );
  r.hargaManual = true;
  if (modeInc.value) r.hargaInc = hargaMaster;
  else r.harga = hargaMaster;
};

// Satuan external dipilih/diganti: qty dan harga external diturunkan dari
// Jumlah dan harga master yang sudah ada (mis. dari MKB), lalu dihitung ulang.
const onSatuanExtChange = (i: number) => {
  const r: BarisExt = formData.value.items[i];
  r.faktorManual = false;
  r.faktorExt = 0;
  if (!String(r.satuanExt || "").trim()) {
    kosongkanExt(r);
    return;
  }
  const f = faktorBaris(r);
  const hargaMaster = Number((modeInc.value ? r.hargaInc : r.harga) || 0);
  r.qtyExt =
    f && f > 0 && Number(r.jumlah) > 0 ? bulat(Number(r.jumlah) / f, 4) : 0;
  r.hargaExt = f && f > 0 && hargaMaster > 0 ? bulat(hargaMaster * f, 4) : 0;
  hitungExt(r);
};

// Faktor boleh diubah per baris; dikosongkan = kembali ke faktor otomatis.
const onFaktorBlur = (i: number) => {
  const r: BarisExt = formData.value.items[i];
  r.faktorManual = Number(r.faktorExt) > 0;
  hitungExt(r);
};

// Pilihan dropdown: satuan sedimensi dengan satuan master dulu (faktor otomatis),
// sisanya di grup terpisah (faktor diisi manual).
const opsiSatuanExt = (r: BarisExt) => {
  const master = cariSatuan(r.satuan);
  const sama: string[] = [];
  const lain: string[] = [];
  for (const s of satuanExtList.value) {
    if (master && s.Kode === master.Kode) continue;
    if (master && s.Dimensi !== "MANDIRI" && s.Dimensi === master.Dimensi)
      sama.push(s.Kode);
    else lain.push(s.Kode);
  }
  const terpilih = String(r.satuanExt || "");
  if (terpilih && !sama.includes(terpilih) && !lain.includes(terpilih))
    lain.push(terpilih); // satuan tersimpan yang kini nonaktif tetap tampil
  return { sama, lain };
};

watch(extAktif, (aktif) => {
  if (aktif) return;
  const items = formData.value.items as BarisExt[];
  const ada = items.some((r) => String(r.satuanExt || "").trim() !== "");
  for (const r of items) kosongkanExt(r);
  if (ada)
    toast.info(
      "PO ini tidak memakai satuan external. Jumlah dan harga tetap dalam satuan master.",
    );
});

onMounted(async () => {
  try {
    const res = await poBahanFormService.getSatuanExt();
    satuanExtList.value = res.data.data || [];
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat daftar satuan.");
  }
});

watch(
  () => formData.value.header.po_jenis,
  (v, lama) => {
    if (v !== 2) formData.value.header.po_greige = "";
    // PO Celup mewarisi PO Greige, tidak punya permintaan sendiri
    if (v === 2) formData.value.header.po_mbb_nomor = "";
    // Rekap Belanja: supplier ada di baris, bukan di header
    if (v === 4) {
      formData.value.header.po_sup_kode = "";
      formData.value.header.sup_nama = "";
      formData.value.header.sup_alamat = "";
      formData.value.header.sup_kota = "";
      // PPN per baris, header dikosongkan
      formData.value.header.po_status_ppn = 0;
      formData.value.header.po_ppn = 0;
    }
    // Pindah ke/dari PO Spanduk: bahan SB tidak boleh bercampur dengan bahan lain
    if (!isEditMode.value && (v === 5) !== (lama === 5)) {
      const adaIsi = formData.value.items.some(
        (r: { kode?: string }) => !!r.kode,
      );
      formData.value.items = [];
      formData.value.delivery = [];
      formData.value.rolls = [];
      formData.value.header.po_mbb_nomor = "";
      if (adaIsi)
        toast.info("Daftar bahan dikosongkan karena jenis PO berubah.");
    }
  },
);

// Auto set PPN 11% saat dicentang
watch(
  () => formData.value.header.po_status_ppn,
  (v) => {
    if (
      v === 1 &&
      (!formData.value.header.po_ppn || formData.value.header.po_ppn === 0)
    ) {
      formData.value.header.po_ppn = 11;
    }
  },
);

// ── Totals ──
// Mode include: Sub Total = jumlah harga include; Harga DPP = Sub Total / (1+PPN);
// PPN = selisihnya; Grand Total = Sub Total. Mode lama: seperti sebelumnya.
const subTotal = computed(() =>
  formData.value.items.reduce(
    (s: number, r: BarisHitung) => s + totalBaris(r),
    0,
  ),
);
const totalDpp = computed(() =>
  modeInc.value
    ? subTotal.value / (1 + ppnPersenHdr.value / 100)
    : subTotal.value,
);
const ppnValue = computed(() => {
  // Rekap Belanja: PPN per baris (beda supplier beda ketentuan)
  if (isLainLain.value) {
    return formData.value.items.reduce(
      (s: number, r: BarisHitung) =>
        s + hitungTotal(r) * ((Number(r.ppn) || 0) / 100),
      0,
    );
  }
  if (modeInc.value) return subTotal.value - totalDpp.value;
  return formData.value.header.po_status_ppn === 1
    ? subTotal.value * (Number(formData.value.header.po_ppn) / 100)
    : 0;
});
const grandTotal = computed(() =>
  modeInc.value ? subTotal.value : subTotal.value + ppnValue.value,
);
const fmt = (n: number) => n.toLocaleString("id-ID");
// Hitung colspan dinamis buat baris "Tidak ada data" — base fixed
// columns + kolom kondisional (Gramasi Awal, Roll, Harga/Disc/Total)
const colSpanCount = computed(() => {
  const dpp = canLihatBeli.value && modeInc.value ? 1 : 0; // kolom Harga DPP
  const ext = extAktif.value ? 3 + (canLihatBeli.value ? 1 : 0) : 0; // Sat Ext, Qty Ext, Faktor, Harga Ext
  // Spanduk: No, Kode, Nama, Nama External, Sat, Qty, SPK/MAP, Keterangan, Aksi
  // + MPPB, Jml MPPB
  if (isSpanduk.value) return 11 + (canLihatBeli.value ? 2 : 0) + dpp + ext;
  let n = 15 + ext; // 13 kolom dasar + MPPB, Jml MPPB
  if (isCelup.value) n += 1; // Roll
  if (showSupCol.value) n += 1; // Supplier per baris
  if (canLihatBeli.value) n += 3; // Harga Beli, Disc, Total
  if (showPpnCol.value) n += 1; // PPN per baris
  return n + dpp;
});
const tblMinWidth = computed(() => {
  const dpp = canLihatBeli.value && modeInc.value ? 80 : 0;
  const ext = extAktif.value ? 220 + (canLihatBeli.value ? 85 : 0) : 0;
  return isSpanduk.value
    ? 1260 + dpp + ext
    : 1600 +
        (showSupCol.value ? 170 : 0) +
        (showPpnCol.value ? 60 : 0) +
        dpp +
        ext;
});

// ── Header lookups ──
const setSup = (v: any) => {
  formData.value.header.po_sup_kode = v.Kode || v.sup_kode;
  formData.value.header.sup_nama = v.Nama || v.sup_nama;
  formData.value.header.sup_alamat = v.Alamat || v.sup_alamat || "";
  formData.value.header.sup_kota = v.Kota || v.sup_kota || "";
};
const setPoGreige = async (v: any) => {
  const nomor = v.Nomor || v.po_nomor;
  formData.value.header.po_greige = nomor;
  try {
    const res = await poBahanFormService.validateField("greige", nomor);
    const d = res.data.data; // ← tambah .data

    // Auto-fill header dari PO Greige (sesuai Delphi edtpoGreigeExit)
    formData.value.header.po_keterangan = d.header.po_keterangan || "";
    formData.value.header.po_sup_kode = d.header.po_sup_kode || "";
    formData.value.header.sup_nama = d.header.sup_nama || "";
    formData.value.header.sup_alamat = d.header.sup_alamat || "";
    formData.value.header.sup_kota = d.header.sup_kota || "";
    formData.value.header.po_note = d.header.po_note || "";
    formData.value.header.po_status_ppn = Number(d.header.po_status_ppn) || 0;
    formData.value.header.po_ppn = Number(d.header.po_ppn) || 0;

    // Auto-fill items
    formData.value.items = d.items.map((it: any) => {
      const row = {
        kode: it.kode,
        nama: it.nama,
        namaext: it.namaext,
        satuan: it.satuan,
        gramasiAwal: it.gramasia || "",
        gramasi: it.gramasi || "",
        setting: it.setting || "",
        jenis: it.jenis || "",
        roll: 0,
        jumlah: it.sisa_jumlah,
        harga: 0,
        hargaInc: 0,
        hargaMaster: 0,
        hargaManual: false,
        satuanExt: "",
        qtyExt: 0,
        hargaExt: 0,
        faktorExt: 0,
        faktorManual: false,
        diskon: it.diskon || 0,
        spk: it.spk || "",
        mkb: it.mkb || "",
        mppb: it.mppb || "",
        tglMppb: it.tglmppb || "",
        jmlMppb: Number(it.jmlmppb) || 0,
        mbb: "",
      };
      isiHarga(row, Number(it.harga) || 0);
      return row;
    });

    toast.success("Berhasil memuat sisa detail PO Greige.");
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menarik data PO Greige.");
    formData.value.header.po_greige = "";
  }
};

// ─────────────────────────────────────────────
// KEYBOARD HANDLERS: SUPPLIER FIELD
// ─────────────────────────────────────────────

const onSupKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    showSupModal.value = true;
  }
};

const onSupEnter = async () => {
  const kode = (formData.value.header.po_sup_kode || "").trim();
  if (!kode) return;

  try {
    isLoading.value = true;
    const res = await poBahanFormService.getSupplierByKode(kode);
    const sup = res.data.data;
    setSup(sup);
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

// ── Items grid ──
const barisKosong = () => ({
  kode: "",
  nama: "",
  namaext: "",
  satuan: "",
  gramasiAwal: "",
  gramasi: "",
  setting: "",
  jenis: "",
  roll: 0,
  jumlah: 0,
  harga: 0,
  hargaInc: 0,
  satuanExt: "",
  qtyExt: 0,
  hargaExt: 0,
  faktorExt: 0,
  faktorManual: false,
  hargaMaster: 0,
  hargaManual: false,
  diskon: 0,
  spk: "",
  mkb: "",
  ppn: 0,
  supKode: "",
  supNama: "",
  keterangan: "",
  mppb: "",
  tglMppb: "",
  jmlMppb: 0,
});

const addItem = () => formData.value.items.push(barisKosong());

// ─────────────────────────────────────────────
// AUTO TRAILING ROW — selalu ada 1 baris kosong
// di paling bawah untuk input baru (pola MKB)
// ─────────────────────────────────────────────

watch(
  () => formData.value.items,
  (rows) => {
    // Mode baru & items masih kosong → pancing 1 baris kosong
    if (!rows || rows.length === 0) {
      addItem();
      return;
    }

    // Cek baris terakhir
    const lastRow = rows[rows.length - 1];

    // Jika baris terakhir sudah mulai diisi → tambah baris kosong baru
    if (lastRow.kode || lastRow.nama) {
      addItem();
    }
  },
  { deep: true, immediate: true },
);
const removeItem = (i: number) => {
  // Jangan hapus jika ini satu-satunya baris dan masih kosong
  if (formData.value.items.length === 1 && !formData.value.items[0].kode) {
    return;
  }
  const kode = formData.value.items[i].kode;
  formData.value.items.splice(i, 1);
  if (isCelup.value && kode)
    formData.value.rolls = formData.value.rolls.filter(
      (r: any) => r.kode !== kode,
    );
};
const openLookupBahan = (i: number) => {
  activeGridIndex.value = i;
  showBahanModal.value = true;
};
const setBahan = (v: any) => {
  const i = activeGridIndex.value;
  if (i < 0) return;

  formData.value.items[i].kode = v.Kode || v.bhn_kode;
  formData.value.items[i].nama = v.Nama || v.bhn_name;
  formData.value.items[i].namaext = isGreige.value
    ? `GREIGE ${v.Nama || v.bhn_name}`
    : v.Nama || v.bhn_name;
  formData.value.items[i].satuan = v.Satuan || v.bhn_satuan || "";
  kosongkanExt(formData.value.items[i]);
  formData.value.items[i].gramasi = v.Gramasi || "";
  formData.value.items[i].gramasiAwal = isBahanLike.value
    ? v.Gramasi || ""
    : "";
  formData.value.items[i].setting = v.Setting || "";
  formData.value.items[i].jenis = v.Jenis || "";
  isiHarga(formData.value.items[i], Number(v.Harga || v.bhn_hargabeli) || 0);
  recalcRow(i);
};
const openLookupSpk = (i: number) => {
  activeGridIndex.value = i;
  showSpkModal.value = true;
};
const setSpk = (v: any) => {
  if (activeGridIndex.value >= 0)
    formData.value.items[activeGridIndex.value].spk = v.Nomor || v.spk_nomor;
};
const openLookupMkb = (i: number) => {
  activeGridIndex.value = i;
  showMkbModal.value = true;
};
const setMkb = async (v: any) => {
  const mkbNomor = v.Nomor || v.mkb_nomor;
  const idx = activeGridIndex.value;
  if (idx < 0 || !mkbNomor) return;

  try {
    // Panggil API Backend
    const res = await poBahanFormService.getDetailMkb(mkbNomor);
    const { warnings, items } = res.data.data;

    // Handle dialog warning persis seperti Delphi
    for (const msg of warnings) {
      if (!(await tanyaKonfirmasi({ judul: "Konfirmasi MKB", pesan: msg }))) {
        // Jika user membatalkan, kosongkan input MKB di grid
        formData.value.items[idx].mkb = "";
        return;
      }
    }

    if (items.length === 0) {
      toast.info("Tidak ada item bahan di MKB tersebut.");
      formData.value.items[idx].mkb = mkbNomor;
      return;
    }

    // Replace baris saat ini dengan item pertama, lalu tambahkan sisa barisnya
    items.forEach((item: any, i: number) => {
      const targetIdx = i === 0 ? idx : formData.value.items.length;

      if (i > 0) {
        addItem(); // Bikin baris kosong baru di grid
      }

      const row = formData.value.items[targetIdx];
      row.kode = item.kode;
      row.nama = item.nama;
      row.namaext = item.namaext;
      row.satuan = item.satuan;
      kosongkanExt(row);
      row.gramasiAwal = "";
      row.gramasi = item.gramasi;
      row.setting = item.setting;
      row.jenis = item.jenis;
      row.jumlah = Number(item.jumlah) || 0;
      isiHarga(row, Number(item.harga) || 0);
      row.diskon = 0;
      row.spk = item.spk || "";
      row.mkb = mkbNomor;

      // Kalkulasi otomatis
      recalcRow(targetIdx);
    });

    toast.success("Berhasil menarik detail bahan dari MKB.");
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal memuat detail MKB.");
    formData.value.items[idx].mkb = "";
  }
};
const recalcRow = (i: number) => {
  const r = formData.value.items[i];
  if (isCelup.value && r.kode) {
    formData.value.rolls = formData.value.rolls.filter(
      (x: any) => x.kode !== r.kode,
    );
    const q = Number(r.roll) || 0;
    if (q > 0)
      for (let j = 1; j <= q; j++)
        formData.value.rolls.push({
          no: j,
          kode: r.kode,
          nama: r.nama,
          satuan: r.satuan,
          jumlah: 0,
        });
  }
};
// ── MPPB per baris ──
const resetMppbInfo = (i: number) => {
  const r = formData.value.items[i];
  r.tglMppb = "";
  r.jmlMppb = 0;
};

interface PoLainMppb {
  nomor: string;
  kode: string;
  jumlah: number | string;
  satuan: string;
}

interface MppbHasil {
  tanggal: string;
  jumlah: number | string;
  spk?: string;
  poLain?: PoLainMppb[];
}

const cekMppbRow = async (i: number, nomorInput?: string) => {
  const r = formData.value.items[i];
  const nomor = String(nomorInput ?? r.mppb ?? "").trim();
  if (!nomor) {
    r.mppb = "";
    resetMppbInfo(i);
    return;
  }
  try {
    const res = await poBahanFormService.validateField(
      "mppb",
      nomor,
      formData.value.header.po_nomor,
    );
    const d = res.data.data.data as MppbHasil;

    // MPPB boleh dipakai beberapa PO (mis. harga roll vs ecer), tapi diperingatkan.
    const poLain = d.poLain ?? [];
    if (poLain.length > 0) {
      const perPo = new Map<string, string[]>();
      for (const p of poLain) {
        perPo.set(p.nomor, [
          ...(perPo.get(p.nomor) ?? []),
          `${p.kode} - ${p.jumlah} ${p.satuan}`,
        ]);
      }
      const lanjut = await tanyaKonfirmasi({
        judul: "MPPB sudah dipakai di PO lain",
        pesan: `MPPB ${nomor} sudah dipakai di:`,
        grup: [...perPo].map(([judul, baris]) => ({ judul, baris })),
        labelYa: "Ya, lanjutkan",
      });
      if (!lanjut) {
        r.mppb = "";
        resetMppbInfo(i);
        return;
      }
    }

    r.mppb = nomor;
    r.tglMppb = formatDateLocal(d.tanggal);
    r.jmlMppb = Number(d.jumlah) || 0;
    const spkOtomatis = String(d.spk || "");
    if (!String(r.spk || "").trim() && spkOtomatis) r.spk = spkOtomatis;
  } catch (e) {
    toast.error(pesanError(e, "Gagal memvalidasi MPPB."));
    r.mppb = "";
    resetMppbInfo(i);
  }
};

const openLookupMppb = (i: number) => {
  activeGridIndex.value = i;
  showMppbModal.value = true;
};

const onMppbRowKeydown = (e: KeyboardEvent, i: number) => {
  if (e.key === "F1") {
    e.preventDefault();
    openLookupMppb(i);
  }
};

const setMppbRow = (v: { Nomor?: string; mpb_nomor?: string }) => {
  const i = activeGridIndex.value;
  const nomor = v.Nomor || v.mpb_nomor || "";
  if (i < 0 || !nomor) return;
  cekMppbRow(i, nomor);
};

// ── Permintaan Pembelian Bahan (header): satu PO satu permintaan ──
const onMbbSelected = async (rows: MbbOutstandingRow[]) => {
  if (rows.length === 0) return;
  const adaIsi = formData.value.items.some((r: { kode?: string }) => !!r.kode);
  if (
    adaIsi &&
    !(await tanyaKonfirmasi({
      judul: "Ganti isi baris",
      pesan: "Baris bahan yang sudah ada akan diganti dengan isi permintaan.",
      pertanyaan: "Lanjutkan?",
    }))
  )
    return;

  formData.value.header.po_mbb_nomor = rows[0].nomor;
  formData.value.items = rows.map((m) => {
    const row = barisKosong();
    row.kode = m.kode;
    row.nama = m.nama;
    row.namaext = isGreige.value ? `GREIGE ${m.nama}` : m.nama;
    row.satuan = m.satuan;
    row.gramasiAwal = isBahanLike.value ? m.gramasi : "";
    row.gramasi = m.gramasi;
    row.setting = m.setting;
    row.jenis = m.jenis;
    isiHarga(row, Number(m.harga) || 0);
    row.jumlah = Number(m.sisa) || 0;
    row.spk = m.spk || "";
    return row;
  });
  // Delivery commitment merujuk kode bahan, jadi ikut dikosongkan
  formData.value.delivery = [];
  toast.success(
    `${rows.length} baris diambil dari permintaan ${rows[0].nomor}.`,
  );
};

const clearMbb = () => {
  formData.value.header.po_mbb_nomor = "";
  toast.info("Tautan ke permintaan dilepas. Baris bahan tetap ada.");
};

// Supplier yang memesan bahan ini di baris PO (untuk dropdown Delivery Rekap Belanja)
const supplierOptions = (kodeBahan: string) => {
  const peta = new Map<string, string>();
  for (const r of formData.value.items) {
    if (r.kode === kodeBahan && r.supKode && !peta.has(r.supKode))
      peta.set(r.supKode, r.supNama || r.supKode);
  }
  return [...peta].map(([kode, nama]) => ({ kode, nama }));
};

// ── Delivery ──
const addDelivery = () =>
  formData.value.delivery.push({
    tanggal: todayLocal,
    jumlah: 0,
    kode: "",
    nama: "",
    supKode: "",
    supNama: "",
  });
const removeDelivery = (i: number) => formData.value.delivery.splice(i, 1);
const openDeliveryBahan = (i: number) => {
  activeDeliveryIdx.value = i;
  activeGridIndex.value = -1;
  showBahanModal.value = true;
};
// setBahan handles both grids: check activeDeliveryIdx
const setBahanHandler = (v: any) => {
  if (activeDeliveryIdx.value >= 0) {
    const i = activeDeliveryIdx.value;
    formData.value.delivery[i].kode = v.Kode || v.bhn_kode;
    formData.value.delivery[i].nama = v.Nama || v.bhn_name;
    const opsi = supplierOptions(formData.value.delivery[i].kode);
    formData.value.delivery[i].supKode = opsi.length === 1 ? opsi[0].kode : "";
    activeDeliveryIdx.value = -1;
  } else {
    setBahan(v);
  }
};

// ── Supplier per baris (Rekap Belanja) ──
const openLookupSupRow = (i: number) => {
  activeSupIdx.value = i;
  showSupRowModal.value = true;
};
const setSupRow = (v: any) => {
  const i = activeSupIdx.value;
  if (i < 0) return;
  const kode = v.Kode || v.sup_kode;
  formData.value.items[i].supKode = kode;
  formData.value.items[i].supNama = v.Nama || v.sup_nama;
  // Supplier yang sama biasanya ketentuan PPN-nya sama: salin dari baris lain
  const acuan = formData.value.items.find(
    (r: any, j: number) => j !== i && r.kode && r.supKode === kode,
  );
  if (acuan) formData.value.items[i].ppn = Number(acuan.ppn) || 0;
  activeSupIdx.value = -1;
};

// ── Validate ──
const validateSave = () => {
  // Filter baris trailing kosong dulu sebelum validasi
  const validItems = formData.value.items.filter(
    (r: { kode?: string }) => r.kode && r.kode.trim() !== "",
  );

  if (validItems.length === 0)
    return toast.warning("Tidak ada detail, tidak dapat disimpan.");

  // 1. Validasi Tutup Buku
  if (formData.value.isTutupBuku)
    return toast.warning(
      "Transaksi sudah tutup buku. Minta ACC Pin terlebih dahulu.",
    );

  // 2. Validasi Status PO (Sesuai Delphi: CLOSE / ONPROSES dilarang edit)
  if (isEditMode.value) {
    if (formData.value.header.po_close === 1)
      return toast.warning("Sudah CLOSE. Tidak bisa disimpan.");
    if (formData.value.header.po_close === 2)
      return toast.warning("Sudah ONPROSES. Tidak bisa disimpan.");
  }

  // 3. Validasi Header (Rekap Belanja: supplier ada di baris)
  if (!isLainLain.value && !formData.value.header.po_sup_kode)
    return toast.warning("Supplier belum diisi.");
  if (isCelup.value && !formData.value.header.po_greige)
    return toast.warning("PO Greige harus diisi untuk PO Celup.");

  // 4. Validasi Detail Item Pembelian
  if (formData.value.items.length === 0)
    return toast.warning("Tidak ada detail, tidak dapat disimpan.");

  for (const [idx, r] of validItems.entries()) {
    if (isLainLain.value && !r.supKode)
      return toast.warning(`Baris ${idx + 1}: Supplier harus diisi.`);
    if (pakaiExt(r)) {
      if (!(Number(r.faktorExt) > 0))
        return toast.warning(
          `Baris ${idx + 1}: Faktor ${r.satuanExt} ke ${r.satuan || "satuan master"} tidak bisa dihitung otomatis, isi faktor.`,
        );
      if (!(Number(r.qtyExt) > 0))
        return toast.warning(`Baris ${idx + 1}: Qty External harus diisi.`);
      if (!(Number(r.hargaExt) > 0))
        return toast.warning(`Baris ${idx + 1}: Harga External harus diisi.`);
    }
    if ((Number(r.jumlah) || 0) <= 0)
      return toast.warning(
        `Baris ${idx + 1}: Jumlah PO harus diisi, tidak dapat disimpan.`,
      );
    const hargaIsi = modeInc.value
      ? Number(r.hargaInc) || 0
      : Number(r.harga) || 0;
    if (hargaIsi <= 0)
      return toast.warning(
        `Baris ${idx + 1}: ${modeInc.value ? "Harga Incl. PPN" : "Harga Beli"} harus diisi, tidak dapat disimpan.`,
      );
    if (isLainLain.value) {
      const p = Number(r.ppn) || 0;
      if (p < 0 || p > 100)
        return toast.warning(`Baris ${idx + 1}: PPN harus antara 0 dan 100.`);
    }
    if (isCelup.value && (Number(r.roll) || 0) <= 0)
      return toast.warning(`Baris ${idx + 1}: PO Celup Roll harus diisi.`);
  }

  // Rekap Belanja: satu bahan boleh ke beberapa supplier. Baris dobel hanya kalau
  // bahan + supplier + SPK/MAP sama persis. SPK/MAP wajib (keberadaan dicek server).
  if (isLainLain.value) {
    const seen = new Set<string>();
    for (const [idx, r] of validItems.entries()) {
      const spk = String(r.spk || "").trim();
      if (!spk)
        return toast.warning(`Baris ${idx + 1}: Nomor SPK/MAP harus diisi.`);
      const kunci = `${r.kode}|${r.supKode}|${spk.toUpperCase()}`;
      if (seen.has(kunci))
        return toast.warning(
          `Baris ${idx + 1}: Bahan ${r.kode} dengan supplier dan SPK/MAP yang sama dobel.`,
        );
      seen.add(kunci);
    }
  }

  // Ganti items dengan yang valid sebelum submit
  formData.value.items = validItems;

  // 5. Validasi Delivery Commitment (wajib untuk PO Bahan, opsional untuk Lain-lain)
  if (isBahanLike.value) {
    if (isBahan.value && formData.value.delivery.length === 0)
      return toast.warning("Untuk PO Bahan Delivery commitment harus di isi.");

    for (const [idx, d] of formData.value.delivery.entries()) {
      if (!d.tanggal)
        return toast.warning(`Delivery baris ${idx + 1}: Tanggal harus diisi.`);
      if ((Number(d.jumlah) || 0) <= 0)
        return toast.warning(
          `Delivery baris ${idx + 1}: Jumlah Commitment harus di isi.`,
        );
      if (isLainLain.value) {
        if (!d.supKode)
          return toast.warning(
            `Delivery baris ${idx + 1}: Supplier harus dipilih.`,
          );
        if (
          !validItems.some(
            (r: { kode?: string; supKode?: string }) =>
              r.kode === d.kode && r.supKode === d.supKode,
          )
        )
          return toast.warning(
            `Delivery baris ${idx + 1}: Bahan ${d.kode} tidak dipesan ke supplier tersebut.`,
          );
      }
    }
  }

  showSaveDialog.value = true;
};
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah PO Bahan' : 'Buat PO Bahan'"
    menu-id="52"
    :icon="IconShoppingCartPlus"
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
    <template #title-append>
      <PoJenisSelect
        :model-value="formData.header.po_jenis"
        :disabled="isEditMode"
        @update:model-value="onPilihJenis"
      />
    </template>

    <template #left-column>
      <div class="po-left-container desktop-form-section header-section">
        <div class="fr">
          <label class="lbl">Nomor</label
          ><input
            :value="formData.header.po_nomor"
            readonly
            class="inp ro flex-grow-0"
            style="width: 160px"
            placeholder="← Kosong=Baru"
          />
        </div>
        <div class="fr">
          <label class="lbl">Tanggal</label
          ><input
            type="date"
            v-model="formData.header.po_tanggal"
            class="idate"
            style="width: 160px"
            :disabled="
              isEditMode && (formData.isTutupBuku || formData.sudahBpb)
            "
            :title="
              formData.sudahBpb
                ? 'Sudah ada BPB, tanggal tidak bisa diubah'
                : formData.isTutupBuku
                  ? 'Periode sudah tutup buku'
                  : ''
            "
          />
        </div>
        <div class="fr">
          <label class="lbl">Keterangan</label
          ><input
            v-model="formData.header.po_keterangan"
            class="inp flex-grow-1"
          />
        </div>

        <div v-if="!isCelup" class="fr">
          <label class="lbl">Permintaan</label>
          <div class="igrp" style="width: 160px">
            <input
              v-model="formData.header.po_mbb_nomor"
              class="inp ro"
              readonly
              placeholder="Opsional"
            />
            <button
              type="button"
              class="blkp"
              title="Pilih Permintaan Pembelian Bahan"
              :disabled="isEditMode"
              @click="showMbbModal = true"
            >
              <IconSearch :size="13" />
            </button>
          </div>
          <button
            v-if="formData.header.po_mbb_nomor && !isEditMode"
            type="button"
            class="btn-del"
            title="Lepas permintaan"
            @click="clearMbb"
          >
            ✕
          </button>
        </div>

        <div class="sep mt-1 mb-1" />

        <template v-if="canLihatSup">
          <template v-if="!isLainLain">
            <div class="fr">
              <label class="lbl">Supplier</label>
              <div class="igrp" style="width: 110px">
                <input
                  v-model="formData.header.po_sup_kode"
                  class="inp"
                  style="background: #ddeeff; text-transform: uppercase"
                  placeholder="F1 / Enter"
                  @keydown="onSupKeydown"
                  @keydown.enter.prevent="onSupEnter"
                />
                <button
                  type="button"
                  class="blkp"
                  title="Cari Supplier (F1)"
                  @click="showSupModal = true"
                >
                  <IconSearch :size="13" />
                </button>
              </div>
            </div>
            <div class="fr">
              <label class="lbl"></label
              ><input
                :value="formData.header.sup_nama"
                readonly
                class="inp ro flex-grow-1"
              />
            </div>
            <div class="fr">
              <label class="lbl"></label
              ><input
                :value="formData.header.sup_alamat"
                readonly
                class="inp ro flex-grow-1"
              />
            </div>
            <div class="fr">
              <label class="lbl"></label
              ><input
                :value="formData.header.sup_kota"
                readonly
                class="inp ro flex-grow-1"
              />
            </div>
          </template>
          <div v-else class="fr">
            <span class="hint">Supplier diisi per baris bahan.</span>
          </div>
        </template>

        <div class="sep mt-1 mb-1" />

        <div v-if="!isLainLain" class="fr">
          <label class="ck fw" style="width: 90px">
            <input
              type="checkbox"
              :true-value="1"
              :false-value="0"
              v-model="formData.header.po_status_ppn"
            />
            PPN %
          </label>
          <input
            v-model.number="formData.header.po_ppn"
            type="number"
            class="inp text-right"
            style="width: 60px"
            :disabled="formData.header.po_status_ppn === 0"
            v-select-on-focus
          />
        </div>

        <div v-else class="fr">
          <span class="hint">PPN diisi per baris bahan.</span>
        </div>

        <template v-if="isCelup">
          <div class="fr mt-3 hide-details">
            <label class="lbl fw text-primary">PO Greige</label>
            <div class="igrp" style="width: 160px">
              <input
                v-model="formData.header.po_greige"
                class="inp"
                :class="{ ro: isEditMode }"
                :readonly="isEditMode"
                @change="
                  !isEditMode &&
                  setPoGreige({ Nomor: formData.header.po_greige })
                "
              />
              <button
                type="button"
                class="blkp"
                @click="showPoGreigeModal = true"
                :disabled="isEditMode"
              >
                <IconSearch :size="13" />
              </button>
            </div>
          </div>

          <div class="fr mt-1 hide-details">
            <label class="lbl fw text-primary">No. BPB</label>
            <input
              :value="formData.header.no_bpb"
              readonly
              class="inp ro"
              style="width: 160px"
              placeholder="← Auto Generate"
            />
          </div>
        </template>
      </div>
    </template>

    <template #right-column>
      <div class="po-right desktop-form-section">
        <div class="tbl-header">
          <span class="tbl-title">Detail Item Pembelian</span>
          <div>
            <button type="button" class="btn-add" @click="addItem">
              + Tambah Baris
            </button>
          </div>
        </div>
        <div
          class="tbl-wrap"
          style="flex: 1; min-height: 180px; max-height: 40vh; overflow-y: auto"
        >
          <table class="gt" :style="{ minWidth: `${tblMinWidth}px` }">
            <thead>
              <tr>
                <th style="width: 35px" class="tc">No</th>
                <th style="width: 90px">Kode</th>
                <th style="width: 160px">Nama Bahan</th>

                <th style="width: 120px">Nama External</th>
                <th style="width: 50px" class="tc">Sat</th>
                <template v-if="!isSpanduk">
                  <th style="width: 70px">Gramasi Awal</th>
                  <th style="width: 70px">
                    {{ isBahan ? "Gramasi" : "Gramasi Akhir" }}
                  </th>
                  <th style="width: 50px">Setting</th>
                  <th style="width: 80px">Jenis Bahan</th>
                </template>
                <th style="width: 50px" class="tr" v-if="isCelup">Roll</th>
                <template v-if="extAktif">
                  <th style="width: 70px" class="tc">Sat Ext</th>
                  <th style="width: 75px" class="tr bg-yellow">Qty Ext</th>
                  <th style="width: 75px" class="tr">Faktor</th>
                </template>
                <th style="width: 75px" class="tr bg-yellow">
                  {{ isSpanduk ? "Qty PO" : "Jumlah" }}
                </th>
                <th
                  v-if="canLihatBeli && extAktif"
                  style="width: 85px"
                  class="tr bg-yellow"
                >
                  {{ modeInc ? "Harga Ext Incl." : "Harga Ext" }}
                </th>
                <th
                  v-if="canLihatBeli"
                  style="width: 80px"
                  class="tr bg-yellow"
                >
                  {{ modeInc ? "Harga Incl." : "Harga Beli" }}
                </th>
                <th
                  v-if="canLihatBeli && modeInc"
                  style="width: 80px"
                  class="tr bg-blue"
                >
                  Harga DPP
                </th>
                <th
                  v-if="canLihatBeli"
                  style="width: 50px"
                  class="tr bg-yellow"
                >
                  Disc(%)
                </th>
                <th v-if="showPpnCol" style="width: 60px" class="tr bg-yellow">
                  PPN(%)
                </th>
                <th
                  v-if="canLihatBeli && !isSpanduk"
                  style="width: 100px"
                  class="tr bg-blue"
                >
                  Total
                </th>
                <th style="width: 90px">
                  {{ isLainLain ? "SPK/MAP *" : isSpanduk ? "SPK/MAP" : "SPK" }}
                </th>
                <th v-if="!isSpanduk" style="width: 90px">MKB</th>
                <th v-if="isSpanduk" style="width: 150px">Keterangan</th>
                <th style="width: 110px">MPPB</th>
                <th style="width: 70px" class="tr">Jml MPPB</th>
                <th v-if="showSupCol" style="width: 170px">Supplier</th>
                <th style="width: 35px" class="tc">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, idx) in formData.items" :key="idx">
                <td class="tc gt-lbl">{{ Number(idx) + 1 }}</td>
                <td class="p0">
                  <div class="cell-grp">
                    <input v-model="row.kode" class="ci" readonly />
                    <button
                      type="button"
                      class="ci-btn"
                      @click="openLookupBahan(Number(idx))"
                    >
                      <IconSearch :size="12" />
                    </button>
                  </div>
                </td>
                <td class="p0">
                  <input v-model="row.nama" class="ci ro" readonly />
                </td>
                <td class="p0"><input v-model="row.namaext" class="ci" /></td>
                <td class="p0">
                  <input v-model="row.satuan" class="ci tc ro" readonly />
                </td>
                <template v-if="!isSpanduk">
                  <td class="p0">
                    <input
                      v-model="row.gramasiAwal"
                      class="ci"
                      placeholder="Manual"
                    />
                  </td>
                  <td class="p0">
                    <input
                      v-model="row.gramasi"
                      class="ci"
                      placeholder="Manual"
                    />
                  </td>
                  <td class="p0">
                    <input v-model="row.setting" class="ci" />
                  </td>
                  <td class="p0">
                    <input v-model="row.jenis" class="ci ro" readonly />
                  </td>
                </template>
                <td class="p0" v-if="isCelup">
                  <input
                    v-model.number="row.roll"
                    type="number"
                    class="ci tr"
                    @blur="recalcRow(Number(idx))"
                    v-select-on-focus
                  />
                </td>
                <template v-if="extAktif">
                  <td class="p0">
                    <select
                      v-model="row.satuanExt"
                      class="ci tc"
                      :disabled="!row.kode"
                      @change="onSatuanExtChange(Number(idx))"
                    >
                      <option value="">-</option>
                      <optgroup label="Faktor otomatis">
                        <option
                          v-for="k in opsiSatuanExt(row).sama"
                          :key="k"
                          :value="k"
                        >
                          {{ k }}
                        </option>
                      </optgroup>
                      <optgroup label="Faktor manual">
                        <option
                          v-for="k in opsiSatuanExt(row).lain"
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
                      v-if="pakaiExt(row)"
                      v-model.number="row.qtyExt"
                      type="number"
                      step="any"
                      min="0"
                      class="ci tr bg-yellow-light"
                      @input="hitungExt(row)"
                      v-select-on-focus
                    />
                    <input v-else class="ci tr ro" readonly />
                  </td>
                  <td class="p0">
                    <input
                      v-if="pakaiExt(row)"
                      v-model.number="row.faktorExt"
                      type="number"
                      step="any"
                      min="0"
                      class="ci tr"
                      :title="`1 ${row.satuanExt} = ${row.faktorExt || '?'} ${row.satuan}`"
                      @blur="onFaktorBlur(Number(idx))"
                      v-select-on-focus
                    />
                    <input v-else class="ci tr ro" readonly />
                  </td>
                </template>
                <td class="p0">
                  <input
                    v-model.number="row.jumlah"
                    type="number"
                    class="ci tr fw"
                    :class="pakaiExt(row) ? 'ro' : 'bg-yellow-light'"
                    :readonly="pakaiExt(row)"
                    @blur="recalcRow(Number(idx))"
                    v-select-on-focus
                  />
                </td>
                <td v-if="canLihatBeli && extAktif" class="p0">
                  <input
                    v-if="pakaiExt(row)"
                    v-model.number="row.hargaExt"
                    type="number"
                    step="any"
                    min="0"
                    class="ci tr bg-yellow-light"
                    @input="hitungExt(row)"
                    v-select-on-focus
                  />
                  <input v-else class="ci tr ro" readonly />
                </td>
                <td v-if="canLihatBeli" class="p0">
                  <input
                    v-if="modeInc"
                    v-model.number="row.hargaInc"
                    type="number"
                    class="ci tr"
                    :class="pakaiExt(row) ? 'ro' : 'bg-yellow-light'"
                    :readonly="pakaiExt(row)"
                    @input="row.hargaManual = true"
                    @blur="recalcRow(Number(idx))"
                    v-select-on-focus
                  />
                  <input
                    v-else
                    v-model.number="row.harga"
                    type="number"
                    class="ci tr"
                    :class="pakaiExt(row) ? 'ro' : 'bg-yellow-light'"
                    :readonly="pakaiExt(row)"
                    @blur="recalcRow(Number(idx))"
                    v-select-on-focus
                  />
                </td>
                <td v-if="canLihatBeli && modeInc" class="p0">
                  <input
                    :value="fmt(hargaDppRow(row))"
                    readonly
                    class="ci tr ro"
                  />
                </td>
                <td v-if="canLihatBeli" class="p0">
                  <input
                    v-model.number="row.diskon"
                    type="number"
                    class="ci tr bg-yellow-light"
                    @blur="recalcRow(Number(idx))"
                    v-select-on-focus
                  />
                </td>
                <td v-if="showPpnCol" class="p0">
                  <input
                    v-model.number="row.ppn"
                    type="number"
                    class="ci tr bg-yellow-light"
                    min="0"
                    max="100"
                    step="0.01"
                    v-select-on-focus
                  />
                </td>
                <td v-if="canLihatBeli && !isSpanduk" class="p0">
                  <input
                    :value="fmt(totalBaris(row))"
                    readonly
                    class="ci tr fw ro"
                  />
                </td>
                <td class="p0">
                  <div class="cell-grp">
                    <input v-model="row.spk" class="ci" />
                    <button
                      type="button"
                      class="ci-btn"
                      @click="openLookupSpk(Number(idx))"
                    >
                      <IconSearch :size="12" />
                    </button>
                  </div>
                </td>
                <td v-if="!isSpanduk" class="p0">
                  <div class="cell-grp">
                    <input v-model="row.mkb" class="ci" />
                    <button
                      type="button"
                      class="ci-btn"
                      @click="openLookupMkb(Number(idx))"
                    >
                      <IconSearch :size="12" />
                    </button>
                  </div>
                </td>
                <td v-if="isSpanduk" class="p0">
                  <input v-model="row.keterangan" class="ci" maxlength="150" />
                </td>
                <td class="p0">
                  <div class="cell-grp">
                    <input
                      v-model="row.mppb"
                      class="ci"
                      :class="{ ro: isCelup }"
                      :readonly="isCelup"
                      :title="row.tglMppb ? `Tgl MPPB: ${row.tglMppb}` : ''"
                      @input="resetMppbInfo(Number(idx))"
                      @keydown="onMppbRowKeydown($event, Number(idx))"
                      @keydown.enter.prevent="cekMppbRow(Number(idx))"
                    />
                    <button
                      type="button"
                      class="ci-btn"
                      :disabled="isCelup"
                      @click="openLookupMppb(Number(idx))"
                    >
                      <IconSearch :size="12" />
                    </button>
                  </div>
                </td>
                <td class="p0">
                  <input :value="row.jmlMppb || ''" readonly class="ci tr ro" />
                </td>
                <td v-if="showSupCol" class="p0">
                  <div class="cell-grp">
                    <input
                      :value="row.supNama"
                      :title="row.supKode"
                      class="ci ro"
                      readonly
                      placeholder="Pilih supplier"
                    />
                    <button
                      type="button"
                      class="ci-btn"
                      @click="openLookupSupRow(Number(idx))"
                    >
                      <IconSearch :size="12" />
                    </button>
                  </div>
                </td>
                <td class="tc">
                  <button
                    type="button"
                    class="btn-del"
                    @click="removeItem(Number(idx))"
                    title="Hapus"
                  >
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="formData.items.length === 0">
                <td :colspan="colSpanCount" class="empty-row">
                  Tidak ada data. Klik "Tambah Baris" untuk memasukkan bahan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="bottom-row mt-2">
          <div
            v-if="isBahanLike"
            class="bottom-panel"
            style="flex: 1.5; min-width: 350px"
          >
            <div class="tbl-header teal">
              <span class="tbl-title">Delivery Commitment</span>
              <button type="button" class="btn-add" @click="addDelivery">
                + Tambah
              </button>
            </div>
            <div class="tbl-wrap" style="height: 145px" ref="rollTableRef">
              <table class="gt">
                <thead>
                  <tr>
                    <th style="width: 40px" class="tc">No</th>
                    <th style="width: 110px">Tanggal</th>
                    <th style="width: 80px" class="tr bg-yellow">Jumlah</th>
                    <th>Nama Bahan</th>
                    <th style="width: 110px">Kode</th>
                    <th v-if="showSupCol" style="width: 150px">Supplier</th>
                    <th style="width: 40px" class="tc"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(d, idx) in formData.delivery" :key="idx">
                    <td class="tc gt-lbl">{{ Number(idx) + 1 }}</td>
                    <td class="p0">
                      <input type="date" v-model="d.tanggal" class="ci w-100" />
                    </td>
                    <td class="p0">
                      <input
                        v-model.number="d.jumlah"
                        type="number"
                        class="ci tr fw w-100"
                        v-select-on-focus
                      />
                    </td>
                    <td class="p0">
                      <div class="cell-grp w-100">
                        <input v-model="d.nama" class="ci ro" readonly />
                        <button
                          type="button"
                          class="ci-btn"
                          @click="openDeliveryBahan(Number(idx))"
                        >
                          <IconSearch :size="12" />
                        </button>
                      </div>
                    </td>
                    <td class="p0">
                      <input v-model="d.kode" class="ci ro w-100" readonly />
                    </td>
                    <td v-if="showSupCol" class="p0">
                      <select v-model="d.supKode" class="ci w-100">
                        <option value="">— pilih —</option>
                        <option
                          v-for="s in supplierOptions(d.kode)"
                          :key="s.kode"
                          :value="s.kode"
                        >
                          {{ s.nama }}
                        </option>
                      </select>
                    </td>
                    <td class="tc">
                      <button
                        type="button"
                        class="btn-del"
                        @click="removeDelivery(Number(idx))"
                        title="Hapus"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                  <tr v-if="formData.delivery.length === 0">
                    <td colspan="5" class="empty-row">
                      Belum ada delivery commitment.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div
            v-if="isCelup"
            class="bottom-panel"
            style="flex: 1.5; min-width: 250px"
          >
            <div class="tbl-header purple">
              <span class="tbl-title">Rincian Roll Celup (Auto)</span>
            </div>
            <div class="tbl-wrap" style="height: 145px">
              <table class="gt">
                <thead>
                  <tr>
                    <th style="width: 40px" class="tc">No</th>
                    <th>Nama Bahan</th>
                    <th style="width: 60px" class="tc">Sat</th>
                    <th style="width: 80px" class="tr bg-yellow">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, idx) in formData.rolls" :key="idx">
                    <td class="tc gt-lbl">{{ r.no }}</td>
                    <td class="p0">
                      <input :value="r.nama" class="ci ro w-100" readonly />
                    </td>
                    <td class="p0">
                      <input
                        :value="r.satuan"
                        class="ci tc ro w-100"
                        readonly
                      />
                    </td>
                    <td class="p0">
                      <input
                        v-model.number="r.jumlah"
                        type="number"
                        class="ci tr fw w-100"
                        :ref="(el) => setRollInputRef(el, Number(idx))"
                        @keydown.enter.prevent="
                          focusNextRollJumlah(Number(idx))
                        "
                        v-select-on-focus
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div
            class="bottom-panel ml-auto"
            style="flex: 1; min-width: 280px; max-width: 350px"
          >
            <div class="note-wrap mb-1 h-100">
              <label class="lbl fw mb-1 text-grey-darken-2">Note</label>
              <textarea
                v-model="formData.header.po_note"
                class="ta"
                rows="2"
                style="flex: 1"
              ></textarea>
            </div>
            <div v-if="canLihatBeli" class="totals-box mt-1">
              <div class="total-row">
                <span>Sub Total</span>
                <input
                  :value="fmt(subTotal)"
                  readonly
                  class="inp ro text-right fw"
                />
              </div>
              <div v-if="modeInc" class="total-row">
                <span>Harga DPP</span>
                <input
                  :value="fmt(totalDpp)"
                  readonly
                  class="inp ro text-right fw"
                />
              </div>
              <div class="total-row">
                <span>PPN</span>
                <input
                  :value="fmt(ppnValue)"
                  readonly
                  class="inp ro text-right fw"
                />
              </div>
              <div class="total-row grand">
                <span class="text-red-darken-4">Grand Total</span>
                <input
                  :value="fmt(grandTotal)"
                  readonly
                  class="inp ro text-right fw text-red"
                  style="
                    font-size: 13px !important;
                    border-color: #f44336;
                    background: white !important;
                  "
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </BaseForm>

  <SupplierSearchModal v-model="showSupModal" @selected="setSup" />
  <SupplierSearchModal v-model="showSupRowModal" @selected="setSupRow" />
  <MppbSearchModal v-model="showMppbModal" @selected="setMppbRow" />
  <MbbSearchModal
    v-model="showMbbModal"
    :jenis="formData.header.po_jenis"
    :exclude="formData.header.po_nomor"
    @selected="onMbbSelected"
  />
  <PoGreigeSearchModal v-model="showPoGreigeModal" @selected="setPoGreige" />
  <BahanSearchModal
    v-model="showBahanModal"
    :tipe="isSpanduk ? 'SPANDUK' : undefined"
    @selected="setBahanHandler"
  />
  <SpkSearchModal v-model="showSpkModal" @selected="setSpk" />
  <MkbSearchModal v-model="showMkbModal" @selected="setMkb" />
  <KonfirmasiDialog
    :tampil="tampilKonfirmasi"
    :opsi="opsiKonfirmasi"
    @jawab="jawabKonfirmasi"
  />
</template>

<style scoped>
/* ── Layout Utama ── */
.po-left {
  display: flex;
  flex-direction: column;
  padding: 16px;
  background: white;
  border-radius: 8px;
  border: 1px solid #e0e0e0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
}
.po-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
  background: white;
  border-radius: 8px;
  border: 1px solid #e0e0e0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  min-height: 0;
  overflow: hidden;
}

.po-left-container {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px !important;
  width: 100%;
  box-sizing: border-box;
}

/* ── Form rows (Kiri) ── */
.fr {
  display: flex;
  align-items: center;
  min-height: 24px;
  gap: 4px;
  width: 100%;
}
.lbl {
  width: 80px; /* Perkecil sedikit agar input lebih luas */
  flex-shrink: 0;
  font-weight: 600;
  color: #444;
  font-size: 11px;
}
.fw {
  font-weight: 700;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  width: 100%;
}
.shaded-row {
  background: #f5f5f5;
  padding: 4px 8px;
  border: 1px solid #eee;
  border-radius: 4px;
}
.mt-1 {
  margin-top: 4px;
}
.mt-2 {
  margin-top: 8px;
}
.mt-3 {
  margin-top: 12px;
}
.mb-1 {
  margin-bottom: 4px;
}
.mb-2 {
  margin-bottom: 8px;
}
.ml-1 {
  margin-left: 4px;
}
.ml-2 {
  margin-left: 8px;
}
.ml-3 {
  margin-left: 12px;
}
.ml-auto {
  margin-left: auto;
}
.pa-1 {
  padding: 4px;
}
.pa-2 {
  padding: 8px;
}
.text-red {
  color: #c62828;
}
.text-xs {
  font-size: 10px;
}
.hint {
  font-size: 10px;
  color: #757575;
  font-style: italic;
}
.text-primary {
  color: #1565c0;
}
.bg-blue-lighten-5 {
  background: #e3f2fd;
}
.border {
  border: 1px solid #90caf9;
}
.rounded {
  border-radius: 4px;
}

.ck {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  font-size: 11px;
}
.ck input {
  margin: 0;
  accent-color: #1565c0;
}

/* ── Inputs ── */
.inp {
  height: 24px;
  border: 1px solid #a0a0a0;
  padding: 0 6px;
  font-size: 11px;
  background: white;
  outline: none;
  border-radius: 2px;
  min-width: 0; /* Penting agar flex-grow tidak offside */
}
.inp:focus {
  border-color: #1565c0;
}
.inp:disabled {
  background: #f0f0f0 !important;
  color: #9e9e9e;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.text-right {
  text-align: right;
}
.tc {
  text-align: center;
}
.tr {
  text-align: right;
}

.idate {
  height: 24px;
  border: 1px solid #a0a0a0;
  padding: 0 4px;
  font-size: 11px;
  background: white;
  outline: none;
  box-sizing: border-box;
  border-radius: 2px;
}
.idate:focus {
  border-color: #1565c0;
}

.igrp {
  display: flex;
  border: 1px solid #a0a0a0;
  height: 24px;
  background: white;
  border-radius: 2px;
  overflow: hidden;
}
.igrp .inp {
  border: none;
  flex: 1;
  min-width: 0;
}
.blkp {
  width: 24px;
  flex-shrink: 0;
  background: #e0e0e0;
  border: none;
  border-left: 1px solid #a0a0a0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.blkp:hover {
  background: #d0d0d0;
  color: #000;
}
.flex-grow-1 {
  flex: 1;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.ta {
  width: 100%;
  border: 1px solid #a0a0a0;
  padding: 4px;
  font-size: 11px;
  font-family: inherit;
  outline: none;
  box-sizing: border-box;
  border-radius: 2px;
}
.ta:focus {
  border-color: #1565c0;
}

/* ── Table (Kanan) ── */
.tbl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #1565c0;
  color: white;
  padding: 6px 12px;
  border-radius: 4px 4px 0 0;
  flex-shrink: 0;
}
.tbl-header.teal {
  background: #00695c;
}
.tbl-header.purple {
  background: #4527a0;
}
.tbl-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.btn-add {
  background: rgba(255, 255, 255, 0.2);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.4);
  padding: 3px 10px;
  font-size: 10px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 3px;
}
.btn-add:hover {
  background: rgba(255, 255, 255, 0.3);
}

.tbl-wrap {
  overflow: auto;
  border: 1px solid #bdbdbd;
  border-top: none;
  background: white;
  border-radius: 0 0 4px 4px;
  min-width: 0;
  width: 100%;
}

.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.gt thead th {
  background: #eeeeee;
  border: 1px solid #bdbdbd;
  padding: 5px;
  font-size: 11px;
  font-weight: 700;
  color: #424242;
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
  text-align: left;
}
.gt thead th.tc {
  text-align: center;
}
.gt thead th.tr {
  text-align: right;
}
.gt thead th.bg-yellow {
  background: #fff9c4;
}
.gt thead th.bg-blue {
  background: #e3f2fd;
}
.gt tbody td {
  border: 1px solid #e0e0e0;
  height: 26px;
}
.gt tbody tr:nth-of-type(even) td {
  background: #fafafa;
}
.gt tbody tr:hover td {
  background: #e3f2fd !important;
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

.ci {
  width: 100%;
  height: 26px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 11px;
  padding: 0 6px;
  font-family: inherit;
  color: #212121;
  box-sizing: border-box;
}
.ci.ro {
  background: #dde8f0 !important;
}
.ci.bg-yellow-light {
  background: #fffde7 !important;
}
.ci:focus {
  background: #e3f2fd !important;
  outline: 1px solid #1976d2;
  outline-offset: -1px;
}
.ci.tc {
  text-align: center;
}
.ci.tr {
  text-align: right;
}
.ci.fw {
  font-weight: 700;
}
.w-100 {
  width: 100%;
}

.cell-grp {
  display: flex;
  align-items: center;
  height: 26px;
}
.cell-grp .ci {
  flex: 1;
}
.ci-btn {
  width: 24px;
  flex-shrink: 0;
  background: #eeeeee;
  border: none;
  border-left: 1px solid #e0e0e0;
  cursor: pointer;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
}
.ci-btn:hover {
  background: #e0e0e0;
}

.btn-del {
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  padding: 4px;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  margin: 0 auto;
}
.btn-del:hover {
  background: #ffebee;
}

.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 16px;
  font-size: 11px;
}

/* ── Bottom row ── */
.bottom-row {
  display: flex;
  gap: 12px;
  align-items: stretch;
  flex-shrink: 0;
}
.bottom-panel {
  display: flex;
  flex-direction: column;
}

/* ── Note + Totals ── */
.note-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
}
.note-wrap .lbl {
  width: auto;
  margin-bottom: 4px;
}

.totals-box {
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  background: #fffde7;
}
.total-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  gap: 8px;
  border-bottom: 1px solid #e0e0e0;
  font-size: 11px;
  font-weight: 600;
  color: #424242;
}
.total-row:last-child {
  border-bottom: none;
}
.total-row.grand {
  background: #fff3e0;
}
.total-row .inp {
  width: 130px;
  flex-shrink: 0;
  padding: 2px 6px;
}
</style>
