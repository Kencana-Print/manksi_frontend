<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { useTabsStore } from "@/stores/tabsStore";
import BaseForm from "@/components/BaseForm.vue";
import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";
import AccountSearchModal from "@/components/lookups/AccountSearchModal.vue";
import { voucherPembayaranFormService } from "@/services/piutang/voucherPembayaranFormService";
import type { RekapUnit } from "@/services/piutang/voucherPembayaranFormService";
import {
  IconFileInvoice,
  IconSearch,
  IconPlus,
  IconTrash,
  IconPrinter,
  IconCalendarDue,
  IconChevronDown,
  IconChevronRight,
} from "@tabler/icons-vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const tabsStore = useTabsStore();

const isEdit = computed(() => !!route.params.nomor);
const isLoading = ref(false);
const isSaving = ref(false);

const showSaveDialog = ref(false);
const showCancelDialog = ref(false);
const showCloseDialog = ref(false);
const showPrintDialog = ref(false);
const savedNomor = ref("");

const pad2 = (n: number) => String(n).padStart(2, "0");
const hariIni = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const form = ref({
  nomor: "",
  tanggal: hariIni(),
  supKode: "",
  supNama: "",
  supRekening: "",
  supBank: "",
  supCabang: "",
  supAtasnama: "",
  nomorPajak: "",
  nomorInvoice: "",
  statusPpn: false,
  ppn: 0,
  disc: 0,
  keterangan: "",
  pin5Status: "",
  pin5Urut: 0,
});

const originalSupRekening = ref("");
const originalSupBank = ref("");
const originalSupCabang = ref("");
const originalSupAtasnama = ref("");

interface DetailRow {
  tipe: string;
  searchType: string;
  nomor: string;
  tanggal: string;
  keterangan: string;
  jenis: string;
  nilai: number;
  nilaiMax: number;
  bs: number;
  tarif: number;
  potongan: number;
  total: number;
  rekapNomor?: string;
  rekapNoUrut?: number;
  breakdown?: boolean;
  buka?: boolean;
  items?: ItemRow[];
  rekapBatas?: number;
  bisaBebas?: boolean;
  nilaiMaxBebas?: number;
  nilaiMaxCeklis?: number;
}
interface ItemRow {
  nourut: number;
  kode: string;
  nama: string;
  satuan: string;
  jumlah: number;
  harga: number;
  disc: number;
  faktor: number;
  jumlahSisa: number;
  jumlahLain: number;
  jumlahBayar: number;
  nilaiSisa: number;
  nilai: number;
  vouLain: string;
  milikIni: boolean;
  checked: boolean;
}
interface BahanRow {
  nama: string;
  satuan: string;
  jumlah: number;
  harga: number;
  nilai: number;
  tambah: boolean;
}
interface PotonganRow {
  rekKode: string;
  rekNama: string;
  keterangan: string;
  persen: number;
  nilai: number;
}

const detail = ref<DetailRow[]>([]);
const bahanTambahan = ref<BahanRow[]>([]);
const potongan = ref<PotonganRow[]>([]);
const originalState = ref<any>(null);

const pin5Config = computed(() => {
  const map: Record<string, { label: string; color: string }> = {
    MINTA: { label: "Perlu Pengajuan", color: "#f57c00" },
    WAIT: { label: "Nunggu ACC", color: "#1565c0" },
    ACC: { label: "ACC — Bisa Simpan", color: "#2e7d32" },
    TOLAK: { label: "Ditolak", color: "#c62828" },
  };
  return map[form.value.pin5Status] ?? null;
});

// Baris bahan yang benar-benar terisi (hanya ini yang ikut tersimpan)
const bahanTerisi = computed(() => bahanTambahan.value.filter((b) => b.nama));

const xpotonganBahan = computed(() =>
  bahanTerisi.value.reduce(
    (s, b) => s + (b.tambah ? -1 : 1) * (Number(b.nilai) || 0),
    0,
  ),
);
const xtotalDetail = computed(() =>
  detail.value.reduce((s, d) => {
    if (!d.tipe) return s;
    if (
      [
        "BPB",
        "BPJ",
        "POE",
        "POJ",
        "MMT",
        "BPE",
        "BPG",
        "POL",
        "POB",
        "PON",
        "RES",
      ].includes(d.tipe)
    )
      return s + (Number(d.total) || 0);
    if (["RET", "PJG"].includes(d.tipe)) return s - (Number(d.total) || 0);
    return s;
  }, 0),
);
const displayTotal = computed(() => xtotalDetail.value - xpotonganBahan.value);

// Potongan: persen > 0 → nilai = persen × total nota (sama dengan server);
// persen 0 → nominal manual.
const nilaiPotongan = (p: PotonganRow) =>
  Number(p.persen) > 0
    ? Math.round(xtotalDetail.value * Number(p.persen)) / 100
    : Number(p.nilai) || 0;
const potonganTerisi = computed(() =>
  potongan.value.filter(
    (p) => p.rekKode || Number(p.nilai) > 0 || Number(p.persen) > 0,
  ),
);
const xpotongan = computed(() =>
  potonganTerisi.value.reduce((s, p) => s + nilaiPotongan(p), 0),
);
const grandTotal = computed(
  () => displayTotal.value - (Number(form.value.disc) || 0) - xpotongan.value,
);

const numFmt = (v: number) => new Intl.NumberFormat("id-ID").format(v || 0);
const parseNum = (v: string) =>
  Number(String(v).replace(/\./g, "").replace(",", ".")) || 0;
// Nilai mentah untuk diedit: pakai koma desimal supaya cocok dengan parseNum
const rawNum = (v: number) => (v ? String(v).replace(".", ",") : "");

// ── Detail row ops ──
const createDetailRow = (searchType = "BPB"): DetailRow => ({
  tipe: "",
  searchType,
  nomor: "",
  tanggal: "",
  keterangan: "",
  jenis: "",
  nilai: 0,
  nilaiMax: 0,
  bs: 0,
  tarif: 0,
  potongan: 0,
  total: 0,
});

const addDetailRow = () => detail.value.push(createDetailRow());

const removeDetailRow = (idx: number) => detail.value.splice(idx, 1);

const recalcDetail = (d: DetailRow) => {
  d.potongan = Number(d.bs) * Number(d.tarif);
  d.total = Number(d.nilai) - d.potongan;
};

// ── PO Celup per bahan (breakdown) ──
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const itemDipilih = (d: DetailRow): ItemRow[] =>
  (d.items ?? []).filter((i) => i.checked);
const EPS_JML = 0.0001;
const itemLunas = (i: ItemRow) => i.jumlahSisa <= EPS_JML;
const itemBisa = (d: DetailRow): ItemRow[] =>
  (d.items ?? []).filter((i) => !itemLunas(i));
// Rumus sama dengan server (nilaiBayarItem)
const nilaiItem = (i: ItemRow): number =>
  i.jumlahBayar >= i.jumlahSisa - EPS_JML
    ? i.nilaiSisa
    : round2(((i.jumlahBayar * i.harga * (100 - i.disc)) / 100) * i.faktor);
const statusItem = (i: ItemRow): string => {
  if (itemLunas(i)) return `Lunas (${i.vouLain})`;
  if (i.jumlahLain > 0)
    return `Sudah dibayar ${numFmt(i.jumlahLain)} (${i.vouLain})`;
  return "";
};
const hitungBreakdown = (d: DetailRow) => {
  (d.items ?? []).forEach((i) => (i.nilai = nilaiItem(i)));
  d.nilai = round2(itemDipilih(d).reduce((s, i) => s + i.nilai, 0));
  recalcDetail(d);
};
const toggleItem = (d: DetailRow, i: ItemRow) => {
  if (itemLunas(i)) return;
  if (!i.checked && d.rekapBatas != null) {
    if (round2(d.nilai + nilaiItem(i)) > d.rekapBatas + 0.005) {
      toast.warning(
        `Melebihi nominal rencana di rekap (${numFmt(d.rekapBatas)}).`,
      );
      return;
    }
  }
  i.checked = !i.checked;
  if (!i.checked) i.jumlahBayar = i.jumlahSisa;
  hitungBreakdown(d);
};
const semuaTercentang = (d: DetailRow): boolean =>
  itemBisa(d).length > 0 && itemBisa(d).every((i) => i.checked);
