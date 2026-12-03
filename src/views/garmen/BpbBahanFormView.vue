<script setup lang="ts">
import { ref, computed, watch, nextTick } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRoute } from "vue-router";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import api from "@/services/api";
import { bpbBahanFormService } from "@/services/garmen/bpbBahanFormService";
import {
  IconTruckDelivery,
  IconSearch,
  IconTrash,
  IconPrinter,
} from "@tabler/icons-vue";

import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";
import GudangBahanSearchModal from "@/components/lookups/GudangBahanSearchModal.vue";
import PoBahanSearchModal from "@/components/lookups/PoBahanSearchModal.vue";
import BahanSearchModal from "@/components/lookups/BahanSearchModal.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import MkbSearchModal from "@/components/lookups/MkbSearchModal.vue";
import MkbDetailSearchModal from "@/components/lookups/MkbDetailSearchModal.vue";

import BpbBahanBarcodeDialog from "./BpbBahanBarcodeDialog.vue";
import BpbQcSiapDialog from "./BpbQcSiapDialog.vue";

const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();
const toast = useToast();

const isEditMode = computed(() => !!route.params.nomor);
// Mode tambah selalu BPB PO (Non PO dikunci). Saat edit, nilai ini
// ditimpa dari data (BPB Non PO lama tetap tampil apa adanya).
const isPo = ref(true);
// BPB dari QC memakai type=QC. isPo tetap true (PO terikat, grid terkunci)
const isQc = ref(route.query.type === "QC");
// PO jenis 5 (Spanduk): tanpa gramasi, warna, setting, dan No. MKB
const isSpanduk = ref(false);

const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";

  const d = new Date(value);

  if (isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};
const todayLocal = formatDateLocal(new Date());

interface QcLotRef {
  qc: string;
  lot: string;
  nourut: number;
}
interface BpbRowRef {
  kode: string;
  roll: number | string;
  lot?: string;
  jumlah?: number | string;
  jumlahyard?: number | string;
  yardmeter?: boolean;
  kodepo?: string;
}
interface KodeBaruQc {
  kode: string;
  kodePo: string;
  nama: string;
  satuan: string;
  satuanpo: string;
  harga: number;
  totalpo: number;
  terima: number;
  kurang: number;
  gramasi: string;
  setting: string;
  warna: string;
  spk?: string;
  namaspk?: string;
  sudahAda: boolean;
  qty: number;
  jumlah: number;
  jumlahyard: number;
  jumlahmeter: number;
  roll: number;
  lots: { qc: string; lot: string; qty: number; roll: number }[];
}
interface PoRealisasiRef {
  kode: string;
  terima?: number | string;
  kurang?: number | string;
}

// ⚠️ Panel Supplier disembunyikan (bukan dihapus dari formData) kalau
// user gak punya izin lihatSup — replikasi `if zLihatSup=0 then
// panelsup.Visible:=False` di ufrmBPB.FormCreate. Data tetap ngalir
// utuh (header.bpb_sup_kode dst tetap terisi dari backend saat edit),
// cuma UI-nya yang disembunyikan — sama pola PO Bahan/PO Garmen.
// ⚠️ Tidak ada gating lihatBeli di form ini — Delphi asli TIDAK pernah
// men-toggle visibility clharga berdasarkan flag apapun, dan kolom
// Harga juga memang tidak pernah dirender di tabel manapun di form
// Vue ini, jadi otomatis aman tanpa perlu tindakan tambahan.
const canSeeSup = computed(() => authStore.user?.flags.lihatSup === 1);

// ── Modal state ──
const showSupModal = ref(false);
const showGdgModal = ref(false);
const showBahanModal = ref(false);
const showPoModal = ref(false);
const activeGridIndex = ref(-1);
const showSpkModal = ref(false);
const showMkbModal = ref(false);
const activeMkbGridIndex = ref(-1);
const showMkbDetailModal = ref(false);
const selectedMkbNomor = ref("");
const showQcModal = ref(false);
const kodeBaruQc = ref<KodeBaruQc[]>([]);
const kodeDisetujui = ref(false);

const showBarcodeDialog = ref(false);
const printMode = ref({
  singleBarcode: "",
  barcodeHdr: "",
});

const showPrintConfirm = ref(false);
const showPrintBarcodeConfirm = ref(false);
const nomorTerakhir = ref("");

const gudangBahanUser = authStore.user?.gudang?.bahan;
// ── Default data ──
const defaultData = {
  header: {
    bpb_nomor: "",
    bpb_tanggal: todayLocal,
    bpb_keterangan: "",
    bpb_po_nomor: "",
    bpb_sup_kode: "",
    sup_nama: "",
    sup_alamat: "",
    sup_kota: "",
    bpb_gdg_kode: gudangBahanUser?.kode || "GB001",
    gdg_nama: gudangBahanUser?.nama || "GUDANG BAHAN BAKU JERON",
    bpb_jatuhtempo: todayLocal,
    no_buat_barcode: "",
  },
  items: [] as any[],
  poItems: [] as any[],
  barcodes: [] as any[],
  qcNomor: [] as string[],
  qcLots: [] as QcLotRef[],
  statusNgedit: "AMAN",
  isTutupBuku: false,
};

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
  menuId: "101",
  initialData: defaultData,
  fetchApi: async () => {
    const res = await bpbBahanFormService.getDetail(String(route.params.nomor));
    const d = res.data.data;
    const noPo = d.header.bpb_po_Nomor || d.header.bpb_po_nomor || "";
    const tglBpb = d.header.bpb_Tanggal || d.header.bpb_tanggal || "";
    const tglTempo = d.header.bpb_Jatuhtempo || d.header.bpb_jatuhtempo || "";
    const ketBpb = d.header.bpb_Keterangan || d.header.bpb_keterangan || "";
    const noBpb = d.header.bpb_Nomor || d.header.bpb_nomor || "";
    isPo.value = !!noPo.trim();
    isQc.value = !!d.dariQc;
    isSpanduk.value = Number(d.header.po_jenis) === 5;
    return {
      header: {
        ...d.header,
        bpb_nomor: noBpb,
        bpb_po_nomor: noPo,
        bpb_keterangan: ketBpb,
        bpb_tanggal: formatDateLocal(tglBpb || new Date()),
        bpb_jatuhtempo: formatDateLocal(tglTempo || new Date()),
        sup_nama: d.header.nmsup || "",
        sup_alamat: d.header.alamat || "",
        sup_kota: d.header.kota || "",
      },
      items: d.items || [],
      poItems: d.poItems || [],
      barcodes: d.barcodes || [],
      statusNgedit: d.statusNgedit || "AMAN",
      qcNomor: [] as string[],
      qcLots: (d.qcLots || []) as QcLotRef[],
      isTutupBuku: d.isTutupBuku || false,
    };
  },
  submitApi: async (data: any) => {
    return await bpbBahanFormService.saveData({
      isEdit: isEditMode.value,
      header: data.header,
      items: data.items,
      poItems: data.poItems,
      barcodes: data.barcodes,
      statusNgedit: data.statusNgedit,
      qcNomor: isQc.value && !isEditMode.value ? data.qcNomor : undefined,
      kodeDisetujui:
        isQc.value && !isEditMode.value ? kodeDisetujui.value : undefined,
    });
  },
  onSuccess: (res: any) => {
    const result = res.data?.data;
    if (result?.nomor) {
      nomorTerakhir.value = result.nomor;
      formData.value.header.bpb_nomor = result.nomor;
      if (result?.noBarcodeHdr) {
        formData.value.header.no_buat_barcode = result.noBarcodeHdr;
      }
      (result.warnings || []).forEach((w: string) =>
        toast.warning(w, { timeout: 8000 }),
      );
      showPrintConfirm.value = true;
    }
  },
});

// ── PO load ──
const setPo = async (v: any) => {
  formData.value.header.bpb_po_nomor = v.Nomor;
  await loadPoData();
};
interface PoTarikHeader {
  po_jenis?: number | string;
  sup_kode: string;
  sup_nama: string;
  sup_alamat: string;
  sup_kota: string;
  jatuhtempo_days: number | string;
}
interface PoTarikItem {
  kode: string;
  nama: string;
  satuan: string;
  satuanpo: string;
  harga: number;
  totalpo: number;
  terima: number;
  kurang: number;
  gramasi?: string;
  warna?: string;
  setting?: string;
  spk?: string;
  namaspk?: string;
  jumlah?: number;
  jumlahyard?: number;
  jumlahmeter?: number;
  yardmeter?: boolean;
}

// Dipakai jalur PO dan jalur QC
const terapkanDataPo = (
  header: PoTarikHeader,
  poDetails: Record<string, unknown>[],
  items: PoTarikItem[],
) => {
  isSpanduk.value = Number(header.po_jenis) === 5;
  formData.value.header.bpb_sup_kode = header.sup_kode;
  formData.value.header.sup_nama = header.sup_nama;
  formData.value.header.sup_alamat = header.sup_alamat;
  formData.value.header.sup_kota = header.sup_kota;
  const dt = new Date(formData.value.header.bpb_tanggal);
  dt.setDate(dt.getDate() + (Number(header.jatuhtempo_days) || 0));
  formData.value.header.bpb_jatuhtempo = formatDateLocal(dt);
  formData.value.poItems = poDetails.map((d) => ({
    ...d,
    terima: Number(d.terima) || 0,
  }));
  formData.value.items = items.map((d) => ({
    kode: d.kode,
    nama: d.nama,
    satuan: d.satuan,
    satuanpo: d.satuanpo,
    yardmeter: d.yardmeter ?? false,
    jumlahyard: d.jumlahyard ?? 0,
    jumlahmeter: d.jumlahmeter ?? 0,
    jumlah: d.jumlah ?? 0,
    roll: 0,
    harga: d.harga,
    totalpo: d.totalpo,
    terima: d.terima,
    kurang: d.kurang,
    gramasi: d.gramasi ?? "",
    warna: d.warna ?? "",
    setting: d.setting ?? "",
    spk: d.spk ?? "",
    namaspk: d.namaspk ?? "",
    mkb: "",
  }));
};

const loadPoData = async () => {
  const noPo = formData.value.header.bpb_po_nomor;
  if (!noPo) return;
  try {
    const res = await bpbBahanFormService.validateField("po", noPo);
    const { header, poDetails, items } = res.data.data;
    terapkanDataPo(header, poDetails, items);
    toast.success("Berhasil menarik detail PO.");
  } catch (e: any) {
    toast.error(e.response?.data?.message || "Gagal menarik data PO.");
    formData.value.header.bpb_po_nomor = "";
    isSpanduk.value = false;
  }
};

const setQc = async (daftarQc: string[]) => {
  try {
    const res = await bpbBahanFormService.validateField(
      "qc",
      daftarQc.join(","),
    );
    const { header, poDetails, items, qcNomor, kodeBaru } = res.data.data;
    formData.value.header.bpb_po_nomor = header.po_nomor;
    terapkanDataPo(header, poDetails, items);
    formData.value.qcNomor = qcNomor;
    formData.value.barcodes = [];
    kodeBaruQc.value = (kodeBaru || []) as KodeBaruQc[];
    kodeDisetujui.value = false;
    toast.success(
      `Berhasil menarik data PO dari ${qcNomor.length} dokumen QC.`,
    );
    const lewatPo = formData.value.poItems.filter(
      (p: PoRealisasiRef) => Number(p.terima) > Number(p.kurang) + 0.001,
    );
    if (lewatPo.length > 0) {
      toast.warning(
        `Jumlah lot QC melebihi sisa PO pada ${lewatPo.length} baris (${lewatPo
          .map((p: PoRealisasiRef) => p.kode)
          .join(", ")}). Tetap bisa disimpan.`,
        { timeout: 10000 },
      );
    }
    if (kodeBaruQc.value.length > 0) {
      toast.warning(
        `${kodeBaruQc.value.length} kode bahan baru perlu disetujui sebelum simpan.`,
        { timeout: 8000 },
      );
    }
  } catch (e) {
    const err = e as { response?: { data?: { message?: string } } };
    const pesan = err.response?.data?.message || "Gagal menarik data QC Bahan.";
    toast.error(pesan.split("\n").join(" • "), { timeout: 12000 });
  }
};

const barisKodeBaru = (k: KodeBaruQc) => ({
  kode: k.kode,
  nama: k.nama,
  satuan: k.satuan,
  satuanpo: k.satuanpo,
  jumlahyard: k.jumlahyard,
  jumlahmeter: k.jumlahmeter,
  jumlah: k.jumlah,
  roll: 0,
  harga: k.harga,
  totalpo: k.totalpo,
  terima: k.terima,
  kurang: k.kurang,
  gramasi: k.gramasi,
  warna: k.warna,
  setting: k.setting,
  spk: k.spk ?? "",
  namaspk: k.namaspk ?? "",
  mkb: "",
  kodepo: k.kodePo,
});

// Gudang menyetujui: baris kode baru muncul di Tabel 1, tepat di bawah baris kode PO-nya
const setujuiKodeBaru = () => {
  if (kodeDisetujui.value || kodeBaruQc.value.length === 0) return;
  for (const k of kodeBaruQc.value) {
    let posisi = -1;
    formData.value.items.forEach((r: BpbRowRef, i: number) => {
      if ((r.kodepo || r.kode) === k.kodePo) posisi = i;
    });
    const sisip = posisi >= 0 ? posisi + 1 : formData.value.items.length;
    formData.value.items.splice(sisip, 0, barisKodeBaru(k));
  }
  kodeDisetujui.value = true;
  toast.success(
    "Kode bahan baru disetujui. Isi jumlah dan roll pada baris kode baru.",
  );
};

const sumberQcText = computed(() => {
  const lots = formData.value.qcLots;
  const qc = [...new Set(lots.map((l: QcLotRef) => l.qc))];
  return `${qc.join(", ")} (${lots.length} lot)`;
});

const adaLot = computed(() =>
  formData.value.items.some((r: BpbRowRef) => !!r.lot),
);

const openLookupMkb = (i: number) => {
  if (isPo.value) return;
  activeMkbGridIndex.value = i;
  showMkbModal.value = true;
};

const onMkbSelected = (v: any) => {
  selectedMkbNomor.value = v.Nomor || v.mkb_nomor;
  showMkbDetailModal.value = true;
};

const setMkbDetail = (item: any) => {
  const idx = activeMkbGridIndex.value;
  if (idx < 0) return;

  const row = formData.value.items[idx];

  // 1. Data Utama dari MKB Detail
  row.kode = item.Kode;
  row.nama = item.Nama;
  row.satuan = item.Satuan;
  row.mkb = selectedMkbNomor.value;
  row.jumlah = Number(item.Jumlah) || 0;

  // 2. Update SPK dan Nama SPK (yang akan menjadi Ket. PO di Browse)
  // Berdasarkan data dari modal detail MKB
  row.spk = item.Spk || "";
  row.namaspk = item.NamaSpk || item.nama_spk || "";

  // 3. Reset helper lainnya
  row.harga = 0;
};