const toggleSemuaItem = (d: DetailRow) => {
  const semua = semuaTercentang(d);
  itemBisa(d).forEach((i) => {
    i.checked = !semua;
    i.jumlahBayar = i.jumlahSisa;
  });
  hitungBreakdown(d);
};
const onItemJmlFocus = (i: ItemRow, e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(i.jumlahBayar);
};
const onItemJmlInput = (i: ItemRow, e: Event) => {
  i.jumlahBayar = parseNum((e.target as HTMLInputElement).value);
};
const onItemJmlBlur = (d: DetailRow, i: ItemRow, e: Event) => {
  if (!(i.jumlahBayar > 0)) {
    toast.warning("Jumlah harus lebih dari 0.");
    i.jumlahBayar = i.jumlahSisa;
  } else if (i.jumlahBayar > i.jumlahSisa) {
    toast.warning(`Jumlah melebihi sisa (${numFmt(i.jumlahSisa)}).`);
    i.jumlahBayar = i.jumlahSisa;
  }
  hitungBreakdown(d);
  if (d.rekapBatas != null && d.nilai > d.rekapBatas + 0.005) {
    toast.warning(
      `Melebihi nominal rencana di rekap (${numFmt(d.rekapBatas)}).`,
    );
    i.jumlahBayar = i.jumlahSisa;
    hitungBreakdown(d);
  }
  (e.target as HTMLInputElement).value = numFmt(i.jumlahBayar);
};
// Ganti mode bayar baris PO: per bahan (ceklis) ⇄ nilai bebas (DP / sebagian)
const ubahModeBayar = (d: DetailRow) => {
  if (!d.bisaBebas) return;
  if (d.breakdown) {
    d.nilaiMaxCeklis = d.nilaiMax;
    (d.items ?? []).forEach((i) => (i.checked = false));
    d.breakdown = false;
    d.buka = false;
    d.nilaiMax = d.nilaiMaxBebas ?? 0;
  } else {
    d.breakdown = true;
    d.buka = true;
    d.nilaiMax = d.nilaiMaxCeklis ?? 0;
  }
  d.nilai = 0;
  recalcDetail(d);
};

const onNilaiFocus = (d: DetailRow, e: Event) => {
  if (d.tipe === "RET" || d.tipe === "RES" || d.breakdown) return;
  (e.target as HTMLInputElement).value = rawNum(d.nilai);
};
const onNilaiInput = (d: DetailRow, e: Event) => {
  if (d.tipe === "RET" || d.tipe === "RES" || d.breakdown) return;
  d.nilai = parseNum((e.target as HTMLInputElement).value);
};
const onNilaiBlur = (d: DetailRow, e: Event) => {
  if (d.nilaiMax > 0 && d.nilai > d.nilaiMax) {
    toast.warning("Nilai melebihi yang seharusnya.");
    d.nilai = d.nilaiMax;
  }
  recalcDetail(d);
  (e.target as HTMLInputElement).value = numFmt(d.nilai);
};
const onBsFocus = (d: DetailRow, e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(d.bs);
};
const onBsInput = (d: DetailRow, e: Event) => {
  d.bs = parseNum((e.target as HTMLInputElement).value);
};
const onBsBlur = (d: DetailRow, e: Event) => {
  recalcDetail(d);
  (e.target as HTMLInputElement).value = numFmt(d.bs);
};
const onTarifFocus = (d: DetailRow, e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(d.tarif);
};
const onTarifInput = (d: DetailRow, e: Event) => {
  d.tarif = parseNum((e.target as HTMLInputElement).value);
};
const onTarifBlur = (d: DetailRow, e: Event) => {
  recalcDetail(d);
  (e.target as HTMLInputElement).value = numFmt(d.tarif);
};

// ── Load nota detail ──
const loadNotaDetail = async (idx: number, nomor: string, searchType = "") => {
  if (!nomor.trim()) return;
  const d = detail.value[idx];
  if (d.nilaiMax > 0 && d.nomor === nomor) return;
  try {
    const statusPpn = form.value.statusPpn ? 1 : 0;
    const res = await voucherPembayaranFormService.getNotaDetail(
      nomor,
      statusPpn,
      searchType,
      form.value.supKode,
    );
    Object.assign(
      detail.value[idx],
      { breakdown: false, items: [] },
      res.data.data,
    );
    detail.value[idx].buka = !!detail.value[idx].breakdown;
    recalcDetail(detail.value[idx]);
  } catch (e: any) {
    toast.error(e.response?.data?.message ?? "Nota tidak ditemukan.");
    Object.assign(d, {
      breakdown: false,
      items: [],
      nomor: "",
      tipe: "",
      tanggal: "",
      keterangan: "",
      nilai: 0,
      nilaiMax: 0,
      bs: 0,
      tarif: 0,
      potongan: 0,
      total: 0,
    });
  }
};
const onDetailNomorEnter = async (idx: number) => {
  const d = detail.value[idx];
  if (!d.nomor) return;
  d.nilaiMax = 0;
  await loadNotaDetail(idx, d.nomor, d.searchType);
};

// ── Panggil Rekap Pembayaran ──
const showRekapModal = ref(false);
const rekapLoading = ref(false);
const rekapUnits = ref<RekapUnit[]>([]);
const rekapTerpilih = ref("");

const unitTerpilih = computed(
  () => rekapUnits.value.find((u) => u.key === rekapTerpilih.value) ?? null,
);

const openRekapModal = async () => {
  if (!form.value.supKode) {
    toast.warning("Pilih supplier dahulu.");
    return;
  }
  if (detail.value.some((d) => d.nomor)) {
    toast.warning(
      "Kosongkan detail nota dahulu. Satu voucher dipanggil dari satu faktur atau satu nota.",
    );
    return;
  }
  rekapTerpilih.value = "";
  rekapUnits.value = [];
  showRekapModal.value = true;
  rekapLoading.value = true;
  try {
    const res = await voucherPembayaranFormService.getRekap(form.value.supKode);
    rekapUnits.value = res.data.data || [];
  } catch {
    toast.error("Gagal memuat rekap pembayaran.");
  } finally {
    rekapLoading.value = false;
  }
};

const bisaDimuat = async (
  nota: string,
  searchType: string,
  ppn: number,
): Promise<boolean> => {
  try {
    await voucherPembayaranFormService.getNotaDetail(
      nota,
      ppn,
      searchType,
      form.value.supKode,
    );
    return true;
  } catch {
    return false;
  }
};

// Status PPN voucher mengikuti nota: nota PPN menolak voucher Non PPN dan
// sebaliknya. Nota yang tidak peduli PPN (PJG, POE) menerima keduanya.
const tentukanPpn = async (baris: RekapUnit["baris"]): Promise<boolean> => {
  for (const b of baris) {
    const tipe = b.tipe === "RET" ? "RTG" : b.tipe;
    if (await bisaDimuat(b.nota, tipe, 0)) continue;
    if (await bisaDimuat(b.nota, tipe, 1)) return true;
  }
  return false;
};

const pakaiRekap = async () => {
  const u = unitTerpilih.value;
  if (!u) {
    toast.warning("Pilih satu faktur atau satu nota.");
    return;
  }
  showRekapModal.value = false;

  form.value.nomorPajak = u.fakturPajak;
  form.value.nomorInvoice = u.invoice || "";
  form.value.statusPpn = await tentukanPpn(u.baris);
  // Default keterangan header = keterangan baris rekap pertama yang terisi.
  // Hanya kalau header masih kosong; user tetap bisa mengubahnya.
  if (!form.value.keterangan.trim()) {
    const ketRekap = u.baris
      .map((b) => (b.keterangan || "").trim())
      .find((k) => k);
    if (ketRekap) form.value.keterangan = ketRekap;
  }

  detail.value = u.baris.map((b) => ({
    ...createDetailRow(b.tipe === "RET" ? "RTG" : b.tipe),
    nomor: b.nota,
    rekapNomor: b.rekapNomor,
    rekapNoUrut: b.noUrut,
  }));

  await Promise.all(
    detail.value.map((d, i) => loadNotaDetail(i, d.nomor, d.searchType)),
  );

  // Nilai voucher = rencana di rekap (dibatasi sisa nota). RET nilainya terkunci.
  detail.value.forEach((d, i) => {
    if (!d.tipe || !d.nomor || d.tipe === "RET") return;
    if (d.breakdown) {
      // PO Celup per bahan: nominal rekap hanya jadi batas atas, user mencentang bahan
      d.rekapBatas = u.baris[i].nominal;
      return;
    }
    d.nilai = Math.min(u.baris[i].nominal, d.nilaiMax);
    recalcDetail(d);
  });

  const gagal = detail.value.filter((d) => !d.nomor).length;
  if (gagal > 0) {
    toast.warning(
      `${gagal} nota gagal dimuat. Periksa status PPN voucher, lalu cek pesan di atas.`,
    );
  }
};

// ── Bahan tambahan ops ──
const addBahanRow = () =>
  bahanTambahan.value.push({
    nama: "",
    satuan: "",
    jumlah: 0,
    harga: 0,
    nilai: 0,
    tambah: false,
  });
const removeBahanRow = (idx: number) => bahanTambahan.value.splice(idx, 1);

// ── Potongan ops ──
const addPotonganRow = () =>
  potongan.value.push({
    rekKode: "",
    rekNama: "",
    keterangan: "",
    persen: 0,
    nilai: 0,
  });
const removePotonganRow = (idx: number) => potongan.value.splice(idx, 1);

const showAkunModal = ref(false);
const akunIdx = ref(-1);
const openAkunModal = (idx: number) => {
  akunIdx.value = idx;
  showAkunModal.value = true;
};
const onAkunSelected = (a: { Kode: string; Nama: string }) => {
  const p = potongan.value[akunIdx.value];
  if (p) {
    p.rekKode = a.Kode;
    p.rekNama = a.Nama;
  }
};
const onPotFocus = (p: PotonganRow, f: "persen" | "nilai", e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(p[f]);
};
const onPotInput = (p: PotonganRow, f: "persen" | "nilai", e: Event) => {
  p[f] = parseNum((e.target as HTMLInputElement).value);
};
const onPotBlur = (p: PotonganRow, f: "persen" | "nilai", e: Event) => {
  if (f === "persen" && p.persen > 100) p.persen = 100;
  (e.target as HTMLInputElement).value = numFmt(p[f]);
};

const onBahanJumlahFocus = (b: BahanRow, e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(b.jumlah);
};
const onBahanJumlahInput = (b: BahanRow, e: Event) => {
  b.jumlah = parseNum((e.target as HTMLInputElement).value);
};
const onBahanJumlahBlur = (b: BahanRow, e: Event) => {
  b.nilai = Number(b.jumlah) * Number(b.harga);
  (e.target as HTMLInputElement).value = numFmt(b.jumlah);
};
const onBahanHargaFocus = (b: BahanRow, e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(b.harga);
};
const onBahanHargaInput = (b: BahanRow, e: Event) => {
  b.harga = parseNum((e.target as HTMLInputElement).value);
};
const onBahanHargaBlur = (b: BahanRow, e: Event) => {
  b.nilai = Number(b.jumlah) * Number(b.harga);
  (e.target as HTMLInputElement).value = numFmt(b.harga);
};

// ── Supplier search — reuse SupplierSearchModal shared (Kode/Nama) ──
const showSupplierModal = ref(false);
const applySupplier = async (kode: string) => {
  try {
    const res = await voucherPembayaranFormService.getSupplier(kode);
    const s = res.data.data;
    Object.assign(form.value, {
      supKode: s.kode,
      supNama: s.nama,
      supRekening: s.rekening,
      supBank: s.bank,
      supCabang: s.cabang,
      supAtasnama: s.atasnama,
    });
    originalSupRekening.value = s.rekening || "";
    originalSupBank.value = s.bank || "";
    originalSupCabang.value = s.cabang || "";
    originalSupAtasnama.value = s.atasnama || "";
  } catch {
    toast.error("Kode supplier tidak ditemukan.");
    form.value.supKode = "";
    form.value.supNama = "";
  }
};
const selectSupplier = async (s: any) => {
  showSupplierModal.value = false;
  await applySupplier(s.Kode);
};
const onSupKodeBlur = async () => {
  if (!form.value.supKode) return;
  await applySupplier(form.value.supKode);
};

// ── Nota search modal (custom, banyak tipe) ──
const showNotaModal = ref(false);
const notaModalType = ref("BPB");
const activeNotaIdx = ref(-1);
const notaOptions = ref<any[]>([]);
const notaLoading = ref(false);
const notaSearch = ref("");
const selectedNotas = ref<any[]>([]);

const notaTypeConfig = computed(() => {
  const map: Record<string, { title: string; color: string }> = {
    RTG: { title: "Retur Barang", color: "#e65100" },
    BPB: { title: "BPB Bahan", color: "#1565c0" },
    BPJ: { title: "BPB Jasa", color: "#2e7d32" },
    POE: { title: "PO External", color: "#6a1b9a" },
    POJ: { title: "PO Jasa MMT", color: "#00838f" },
    PJG: { title: "Potongan Jasa", color: "#4e342e" },
    MMT: { title: "BPB MMT", color: "#00695c" },
    BPE: { title: "BPB PO External MMT", color: "#0277bd" },
    BPG: { title: "BPB Non Bahan", color: "#6a1b9a" },
    POL: { title: "Rekap Belanja", color: "#ef6c00" },
    POB: { title: "PO Bahan, Greige, Celup", color: "#ad1457" },
    PON: { title: "PO Non Bahan", color: "#00838f" },
    RES: { title: "Resi Surat Jalan", color: "#546e7a" },
  };
  return map[notaModalType.value] ?? { title: "Cari Nota", color: "#1565c0" };
});

const openNotaModal = async (type: string, idx: number) => {
  if (!form.value.supKode && !["BPG", "RES"].includes(type)) {
    toast.warning("Pilih supplier dahulu.");
    return;
  }
  notaModalType.value = type;
  activeNotaIdx.value = idx;
  notaSearch.value = "";
  notaOptions.value = [];
  selectedNotas.value = [];
  showNotaModal.value = true;
  notaLoading.value = true;
  try {
    const res = await voucherPembayaranFormService.searchNota(
      type,
      form.value.supKode,
      "",
    );
    notaOptions.value = res.data.data || [];
  } finally {
    notaLoading.value = false;
  }
};
const doSearchNota = async () => {
  notaLoading.value = true;
  try {
    const res = await voucherPembayaranFormService.searchNota(
      notaModalType.value,
      form.value.supKode,
      notaSearch.value,
    );
    notaOptions.value = res.data.data || [];
  } finally {
    notaLoading.value = false;
  }
};
// Nota yang sudah dipakai di baris mana pun. Baris aktif yang terisi tidak
// ditimpa (nota baru ditambahkan di bawahnya), jadi ikut dihitung.
const isNotaUsed = (n: any) => detail.value.some((d) => d.nomor === n.Nomor);

const isNotaSelected = (n: any) =>
  selectedNotas.value.some((s) => s.Nomor === n.Nomor);

const toggleNota = (n: any) => {
  if (isNotaUsed(n)) return;
  if (isNotaSelected(n)) {
    selectedNotas.value = selectedNotas.value.filter(
      (s) => s.Nomor !== n.Nomor,
    );
  } else {
    selectedNotas.value.push(n);
  }
};

const selectableNotas = computed(() =>
  notaOptions.value.filter((n) => !isNotaUsed(n)),
);
const allNotaSelected = computed(
  () =>
    selectableNotas.value.length > 0 &&
    selectableNotas.value.every((n) => isNotaSelected(n)),
);
const toggleAllNota = () => {
  if (allNotaSelected.value) {
    const ids = new Set(selectableNotas.value.map((n) => n.Nomor));
    selectedNotas.value = selectedNotas.value.filter((s) => !ids.has(s.Nomor));
  } else {
    for (const n of selectableNotas.value) {
      if (!isNotaSelected(n)) selectedNotas.value.push(n);
    }
  }
};

const confirmNotaSelection = async () => {
  if (!selectedNotas.value.length) {
    toast.warning("Pilih minimal satu nota.");
    return;
  }

  const type = notaModalType.value;
  const startIdx = activeNotaIdx.value;
  const picked = [...selectedNotas.value];
  showNotaModal.value = false;

  // Baris aktif kosong → dipakai nota pertama. Baris aktif sudah terisi →
  // semua nota ditambahkan di bawahnya (pakai baris kosong yang ada, atau
  // sisipkan baris baru).
  const aktifTerisi = !!detail.value[startIdx]?.nomor;
  const targetIdx: number[] = [];
  let cursor = startIdx;
  picked.forEach((n, i) => {
    if (i > 0 || aktifTerisi) {
      cursor++;
      const next = detail.value[cursor];
      if (!next || next.nomor) {
        detail.value.splice(cursor, 0, createDetailRow(type));
      }
    }
    const row = detail.value[cursor];
    row.nomor = n.Nomor;
    row.searchType = type;
    row.nilaiMax = 0;
    targetIdx.push(cursor);
  });

  await Promise.all(
    picked.map((n, i) => loadNotaDetail(targetIdx[i], n.Nomor, type)),
  );

  // BPG: supplier diambil dari nota pertama kalau belum ada
  if (type === "BPG" && picked[0]?.SupKode && !form.value.supKode) {
    await applySupplier(picked[0].SupKode);
  }
  selectedNotas.value = [];
};

// ── PPN & Disc ──
const onPpnChange = (val: boolean) => {
  if (!val) {
    form.value.ppn = 0;
    form.value.nomorPajak = "";
  }
};
const onDiscFocus = (e: Event) => {
  (e.target as HTMLInputElement).value = rawNum(form.value.disc);
};
const onDiscInput = (e: Event) => {
  form.value.disc = parseNum((e.target as HTMLInputElement).value);
};
const onDiscBlur = (e: Event) => {
  (e.target as HTMLInputElement).value = numFmt(form.value.disc);
};