// ── Fokus antar baris Qty/Roll (Tabel 3: Rincian Barcode) ──
const barcodeQtyRefs = ref<HTMLInputElement[]>([]);

const setBarcodeQtyRef = (el: any, index: number) => {
  if (el) barcodeQtyRefs.value[index] = el as HTMLInputElement;
};

const onBarcodeQtyEnter = async (index: number) => {
  await nextTick();
  const next = barcodeQtyRefs.value[index + 1];
  if (next) {
    next.focus();
    next.select();
  }
};

// ── Fokus antar kolom editable (Tabel 1: Rincian Bahan) ──
const ITEM_EDITABLE_COLS = [
  "jumlahyard",
  "jumlahmeter",
  "jumlah",
  "roll",
  "gramasi",
  "warna",
  "setting",
  "spk",
] as const;

const itemFieldRefs = ref<Record<string, HTMLInputElement>>({});

const setItemFieldRef = (el: any, idx: number, col: string) => {
  if (el) itemFieldRefs.value[`${idx}_${col}`] = el as HTMLInputElement;
};

// Spanduk tidak punya kolom gramasi, warna, dan setting
const kolomAktif = computed(() =>
  isSpanduk.value
    ? ITEM_EDITABLE_COLS.filter(
        (c) => !["jumlahmeter", "gramasi", "warna", "setting"].includes(c),
      )
    : [...ITEM_EDITABLE_COLS],
);

const onItemFieldEnter = async (
  idx: number,
  col: (typeof ITEM_EDITABLE_COLS)[number],
) => {
  const sisa = kolomAktif.value.slice(kolomAktif.value.indexOf(col) + 1);
  await nextTick();
  // Lewati kolom read-only (mis. Meter dan Terima Skrg pada baris PO yard)
  for (const nextCol of sisa) {
    const next = itemFieldRefs.value[`${idx}_${nextCol}`];
    if (next && !next.readOnly) {
      next.focus();
      next.select();
      return;
    }
  }
};

// ── Grid logic ──
// 1 yard = 0.9144 meter (standar konversi)
const YARD_TO_METER = 0.9144;
const isMeterBased = (item: any) => item.satuan === "MTR";

const round2 = (n: number) => Math.round(n * 100) / 100;

// Jumlah baris dalam satuan PO: yard untuk baris PO yard (spanduk), selain itu = jumlah
const jumlahSatuanPo = (r: BpbRowRef): number =>
  Number(r.yardmeter ? r.jumlahyard : r.jumlah) || 0;

// Stok masuk dihitung dari yard. Spanduk (PO yard): stok = yard, tanpa konversi.
// Bahan METER non-spanduk: meter = yard × 0,9144 (perilaku lama).
const hitungStokDariYard = (idx: number) => {
  const row = formData.value.items[idx];
  if (row.yardmeter) {
    row.jumlah = round2(Number(row.jumlahyard || 0));
    row.jumlahmeter = 0;
    return;
  }
  row.jumlahmeter = round2(Number(row.jumlahyard || 0) * YARD_TO_METER);
  row.jumlah = row.jumlahmeter;
};

// Jml YARD bisa diketik: baris PO yard (spanduk) atau bahan METER, kecuali BPB dari QC
const yardBisaDiisi = (item: BpbRowRef & { satuan?: string }): boolean =>
  !isQc.value && (!!item.yardmeter || item.satuan === "MTR");

// Jml METER hanya diketik untuk bahan METER non-yard (perilaku lama)
const meterBisaDiisi = (item: BpbRowRef & { satuan?: string }): boolean =>
  !isQc.value && !item.yardmeter && item.satuan === "MTR";

// Yard diisi user → Meter (kolom bantu) & Terima Skrg (jumlah) otomatis terhitung.
// Berlaku untuk baris PO yard (spanduk) dan bahan satuan METER.
const onJumlahYardChange = (idx: number) => {
  const row = formData.value.items[idx];
  if (!row.yardmeter && !isMeterBased(row)) return;
  row.jumlahyard = round2(Number(row.jumlahyard || 0));
  hitungStokDariYard(idx);
  onJumlahChange(idx);
};

// Meter diisi user → Yard & Terima Skrg otomatis terhitung (khusus bahan METER non-yard;
// baris PO yard dikunci karena yard adalah sumber kebenarannya)
const onJumlahMeterChange = (idx: number) => {
  const row = formData.value.items[idx];
  if (row.yardmeter || !isMeterBased(row)) return;
  row.jumlahyard = Number(
    (Number(row.jumlahmeter || 0) / YARD_TO_METER).toFixed(2),
  );
  row.jumlah = Number(row.jumlahmeter || 0);
  onJumlahChange(idx);
};

// Jumlah semua baris (kode PO + kode baru) yang berinduk ke satu kode PO,
// dalam satuan PO (yard untuk baris PO yard)
const jumlahPerInduk = (kodeInduk: string): number =>
  round2(
    formData.value.items
      .filter((r: BpbRowRef) => (r.kodepo || r.kode) === kodeInduk)
      .reduce((s: number, r: BpbRowRef) => s + jumlahSatuanPo(r), 0),
  );

const onJumlahChange = (idx: number) => {
  const row = formData.value.items[idx];
  if (!row.yardmeter && isMeterBased(row)) {
    row.jumlahmeter = row.jumlah;
  }
  if (isPo.value) {
    const kodeInduk: string = row.kodepo || row.kode;
    const matches = formData.value.poItems.filter(
      (p: { kode: string }) => p.kode === kodeInduk,
    );
    if (matches.length === 1) {
      matches[0].terima = jumlahPerInduk(kodeInduk);
    } else if (matches.length > 1) {
      toast.info(
        `Kode ${kodeInduk} punya ${matches.length} baris SPK di Realisasi PO — isi manual per baris di sana.`,
      );
    }
  }
};