// ── onMounted ──
onMounted(async () => {
  isLoading.value = true;
  try {
    if (isEdit.value) {
      const res = await voucherPembayaranFormService.getDetailForm(
        String(route.params.nomor),
      );
      const d = res.data.data;
      Object.assign(form.value, {
        nomor: d.nomor,
        tanggal: d.tanggal,
        supKode: d.supKode,
        supNama: d.supNama,
        supRekening: d.supRekening,
        supBank: d.supBank,
        supCabang: d.supCabang,
        supAtasnama: d.supAtasnama,
        nomorPajak: d.nomorPajak,
        nomorInvoice: d.nomorInvoice,
        statusPpn: d.statusPpn,
        ppn: d.ppn,
        disc: d.disc,
        keterangan: d.keterangan,
        pin5Status: d.pin5Status,
        pin5Urut: d.pin5Urut,
      });
      const typeMap: Record<string, string> = {
        BPB: "BPB",
        BPJ: "BPJ",
        MMT: "MMT",
        RET: "RTG",
        POE: "POE",
        PJG: "PJG",
        BPG: "BPG",
        POL: "POL",
        POB: "POB",
        PON: "PON",
        RES: "RES",
      };
      detail.value = (d.detail || []).map((row: any) => ({
        ...row,
        searchType: typeMap[row.tipe] ?? "BPB",
        buka: !!row.breakdown,
      }));
      bahanTambahan.value = d.bahanTambahan?.length ? d.bahanTambahan : [];
      potongan.value = d.potongan?.length ? d.potongan : [];
      originalSupRekening.value = d.supRekening || "";
      originalSupBank.value = d.supBank || "";
      originalSupCabang.value = d.supCabang || "";
      originalSupAtasnama.value = d.supAtasnama || "";
      originalState.value = JSON.parse(
        JSON.stringify({
          form: form.value,
          detail: detail.value,
          bahan: bahanTambahan.value,
          potongan: potongan.value,
        }),
      );
    } else {
      addDetailRow();
      addBahanRow();
      addPotonganRow();
    }
  } catch (e: any) {
    toast.error(e.response?.data?.message ?? "Gagal memuat data.");
    kembaliKeBrowse();
  } finally {
    isLoading.value = false;
  }
});

// ── Validasi & Save ──
const validateSave = () => {
  if (["MINTA", "WAIT", "TOLAK"].includes(form.value.pin5Status)) {
    const msgs: Record<string, string> = {
      MINTA: "Transaksi sudah diclose. Silahkan minta approve untuk menyimpan.",
      WAIT: "Transaksi sudah diclose. Sedang menunggu approve.",
      TOLAK: "Transaksi sudah diclose. Pengajuan perubahan ditolak.",
    };
    toast.warning(msgs[form.value.pin5Status]);
    return;
  }
  if (!form.value.supNama) {
    toast.warning("Supplier belum diisi.");
    return;
  }
  if (!form.value.keterangan.trim()) {
    toast.warning("Keterangan voucher wajib diisi.");
    return;
  }
  const filled = detail.value.filter((d) => d.tipe && d.nomor);
  if (!filled.length) {
    toast.warning("Detail nota harus diisi minimal satu baris.");
    return;
  }

  const potBelumLengkap = potonganTerisi.value.find(
    (p) => !p.rekKode || !(nilaiPotongan(p) > 0),
  );
  if (potBelumLengkap) {
    toast.warning("Potongan: account dan nilai harus diisi lengkap.");
    return;
  }
  if (grandTotal.value < 0) {
    toast.warning("Total potongan melebihi nilai voucher.");
    return;
  }
  const belumCentang = filled.find(
    (d) => d.breakdown && !itemDipilih(d).length,
  );
  if (belumCentang) {
    toast.warning(
      `PO ${belumCentang.nomor}: centang minimal satu bahan, atau ganti ke nilai bebas.`,
    );
    return;
  }
  showSaveDialog.value = true;
};

const executeSave = async () => {
  isSaving.value = true;
  try {
    const payload = {
      nomor: form.value.nomor,
      tanggal: form.value.tanggal,
      supKode: form.value.supKode,
      nomorPajak: form.value.nomorPajak,
      nomorInvoice: form.value.nomorInvoice,
      statusPpn: form.value.statusPpn,
      ppn: form.value.ppn,
      disc: Number(form.value.disc) || 0,
      keterangan: form.value.keterangan,
      detail: detail.value.filter((d) => d.tipe && d.nomor),
      bahanTambahan: bahanTambahan.value.filter((b) => b.nama),
      potongan: potonganTerisi.value.map((p) => ({
        rekKode: p.rekKode,
        keterangan: p.keterangan,
        persen: Number(p.persen) || 0,
        nilai: nilaiPotongan(p),
      })),
      pin5Status: form.value.pin5Status,
      pin5Urut: form.value.pin5Urut,
    };
    const res = isEdit.value
      ? await voucherPembayaranFormService.update(payload)
      : await voucherPembayaranFormService.save(payload);
    savedNomor.value = res.data?.data?.nomor || form.value.nomor;
    showSaveDialog.value = false;
    showPrintDialog.value = true;
  } catch (e: any) {
    toast.error(e.response?.data?.message ?? "Gagal menyimpan.");
  } finally {
    isSaving.value = false;
  }
};

// Urutan sama dengan useForm.goBack: pindah ke Browse dulu, baru tutup tab
// form, supaya tab aktif tidak sempat melompat ke tab tetangga.
// route.path HARUS diambil sebelum push (setelah push nilainya berubah).
const kembaliKeBrowse = async () => {
  const currentPath = route.path;
  try {
    await router.push({ name: "VoucherPembayaranBrowse" });
  } catch {
    /* navigasi dibatalkan, tab tetap ditutup */
  }
  tabsStore.closeTab(currentPath);
};

const pilihCetak = () => {
  window.open(
    `/piutang/voucher-pembayaran/print/${encodeURIComponent(savedNomor.value)}`,
    "_blank",
  );
  showPrintDialog.value = false;
  kembaliKeBrowse();
};

const skipCetak = () => {
  showPrintDialog.value = false;
  kembaliKeBrowse();
};

const executeCancel = () => {
  showCancelDialog.value = false;
  if (isEdit.value && originalState.value) {
    Object.assign(
      form.value,
      JSON.parse(JSON.stringify(originalState.value.form)),
    );
    detail.value = JSON.parse(JSON.stringify(originalState.value.detail));
    bahanTambahan.value = JSON.parse(JSON.stringify(originalState.value.bahan));
    potongan.value = JSON.parse(JSON.stringify(originalState.value.potongan));
  } else {
    Object.assign(form.value, {
      tanggal: hariIni(),
      supKode: "",
      supNama: "",
      supRekening: "",
      supBank: "",
      supCabang: "",
      supAtasnama: "",
      nomorPajak: "",
      nomorInvoice: "",
      statusPpn: false,
      ppn: 0,
      disc: 0,
      keterangan: "",
    });
    detail.value = [];
    bahanTambahan.value = [];
    potongan.value = [];
    addDetailRow();
    addBahanRow();
    addPotonganRow();
    originalSupRekening.value = "";
    originalSupBank.value = "";
    originalSupCabang.value = "";
    originalSupAtasnama.value = "";
  }
};

const executeClose = () => {
  showCloseDialog.value = false;
  kembaliKeBrowse();
};
</script>