// Grid 2 (per-SPK) → Grid 1. Baris kode PO mengambil sisanya setelah
// dikurangi jumlah baris kode baru yang berinduk ke kode yang sama.
// Baris PO yard: Realisasi (yard) → Jml YARD, lalu Meter & Terima Skrg ikut.
const onPoTerimaChange = (idx: number) => {
  const po = formData.value.poItems[idx];
  const kode: string = po.kode;

  const totalTerima = formData.value.poItems
    .filter((p: { kode: string }) => p.kode === kode)
    .reduce(
      (s: number, p: { terima?: number | string }) =>
        s + (Number(p.terima) || 0),
      0,
    );

  const itemRow = formData.value.items.find(
    (r: BpbRowRef) => r.kode === kode && !r.kodepo,
  );
  if (!itemRow) return;

  if (itemRow.yardmeter) {
    itemRow.jumlahyard = Math.max(0, round2(totalTerima));
    hitungStokDariYard(formData.value.items.indexOf(itemRow));
    return;
  }

  const jumlahBaru = formData.value.items
    .filter((r: BpbRowRef) => r.kodepo === kode)
    .reduce((s: number, r: BpbRowRef) => s + (Number(r.jumlah) || 0), 0);
  itemRow.jumlah = Math.max(0, round2(totalTerima - jumlahBaru));
};
const onRollChange = async (idx: number) => {
  const row = formData.value.items[idx];
  const kode = row.kode;
  if (!kode) return;
  const targetRoll = Number(row.roll) || 0;
  const dtTanggal = new Date(formData.value.header.bpb_tanggal || todayLocal);
  const yy = String(dtTanggal.getFullYear()).slice(-2);
  let newBarcodes = formData.value.barcodes.filter(
    (b: any) => b.kode !== kode || Number(b.jumlah) > 0,
  );
  const existingForKode = newBarcodes.filter((b: any) => b.kode === kode);
  const existingCount = existingForKode.length;
  if (targetRoll > existingCount) {
    let maxBcdFromDB = 0;
    try {
      const res = await bpbBahanFormService.getMaxBarcode(kode, yy);
      maxBcdFromDB = Number(res.data.data) || 0;
    } catch (e) {
      console.error("Gagal menarik max barcode", e);
    }
    let maxBcdLocal = 0;
    existingForKode.forEach((b: any) => {
      const seq = Number(b.barcode.slice(-5));
      if (!isNaN(seq) && seq > maxBcdLocal) maxBcdLocal = seq;
    });
    let cur = Math.max(maxBcdFromDB, maxBcdLocal);
    for (let i = existingCount; i < targetRoll; i++) {
      cur++;
      newBarcodes.push({
        no: 0,
        kode,
        nama: row.nama,
        barcode: `${kode}${yy}${String(cur).padStart(5, "0")}`,
        jumlah: 0,
      });
    }
  }
  let finalBarcodes = newBarcodes.sort((a: any, b: any) =>
    a.kode.localeCompare(b.kode),
  );
  let kodeCounters: Record<string, number> = {};
  finalBarcodes.forEach((b: any) => {
    if (!kodeCounters[b.kode]) kodeCounters[b.kode] = 1;
    b.no = kodeCounters[b.kode]++;
  });
  formData.value.barcodes = finalBarcodes;
};
const addItem = () => {
  if (isPo.value)
    return toast.warning("Mode BPB PO tidak dapat tambah baris manual.");
  formData.value.items.push({
    kode: "",
    nama: "",
    satuan: "",
    jumlahyard: 0,
    jumlahmeter: 0,
    jumlah: 0,
    roll: 0,
    harga: 0,
    totalpo: 0,
    terima: 0,
    kurang: 0,
    gramasi: "",
    warna: "",
    setting: "",
  });
};
const removeItem = (idx: number) => {
  if (isPo.value)
    return toast.warning("Mode BPB PO tidak dapat hapus baris manual.");
  const row = formData.value.items[idx];
  formData.value.items.splice(idx, 1);
  formData.value.barcodes = formData.value.barcodes.filter(
    (b: any) => b.kode !== row.kode || Number(b.jumlah) > 0,
  );
};
// --- LOOKUP HANDLERS UNTUK GRID ---
// Membuka modal SPK
const openLookupSpk = (i: number) => {
  activeGridIndex.value = i;
  showSpkModal.value = true;
};

// --- Validasi Ketik Manual SPK (Migrasi clspkPropertiesEditValueChanged) ---
const onSpkChange = async (idx: number) => {
  const row = formData.value.items[idx];
  if (!row.spk || row.spk.trim() === "") {
    row.namaspk = "";
    return;
  }
  try {
    const res = await api.get("/lookups/spk", {
      params: { q: row.spk, limit: 5 },
    });
    const items = res.data.data.items;

    const exactMatch = items.find(
      (x: any) => x.Nomor.toUpperCase() === row.spk.toUpperCase(),
    );

    if (exactMatch) {
      row.spk = exactMatch.Nomor;
      row.namaspk = exactMatch.Nama;
    } else {
      toast.error("Spk tsb tidak ada bosku!");
      row.spk = "";
      row.namaspk = "";
    }
  } catch (e) {
    console.error("Error SPK:", e); // <-- Tambahkan log ini
    toast.error("Gagal memvalidasi SPK.");
  }
};

// Hasil dari Modal SPK
const setSpk = (v: any) => {
  const i = activeGridIndex.value;
  if (i < 0) return;

  formData.value.items[i].spk = v.Nomor || v.SPK;
  formData.value.items[i].namaspk = v.Nama || v.NamaSPK || "";
};
const openLookupBahan = (i: number) => {
  if (isPo.value) return;
  activeGridIndex.value = i;
  showBahanModal.value = true;
};
const setBahan = (v: any) => {
  const i = activeGridIndex.value;
  if (i < 0) return;
  formData.value.items[i].kode = v.Kode || v.bhn_kode || v.mkbd_bhn_kode;
  formData.value.items[i].nama = v.Nama || v.Bhn_Name || v.bhn_name;
  formData.value.items[i].satuan = v.Satuan || v.Bhn_satuan || v.bhn_satuan;
  formData.value.items[i].harga = Number(v.Harga || v.bhn_hargabeli) || 0;
};
const setSup = (v: any) => {
  formData.value.header.bpb_sup_kode = v.Kode || v.sup_kode;
  formData.value.header.sup_nama = v.Nama || v.sup_nama;
  formData.value.header.sup_alamat = v.Alamat || v.sup_alamat || "";
  formData.value.header.sup_kota = v.Kota || v.sup_kota || "";
};
const setGudang = (v: any) => {
  formData.value.header.bpb_gdg_kode = v.Kode || v.gdg_kode;
  formData.value.header.gdg_nama = v.Nama || v.gdg_nama;
};

// ── Validate ──
const validateSave = () => {
  // 1. Cek Invoice (Voucher)
  if (formData.value.statusNgedit === "VOUCHER") {
    return toast.warning(
      "BPB ini sudah dibuat Voucher Pembayaran, tidak bisa di edit.",
    );
  }

  // 2. Cek Status Pengajuan PIN (Menyalin pesan Delphi)
  if (
    ["WAIT", "TOLAK", "MINTA"].includes(formData.value.statusNgedit) &&
    formData.value.isTutupBuku
  ) {
    return toast.warning(
      "Transaksi tsb sudah diclose.\nSilahkan minta approve/tunggu ACC untuk bisa menyimpan perubahan data.",
    );
  }

  // 3. Cek Tutup Buku Standar
  if (formData.value.isTutupBuku && formData.value.statusNgedit !== "ACC") {
    return toast.warning(
      "Anda tidak boleh input di tanggal periode yg sudah diclose.",
    );
  }

  // 4. Validasi Header Dasar
  if (!formData.value.header.bpb_gdg_kode) {
    return toast.warning("Gudang tidak boleh kosong.");
  }

  if (isPo.value && !formData.value.header.bpb_po_nomor) {
    return toast.warning("Nomor PO belum diisi.");
  }

  if (isQc.value && !isEditMode.value && formData.value.qcNomor.length === 0) {
    return toast.warning("Pilih dokumen QC Bahan terlebih dahulu.");
  }

  if (
    isQc.value &&
    !isEditMode.value &&
    kodeBaruQc.value.length > 0 &&
    !kodeDisetujui.value
  ) {
    return toast.warning(
      "Kode bahan baru dari hasil QC belum disetujui. Klik Setujui pada panel Kode Bahan Baru.",
    );
  }

  // 5. Validasi Baris Detail (Grid 1)
  let validJumlah = false;
  for (const [i, r] of formData.value.items.entries()) {
    if (!r.kode) continue;

    if (
      isQc.value &&
      !isEditMode.value &&
      r.kodepo &&
      !(Number(r.jumlah) > 0)
    ) {
      return toast.warning(
        `Baris ${i + 1}: kode bahan baru ${r.kode} harus diisi jumlahnya.`,
      );
    }

    if (Number(r.jumlah) > 0) validJumlah = true;

    // Cek kewajiban isi roll
    if (Number(r.jumlah) !== 0 && Number(r.roll) === 0) {
      return toast.warning(
        `Baris ${i + 1}: Bahan ${r.nama} - Roll harus diisi!`,
      );
    }
  }

  // Mencegah simpan jika detail benar-benar 0 semua
  if (!validJumlah && formData.value.items.length > 0) {
    return toast.warning(
      "Minimal harus ada satu item bahan dengan jumlah > 0.",
    );
  }

  // 6. Validasi Sinkronisasi PO vs Terima
  if (isPo.value) {
    const t1 = formData.value.items.reduce(
      (s: number, r: BpbRowRef) => s + jumlahSatuanPo(r),
      0,
    );
    const t2 = formData.value.poItems.reduce(
      (s: number, r: any) => s + (Number(r.terima) || 0),
      0,
    );

    // MENGATASI ISU DESIMAL JS: Gunakan toleransi selisih 0.001 (bukan !== langsung)
    if (Math.abs(t1 - t2) > 0.001) {
      return toast.warning(
        `Jumlah Terima Bahan (${t1.toFixed(2)}) harus sama persis dengan Total Realisasi PO (${t2.toFixed(2)}).`,
      );
    }
  }

  // Jika semua lolos, tampilkan modal konfirmasi
  showSaveDialog.value = true;
};

const pendingGoBackAfterBarcode = ref(false);

const doPrintDocument = () => {
  showPrintConfirm.value = false;
  const url = router.resolve({
    name: "BpbBahanPrint",
    params: { nomor: nomorTerakhir.value },
  }).href;
  window.open(url, "_blank");
  showPrintBarcodeConfirm.value = true;
};

const skipPrintDocument = () => {
  showPrintConfirm.value = false;
  showPrintBarcodeConfirm.value = true;
};

const doPrintBarcodeAfterSave = () => {
  showPrintBarcodeConfirm.value = false;
  const success = printBarcodeAll();
  if (success) {
    // Jangan goBack() sekarang — tunggu dialog barcode ditutup dulu,
    // supaya user sempat lihat/cetak preview-nya
    pendingGoBackAfterBarcode.value = true;
  }
};

const skipPrintBarcode = () => {
  showPrintBarcodeConfirm.value = false;
  goBack();
};

watch(showBarcodeDialog, (isOpen) => {
  if (!isOpen && pendingGoBackAfterBarcode.value) {
    pendingGoBackAfterBarcode.value = false;
    goBack();
  }
});

// ── Print barcode ──
const printBarcodeSingle = (row: any) => {
  if (!row.barcode) return;
  printMode.value.singleBarcode = row.barcode;
  printMode.value.barcodeHdr = "";
  showBarcodeDialog.value = true;
};
const printBarcodeAll = (): boolean => {
  if (!formData.value.header.no_buat_barcode && !isEditMode.value) {
    toast.warning("Simpan data terlebih dahulu untuk generate nomor barcode.");
    return false;
  }
  printMode.value.singleBarcode = "";
  printMode.value.barcodeHdr = formData.value.header.no_buat_barcode;
  showBarcodeDialog.value = true;
  return true;
};
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah BPB Bahan' : 'Tambah BPB Bahan'"
    menu-id="101"
    :icon="IconTruckDelivery"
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
      <div class="bpb-left">
        <!-- Tipe BPB badge -->
        <div class="fr shaded-row mb-2">
          <span class="lbl fw">Tipe BPB</span>
          <span class="type-badge" :class="isQc ? 'qc' : isPo ? 'po' : 'nonpo'">
            {{ isQc ? "BPB DARI QC" : isPo ? "BPB DARI PO" : "BPB NON-PO" }}
          </span>
        </div>

        <div class="fr">
          <label class="lbl">Nomor</label>
          <input
            :value="formData.header.bpb_nomor"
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
            v-model="formData.header.bpb_tanggal"
            class="idate"
            style="width: 150px"
            :disabled="isEditMode"
          />
        </div>

        <div class="sep" />

        <!-- Nomor QC (khusus BPB dari QC) -->
        <div v-if="isQc && !isEditMode" class="fr">
          <label class="lbl fw text-primary">Nomor QC</label>
          <div class="igrp" style="flex: 1">
            <input
              :value="formData.qcNomor.join(', ')"
              class="inp"
              style="flex: 1; background: #ddeeff"
              readonly
              placeholder="Klik cari..."
            />
            <button type="button" class="blkp" @click="showQcModal = true">
              <IconSearch :size="13" />
            </button>
          </div>
        </div>
        <div v-if="isQc && isEditMode" class="fr">
          <label class="lbl fw">Sumber QC</label>
          <input
            :value="sumberQcText"
            class="inp ro"
            style="flex: 1"
            readonly
          />
        </div>
        <!-- Kode bahan baru hasil QC (khusus BPB dari QC) -->
        <div v-if="isQc && !isEditMode && kodeBaruQc.length > 0" class="kb-box">
          <div class="kb-title">
            Kode Bahan Baru dari Hasil QC ({{ kodeBaruQc.length }})
          </div>
          <div v-for="k in kodeBaruQc" :key="k.kode" class="kb-item">
            <div class="kb-kode">
              {{ k.kodePo }} → {{ k.kode }}
              <span class="kb-tag" :class="k.sudahAda ? 'ada' : 'baru'">
                {{ k.sudahAda ? "SUDAH ADA" : "BARU" }}
              </span>
            </div>
            <div class="kb-nama">{{ k.nama }}</div>
            <div class="kb-lot">
              Lot: {{ k.lots.map((l) => l.lot).join(", ") }} · {{ k.qty }} kg ·
              {{ k.roll }} roll
            </div>
          </div>
          <button
            v-if="!kodeDisetujui"
            type="button"
            class="kb-btn"
            @click="setujuiKodeBaru"
          >
            Setujui Kode Bahan Baru
          </button>
          <div v-else class="kb-ok">
            Disetujui. Baris kode baru ada di Tabel 1.
          </div>
        </div>

        <!-- Nomor PO -->
        <div v-if="isPo" class="fr">
          <label class="lbl fw text-primary">Nomor PO</label>
          <div class="igrp" style="flex: 1">
            <input
              v-model="formData.header.bpb_po_nomor"
              class="inp"
              style="flex: 1; background: #ddeeff"
              :readonly="isEditMode || isQc"
              placeholder="Ketik / cari..."
              @change="!isEditMode && !isQc && loadPoData()"
            />
            <button
              type="button"
              class="blkp"
              @click="!isEditMode && !isQc && (showPoModal = true)"
              :disabled="isEditMode || isQc"
            >
              <IconSearch :size="13" />
            </button>
          </div>
        </div>

        <!-- Gudang -->
        <div class="fr">
          <label class="lbl">Gudang</label>
          <div class="igrp" style="width: 70px">
            <input
              v-model="formData.header.bpb_gdg_kode"
              class="inp"
              style="flex: 1; background: #ddeeff"
              readonly
            />
            <button type="button" class="blkp" @click="showGdgModal = true">
              <IconSearch :size="13" />
            </button>
          </div>
          <input
            :value="formData.header.gdg_nama"
            readonly
            class="inp ro ml-1"
            style="flex: 1"
          />
        </div>

        <div class="sep" />

        <!-- Supplier -->
        <template v-if="canSeeSup">
          <div class="fr">
            <label class="lbl">Supplier</label>
            <div class="igrp" style="width: 75px">
              <input
                v-model="formData.header.bpb_sup_kode"
                class="inp"
                style="flex: 1; background: #ddeeff"
                readonly
              />
              <button
                type="button"
                class="blkp"
                @click="showSupModal = true"
                :disabled="isPo"
              >
                <IconSearch :size="13" />
              </button>
            </div>
            <input
              :value="formData.header.sup_nama"
              readonly
              class="inp ro ml-1"
              style="flex: 1"
            />
          </div>
          <div class="fr">
            <label class="lbl"></label>
            <input
              :value="formData.header.sup_alamat"
              readonly
              class="inp ro"
              style="flex: 1"
            />
          </div>
          <div class="fr">
            <label class="lbl"></label>
            <input
              :value="formData.header.sup_kota"
              readonly
              class="inp ro"
              style="flex: 1"
            />
          </div>
        </template>

        <div class="sep" />

        <!-- Jatuh Tempo -->
        <div class="fr">
          <label class="lbl">Jth. Tempo</label>
          <input
            type="date"
            v-model="formData.header.bpb_jatuhtempo"
            class="idate"
            style="width: 150px"
          />
        </div>

        <!-- No. Barcode + tombol cetak semua -->
        <div class="fr mt-1">
          <label class="lbl" style="font-size: 10px; white-space: nowrap"
            >No. Barcode</label
          >
          <input
            :value="formData.header.no_buat_barcode"
            readonly
            class="inp ro"
            style="flex: 1; font-size: 10px"
            placeholder="Otomatis saat simpan"
          />
          <button
            type="button"
            class="btn-print-all ml-1"
            title="Cetak Semua Barcode (F5)"
            @click="printBarcodeAll"
          >
            <IconPrinter :size="12" />&nbsp;Cetak Semua
          </button>
        </div>

        <!-- Note -->
        <div class="fr mt-1" style="align-items: flex-start">
          <label class="lbl" style="padding-top: 3px">Note</label>
          <textarea
            v-model="formData.header.bpb_keterangan"
            class="ta"
            rows="3"
            style="flex: 1"
          />
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="bpb-right">
        <!-- ── Tabel 1: Rincian Bahan ── -->
        <div class="tbl-header">
          <span class="tbl-title">1. Rincian Bahan Diterima</span>
          <button v-if="!isPo" type="button" class="btn-add" @click="addItem">
            + Tambah Baris
          </button>
        </div>
        <div
          class="tbl-wrap"
          style="flex: 1; min-height: 160px; max-height: 45vh"
        >
          <table class="gt" style="min-width: 900px">
            <thead>
              <tr>
                <th style="width: 32px" class="tc">No</th>
                <th v-if="adaLot" style="width: 110px">Lot</th>
                <th v-if="!isPo" style="width: 90px">MKB</th>
                <th style="width: 90px">Kode</th>
                <th style="width: 160px">Nama Bahan</th>
                <th style="width: 48px" class="tc">Sat</th>
                <th style="width: 55px" class="tc">Sat PO</th>
                <th style="width: 72px" class="tr">Qty PO</th>
                <th style="width: 72px" class="tr">Terima</th>
                <th style="width: 72px" class="tr text-red">Kurang</th>
                <th style="width: 75px" class="tr bg-yellow">Jml YARD</th>
                <th v-if="!isSpanduk" style="width: 75px" class="tr bg-yellow">
                  Jml METER
                </th>
                <th
                  style="width: 80px"
                  class="tr bg-yellow"
                  title="Stok masuk. Untuk PO yard Spanduk = meter"
                >
                  Terima Skrg
                </th>
                <th style="width: 55px" class="tr bg-yellow">Roll</th>
                <th v-if="!isSpanduk" style="width: 80px">Gramasi</th>
                <th v-if="!isSpanduk" style="width: 100px">Warna</th>
                <th v-if="!isSpanduk" style="width: 70px">Setting</th>
                <th style="width: 100px">No. SPK</th>
                <th style="width: 150px">Nama SPK</th>
                <th v-if="!isPo" style="width: 32px" class="tc"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in formData.items" :key="idx">
                <td class="tc gt-lbl">{{ Number(idx) + 1 }}</td>
                <td v-if="adaLot" class="px-1 fw">{{ item.lot }}</td>
                <td v-if="!isPo" class="p0">
                  <div class="cell-grp">
                    <input v-model="item.mkb" class="ci" readonly />
                    <button
                      type="button"
                      class="ci-btn"
                      @click="openLookupMkb(Number(idx))"
                    >
                      <IconSearch :size="11" />
                    </button>
                  </div>
                </td>
                <td class="p0">
                  <div class="cell-grp">
                    <input
                      v-model="item.kode"
                      class="ci"
                      :class="{ 'kode-baru': !!item.kodepo }"
                      :title="item.kodepo ? `Kode PO: ${item.kodepo}` : ''"
                      readonly
                    />
                    <button
                      v-if="!isPo"
                      type="button"
                      class="ci-btn"
                      @click="openLookupBahan(Number(idx))"
                    >
                      <IconSearch :size="11" />
                    </button>
                  </div>
                </td>
                <td class="p0">
                  <input
                    v-model="item.nama"
                    class="ci ro"
                    readonly
                    :title="item.nama"
                  />
                </td>
                <td class="p0">
                  <input v-model="item.satuan" class="ci tc ro" readonly />
                </td>
                <td class="p0">
                  <input v-model="item.satuanpo" class="ci tc ro" readonly />
                </td>
                <td class="p0">
                  <input :value="item.totalpo" class="ci tr ro fw" readonly />
                </td>
                <td class="p0">
                  <input :value="item.terima" class="ci tr ro" readonly />
                </td>
                <td class="p0">
                  <input
                    :value="item.kurang"
                    class="ci tr ro text-red"
                    readonly
                  />
                </td>
                <td class="p0">
                  <input
                    v-model.number="item.jumlahyard"
                    type="number"
                    step="0.01"
                    class="ci tr fw bg-yellow-light"
                    :readonly="!yardBisaDiisi(item)"
                    :class="{ ro: !yardBisaDiisi(item) }"
                    title="Stok masuk. Spanduk = yard"
                    :ref="
                      (el) => setItemFieldRef(el, Number(idx), 'jumlahyard')
                    "
                    @blur="onJumlahYardChange(Number(idx))"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'jumlahyard')
                    "
                    v-select-on-focus
                  />
                </td>
                <td v-if="!isSpanduk" class="p0">
                  <input
                    v-model.number="item.jumlahmeter"
                    type="number"
                    step="0.01"
                    class="ci tr fw bg-yellow-light"
                    :readonly="!meterBisaDiisi(item)"
                    :class="{ ro: !meterBisaDiisi(item) }"
                    title="Isi Meter → Yard & Terima Skrg otomatis terhitung (khusus bahan METER)"
                    :ref="
                      (el) => setItemFieldRef(el, Number(idx), 'jumlahmeter')
                    "
                    @blur="onJumlahMeterChange(Number(idx))"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'jumlahmeter')
                    "
                    v-select-on-focus
                  />
                </td>
                <td class="p0">
                  <input
                    v-model.number="item.jumlah"
                    type="number"
                    class="ci tr fw bg-yellow-light"
                    :readonly="isQc || item.yardmeter"
                    :class="{ ro: isQc || item.yardmeter }"
                    :title="
                      item.yardmeter ? 'Stok masuk (yard) = Jml YARD' : ''
                    "
                    :ref="(el) => setItemFieldRef(el, Number(idx), 'jumlah')"
                    @blur="onJumlahChange(Number(idx))"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'jumlah')
                    "
                    v-select-on-focus
                  />
                </td>
                <td class="p0">
                  <input
                    v-model.number="item.roll"
                    type="number"
                    class="ci tr fw"
                    :class="
                      Number(item.roll) !== 0
                        ? 'bg-red text-white'
                        : 'bg-yellow-light'
                    "
                    :ref="(el) => setItemFieldRef(el, Number(idx), 'roll')"
                    @blur="onRollChange(Number(idx))"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'roll')
                    "
                    v-select-on-focus
                  />
                </td>
                <td v-if="!isSpanduk" class="p0">
                  <input
                    v-model="item.gramasi"
                    class="ci"
                    :readonly="isQc"
                    :class="{ ro: isQc }"
                    :ref="(el) => setItemFieldRef(el, Number(idx), 'gramasi')"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'gramasi')
                    "
                  />
                </td>
                <td v-if="!isSpanduk" class="p0">
                  <input
                    v-model="item.warna"
                    class="ci"
                    :readonly="isQc"
                    :class="{ ro: isQc }"
                    :ref="(el) => setItemFieldRef(el, Number(idx), 'warna')"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'warna')
                    "
                  />
                </td>
                <td v-if="!isSpanduk" class="p0">
                  <input
                    v-model="item.setting"
                    class="ci"
                    :readonly="isQc"
                    :class="{ ro: isQc }"
                    :ref="(el) => setItemFieldRef(el, Number(idx), 'setting')"
                    @keydown.enter.prevent="
                      onItemFieldEnter(Number(idx), 'setting')
                    "
                  />
                </td>
                <td class="p0">
                  <div class="cell-grp">
                    <input
                      v-model="item.spk"
                      class="ci"
                      placeholder="..."
                      :ref="(el) => setItemFieldRef(el, Number(idx), 'spk')"
                      @change="onSpkChange(Number(idx))"
                      @keydown.enter.prevent="
                        onItemFieldEnter(Number(idx), 'spk')
                      "
                    />
                    <button
                      type="button"
                      class="ci-btn"
                      @click="openLookupSpk(Number(idx))"
                      title="Cari SPK (F1)"
                    >
                      <IconSearch :size="11" />
                    </button>
                  </div>
                </td>
                <td class="p0">
                  <input
                    v-model="item.namaspk"
                    class="ci ro"
                    readonly
                    :title="item.namaspk"
                  />
                </td>
                <td v-if="!isPo" class="tc">
                  <button
                    type="button"
                    class="btn-del"
                    @click="removeItem(Number(idx))"
                  >
                    ✕
                  </button>
                </td>
              </tr>
              <tr v-if="formData.items.length === 0">
                <td :colspan="20" class="empty-row">
                  Tidak ada data rincian bahan.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- ── Baris bawah: Realisasi PO + Barcode (side by side) ── -->
        <div class="bottom-row mt-2">
          <!-- Tabel 2: Realisasi PO -->
          <div v-if="isPo" class="bottom-panel" style="flex: 1.2; min-width: 0">
            <div class="tbl-header blue">
              <span class="tbl-title">2. Realisasi Pemotongan PO</span>
            </div>
            <div class="tbl-wrap" style="height: 150px">
              <table class="gt" style="min-width: 750px">
                <thead>
                  <tr>
                    <th style="width: 32px" class="tc">No</th>
                    <th style="width: 80px">Kode</th>
                    <th style="width: 140px">Nama Bahan</th>
                    <th style="width: 140px">Nama External</th>
                    <th style="width: 46px" class="tc">Sat</th>
                    <th style="width: 72px" class="tr">Jml PO</th>
                    <th style="width: 72px" class="tr">Sdh Terima</th>
                    <th style="width: 64px" class="tr text-red">Kurang</th>
                    <th style="width: 90px" class="tr bg-yellow">
                      Terima (Sinkron)
                    </th>
                    <th v-if="!isSpanduk" style="width: 90px">No. MKB</th>
                    <th style="width: 90px">No. SPK</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(p, i) in formData.poItems" :key="i">
                    <td class="tc gt-lbl">
                      {{ p.nourut || Number(i) + 1 }}
                    </td>
                    <td class="px-1">{{ p.kode }}</td>
                    <td class="px-1" :title="p.nama">{{ p.nama }}</td>
                    <td class="px-1" :title="p.namaext">{{ p.namaext }}</td>
                    <td class="tc px-1">{{ p.satuan }}</td>
                    <td class="tr px-1 fw">{{ p.jumlahpo }}</td>
                    <td class="tr px-1">{{ p.sudah }}</td>
                    <td class="tr px-1 text-red">{{ p.kurang }}</td>
                    <td class="p0">
                      <input
                        v-model.number="p.terima"
                        type="number"
                        class="ci tr fw bg-yellow-light"
                        :class="{ ro: isQc }"
                        :readonly="isQc"
                        @blur="onPoTerimaChange(Number(i))"
                        v-select-on-focus
                      />
                    </td>
                    <td v-if="!isSpanduk" class="px-1">{{ p.mkb }}</td>
                    <td class="px-1">{{ p.spk }}</td>
                  </tr>
                  <tr v-if="formData.poItems.length === 0">
                    <td colspan="11" class="empty-row">
                      Tarik Nomor PO di kiri untuk menampilkan realisasi.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Tabel 3: Barcode -->
          <div
            class="bottom-panel"
            :style="isPo ? 'flex:0.8;min-width:0' : 'flex:1;min-width:0'"
          >
            <div class="tbl-header teal">
              <span class="tbl-title"
                >{{ isPo ? "3." : "2." }} Rincian Barcode (Auto via Roll)</span
              >
            </div>
            <div class="tbl-wrap" style="height: 150px">
              <table class="gt">
                <thead>
                  <tr>
                    <th style="width: 32px" class="tc">No</th>
                    <th style="width: 80px">Kode</th>
                    <th>Nama Bahan</th>
                    <th style="width: 130px" class="tc">Barcode ID</th>
                    <th style="width: 90px" class="tr bg-yellow">
                      {{ isSpanduk ? "Qty/Roll (Yd)" : "Qty/Roll" }}
                    </th>
                    <th style="width: 30px" class="tc"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(b, i) in formData.barcodes" :key="i">
                    <td
                      class="tc gt-lbl"
                      :class="{ 'bg-red text-white': b.barcodex }"
                    >
                      {{ b.no || Number(i) + 1 }}
                    </td>
                    <td class="px-1">{{ b.kode }}</td>
                    <td class="px-1" :title="b.nama">{{ b.nama }}</td>
                    <td class="tc px-1 fw text-grey">{{ b.barcode }}</td>
                    <td class="p0">
                      <input
                        v-model.number="b.jumlah"
                        type="number"
                        class="ci tr fw"
                        :class="{
                          'bg-blue text-white':
                            b.barcodex && Number(b.jumlahx) !== 0,
                        }"
                        :ref="(el) => setBarcodeQtyRef(el, Number(i))"
                        @keydown.enter.prevent="onBarcodeQtyEnter(Number(i))"
                        v-select-on-focus
                      />
                    </td>
                    <td class="tc">
                      <button
                        v-if="b.barcode"
                        type="button"
                        class="ci-btn-print"
                        title="Cetak barcode ini (F3)"
                        @click="printBarcodeSingle(b)"
                      >
                        <IconPrinter :size="11" />
                      </button>
                    </td>
                  </tr>
                  <tr v-if="formData.barcodes.length === 0">
                    <td colspan="6" class="empty-row">
                      Isi kolom <strong>Roll</strong> di atas untuk menghasilkan
                      barcode.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </template>
  </BaseForm>

  <MkbSearchModal v-model="showMkbModal" @selected="onMkbSelected" />
  <MkbDetailSearchModal
    v-model="showMkbDetailModal"
    :mkb-nomor="selectedMkbNomor"
    @selected="setMkbDetail"
  />
  <SupplierSearchModal v-model="showSupModal" @selected="setSup" />
  <GudangBahanSearchModal v-model="showGdgModal" @selected="setGudang" />
  <PoBahanSearchModal v-model="showPoModal" @selected="setPo" />
  <BahanSearchModal
    v-model="showBahanModal"
    @selected="setBahan"
    :mode="'all'"
    :mkb-filter="
      activeGridIndex >= 0 ? formData.items[activeGridIndex].mkb : ''
    "
  />
  <SpkSearchModal v-model="showSpkModal" @selected="setSpk" />
  <BpbQcSiapDialog v-model="showQcModal" @selected="setQc" />
  <BpbBahanBarcodeDialog
    v-model="showBarcodeDialog"
    :nomor="formData.header.bpb_nomor"
    :barcode-hdr="printMode.barcodeHdr"
    :single-barcode="printMode.singleBarcode"
  />

  <!-- Dialog Konfirmasi Cetak A4 Setelah Simpan -->
  <v-dialog v-model="showPrintConfirm" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconPrinter class="mr-2" :size="20" />
        <span>Simpan Berhasil</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-2">
          Data BPB <b>{{ nomorTerakhir }}</b> telah disimpan.
        </div>
        <div class="text-body-2 text-grey-darken-1">
          Apakah Anda ingin mencetak dokumen BPB ini sekarang?
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" @click="skipPrintDocument">Tidak, Tutup</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="elevated" @click="doPrintDocument">
          <IconPrinter :size="16" class="mr-1" /> Ya, Cetak
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Dialog Konfirmasi Cetak Barcode (Semua) Setelah Simpan -->
  <v-dialog v-model="showPrintBarcodeConfirm" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="bg-teal-darken-2 text-white d-flex align-center pa-3"
      >
        <IconPrinter class="mr-2" :size="20" />
        <span>Cetak Barcode</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-2 text-grey-darken-1">
          Apakah Anda ingin mencetak semua barcode bahan untuk BPB
          <b>{{ nomorTerakhir }}</b> sekarang?
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" @click="skipPrintBarcode">Tidak, Tutup</v-btn>
        <v-spacer />
        <v-btn
          color="teal-darken-2"
          variant="elevated"
          @click="doPrintBarcodeAfterSave"
        >
          <IconPrinter :size="16" class="mr-1" /> Ya, Cetak Barcode
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.bpb-left {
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
.bpb-right {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  gap: 0;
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
.fw {
  font-weight: 700;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
  width: 100%;
}
.mt-1 {
  margin-top: 4px;
}
.mt-2 {
  margin-top: 8px;
}
.ml-1 {
  margin-left: 4px;
}
.text-primary {
  color: #1565c0;
}
.text-red {
  color: #c62828;
}
.text-grey {
  color: #757575;
}
.shaded-row {
  background: #f5f5f5;
  padding: 4px 8px;
  border: 1px solid #eee;
  border-radius: 3px;
}

.type-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 10px;
}
.type-badge.po {
  background: #e3f2fd;
  color: #1565c0;
  border: 1px solid #90caf9;
}
.type-badge.nonpo {
  background: #fff8e1;
  color: #e65100;
  border: 1px solid #ffcc80;
}
.type-badge.qc {
  background: #e8f5e9;
  color: #2e7d32;
  border: 1px solid #a5d6a7;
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
  background: #f0f0f0 !important;
  color: #9e9e9e;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
}
.tr {
  text-align: right;
}
.tc {
  text-align: center;
}
.px-1 {
  padding: 0 5px;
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

.igrp {
  display: flex;
  border: 1px solid #a0a0a0;
  height: 24px;
  background: white;
  overflow: hidden;
  flex-shrink: 0;
}
.igrp .inp {
  border: none;
  height: 22px;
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
}
.blkp:disabled {
  opacity: 0.5;
  cursor: default;
}

.ta {
  border: 1px solid #a0a0a0;
  padding: 3px 5px;
  font-size: 11px;
  font-family: inherit;
  outline: none;
  box-sizing: border-box;
  resize: vertical;
}
.ta:focus {
  border-color: #1565c0;
}

/* Print buttons */
.btn-print-all {
  flex-shrink: 0;
  height: 24px;
  background: #e8f5e9;
  border: 1px solid #4caf50;
  color: #2e7d32;
  font-size: 10px;
  font-weight: 600;
  padding: 0 7px;
  cursor: pointer;
  border-radius: 2px;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.btn-print-all:hover {
  background: #c8e6c9;
}

.ci-btn-print {
  width: 22px;
  height: 22px;
  background: #e3f2fd;
  border: none;
  cursor: pointer;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  border-radius: 2px;
  color: #1565c0;
}
.ci-btn-print:hover {
  background: #bbdefb;
}

/* Table headers */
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
.tbl-header.blue {
  background: #1565c0;
}
.tbl-header.teal {
  background: #00695c;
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
  padding: 2px 8px;
  font-size: 10px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 2px;
}
.btn-add:hover {
  background: rgba(255, 255, 255, 0.3);
}

.tbl-wrap {
  overflow: auto;
  border: 1px solid #bdbdbd;
  border-top: none;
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
  height: 25px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 11px;
  padding: 0 5px;
  font-family: inherit;
  color: #212121;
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

.cell-grp {
  display: flex;
  align-items: center;
  height: 25px;
}
.cell-grp .ci {
  flex: 1;
}
.ci-btn {
  width: 22px;
  flex-shrink: 0;
  background: #eeeeee;
  border: none;
  border-left: 1px solid #e0e0e0;
  cursor: pointer;
  height: 25px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ci-btn:hover {
  background: #e0e0e0;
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

.empty-row {
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
  padding: 14px 8px;
  font-size: 11px;
}

.bottom-row {
  display: flex;
  gap: 10px;
  align-items: stretch;
  flex-shrink: 0;
}
.bottom-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.bg-red {
  background-color: #d32f2f !important;
  color: #ffffff !important;
}
.bg-blue {
  background-color: #1976d2 !important;
}
.text-white {
  color: #ffffff !important;
}
input.bg-red {
  opacity: 1 !important;
}
.ci.bg-red {
  background-color: #d32f2f !important;
  color: #ffffff !important;
  -webkit-text-fill-color: #ffffff !important;
  caret-color: #ffffff !important;
}

.ci.bg-red:focus {
  background-color: #d32f2f !important;
  color: #ffffff !important;
}

.ci.bg-yellow-light {
  background: #fffde7 !important;
}

.kb-box {
  border: 1px solid #f9a825;
  background: #fffde7;
  border-radius: 4px;
  padding: 6px 8px;
  margin: 6px 0;
  font-size: 11px;
}
.kb-title {
  font-weight: 700;
  margin-bottom: 4px;
}
.kb-item {
  border-top: 1px dashed #e0c36a;
  padding: 4px 0;
}
.kb-kode {
  font-weight: 700;
}
.kb-nama {
  color: #424242;
}
.kb-lot {
  color: #757575;
}
.kb-tag {
  font-size: 9px;
  padding: 0 4px;
  border-radius: 2px;
  margin-left: 4px;
  color: #fff;
}
.kb-tag.baru {
  background: #2e7d32;
}
.kb-tag.ada {
  background: #1976d2;
}
.kb-btn {
  width: 100%;
  margin-top: 6px;
  padding: 5px 8px;
  background: #2e7d32;
  color: #fff;
  border: none;
  border-radius: 3px;
  font-weight: 700;
  cursor: pointer;
}
.kb-btn:hover {
  background: #1b5e20;
}
.kb-ok {
  margin-top: 6px;
  color: #2e7d32;
  font-weight: 700;
}
.ci.kode-baru {
  background: #fff3cd;
  font-weight: 700;
}
.ci.bg-yellow-light.ro {
  background: #eceff1 !important;
}
</style>