<template>
  <BaseForm
    :title="isEdit ? 'Ubah Voucher Pembayaran' : 'Tambah Voucher Pembayaran'"
    menu-id="201"
    :icon="IconFileInvoice"
    :is-loading="isLoading"
    :is-saving="isSaving"
    item-name="Voucher Pembayaran"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <div class="vp-layout">
      <!-- ══ KOLOM KIRI ══ -->
      <div class="vp-left">
        <div
          v-if="pin5Config"
          class="pin5-banner"
          :style="{ background: pin5Config.color }"
        >
          {{ pin5Config.label }}
        </div>

        <div class="vp-section">
          <div class="vp-sec-title">Informasi Voucher</div>

          <div class="f-field">
            <label class="f-lbl">Nomor</label>
            <input
              :value="form.nomor || 'Otomatis'"
              readonly
              class="f-inp f-ro"
            />
          </div>
          <div class="f-field">
            <label class="f-lbl">Tanggal</label>
            <input type="date" v-model="form.tanggal" class="f-inp" />
          </div>
          <div class="f-field">
            <label class="f-lbl">
              Keterangan <span style="color: #c62828">*</span>
            </label>
            <input
              v-model="form.keterangan"
              class="f-inp"
              placeholder="Keterangan voucher"
            />
          </div>
          <div class="f-field">
            <label class="f-lbl">PPN</label>
            <div class="ppn-row">
              <label class="ppn-check-wrap">
                <input
                  type="checkbox"
                  v-model="form.statusPpn"
                  @change="onPpnChange(form.statusPpn)"
                  class="ppn-check"
                />
                <span>PPN %</span>
              </label>
              <input
                v-model.number="form.ppn"
                type="number"
                class="f-inp"
                style="width: 70px; flex-shrink: 0"
                :disabled="!form.statusPpn"
                :class="{ f_ro: !form.statusPpn }"
              />
              <input
                v-model="form.nomorPajak"
                class="f-inp"
                placeholder="Nomor pajak"
                :disabled="!form.statusPpn"
              />
            </div>
          </div>
          <div class="f-field">
            <label class="f-lbl">No. Invoice</label>
            <input
              v-model="form.nomorInvoice"
              class="f-inp"
              maxlength="50"
              placeholder="Nomor invoice supplier"
            />
          </div>
        </div>

        <div class="vp-section">
          <div class="vp-sec-title">Supplier</div>

          <div class="f-field">
            <label class="f-lbl">Kode <span class="req">*</span></label>
            <div class="igrp">
              <input
                v-model="form.supKode"
                class="f-inp-in"
                style="width: 90px; flex-shrink: 0"
                placeholder="Kode"
                @blur="onSupKodeBlur"
                @keydown.enter.prevent="onSupKodeBlur"
              />
              <input
                :value="form.supNama"
                readonly
                class="f-inp-in f-ro"
                style="flex: 1"
                placeholder="Nama supplier"
              />
              <button
                type="button"
                class="blkp"
                @click="showSupplierModal = true"
              >
                <IconSearch :size="13" color="#1565c0" />
              </button>
            </div>
          </div>
          <div class="f-field">
            <label class="f-lbl">Rekening</label>
            <input
              v-model="form.supRekening"
              class="f-inp"
              :readonly="!!originalSupRekening"
              :class="{ f_ro: !!originalSupRekening }"
              placeholder="No. rekening"
            />
          </div>
          <div class="f-field-2col">
            <div class="f-field">
              <label class="f-lbl">Bank</label>
              <input
                v-model="form.supBank"
                class="f-inp"
                :readonly="!!originalSupBank"
                :class="{ f_ro: !!originalSupBank }"
                placeholder="Bank"
              />
            </div>
            <div class="f-field">
              <label class="f-lbl">Cabang</label>
              <input
                v-model="form.supCabang"
                class="f-inp"
                :readonly="!!originalSupCabang"
                :class="{ f_ro: !!originalSupCabang }"
                placeholder="Cabang"
              />
            </div>
          </div>
          <div class="f-field">
            <label class="f-lbl">Atas Nama</label>
            <input
              v-model="form.supAtasnama"
              class="f-inp"
              :readonly="!!originalSupAtasnama"
              :class="{ f_ro: !!originalSupAtasnama }"
              placeholder="Atas nama"
            />
          </div>
        </div>
      </div>

      <!-- ══ KOLOM KANAN ══ -->
      <div class="vp-right">
        <!-- Detail Nota -->
        <div class="vp-detail-section" style="flex: 0 0 auto">
          <div class="vp-sec-header">
            <span class="vp-sec-title">Detail Nota</span>
            <div class="d-flex" style="gap: 6px">
              <button
                v-if="!isEdit"
                type="button"
                class="btn-add"
                style="background: #6a1b9a"
                @click="openRekapModal"
              >
                <IconCalendarDue :size="14" class="mr-1" /> Panggil Rekap
              </button>
              <button type="button" class="btn-add" @click="addDetailRow">
                <IconPlus :size="14" class="mr-1" /> Tambah
              </button>
            </div>
          </div>
          <div class="vp-table-wrap">
            <table class="vp-table">
              <thead>
                <tr>
                  <th style="width: 30px" class="text-center">No</th>
                  <th style="min-width: 240px">Nomor Nota</th>
                  <th style="width: 90px">Tanggal</th>
                  <th style="width: 55px">Type</th>
                  <th style="min-width: 160px">Keterangan</th>
                  <th style="width: 110px" class="text-right">Nilai</th>
                  <th style="width: 80px" class="text-right">Jml BS</th>
                  <th style="width: 80px" class="text-right">Tarif</th>
                  <th style="width: 100px" class="text-right">Potongan</th>
                  <th style="width: 110px" class="text-right">Total</th>
                  <th style="width: 30px"></th>
                </tr>
              </thead>
              <tbody>
                <template v-for="(d, idx) in detail" :key="idx">
                  <tr>
                    <td class="td-ctr">
                      <button
                        v-if="d.breakdown"
                        type="button"
                        class="btn-exp"
                        @click="d.buka = !d.buka"
                      >
                        <IconChevronDown v-if="d.buka" :size="14" />
                        <IconChevronRight v-else :size="14" />
                      </button>
                      <span v-else>{{ idx + 1 }}</span>
                    </td>
                    <td class="td-inp">
                      <div class="cell-igrp">
                        <input
                          v-model="d.nomor"
                          class="cell"
                          style="min-width: 90px"
                          placeholder="Nomor nota..."
                          @keydown.enter.prevent="onDetailNomorEnter(idx)"
                        />
                        <select v-model="d.searchType" class="type-select">
                          <option value="BPB">BPB Bahan</option>
                          <option value="BPJ">BPB Jasa</option>
                          <option value="MMT">BPB MMT</option>
                          <option value="BPE">BPB PO Ext MMT</option>
                          <option value="POJ">PO Jasa MMT</option>
                          <option value="BPG">BPB Non Bahan</option>
                          <option value="POL">Rekap Belanja</option>
                          <option value="POB">PO Bahan</option>
                          <option value="PON">PO Non Bahan</option>
                          <option value="RES">Resi Surat Jalan</option>
                        </select>
                        <button
                          type="button"
                          class="cell-search"
                          :title="`Cari ${d.searchType}`"
                          @click="openNotaModal(d.searchType, idx)"
                        >
                          <IconSearch :size="12" color="#1565c0" />
                        </button>
                      </div>
                    </td>
                    <td class="td-ctr" style="font-size: 10px">
                      {{ d.tanggal || "-" }}
                    </td>
                    <td class="td-ctr">
                      <span
                        v-if="d.tipe"
                        class="type-badge"
                        :class="`type-${d.tipe.toLowerCase()}`"
                        >{{ d.tipe }}</span
                      >
                    </td>
                    <td class="td-inp td-ket">
                      <span>{{ d.keterangan || "-" }}</span>
                      <button
                        v-if="d.bisaBebas"
                        type="button"
                        class="btn-mode"
                        @click="ubahModeBayar(d)"
                      >
                        {{
                          d.breakdown
                            ? "Ganti ke nilai bebas"
                            : "Ganti ke per bahan"
                        }}
                      </button>
                    </td>
                    <td class="td-inp">
                      <input
                        :value="numFmt(d.nilai)"
                        type="text"
                        inputmode="numeric"
                        class="cell tr"
                        :readonly="d.tipe === 'RET' || d.tipe === 'RES'"
                        @focus="onNilaiFocus(d, $event)"
                        @input="onNilaiInput(d, $event)"
                        @blur="onNilaiBlur(d, $event)"
                      />
                    </td>
                    <td class="td-inp">
                      <input
                        :value="numFmt(d.bs)"
                        type="text"
                        inputmode="numeric"
                        class="cell tr"
                        :readonly="d.tipe === 'RES'"
                        @focus="onBsFocus(d, $event)"
                        @input="onBsInput(d, $event)"
                        @blur="onBsBlur(d, $event)"
                      />
                    </td>
                    <td class="td-inp">
                      <input
                        :value="numFmt(d.tarif)"
                        type="text"
                        inputmode="numeric"
                        class="cell tr"
                        :readonly="d.tipe === 'RES'"
                        @focus="onTarifFocus(d, $event)"
                        @input="onTarifInput(d, $event)"
                        @blur="onTarifBlur(d, $event)"
                      />
                    </td>
                    <td class="td-inp cell-val-ro tr">
                      {{ d.potongan ? numFmt(d.potongan) : "" }}
                    </td>
                    <td class="td-inp cell-total tr">{{ numFmt(d.total) }}</td>
                    <td class="td-ctr">
                      <button
                        type="button"
                        class="btn-del"
                        @click="removeDetailRow(idx)"
                      >
                        <IconTrash :size="14" />
                      </button>
                    </td>
                  </tr>
                  <tr v-if="d.breakdown && d.buka" class="item-row">
                    <td></td>
                    <td colspan="10">
                      <table class="item-tbl">
                        <thead>
                          <tr>
                            <th
                              style="width: 28px"
                              class="text-center"
                              @click.stop="toggleSemuaItem(d)"
                            >
                              <input
                                v-if="d.rekapBatas == null"
                                type="checkbox"
                                :checked="semuaTercentang(d)"
                                :disabled="!itemBisa(d).length"
                                style="pointer-events: none"
                              />
                            </th>
                            <th style="width: 90px">Kode</th>
                            <th>Nama Bahan</th>
                            <th style="width: 50px">Sat</th>
                            <th style="width: 75px" class="text-right">
                              Jml PO
                            </th>
                            <th style="width: 75px" class="text-right">Sisa</th>
                            <th style="width: 85px" class="text-right">
                              Jml Bayar
                            </th>
                            <th style="width: 100px" class="text-right">
                              Harga
                            </th>
                            <th style="width: 55px" class="text-right">
                              Disc %
                            </th>
                            <th style="width: 110px" class="text-right">
                              Nilai
                            </th>
                            <th style="width: 220px">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr
                            v-for="i in d.items"
                            :key="i.nourut"
                            :class="{ 'item-lunas': itemLunas(i) }"
                            @click="toggleItem(d, i)"
                          >
                            <td class="text-center">
                              <input
                                type="checkbox"
                                :checked="i.checked"
                                :disabled="itemLunas(i)"
                                style="pointer-events: none"
                              />
                            </td>
                            <td>{{ i.kode }}</td>
                            <td>{{ i.nama }}</td>
                            <td>{{ i.satuan }}</td>
                            <td class="tr">{{ numFmt(i.jumlah) }}</td>
                            <td class="tr">{{ numFmt(i.jumlahSisa) }}</td>
                            <td class="td-inp">
                              <input
                                :value="numFmt(i.jumlahBayar)"
                                type="text"
                                inputmode="decimal"
                                class="cell tr"
                                :disabled="!i.checked"
                                @click.stop
                                @focus="onItemJmlFocus(i, $event)"
                                @input="onItemJmlInput(i, $event)"
                                @blur="onItemJmlBlur(d, i, $event)"
                              />
                            </td>
                            <td class="tr">{{ numFmt(i.harga) }}</td>
                            <td class="tr">{{ numFmt(i.disc) }}</td>
                            <td class="tr">{{ numFmt(i.nilai) }}</td>
                            <td>{{ statusItem(i) }}</td>
                          </tr>
                        </tbody>
                        <tfoot>
                          <tr>
                            <td colspan="11" class="item-ket">
                              Terpilih {{ itemDipilih(d).length }} dari
                              {{ itemBisa(d).length }} bahan yang tersedia.
                              Jumlah bayar bisa dikurangi dari sisa; sisanya
                              bisa divoucherkan lagi. Nilai sudah termasuk
                              diskon dan PPN PO.
                              <span v-if="d.rekapBatas != null">
                                Batas rekap: {{ numFmt(d.rekapBatas) }}.
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </td>
                  </tr>
                </template>
                <tr v-if="!detail.length">
                  <td
                    colspan="11"
                    class="text-center text-grey py-4 font-italic"
                  >
                    Belum ada detail. Klik Tambah.
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="detail.length">
                <tr>
                  <td colspan="5" class="foot-lbl">Subtotal</td>
                  <td class="foot-val tr">
                    {{ numFmt(detail.reduce((s, d) => s + (d.nilai || 0), 0)) }}
                  </td>
                  <td colspan="2"></td>
                  <td class="foot-val tr">
                    {{
                      numFmt(detail.reduce((s, d) => s + (d.potongan || 0), 0))
                    }}
                  </td>
                  <td class="foot-val tr">{{ numFmt(xtotalDetail) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- Biaya Tambahan -->
        <div class="vp-detail-section vp-detail-section--compact">
          <div class="vp-sec-header">
            <span class="vp-sec-title">Biaya Tambahan</span>
            <button
              type="button"
              class="btn-add"
              style="background: #00695c"
              @click="addBahanRow"
            >
              <IconPlus :size="14" class="mr-1" /> Tambah
            </button>
          </div>
          <div class="vp-table-wrap">
            <table class="vp-table">
              <thead>
                <tr>
                  <th style="width: 30px" class="text-center">No</th>
                  <th style="min-width: 200px">Nama</th>
                  <th style="width: 90px">Satuan</th>
                  <th style="width: 90px" class="text-right">Jumlah</th>
                  <th style="width: 100px" class="text-right">Harga</th>
                  <th style="width: 110px" class="text-right">Nilai</th>
                  <th style="width: 60px" class="text-center">Tambah</th>
                  <th style="width: 30px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(b, idx) in bahanTambahan" :key="idx">
                  <td class="td-ctr">{{ idx + 1 }}</td>
                  <td class="td-inp">
                    <input
                      v-model="b.nama"
                      class="cell"
                      placeholder="Nama biaya (materai, selisih ecer...)"
                    />
                  </td>
                  <td class="td-inp">
                    <input
                      v-model="b.satuan"
                      class="cell"
                      placeholder="pcs/kg..."
                    />
                  </td>
                  <td class="td-inp">
                    <input
                      :value="numFmt(b.jumlah)"
                      type="text"
                      inputmode="numeric"
                      class="cell tr"
                      @focus="onBahanJumlahFocus(b, $event)"
                      @input="onBahanJumlahInput(b, $event)"
                      @blur="onBahanJumlahBlur(b, $event)"
                    />
                  </td>
                  <td class="td-inp">
                    <input
                      :value="numFmt(b.harga)"
                      type="text"
                      inputmode="numeric"
                      class="cell tr"
                      @focus="onBahanHargaFocus(b, $event)"
                      @input="onBahanHargaInput(b, $event)"
                      @blur="onBahanHargaBlur(b, $event)"
                    />
                  </td>
                  <td
                    class="td-inp cell-total tr"
                    :class="{ 'cell-plus': b.tambah }"
                  >
                    {{ b.tambah ? "+" : "" }}{{ numFmt(b.nilai) }}
                  </td>
                  <td class="td-ctr">
                    <input
                      type="checkbox"
                      v-model="b.tambah"
                      class="tambah-check"
                      title="Centang bila biaya ini menambah tagihan; kosongkan bila mengurangi"
                    />
                  </td>
                  <td class="td-ctr">
                    <button
                      type="button"
                      class="btn-del"
                      @click="removeBahanRow(idx)"
                    >
                      <IconTrash :size="14" />
                    </button>
                  </td>
                </tr>
                <tr v-if="!bahanTambahan.length">
                  <td
                    colspan="8"
                    class="text-center text-grey py-4 font-italic"
                  >
                    Belum ada biaya tambahan.
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="bahanTambahan.length">
                <tr>
                  <td colspan="5" class="foot-lbl">
                    Total Biaya Tambahan (net pengurang)
                  </td>
                  <td class="foot-val tr">{{ numFmt(xpotonganBahan) }}</td>
                  <td colspan="2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- Potongan (akun UM PAJAK / HUTANG PAJAK, tanpa jurnal otomatis) -->
        <div class="vp-detail-section vp-detail-section--compact">
          <div class="vp-sec-header">
            <span class="vp-sec-title">Potongan</span>
            <button
              type="button"
              class="btn-add"
              style="background: #6a1b9a"
              @click="addPotonganRow"
            >
              <IconPlus :size="14" class="mr-1" /> Tambah
            </button>
          </div>
          <div class="vp-table-wrap">
            <table class="vp-table">
              <thead>
                <tr>
                  <th style="width: 30px" class="text-center">No</th>
                  <th style="min-width: 220px">Account</th>
                  <th style="min-width: 160px">Keterangan</th>
                  <th style="width: 80px" class="text-right">%</th>
                  <th style="width: 120px" class="text-right">Nilai</th>
                  <th style="width: 30px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(p, idx) in potongan" :key="idx">
                  <td class="td-ctr">{{ idx + 1 }}</td>
                  <td class="td-inp">
                    <input
                      :value="p.rekKode ? `${p.rekKode} - ${p.rekNama}` : ''"
                      class="cell"
                      readonly
                      placeholder="Pilih account..."
                      style="cursor: pointer"
                      @click="openAkunModal(idx)"
                    />
                  </td>
                  <td class="td-inp">
                    <input
                      v-model="p.keterangan"
                      class="cell"
                      maxlength="100"
                      placeholder="PPh 23 / PPN ..."
                    />
                  </td>
                  <td class="td-inp">
                    <input
                      :value="numFmt(p.persen)"
                      type="text"
                      inputmode="decimal"
                      class="cell tr"
                      title="Isi untuk menghitung dari total nota; kosongkan (0) untuk nominal manual"
                      @focus="onPotFocus(p, 'persen', $event)"
                      @input="onPotInput(p, 'persen', $event)"
                      @blur="onPotBlur(p, 'persen', $event)"
                    />
                  </td>
                  <td class="td-inp">
                    <input
                      v-if="p.persen > 0"
                      :value="numFmt(nilaiPotongan(p))"
                      class="cell tr"
                      readonly
                    />
                    <input
                      v-else
                      :value="numFmt(p.nilai)"
                      type="text"
                      inputmode="numeric"
                      class="cell tr"
                      @focus="onPotFocus(p, 'nilai', $event)"
                      @input="onPotInput(p, 'nilai', $event)"
                      @blur="onPotBlur(p, 'nilai', $event)"
                    />
                  </td>
                  <td class="td-ctr">
                    <button
                      type="button"
                      class="btn-del"
                      @click="removePotonganRow(idx)"
                    >
                      <IconTrash :size="14" />
                    </button>
                  </td>
                </tr>
                <tr v-if="!potongan.length">
                  <td
                    colspan="6"
                    class="text-center text-grey py-4 font-italic"
                  >
                    Belum ada potongan.
                  </td>
                </tr>
              </tbody>
              <tfoot v-if="potongan.length">
                <tr>
                  <td colspan="4" class="foot-lbl">Total Potongan</td>
                  <td class="foot-val tr">{{ numFmt(xpotongan) }}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- Summary bar -->
        <div class="summary-bar">
          <div class="sbar-item">
            <span class="sbar-lbl">Total</span>
            <span class="sbar-val">{{ numFmt(displayTotal) }}</span>
          </div>
          <div class="sbar-div"></div>
          <div class="sbar-item">
            <label class="sbar-lbl">Discount</label>
            <input
              :value="numFmt(form.disc)"
              type="text"
              inputmode="numeric"
              class="sbar-disc-inp"
              @focus="onDiscFocus"
              @input="onDiscInput"
              @blur="onDiscBlur"
            />
          </div>
          <div class="sbar-div"></div>
          <div class="sbar-item">
            <span class="sbar-lbl">Potongan</span>
            <span class="sbar-val">{{ numFmt(xpotongan) }}</span>
          </div>
          <div class="sbar-div"></div>
          <div class="sbar-item sbar-grand">
            <span class="sbar-lbl-grand">Grand Total</span>
            <span class="sbar-val-grand">{{ numFmt(grandTotal) }}</span>
          </div>
        </div>
      </div>
    </div>
  </BaseForm>

  <SupplierSearchModal v-model="showSupplierModal" @selected="selectSupplier" />
  <AccountSearchModal
    v-model="showAkunModal"
    filter-mode="pajak"
    @selected="onAkunSelected"
  />

  <!-- Modal Nota Search -->
  <v-dialog v-model="showNotaModal" max-width="700px" scrollable>
    <v-card class="rounded-lg">
      <v-card-title
        class="pa-3 text-subtitle-1 text-white"
        :style="{ background: notaTypeConfig.color }"
      >
        {{ notaTypeConfig.title }}
      </v-card-title>
      <v-card-text class="pa-3">
        <div class="d-flex" style="gap: 8px; margin-bottom: 10px">
          <input
            v-model="notaSearch"
            class="f-inp"
            style="flex: 1"
            placeholder="Cari nomor atau supplier..."
            autofocus
            @keydown.enter="doSearchNota"
          />
          <v-btn
            size="small"
            :style="{ background: notaTypeConfig.color }"
            style="color: white"
            :loading="notaLoading"
            @click="doSearchNota"
            >Cari</v-btn
          >
        </div>
        <div style="max-height: 380px; overflow-y: auto">
          <div v-if="notaLoading" class="text-center py-4 text-grey">
            Memuat...
          </div>
          <table v-else class="mini-table">
            <thead>
              <tr>
                <th style="width: 32px" class="text-center">
                  <input
                    type="checkbox"
                    :checked="allNotaSelected"
                    :disabled="!selectableNotas.length"
                    @change="toggleAllNota"
                  />
                </th>
                <th style="width: 140px">Nomor</th>
                <th style="width: 100px">Tanggal</th>
                <th v-if="notaModalType === 'BPG'" style="width: 90px">
                  Jenis
                </th>
                <th v-if="!['POE', 'BPE', 'POJ'].includes(notaModalType)">
                  Keterangan
                </th>
                <th v-if="['POE', 'BPE', 'POJ'].includes(notaModalType)">
                  SPK
                </th>
                <th v-if="['POE', 'POJ'].includes(notaModalType)">Nama SPK</th>
                <th>
                  {{ notaModalType === "RES" ? "Ekspedisi" : "Supplier" }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="n in notaOptions"
                :key="n.Nomor"
                class="mini-row"
                :class="{
                  'mini-row--selected': isNotaSelected(n),
                  'mini-row--used': isNotaUsed(n),
                }"
                @click="toggleNota(n)"
              >
                <td class="text-center">
                  <input
                    type="checkbox"
                    :checked="isNotaSelected(n)"
                    :disabled="isNotaUsed(n)"
                    @click.stop
                    @change="toggleNota(n)"
                  />
                </td>
                <td>{{ n.Nomor }}</td>
                <td>{{ n.Tanggal }}</td>
                <td v-if="notaModalType === 'BPG'">{{ n.Jenis }}</td>
                <td v-if="!['POE', 'BPE', 'POJ'].includes(notaModalType)">
                  {{ n.Keterangan }}
                </td>
                <td v-if="['POE', 'BPE', 'POJ'].includes(notaModalType)">
                  {{ n.Spk }}
                </td>
                <td v-if="['POE', 'POJ'].includes(notaModalType)">
                  {{ n.NamaSpk }}
                </td>
                <td>{{ n.Supplier }}</td>
              </tr>
              <tr v-if="!notaOptions.length">
                <td colspan="6" class="text-center text-grey py-3">
                  Tidak ada data
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <span class="text-caption text-grey-darken-1">
          {{ selectedNotas.length }} nota dipilih
        </span>
        <v-spacer />
        <v-btn
          variant="text"
          color="grey-darken-1"
          @click="showNotaModal = false"
        >
          Batal
        </v-btn>
        <v-btn
          variant="flat"
          :style="{ background: notaTypeConfig.color, color: 'white' }"
          :disabled="!selectedNotas.length"
          @click="confirmNotaSelection"
        >
          Pilih ({{ selectedNotas.length }})
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Modal Panggil Rekap -->
  <v-dialog v-model="showRekapModal" max-width="1000px" scrollable>
    <v-card class="rounded-lg">
      <v-card-title class="pa-3 text-subtitle-1 text-white bg-primary">
        Panggil Rekap Pembayaran, {{ form.supNama }}
      </v-card-title>
      <v-card-text class="pa-3">
        <div style="max-height: 260px; overflow-y: auto">
          <div v-if="rekapLoading" class="text-center py-4 text-grey">
            Memuat...
          </div>
          <table v-else class="mini-table">
            <thead>
              <tr>
                <th style="width: 32px"></th>
                <th style="width: 170px">Faktur Pajak</th>
                <th style="width: 170px">Invoice</th>
                <th style="width: 90px" class="text-center">Jml Nota</th>
                <th style="width: 150px" class="text-right">Total</th>
                <th>Rekap</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="u in rekapUnits"
                :key="u.key"
                class="mini-row"
                :class="{ 'mini-row--selected': rekapTerpilih === u.key }"
                @click="rekapTerpilih = u.key"
              >
                <td class="text-center">
                  <input
                    type="radio"
                    :checked="rekapTerpilih === u.key"
                    @click.stop
                    @change="rekapTerpilih = u.key"
                  />
                </td>
                <td>{{ u.fakturPajak || "(tanpa faktur)" }}</td>
                <td>{{ u.invoice || "-" }}</td>
                <td class="text-center">{{ u.baris.length }}</td>
                <td class="text-right">{{ numFmt(u.total) }}</td>
                <td>
                  {{
                    [...new Set(u.baris.map((b) => b.rekapNomor))].join(", ")
                  }}
                </td>
              </tr>
              <tr v-if="!rekapUnits.length">
                <td colspan="6" class="text-center text-grey py-3">
                  Tidak ada rekap yang belum dipakai untuk supplier ini
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="unitTerpilih" style="margin-top: 10px">
          <div class="text-caption text-grey-darken-1 mb-1">
            Isi yang akan dipanggil:
          </div>
          <table class="mini-table">
            <thead>
              <tr>
                <th style="width: 60px">Tipe</th>
                <th>Nomor Nota</th>
                <th style="width: 110px">Bulan Tagihan</th>
                <th style="width: 110px">Tgl Rencana</th>
                <th style="width: 140px" class="text-right">Nominal Rencana</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="b in unitTerpilih.baris"
                :key="`${b.rekapNomor}-${b.noUrut}`"
              >
                <td>{{ b.tipe }}</td>
                <td>{{ b.nota }}</td>
                <td>{{ b.bulanTagihan }}</td>
                <td>{{ b.tglRencana || "-" }}</td>
                <td class="text-right">{{ numFmt(b.nominal) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn
          variant="text"
          color="grey-darken-1"
          @click="showRekapModal = false"
          >Batal</v-btn
        >
        <v-btn
          variant="flat"
          color="primary"
          :disabled="!unitTerpilih"
          @click="pakaiRekap"
          >Pakai</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Dialog Cetak -->
  <v-dialog v-model="showPrintDialog" max-width="420px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconFileInvoice :size="18" class="mr-2" />
        <span class="text-subtitle-1 font-weight-bold">Voucher Tersimpan</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-3 text-grey-darken-3">
          Nomor <b class="text-primary">{{ savedNomor }}</b> berhasil disimpan.
          Cetak sekarang?
        </div>
        <v-btn color="primary" variant="flat" block @click="pilihCetak"
          >Cetak</v-btn
        >
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-btn variant="text" color="grey-darken-1" @click="skipCetak"
          >Tutup (Tidak Cetak)</v-btn
        >
        <v-spacer />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.vp-layout {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  height: 100%;
  padding: 8px;
  box-sizing: border-box;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 12px;
}
.vp-left {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.vp-right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
}
.pin5-banner {
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 11px;
  font-weight: 700;
  color: white;
  text-align: center;
}
.vp-section {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 10px;
}
.vp-sec-title {
  font-size: 11px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.vp-sec-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.f-field {
  margin-bottom: 8px;
}
.f-field-2col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 8px;
}
.f-field-2col .f-field {
  margin-bottom: 0;
}
.f-lbl {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #424242;
  margin-bottom: 3px;
}
.req {
  color: #e53935;
}
.f-inp {
  width: 100%;
  height: 30px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
  background: white;
  box-sizing: border-box;
}
.f-inp:focus {
  border-color: #1565c0;
}
.f-inp.f_ro,
.f-inp:read-only {
  background: #f5f5f5;
  color: #616161;
}
.ppn-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ppn-check-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #4b5563;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}
.ppn-check {
  accent-color: #1565c0;
  cursor: pointer;
}
.igrp {
  display: flex;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  overflow: hidden;
  height: 30px;
  background: white;
}
.f-inp-in {
  border: none;
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.f-inp-in + .f-inp-in {
  border-left: 1px solid #e0e0e0;
}
.f-inp-in.f-ro {
  background: #f5f5f5;
  color: #616161;
}
.blkp {
  width: 30px;
  min-width: 30px;
  flex-shrink: 0;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #bdbdbd;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.blkp:hover {
  background: #bbdefb;
}
.btn-add {
  background: #1565c0;
  color: white;
  border: none;
  border-radius: 3px;
  padding: 5px 12px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
}
.btn-add:hover {
  opacity: 0.9;
}
.vp-detail-section {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.vp-table-wrap {
  flex: 1;
  overflow: auto;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  min-height: 0;
  max-height: calc(100vh - 360px);
}
.vp-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
}
.vp-table thead th {
  background: #1565c0;
  color: white;
  font-weight: 600;
  padding: 5px;
  position: sticky;
  top: 0;
  font-size: 11px;
  border: 1px solid #0d47a1;
  white-space: nowrap;
}
.vp-table td {
  border: 1px solid #eeeeee;
}
.vp-table tr:nth-of-type(even) td {
  background: #fafafa;
}
.td-ctr {
  text-align: center;
  padding: 3px 5px;
}
.td-inp {
  padding: 0;
}
.cell {
  width: 100%;
  height: 26px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 11px;
  padding: 0 5px;
  font-family: inherit;
  color: #212121;
}
.cell:focus {
  background: #e3f2fd;
}
.cell.tr {
  text-align: right;
}
.cell-igrp {
  display: flex;
  align-items: center;
  height: 26px;
  gap: 1px;
}
.cell-val-ro {
  display: block;
  padding: 0 5px;
  font-size: 11px;
  color: #616161;
  line-height: 26px;
}
.cell-total {
  font-weight: 700;
  color: #0d47a1;
}
.cell-search {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  background: #e3f2fd;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
}
.cell-search:hover {
  background: #bbdefb;
}
.type-select {
  height: 22px;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  padding: 0 18px 0 4px;
  font-size: 10px;
  font-weight: 600;
  outline: none;
  background: white;
  color: #374151;
  cursor: pointer;
  flex-shrink: 0;
  min-width: 80px;
}
.type-select:focus {
  border-color: #1565c0;
}
.type-badge {
  border-radius: 3px;
  padding: 1px 5px;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}
.type-bpb {
  background: #e3f2fd;
  color: #1565c0;
}
.type-bpj {
  background: #e8f5e9;
  color: #2e7d32;
}
.type-ret {
  background: #fff3e0;
  color: #e65100;
}
.type-poe {
  background: #f3e5f5;
  color: #6a1b9a;
}
.type-pjg {
  background: #efebe9;
  color: #4e342e;
}
.type-mmt {
  background: #e0f2f1;
  color: #00695c;
}
.type-bpe {
  background: #e1f5fe;
  color: #0277bd;
}
.type-bpg {
  background: #f3e5f5;
  color: #6a1b9a;
}
.type-pol {
  background: #fff3e0;
  color: #ef6c00;
}
.type-pob {
  background: #fce4ec;
  color: #ad1457;
}
.type-pon {
  background: #e0f7fa;
  color: #00838f;
}
.type-res {
  background: #eceff1;
  color: #546e7a;
}
.btn-del {
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  padding: 2px;
}
.btn-del:hover {
  background: #ffebee;
  border-radius: 3px;
}
.foot-lbl {
  text-align: right;
  font-weight: 700;
  padding: 5px 8px;
  background: #f5f5f5;
  font-size: 11px;
}
.foot-val {
  font-weight: 700;
  padding: 5px 8px;
  background: #e3f2fd;
  color: #1565c0;
  font-size: 11px;
}
.summary-bar {
  background: #1565c0;
  border-radius: 6px;
  padding: 8px 16px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}
.sbar-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sbar-grand {
  margin-left: auto;
}
.sbar-lbl {
  font-size: 11px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.8);
  white-space: nowrap;
}
.sbar-val {
  font-size: 12px;
  font-weight: 700;
  color: white;
}
.sbar-lbl-grand {
  font-size: 12px;
  font-weight: 700;
  color: white;
  white-space: nowrap;
}
.sbar-val-grand {
  font-size: 15px;
  font-weight: 700;
  color: #90caf9;
}
.sbar-div {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.2);
  flex-shrink: 0;
}
.sbar-disc-inp {
  width: 110px;
  height: 24px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 700;
  text-align: right;
  outline: none;
  background: rgba(255, 255, 255, 0.1);
  color: white;
}
.sbar-disc-inp:focus {
  border-color: #90caf9;
}
.mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.mini-table th {
  background: #f5f5f5;
  padding: 6px 8px;
  text-align: left;
  border-bottom: 2px solid #e0e0e0;
  font-size: 11px;
  font-weight: 700;
  position: sticky;
  top: 0;
}
.mini-table td {
  padding: 5px 8px;
  border-bottom: 1px solid #f0f0f0;
}
.mini-row {
  cursor: pointer;
}
.mini-row:hover td {
  background: #e3f2fd;
}
.mini-row--selected td {
  background: #e3f2fd;
}
.mini-row--used {
  cursor: not-allowed;
  opacity: 0.45;
}
.mini-row--used:hover td {
  background: transparent;
}
.mini-table input[type="checkbox"] {
  accent-color: #1565c0;
  cursor: pointer;
}
.cell-plus {
  color: #2e7d32;
}
.tambah-check {
  accent-color: #2e7d32;
  cursor: pointer;
}
.btn-exp {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px;
  color: #455a64;
}
.item-row > td {
  background: #fafcff;
  padding: 4px 6px;
}
.item-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.item-tbl th {
  background: #eceff1;
  color: #37474f;
  font-size: 10px;
  font-weight: 600;
  padding: 3px 5px;
  border: 1px solid #cfd8dc;
  white-space: nowrap;
}
.item-tbl td {
  border: 1px solid #eeeeee;
  padding: 2px 5px;
  cursor: pointer;
}
.item-tbl .tr {
  text-align: right;
}
.item-tbl .td-inp {
  padding: 0;
}
.item-tbl .cell:disabled {
  color: #9e9e9e;
  cursor: default;
}
.item-lunas td {
  opacity: 0.5;
  cursor: not-allowed;
}
.item-ket {
  font-size: 10px;
  color: #546e7a;
  border: none;
  cursor: default;
}
.item-tbl input[type="checkbox"] {
  accent-color: #1565c0;
  cursor: pointer;
}
.btn-add:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.td-ket {
  font-size: 11px;
  white-space: nowrap;
}
.btn-mode {
  margin-left: 6px;
  padding: 1px 6px;
  font-size: 11px;
  border: 1px solid #1565c0;
  border-radius: 3px;
  background: #fff;
  color: #1565c0;
  cursor: pointer;
}
.btn-mode:hover {
  background: #e3f2fd;
}
</style>
