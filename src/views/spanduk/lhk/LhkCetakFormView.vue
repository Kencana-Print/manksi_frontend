<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import SpkSearchModal from "@/components/lookups/SpkSearchModal.vue";
import { useForm } from "@/composables/useForm";
import { useAuthStore } from "@/stores/authStore";
import { IconPrinter, IconSearch } from "@tabler/icons-vue";
import * as lhkForm from "@/services/spanduk/lhk/lhkCetakFormService";
import type {
  KainOption,
  LhkCetakPayload,
  PabrikOption,
  SaveResponse,
  SjHasilMaklonBaru,
} from "@/services/spanduk/lhk/lhkCetakFormService";
import MaklonSearchModal from "@/components/lookups/MaklonSearchModal.vue";
import BarangGarmenSearchModal from "@/components/lookups/BarangGarmenSearchModal.vue";

const route = useRoute();
const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();

const isEditMode = computed(() => !!route.params.nomor);

const BAGIAN_SUPERADMIN = ["EDP", "DIREKSI", "AUDIT"];
const isSuperadmin = computed(() =>
  BAGIAN_SUPERADMIN.includes(
    (authStore.user?.bagian ?? "").trim().toUpperCase(),
  ),
);

const formatDateLocal = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const hariIni = () => formatDateLocal(new Date());

// ── Model data ──
interface FormRow {
  spk: string;
  nama: string;
  jumlahOrder: number;
  panjang: number;
  lebar: number;
  lajur: number;
  qtyCetak: number;
  jmlPlangkan: number;
  plgOtomatis: boolean; // dari HP: read-only, server yang menghitung
  plgInfo: string;
}

interface MaklonHasilRow {
  id: number | null;
  kode: string;
  nama: string;
  qty: number;
  bs: number;
  nomorSj: string | null;
  diterima: boolean;
}

interface MaklonRow {
  nomor: string;
  kodePolos: string;
  satuan: string;
  qtyMasuk: number;
  ket: string;
  rencana: number;
  hasilLain: number; // hasil dari LHK lain (DTF/Cetak) untuk Maklon ini
  hasil: MaklonHasilRow[];
}

interface KaryawanRow {
  nik: string;
  nama: string;
  jamMasuk: string;
  jamPulang: string;
  jamKerja: string;
  jamLembur: string;
  absensi: number; // legacy (LHK lama)
  lembur: number; // legacy (LHK lama)
}

interface KainRow {
  spk: string;
  kode: string;
  nama: string;
  lebar: string;
  qtyMeter: number;
}

interface FormState {
  header: {
    nomor: string;
    tanggal: string;
    kodePabrik: string;
    namaPabrik: string;
    sesi: string;
    karBorongan: number;
    karHarian: number;
    apvStatus: string;
    apvUser: string;
    apvTgl: string;
    apvAlasan: string;
  };
  items: FormRow[];
  karyawan: KaryawanRow[];
  kain: KainRow[];
  maklon: MaklonRow[];
}

const num = (v: unknown) => Number(v) || 0;
const normSpk = (s: string) => s.trim().toUpperCase();

const barisKosong = (): FormRow => ({
  spk: "",
  nama: "",
  jumlahOrder: 0,
  panjang: 0,
  lebar: 0,
  lajur: 1,
  qtyCetak: 0,
  jmlPlangkan: 0,
  plgOtomatis: false,
  plgInfo: "",
});

const barisKainKosong = (spk = ""): KainRow => ({
  spk,
  kode: "",
  nama: "",
  lebar: "",
  qtyMeter: 0,
});

const defaultData = (): FormState => ({
  header: {
    nomor: "",
    tanggal: hariIni(),
    kodePabrik: "",
    namaPabrik: "",
    sesi: "",
    karBorongan: 0,
    karHarian: 0,
    apvStatus: "",
    apvUser: "",
    apvTgl: "",
    apvAlasan: "",
  },
  items: [barisKosong()],
  karyawan: [],
  kain: [barisKainKosong()],
  maklon: [],
});

// ── State UI ──
const showSpkModal = ref(false);
const activeIdx = ref(-1);
const showSelesai = ref(false);
const nomorTerakhir = ref("");
const menungguApproval = ref(false);
const pabrikOpts = ref<PabrikOption[]>([]);
const kainOpts = ref<KainOption[]>([]);
const isLoadingKaryawan = ref(false);
const showMaklonModal = ref(false);
const showHasilModal = ref(false);
const hasilTarget = ref<{ mi: number; hi: number | null }>({ mi: 0, hi: null });
const sjBaru = ref<SjHasilMaklonBaru[]>([]);

const bangunPayload = (data: FormState): LhkCetakPayload => ({
  Tanggal: data.header.tanggal,
  Kode_Pabrik: data.header.kodePabrik,
  Sesi: data.header.sesi,
  Kar_Borongan: num(data.header.karBorongan),
  Kar_Harian: num(data.header.karHarian),
  // Delphi: baris tanpa nomor SPK tidak disimpan
  Detail: data.items
    .filter((r) => r.spk.trim() !== "")
    .map((r) => ({
      Nomor_SPK: r.spk.trim(),
      Qty_Cetak: num(r.qtyCetak),
      Jml_Plangkan: num(r.jmlPlangkan),
    })),
  // Jam kerja dan lembur dihitung server; client hanya mengirim NIK
  Karyawan: data.karyawan.map((k) => ({ Nik: k.nik })),
  // Baris kain tanpa bahan tidak dikirim
  Kain: data.kain
    .filter((r) => r.kode !== "")
    .map((r) => ({
      Nomor_SPK: r.spk.trim(),
      Kode_Bahan: r.kode,
      Qty_Meter: num(r.qtyMeter),
    })),
  Maklon: data.maklon.map((m) => ({
    Nomor_Maklon: m.nomor,
    Kode_Polos: m.kodePolos,
    Qty_Masuk: num(m.qtyMasuk),
    Satuan: m.satuan,
    Keterangan: m.ket.trim(),
    Hasil: m.hasil
      .filter((h) => h.kode !== "")
      .map((h) => ({
        Id: h.id,
        Kode_Hasil: h.kode,
        Qty_Hasil: num(h.qty),
        Bs_Afval: num(h.bs),
      })),
  })),
});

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
  menuId: "4",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await lhkForm.getById(String(route.params.nomor));
    const items: FormRow[] = d.Detail.map((r) => ({
      spk: r.Nomor_SPK,
      nama: r.Nama_SPK ?? "",
      jumlahOrder: num(r.Jumlah_Order),
      panjang: num(r.Panjang),
      lebar: num(r.Lebar),
      lajur: num(r.Lajur) || 1,
      qtyCetak: num(r.Qty_Cetak),
      jmlPlangkan: num(r.Jml_Plangkan),
      plgOtomatis: r.Plangkan_Otomatis === true,
      plgInfo: "",
    }));
    // Kain lama tanpa SPK: kalau LHK hanya punya satu SPK, otomatis dinempelkan
    const spkTunggal = d.Detail.length === 1 ? d.Detail[0].Nomor_SPK : "";
    const kain: KainRow[] = d.Kain.map((k) => ({
      spk: k.Nomor_SPK || spkTunggal,
      kode: k.Kode_Bahan,
      nama: k.Nama_Bahan ?? "",
      lebar: k.Lebar ?? "",
      qtyMeter: num(k.Qty_Meter),
    }));
    const maklon: MaklonRow[] = (d.Maklon ?? []).map((m) => ({
      nomor: m.Nomor_Maklon,
      kodePolos: m.Kode_Polos,
      satuan: m.Satuan ?? "",
      qtyMasuk: num(m.Qty_Masuk),
      ket: m.Keterangan ?? "",
      rencana: 0,
      hasilLain: 0,
      hasil: m.Hasil.map((h) => ({
        id: h.Id,
        kode: h.Kode_Hasil,
        nama: h.Nama_Hasil ?? "",
        qty: num(h.Qty_Hasil),
        bs: num(h.Bs_Afval),
        nomorSj: h.Nomor_Sj,
        diterima: h.Diterima,
      })),
    }));
    // Rencana dan hasil LHK lain diambil dari autofill (LHK ini dikecualikan)
    await Promise.all(
      maklon.map(async (m) => {
        try {
          const a = await lhkForm.getMaklonAutofill(
            m.nomor,
            d.Kode_Pabrik ?? "",
            d.Nomor,
          );
          m.rencana = num(a.rencana);
          m.hasilLain = num(a.sudahHasil);
        } catch {
          // progres tidak tampil, data LHK tetap termuat
        }
      }),
    );
    return {
      header: {
        nomor: d.Nomor,
        tanggal: d.Tanggal,
        kodePabrik: d.Kode_Pabrik ?? "",
        namaPabrik: d.Nama_Pabrik ?? "",
        sesi: d.Sesi ?? "",
        karBorongan: num(d.Kar_Borongan),
        karHarian: num(d.Kar_Harian),
        apvStatus: d.Apv_Status ?? "",
        apvUser: d.Apv_User ?? "",
        apvTgl: d.Apv_Tgl ?? "",
        apvAlasan: d.Apv_Alasan ?? "",
      },
      items: items.length > 0 ? items : [barisKosong()],
      karyawan: d.Karyawan.map((k) => ({
        nik: k.Nik,
        nama: k.Nama,
        jamMasuk: "",
        jamPulang: "",
        jamKerja: k.Jam_Kerja,
        jamLembur: k.Jam_Lembur,
        absensi: num(k.Absensi),
        lembur: num(k.Lembur),
      })),
      kain: kain.length > 0 ? kain : [barisKainKosong()],
      maklon,
    };
  },
  submitApi: async (data: FormState): Promise<SaveResponse> => {
    const payload = bangunPayload(data);
    return isEditMode.value
      ? lhkForm.update(String(route.params.nomor), payload)
      : lhkForm.create(payload);
  },
  onSuccess: (response: unknown) => {
    const res = response as SaveResponse;
    const nomor = res.data?.data?.Nomor ?? "";
    nomorTerakhir.value = nomor;
    formData.value.header.nomor = nomor;
    menungguApproval.value = res.data?.data?.Menunggu_Approval === true;
    sjBaru.value = res.data?.data?.Sj_Hasil_Maklon ?? [];
    showSelesai.value = true;
  },
  onFormReset: () => {
    isiLokasiDefault();
  },
});

// ── Lokasi (pabrik) ──
const opsiPabrik = computed<PabrikOption[]>(() => {
  const h = formData.value.header;
  const ada = pabrikOpts.value.some((p) => p.Kode === h.kodePabrik);
  return h.kodePabrik && !ada
    ? [{ Kode: h.kodePabrik, Nama: h.namaPabrik }, ...pabrikOpts.value]
    : pabrikOpts.value;
});

const namaPabrikDari = (kode: string) =>
  pabrikOpts.value.find((p) => p.Kode === kode)?.Nama ?? "";

// Lokasi default = cabang user (kode pabrik sama dengan kode cabang).
const isiLokasiDefault = () => {
  if (isEditMode.value) {
    return;
  }
  const h = formData.value.header;
  if (h.kodePabrik) {
    return;
  }
  const cabang = (authStore.user?.cabang ?? "").trim().toUpperCase();
  const p = pabrikOpts.value.find((x) => x.Kode.toUpperCase() === cabang);
  if (!p) {
    return;
  }
  h.kodePabrik = p.Kode;
  h.namaPabrik = p.Nama;
};

onMounted(async () => {
  try {
    const [pabrik, kain] = await Promise.all([
      lhkForm.getLookupPabrik(),
      lhkForm.getLookupKain(),
    ]);
    pabrikOpts.value = pabrik;
    kainOpts.value = kain;
    isiLokasiDefault();
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat data lookup."));
  }
});

// ── Karyawan ──
// Daftar diambil dari absensi fingerprint hari ini sesuai sesi. Read-only:
// jam kerja dan lembur dihitung server saat simpan.
const isLegacy = computed(
  () => isEditMode.value && formData.value.header.sesi === "",
);

let tokenKaryawan = 0;

const muatKaryawan = async () => {
  const h = formData.value.header;
  if (isEditMode.value || !h.kodePabrik || !h.sesi) {
    formData.value.karyawan = [];
    return;
  }
  const token = ++tokenKaryawan;
  isLoadingKaryawan.value = true;
  try {
    const list = await lhkForm.getLookupKaryawan(
      h.kodePabrik,
      h.sesi,
      h.tanggal,
    );
    if (token !== tokenKaryawan) {
      return; // ada permintaan yang lebih baru
    }
    formData.value.karyawan = list.map((k) => ({
      nik: k.Nik,
      nama: k.Nama,
      jamMasuk: k.Jam_Masuk,
      jamPulang: k.Jam_Pulang,
      jamKerja: k.Jam_Kerja,
      jamLembur: k.Jam_Lembur,
      absensi: 0,
      lembur: 0,
    }));
  } catch (e) {
    if (token === tokenKaryawan) {
      formData.value.karyawan = [];
      toast.error(lhkForm.pesanError(e, "Gagal memuat daftar karyawan."));
    }
  } finally {
    if (token === tokenKaryawan) {
      isLoadingKaryawan.value = false;
    }
  }
};

const onSesiChange = () => {
  void muatKaryawan();
};

const onPabrikChange = () => {
  const h = formData.value.header;
  h.namaPabrik = namaPabrikDari(h.kodePabrik);
  if (formData.value.maklon.length > 0) {
    formData.value.maklon = [];
    toast.info("Lokasi berubah, daftar Maklon dikosongkan.");
  }
  void muatKaryawan();
};

// ── Grid SPK ──
const addRow = () => {
  formData.value.items.push(barisKosong());
};

const removeRow = (idx: number) => {
  const spkDihapus = formData.value.items[idx]?.spk.trim() ?? "";
  formData.value.items.splice(idx, 1);
  if (formData.value.items.length === 0) {
    formData.value.items.push(barisKosong());
  }
  // Kain milik SPK yang dihapus ikut dibuang
  if (spkDihapus) {
    hapusKainSpk(spkDihapus);
  }
};

const openLookupSpk = (idx: number) => {
  activeIdx.value = idx;
  showSpkModal.value = true;
};

const isiBarisDariSpk = async (
  idx: number,
  nomorInput: string,
): Promise<boolean> => {
  const nomor = nomorInput.trim();
  if (idx < 0 || !nomor) {
    return false;
  }

  const dup = formData.value.items.findIndex(
    (r, i) => i !== idx && r.spk.toUpperCase() === nomor.toUpperCase(),
  );
  if (dup >= 0) {
    toast.warning(`SPK/MAP sudah ada di baris ${dup + 1}`);
    return false;
  }

  try {
    const info = await lhkForm.getInfoSpk(nomor);
    const row = formData.value.items[idx];

    // Baris diganti ke SPK/MAP lain: kain milik SPK lama ikut dibuang
    const spkLama = row.spk.trim();
    if (spkLama && normSpk(spkLama) !== normSpk(info.Nomor_SPK)) {
      hapusKainSpk(spkLama);
    }

    row.spk = info.Nomor_SPK;
    row.nama = info.Nama_SPK ?? "";
    row.jumlahOrder = num(info.Jumlah_Order);
    row.panjang = num(info.Panjang);
    row.lebar = num(info.Lebar);
    row.lajur = num(info.Lajur) || 1;
    isiKainDariSpk(info.Nomor_SPK, info.Kode_Bahan, info.Is_Spk);
    row.plgOtomatis = info.Plangkan_Otomatis === true;
    row.jmlPlangkan = row.plgOtomatis ? num(info.Plangkan) : 0;
    row.plgInfo = row.plgOtomatis
      ? `Total HP ${info.Plangkan_Total} - dipakai LHK Cetak lain ${info.Plangkan_Terpakai}`
      : "";

    return true;
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat data SPK/MAP."));
    return false;
  }
};

// Urutan Enter: SPK → J. Cetak → J. Plangkan → SPK baris berikutnya
const fieldRefs = ref<Record<string, HTMLInputElement>>({});

const simpanRef = (el: unknown, kunci: string) => {
  if (el instanceof HTMLInputElement) {
    fieldRefs.value[kunci] = el;
  }
};

const fokusKunci = async (kunci: string) => {
  await nextTick();
  const el = fieldRefs.value[kunci];
  if (el) {
    el.focus();
    el.select();
  }
};

const onEnterCetak = async (idx: number) => {
  await fokusKunci(`${idx}_plg`);
};

const onEnterPlangkan = async (idx: number) => {
  if (idx + 1 >= formData.value.items.length) {
    addRow();
  }
  await fokusKunci(`${idx + 1}_spk`);
};

const onSpkSelected = async (v: { Nomor?: string }) => {
  const idx = activeIdx.value;
  if (await isiBarisDariSpk(idx, String(v?.Nomor ?? ""))) {
    await fokusKunci(`${idx}_cetak`);
  }
};

const onEnterSpk = async (e: KeyboardEvent, idx: number) => {
  const el = e.target as HTMLInputElement;
  if (!el.value.trim()) {
    return;
  }
  if (await isiBarisDariSpk(idx, el.value)) {
    await fokusKunci(`${idx}_cetak`);
  } else {
    el.value = formData.value.items[idx].spk;
    el.select();
  }
};

const onBlurSpk = (e: FocusEvent, idx: number) => {
  (e.target as HTMLInputElement).value = formData.value.items[idx].spk;
};

// Total
const totalCetak = computed(() =>
  formData.value.items.reduce((a, r) => a + num(r.qtyCetak), 0),
);
const totalPlangkan = computed(() =>
  formData.value.items.reduce((a, r) => a + num(r.jmlPlangkan), 0),
);

// ── Pemakaian kain (per SPK/MAP) ──
// Daftar SPK/MAP yang sudah terisi di grid atas; jadi pilihan kolom SPK di grid kain
const opsiSpk = computed<string[]>(() =>
  formData.value.items.map((r) => r.spk.trim()).filter((s) => s !== ""),
);

// Kain yang tersimpan di LHK tetap tampil walau sudah dinonaktifkan di master
const opsiKain = computed<KainOption[]>(() => {
  const ekstra: KainOption[] = formData.value.kain
    .filter(
      (r) => r.kode !== "" && !kainOpts.value.some((o) => o.Kode === r.kode),
    )
    .map((r) => ({
      Kode: r.kode,
      Nama: r.nama,
      Konstruksi: null,
      Lebar: r.lebar || null,
    }));
  return [...ekstra, ...kainOpts.value];
});

const labelKain = (o: KainOption) =>
  `${o.Kode} - ${o.Nama}${o.Lebar ? ` (${o.Lebar})` : ""}`;

// Bahan yang sama boleh dipakai SPK berbeda, tapi tidak dua kali di SPK yang sama
const kainDipakaiBarisLain = (kode: string, idx: number) => {
  const spk = normSpk(formData.value.kain[idx]?.spk ?? "");
  return formData.value.kain.some(
    (r, i) => i !== idx && r.kode === kode && normSpk(r.spk) === spk,
  );
};

// Buang semua baris kain milik satu SPK (SPK dihapus/diganti di grid atas)
const hapusKainSpk = (spk: string) => {
  const sisa = formData.value.kain.filter(
    (r) => normSpk(r.spk) !== normSpk(spk),
  );
  formData.value.kain = sisa.length > 0 ? sisa : [barisKainKosong()];
};

// Kain otomatis dari bahan SPK (qty tetap diisi manual). Hanya SPK: bahannya
// divalidasi saat SO ke SPK. MAP memakai input bebas marketing, jadi kain dipilih manual.
const isiKainDariSpk = (spk: string, kode: string, isSpk: boolean) => {
  if (!isSpk) {
    return;
  }
  if (!kode) {
    toast.warning("SPK ini tidak punya kode bahan, pilih kain manual.");
    return;
  }
  const o = kainOpts.value.find((x) => x.Kode === kode);
  if (!o) {
    toast.warning(
      `Bahan ${kode} tidak ada di daftar kain aktif (kode SB, aktif). Cek master bahan atau pilih kain manual.`,
    );
    return;
  }
  const kain = formData.value.kain;
  if (kain.some((r) => r.kode === kode && normSpk(r.spk) === normSpk(spk))) {
    return;
  }
  // Pakai baris kosong yang belum bertuan atau milik SPK ini; kalau tidak ada, tambah baris
  let idx = kain.findIndex(
    (r) =>
      r.kode === "" &&
      num(r.qtyMeter) === 0 &&
      (r.spk === "" || normSpk(r.spk) === normSpk(spk)),
  );
  if (idx < 0) {
    kain.push(barisKainKosong(spk));
    idx = kain.length - 1;
  }
  kain[idx].spk = spk;
  kain[idx].kode = kode;
  kain[idx].nama = o.Nama;
  kain[idx].lebar = o.Lebar ?? "";
};

const addKain = () => {
  const daftar = opsiSpk.value;
  formData.value.kain.push(
    barisKainKosong(daftar.length === 1 ? daftar[0] : ""),
  );
};

const removeKain = (idx: number) => {
  formData.value.kain.splice(idx, 1);
  if (formData.value.kain.length === 0) {
    formData.value.kain.push(barisKainKosong());
  }
};

const onKainSpkChange = (idx: number) => {
  const row = formData.value.kain[idx];
  if (row.kode && kainDipakaiBarisLain(row.kode, idx)) {
    toast.warning(`Bahan ${row.kode} sudah ada untuk SPK/MAP ${row.spk}.`);
    row.kode = "";
    row.nama = "";
    row.lebar = "";
  }
};

const onKainChange = async (idx: number) => {
  const row = formData.value.kain[idx];
  const o = opsiKain.value.find((x) => x.Kode === row.kode);
  row.nama = o?.Nama ?? "";
  row.lebar = o?.Lebar ?? "";
  // Hanya satu SPK/MAP di LHK: SPK kain otomatis
  if (row.kode && !row.spk && opsiSpk.value.length === 1) {
    row.spk = opsiSpk.value[0];
  }
  if (row.kode) {
    await fokusKunci(`${idx}_kqty`);
  }
};

const totalKain = computed(() =>
  dibulatkan2(formData.value.kain.reduce((a, r) => a + num(r.qtyMeter), 0)),
);

// Output produksi = panjang SPK/MAP x jumlah cetak / lajur (dihitung, tidak disimpan)
const dibulatkan2 = (n: number) => Math.round(n * 100) / 100;
const outputProduksi = (r: FormRow) =>
  dibulatkan2((num(r.panjang) * num(r.qtyCetak)) / (num(r.lajur) || 1));
const akumulasiTotal = computed(() =>
  dibulatkan2(formData.value.items.reduce((a, r) => a + outputProduksi(r), 0)),
);
// Pratinjau saja; server yang memutuskan perlu approval.
// Samakan dengan TOLERANSI_KAIN di lhkCetakShared.js.
const TOLERANSI_KAIN = 0.025;
const kebutuhanKain = computed(() =>
  dibulatkan2(
    formData.value.items.reduce(
      (a, r) => a + (num(r.panjang) * num(r.qtyCetak)) / (num(r.lajur) || 1),
      0,
    ),
  ),
);
const batasKain = computed(() =>
  dibulatkan2(kebutuhanKain.value * (1 + TOLERANSI_KAIN)),
);
const kainBerlebih = computed(() => totalKain.value > batasKain.value);

const labelApproval = computed(() => {
  const h = formData.value.header;
  if (h.apvStatus === "W") {
    return "Menunggu approval SPV";
  }
  if (h.apvStatus === "Y") {
    return `Disetujui ${h.apvUser} (${h.apvTgl})`;
  }
  if (h.apvStatus === "N") {
    return `Ditolak ${h.apvUser}: ${h.apvAlasan}`;
  }
  return "";
});
const fmt2 = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const validateSave = () => {
  const h = formData.value.header;
  if (!h.tanggal) {
    toast.warning("Tanggal tidak boleh kosong.");
    return;
  }
  if (!isLegacy.value && !h.sesi) {
    toast.warning("Sesi belum dipilih.");
    return;
  }
  if (!h.kodePabrik) {
    toast.warning("Lokasi belum dipilih.");
    return;
  }
  for (const [label, v] of [
    ["Kary. Borongan", h.karBorongan],
    ["Kary. Harian", h.karHarian],
  ] as const) {
    const n = num(v);
    if (!Number.isInteger(n) || n < 0) {
      toast.warning(`${label} harus bilangan bulat tidak negatif.`);
      return;
    }
  }

  const terisi = formData.value.items
    .map((r, i) => ({ r, no: i + 1 }))
    .filter(({ r }) => r.spk.trim() !== "");
  if (terisi.length === 0 && formData.value.maklon.length === 0) {
    toast.warning("Minimal satu baris SPK/MAP atau Maklon harus diisi.");
    return;
  }

  const sudah = new Map<string, number>();
  for (const { r, no } of terisi) {
    const kunci = r.spk.trim().toUpperCase();
    const pertama = sudah.get(kunci);
    if (pertama !== undefined) {
      toast.warning(`Baris ${no}: SPK/MAP sama dengan baris ${pertama}.`);
      return;
    }
    sudah.set(kunci, no);

    const c = num(r.qtyCetak);
    if (!Number.isInteger(c) || c <= 0) {
      toast.warning(`Baris ${no}: J. Cetak harus bilangan bulat lebih dari 0.`);
      return;
    }
    const p = num(r.jmlPlangkan);
    if (!Number.isInteger(p) || p < 0) {
      toast.warning(
        `Baris ${no}: Jumlah Plangkan harus bilangan bulat tidak negatif.`,
      );
      return;
    }
  }

  const daftarSpk = new Set(terisi.map(({ r }) => normSpk(r.spk)));
  const kunciKain = new Map<string, number>();
  for (const [i, r] of formData.value.kain.entries()) {
    const no = i + 1;
    const q = num(r.qtyMeter);
    if (r.kode === "") {
      if (q > 0) {
        toast.warning(`Kain baris ${no}: bahan belum dipilih.`);
        return;
      }
      continue;
    }
    if (!r.spk.trim()) {
      toast.warning(`Kain baris ${no}: SPK/MAP belum dipilih.`);
      return;
    }
    if (!daftarSpk.has(normSpk(r.spk))) {
      toast.warning(
        `Kain baris ${no}: SPK/MAP ${r.spk} tidak ada di rincian SPK/MAP.`,
      );
      return;
    }
    const kunci = `${normSpk(r.spk)}|${r.kode}`;
    const pertama = kunciKain.get(kunci);
    if (pertama !== undefined) {
      toast.warning(
        `Kain baris ${no}: bahan ${r.kode} sama dengan baris ${pertama} untuk SPK/MAP ${r.spk}.`,
      );
      return;
    }
    kunciKain.set(kunci, no);
    if (q <= 0) {
      toast.warning(`Kain baris ${no}: qty (meter) harus lebih dari 0.`);
      return;
    }
    if (Math.abs(q * 100 - Math.round(q * 100)) > 1e-6) {
      toast.warning(`Kain baris ${no}: qty maksimal 2 desimal.`);
      return;
    }
  }
  // Wajib untuk LHK baru: tiap SPK/MAP minimal satu baris kain. LHK lama (tanpa sesi) dikecualikan.
  if (!isLegacy.value) {
    for (const { r, no } of terisi) {
      const adaKain = formData.value.kain.some(
        (k) => k.kode !== "" && normSpk(k.spk) === normSpk(r.spk),
      );
      if (!adaKain) {
        toast.warning(`Baris ${no}: SPK/MAP ${r.spk} belum punya baris kain.`);
        return;
      }
    }
  }

  for (const m of formData.value.maklon) {
    const q = num(m.qtyMasuk);
    if (q <= 0 || !desimalOk(q, 3)) {
      toast.warning(
        `Maklon ${m.nomor}: qty masuk harus lebih dari 0, maksimal 3 desimal.`,
      );
      return;
    }
    const hasil = m.hasil.filter((h) => h.kode !== "");
    if (hasil.length === 0) {
      toast.warning(`Maklon ${m.nomor}: minimal satu item hasil harus diisi.`);
      return;
    }
    for (const h of hasil) {
      const qh = num(h.qty);
      const bs = num(h.bs);
      if (qh < 0 || bs < 0 || !desimalOk(qh, 2) || !desimalOk(bs, 2)) {
        toast.warning(
          `Maklon ${m.nomor} (${h.kode}): qty hasil dan BS/afval tidak negatif, maksimal 2 desimal.`,
        );
        return;
      }
      if (qh <= 0 && bs <= 0) {
        toast.warning(
          `Maklon ${m.nomor} (${h.kode}): qty hasil atau BS/afval harus diisi.`,
        );
        return;
      }
    }
  }

  showSaveDialog.value = true;
};

// ── Maklon ──
const openLookupMaklon = () => {
  if (!formData.value.header.kodePabrik) {
    toast.warning("Pilih Lokasi terlebih dahulu.");
    return;
  }
  showMaklonModal.value = true;
};

const onMaklonSelected = async (v: { Nomor?: string }) => {
  const nomor = String(v?.Nomor ?? "").trim();
  if (!nomor) {
    return;
  }
  if (formData.value.maklon.some((m) => normSpk(m.nomor) === normSpk(nomor))) {
    toast.warning(`Maklon ${nomor} sudah ada di daftar.`);
    return;
  }
  try {
    const a = await lhkForm.getMaklonAutofill(
      nomor,
      formData.value.header.kodePabrik,
      isEditMode.value ? String(route.params.nomor) : "",
    );
    if (a.selesai) {
      toast.warning(
        `Maklon ${nomor} sudah terpenuhi sesuai rencana (${a.sudahHasil}/${a.rencana}).`,
      );
      return;
    }
    if (a.multiItem) {
      toast.warning(
        `Maklon ${nomor} punya lebih dari 1 bahan polos. Qty masuk digabung, cek manual.`,
      );
    }
    const hasil: MaklonHasilRow[] =
      a.targetJadiOptions.length > 0
        ? a.targetJadiOptions.map((o) => ({
            id: null,
            kode: o.Kode,
            nama: o.Nama ?? "",
            qty: 0,
            bs: 0,
            nomorSj: null,
            diterima: false,
          }))
        : [hasilKosong()];
    formData.value.maklon.push({
      nomor,
      kodePolos: a.kodePolos,
      satuan: a.satuan,
      qtyMasuk: num(a.qtyMasuk),
      ket: "",
      rencana: num(a.rencana),
      hasilLain: num(a.sudahHasil),
      hasil,
    });
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat data Maklon."));
  }
};

const hasilKosong = (): MaklonHasilRow => ({
  id: null,
  kode: "",
  nama: "",
  qty: 0,
  bs: 0,
  nomorSj: null,
  diterima: false,
});

const hapusMaklon = (mi: number) => {
  const m = formData.value.maklon[mi];
  if (m?.hasil.some((h) => h.nomorSj)) {
    toast.warning(
      `Maklon ${m.nomor} sudah punya SJ Hasil Maklon, tidak bisa dihapus dari LHK.`,
    );
    return;
  }
  formData.value.maklon.splice(mi, 1);
};

const bukaHasil = (mi: number, hi: number | null) => {
  hasilTarget.value = { mi, hi };
  showHasilModal.value = true;
};

const onHasilSelected = (item: { Kode?: string; Nama?: string }) => {
  const { mi, hi } = hasilTarget.value;
  const m = formData.value.maklon[mi];
  const kode = String(item?.Kode ?? "");
  if (!m || !kode) {
    return;
  }
  if (normSpk(kode) === normSpk(m.kodePolos)) {
    toast.warning("Item hasil tidak boleh sama dengan bahan polos.");
    return;
  }
  if (m.hasil.some((h, i) => i !== hi && normSpk(h.kode) === normSpk(kode))) {
    toast.warning(`Item ${kode} sudah ada di Maklon ${m.nomor}.`);
    return;
  }
  if (hi === null) {
    m.hasil.push({ ...hasilKosong(), kode, nama: item.Nama ?? "" });
  } else {
    m.hasil[hi].kode = kode;
    m.hasil[hi].nama = item.Nama ?? "";
  }
};

const hapusHasil = (mi: number, hi: number) => {
  const m = formData.value.maklon[mi];
  if (m.hasil.length > 1) {
    m.hasil.splice(hi, 1);
  } else {
    m.hasil[0] = hasilKosong();
  }
};

const progresMaklon = (m: MaklonRow) => {
  const baru = m.hasil.reduce((a, h) => a + num(h.qty) + num(h.bs), 0);
  const total = m.hasilLain + baru;
  return {
    total,
    rencana: m.rencana,
    selesai: m.rencana > 0 && total >= m.rencana,
  };
};

const desimalOk = (n: number, maks: number) => {
  const f = 10 ** maks;
  return Math.abs(n * f - Math.round(n * f)) < 1e-6;
};

const cetakSj = (nomor: string) => {
  const url = router.resolve({
    name: "SjHasilMakloonPrint",
    params: { nomor },
  }).href;
  window.open(url, "_blank");
};

// ── Setelah simpan: tutup, atau input baru ──
const resetBaru = () => {
  showSelesai.value = false;
  if (isEditMode.value) {
    router.replace({ name: "SpandukLhkCetakCreate" });
    return;
  }
  formData.value = defaultData();
  isiLokasiDefault();
};

const tutupSetelahSimpan = () => {
  showSelesai.value = false;
  goBack();
};
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah LHK Cetak' : 'Tambah LHK Cetak'"
    menu-id="4"
    :icon="IconPrinter"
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
      <div class="lhk-left">
        <div class="fr">
          <label class="lbl">Nomor</label>
          <input
            :value="formData.header.nomor"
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
            v-model="formData.header.tanggal"
            class="idate"
            style="width: 150px"
            :max="hariIni()"
            @change="muatKaryawan"
          />
        </div>

        <div class="fr">
          <label class="lbl">Sesi</label>
          <select
            v-model="formData.header.sesi"
            class="inp"
            style="width: 110px"
            :disabled="isEditMode"
            @change="onSesiChange"
          >
            <option value="" disabled>Pilih...</option>
            <option value="PAGI">Pagi</option>
            <option value="SIANG">Siang</option>
          </select>
        </div>

        <div v-if="isEditMode && labelApproval" class="fr">
          <label class="lbl">Approval</label>
          <input
            :value="labelApproval"
            readonly
            class="inp ro"
            style="flex: 1"
            :title="labelApproval"
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">Lokasi</label>
          <select
            v-model="formData.header.kodePabrik"
            class="inp"
            style="width: 90px"
            :disabled="!isSuperadmin || isEditMode"
            @change="onPabrikChange"
          >
            <option value="" disabled>Pilih...</option>
            <option v-for="p in opsiPabrik" :key="p.Kode" :value="p.Kode">
              {{ p.Kode }}
            </option>
          </select>
          <input
            :value="formData.header.namaPabrik"
            readonly
            class="inp ro ml-1"
            style="flex: 1"
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">Kary. Borongan</label>
          <input
            v-model.number="formData.header.karBorongan"
            type="number"
            min="0"
            step="1"
            class="inp tr"
            style="width: 90px"
            v-select-on-focus
          />
        </div>

        <div class="fr">
          <label class="lbl">Kary. Harian</label>
          <input
            v-model.number="formData.header.karHarian"
            type="number"
            min="0"
            step="1"
            class="inp tr"
            style="width: 90px"
            v-select-on-focus
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label
            class="lbl lbl-wrap"
            title="Jumlah Output Produksi (meter) semua baris"
          >
            Akumulasi Total (m)
          </label>
          <input
            :value="fmt2(akumulasiTotal)"
            readonly
            class="inp ro tr"
            style="width: 110px"
          />
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="lhk-right">
        <!-- Grid SPK -->
        <div class="blok" style="flex: 0 0 auto">
          <div class="tbl-header">
            <span class="tbl-title">Rincian SPK / MAP</span>
            <button type="button" class="btn-add" @click="addRow">
              + Tambah Baris
            </button>
          </div>
          <div class="tbl-wrap" style="max-height: 260px; min-height: 110px">
            <table class="gt" style="min-width: 980px">
              <thead>
                <tr>
                  <th style="width: 32px" class="tc">No</th>
                  <th style="width: 160px">Nomor SPK</th>
                  <th style="width: 220px">Nama Order</th>
                  <th style="width: 90px" class="tr">Jml Order (pcs)</th>
                  <th style="width: 70px" class="tr">Panjang (m)</th>
                  <th style="width: 70px" class="tr">Lebar (m)</th>
                  <th style="width: 90px" class="tr bg-yellow">
                    J. Cetak (pcs)
                  </th>
                  <th style="width: 95px" class="tr bg-yellow">J. Plangkan</th>
                  <th style="width: 120px" class="tr">Output Produksi (m)</th>
                  <th style="width: 32px" class="tc"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in formData.items" :key="idx">
                  <td class="tc gt-lbl">{{ idx + 1 }}</td>
                  <td class="p0">
                    <div class="cell-grp">
                      <input
                        :value="row.spk"
                        class="ci"
                        placeholder="Ketik nomor + Enter / F1 cari"
                        autocomplete="off"
                        :ref="(el) => simpanRef(el, `${idx}_spk`)"
                        @keydown.enter.prevent="onEnterSpk($event, idx)"
                        @keydown.f1.prevent="openLookupSpk(idx)"
                        @blur="onBlurSpk($event, idx)"
                      />
                      <button
                        type="button"
                        class="ci-btn"
                        title="Cari SPK/MAP"
                        @click="openLookupSpk(idx)"
                      >
                        <IconSearch :size="11" />
                      </button>
                    </div>
                  </td>
                  <td class="p0 td-wrap">
                    <div class="ci-wrap ro" :title="row.nama">
                      {{ row.nama }}
                    </div>
                  </td>
                  <td class="p0">
                    <input :value="row.jumlahOrder" class="ci tr ro" readonly />
                  </td>
                  <td class="p0">
                    <input :value="row.panjang" class="ci tr ro" readonly />
                  </td>
                  <td class="p0">
                    <input :value="row.lebar" class="ci tr ro" readonly />
                  </td>
                  <td class="p0">
                    <input
                      v-model.number="row.qtyCetak"
                      type="number"
                      min="0"
                      step="1"
                      class="ci tr bg-yellow-light"
                      :ref="(el) => simpanRef(el, `${idx}_cetak`)"
                      @keydown.enter.prevent="onEnterCetak(idx)"
                      v-select-on-focus
                    />
                  </td>
                  <td class="p0">
                    <input
                      v-model.number="row.jmlPlangkan"
                      type="number"
                      min="0"
                      step="1"
                      class="ci tr"
                      :class="row.plgOtomatis ? 'ro' : 'bg-yellow-light'"
                      :readonly="row.plgOtomatis"
                      :title="row.plgInfo"
                      :ref="(el) => simpanRef(el, `${idx}_plg`)"
                      @keydown.enter.prevent="onEnterPlangkan(idx)"
                      v-select-on-focus
                    />
                  </td>
                  <td class="p0">
                    <input
                      :value="fmt2(outputProduksi(row))"
                      class="ci tr ro"
                      readonly
                    />
                  </td>
                  <td class="tc">
                    <button
                      type="button"
                      class="btn-del"
                      @click="removeRow(idx)"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="6" class="tr fw">Total</td>
                  <td class="tr fw">{{ totalCetak }}</td>
                  <td class="tr fw">{{ totalPlangkan }}</td>
                  <td />
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- Grid Pemakaian Kain (per SPK/MAP) -->
        <div class="blok" style="flex: 0 0 auto">
          <div class="tbl-header">
            <span class="tbl-title">Pemakaian Kain per SPK / MAP</span>
            <button type="button" class="btn-add" @click="addKain">
              + Tambah Baris
            </button>
          </div>
          <div class="tbl-wrap" style="max-height: 170px; min-height: 60px">
            <table class="gt" style="min-width: 780px">
              <thead>
                <tr>
                  <th style="width: 32px" class="tc">No</th>
                  <th style="width: 160px">SPK / MAP</th>
                  <th style="width: 350px">Kain</th>
                  <th style="width: 70px" class="tr">Lebar</th>
                  <th style="width: 110px" class="tr bg-yellow">Qty (meter)</th>
                  <th style="width: 32px" class="tc"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in formData.kain" :key="idx">
                  <td class="tc gt-lbl">{{ idx + 1 }}</td>
                  <td class="p0">
                    <select
                      v-model="row.spk"
                      class="ci"
                      @change="onKainSpkChange(idx)"
                    >
                      <option value="">Pilih SPK/MAP...</option>
                      <option v-for="s in opsiSpk" :key="s" :value="s">
                        {{ s }}
                      </option>
                    </select>
                  </td>
                  <td class="p0">
                    <select
                      v-model="row.kode"
                      class="ci"
                      @change="onKainChange(idx)"
                    >
                      <option value="">Pilih kain...</option>
                      <option
                        v-for="o in opsiKain"
                        :key="o.Kode"
                        :value="o.Kode"
                        :disabled="kainDipakaiBarisLain(o.Kode, idx)"
                      >
                        {{ labelKain(o) }}
                      </option>
                    </select>
                  </td>
                  <td class="p0">
                    <input :value="row.lebar" class="ci tr ro" readonly />
                  </td>
                  <td class="p0">
                    <input
                      v-model.number="row.qtyMeter"
                      type="number"
                      min="0"
                      step="0.01"
                      class="ci tr bg-yellow-light"
                      :ref="(el) => simpanRef(el, `${idx}_kqty`)"
                      v-select-on-focus
                    />
                  </td>
                  <td class="tc">
                    <button
                      type="button"
                      class="btn-del"
                      @click="removeKain(idx)"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="4" class="tr fw">Total</td>
                  <td class="tr fw">{{ fmt2(totalKain) }}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div class="kain-info" :class="{ over: kainBerlebih }">
          Kebutuhan {{ fmt2(kebutuhanKain) }} m · Batas (+2,5%)
          {{ fmt2(batasKain) }} m
          <template v-if="kainBerlebih">
            · Melebihi batas: LHK menunggu approval SPV
          </template>
        </div>

        <!-- Maklon (tujuan lokasi LHK) -->
        <div class="blok" style="flex: 0 0 auto">
          <div class="tbl-header tbl-header-maklon">
            <span class="tbl-title">
              Maklon tujuan {{ formData.header.kodePabrik || "-" }}
            </span>
            <button type="button" class="btn-add" @click="openLookupMaklon">
              + Panggil Maklon
            </button>
          </div>
          <div class="tbl-wrap" style="max-height: 320px; min-height: 40px">
            <div v-if="formData.maklon.length === 0" class="kosong">
              Belum ada Maklon. Klik Panggil Maklon untuk memproses barang polos
              dari Maklon.
            </div>
            <div
              v-for="(m, mi) in formData.maklon"
              :key="m.nomor"
              class="mk-card"
            >
              <div class="mk-head">
                <b>{{ m.nomor }}</b>
                <span
                  >Polos: <b>{{ m.kodePolos }}</b></span
                >
                <span class="mk-lbl">Qty Masuk</span>
                <input
                  v-model.number="m.qtyMasuk"
                  type="number"
                  min="0"
                  step="0.001"
                  class="inp tr bg-yellow-light"
                  style="width: 90px"
                  v-select-on-focus
                />
                <span>{{ m.satuan }}</span>
                <input
                  v-model="m.ket"
                  class="inp"
                  style="flex: 1; min-width: 120px"
                  maxlength="200"
                  placeholder="Keterangan (opsional)"
                />
                <span
                  v-if="m.rencana"
                  class="mk-prog"
                  :class="progresMaklon(m).selesai ? 'done' : 'open'"
                >
                  Hasil {{ fmt2(progresMaklon(m).total) }} /
                  {{ fmt2(progresMaklon(m).rencana) }}
                </span>
                <button type="button" class="btn-del" @click="hapusMaklon(mi)">
                  ✕
                </button>
              </div>
              <table class="gt" style="min-width: 640px">
                <thead>
                  <tr>
                    <th style="width: 32px" class="tc">No</th>
                    <th style="width: 150px">Item Hasil</th>
                    <th style="width: 260px">Nama</th>
                    <th style="width: 90px" class="tr bg-yellow">Qty Hasil</th>
                    <th style="width: 90px" class="tr bg-yellow">BS/Afval</th>
                    <th style="width: 130px" class="tc">SJ Hasil</th>
                    <th style="width: 32px" class="tc"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(h, hi) in m.hasil" :key="hi">
                    <td class="tc gt-lbl">{{ hi + 1 }}</td>
                    <td class="p0">
                      <div class="cell-grp">
                        <input :value="h.kode" class="ci ro" readonly />
                        <button
                          type="button"
                          class="ci-btn"
                          title="Pilih item hasil"
                          :disabled="h.diterima"
                          @click="bukaHasil(mi, hi)"
                        >
                          <IconSearch :size="11" />
                        </button>
                      </div>
                    </td>
                    <td class="p0 td-wrap">
                      <div class="ci-wrap ro" :title="h.nama">{{ h.nama }}</div>
                    </td>
                    <td class="p0">
                      <input
                        v-model.number="h.qty"
                        type="number"
                        min="0"
                        step="0.01"
                        class="ci tr"
                        :class="h.diterima ? 'ro' : 'bg-yellow-light'"
                        :disabled="h.diterima"
                        v-select-on-focus
                      />
                    </td>
                    <td class="p0">
                      <input
                        v-model.number="h.bs"
                        type="number"
                        min="0"
                        step="0.01"
                        class="ci tr"
                        :class="h.diterima ? 'ro' : 'bg-yellow-light'"
                        :disabled="h.diterima"
                        v-select-on-focus
                      />
                    </td>
                    <td class="tc">
                      <span
                        v-if="h.nomorSj"
                        class="sj-badge"
                        :class="{ terima: h.diterima }"
                        :title="
                          h.diterima
                            ? 'Sudah diterima gudang, tidak bisa diubah'
                            : h.nomorSj
                        "
                      >
                        {{ h.diterima ? "DITERIMA" : h.nomorSj }}
                      </span>
                    </td>
                    <td class="tc">
                      <button
                        v-if="!h.nomorSj"
                        type="button"
                        class="btn-del"
                        @click="hapusHasil(mi, hi)"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div class="mk-add">
                <button
                  type="button"
                  class="mk-link"
                  @click="bukaHasil(mi, null)"
                >
                  + Tambah Item Hasil
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Grid Karyawan -->
        <div class="blok" style="flex: 1; min-height: 0">
          <div class="tbl-header tbl-header-sub">
            <span class="tbl-title">
              Karyawan ({{ formData.karyawan.length }})
            </span>
            <span v-if="isLoadingKaryawan" class="tbl-info">Memuat...</span>
            <button
              v-else-if="!isEditMode"
              type="button"
              class="btn-add"
              @click="muatKaryawan"
            >
              Muat Ulang
            </button>
          </div>
          <div class="tbl-wrap" style="flex: 1; min-height: 120px">
            <table class="gt" style="min-width: 560px">
              <thead>
                <tr>
                  <th style="width: 32px" class="tc">No</th>
                  <th style="width: 110px">NIK</th>
                  <th style="width: 260px">Nama</th>
                  <template v-if="isLegacy">
                    <th style="width: 90px" class="tr">Absensi</th>
                    <th style="width: 90px" class="tr">Lembur</th>
                  </template>
                  <template v-else>
                    <th style="width: 100px" class="tr">Jam Kerja</th>
                    <th style="width: 100px" class="tr">Lembur</th>
                  </template>
                </tr>
              </thead>
              <tbody>
                <tr v-if="formData.karyawan.length === 0">
                  <td colspan="5" class="kosong">
                    {{
                      isEditMode
                        ? "Tidak ada karyawan tercatat."
                        : "Pilih Sesi dan Lokasi. Daftar terisi otomatis dari absensi hari ini."
                    }}
                  </td>
                </tr>
                <tr v-for="(k, i) in formData.karyawan" :key="k.nik">
                  <td class="tc gt-lbl">{{ i + 1 }}</td>
                  <td class="p0">
                    <input :value="k.nik" class="ci ro" readonly />
                  </td>
                  <td class="p0">
                    <input
                      :value="k.nama"
                      class="ci ro"
                      readonly
                      :title="k.nama"
                    />
                  </td>
                  <template v-if="isLegacy">
                    <td class="p0">
                      <input :value="k.absensi" class="ci tr ro" readonly />
                    </td>
                    <td class="p0">
                      <input :value="k.lembur" class="ci tr ro" readonly />
                    </td>
                  </template>
                  <template v-else>
                    <td class="p0">
                      <input :value="k.jamKerja" class="ci tr ro" readonly />
                    </td>
                    <td class="p0">
                      <input :value="k.jamLembur" class="ci tr ro" readonly />
                    </td>
                  </template>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>
  </BaseForm>

  <SpkSearchModal
    v-model="showSpkModal"
    filter-mode="lhk-design"
    @selected="onSpkSelected"
  />
  <MaklonSearchModal
    v-model="showMaklonModal"
    endpoint="/spanduk/lhk/lhk-cetak-form/lookups/maklon"
    :extra-params="{ pabrik: formData.header.kodePabrik }"
    @selected="onMaklonSelected"
  />
  <BarangGarmenSearchModal
    v-model="showHasilModal"
    jenis="ACCESORIES"
    :cabang="formData.header.kodePabrik"
    @selected="onHasilSelected"
  />

  <!-- Setelah simpan -->
  <v-dialog v-model="showSelesai" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconPrinter class="mr-2" :size="20" />
        <span>Simpan Berhasil</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-2">
          LHK Cetak <b>{{ nomorTerakhir }}</b> telah disimpan.
        </div>
        <div v-if="menungguApproval" class="text-body-2 text-warning mb-2">
          LHK ini menunggu approval SPV karena pemakaian kain melebihi kebutuhan
          dan belum aktif sebelum disetujui.
        </div>
        <div v-if="sjBaru.length" class="text-body-2 mb-2 text-left">
          <div class="mb-1">SJ Hasil Maklon otomatis terbit:</div>
          <div
            v-for="s in sjBaru"
            :key="s.Nomor_Sj"
            class="d-flex justify-space-between align-center mb-1"
          >
            <span
              >{{ s.Nomor_Maklon }} → <b>{{ s.Nomor_Sj }}</b></span
            >
            <v-btn size="x-small" color="primary" @click="cetakSj(s.Nomor_Sj)">
              Cetak
            </v-btn>
          </div>
        </div>
        <div class="text-body-2 text-grey-darken-1">
          Mau input LHK Cetak baru?
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" @click="tutupSetelahSimpan">Tidak, Tutup</v-btn>
        <v-spacer />
        <v-btn color="primary" variant="elevated" @click="resetBaru">
          Ya, Input Baru
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.lhk-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  font-family: "Segoe UI", system-ui, sans-serif;
  font-size: 11px;
  box-sizing: border-box;
  overflow-y: auto;
  min-width: 0;
  width: 100%;
}
.lhk-right {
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
  gap: 10px;
}
.blok {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.fr {
  display: flex;
  align-items: center;
  min-height: 24px;
  gap: 4px;
  width: 100%;
}
.lbl {
  width: 90px;
  flex-shrink: 0;
  font-weight: 600;
  color: #333;
  font-size: 11px;
  white-space: nowrap;
}
.lbl-wrap {
  white-space: normal;
  line-height: 1.15;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  margin: 4px 0;
  width: 100%;
}
.ml-1 {
  margin-left: 4px;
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
.inp:disabled {
  background: #dde8f0;
  color: #444;
}
.ro {
  background: #dde8f0 !important;
  color: #444 !important;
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
.tbl-header-sub {
  background: #546e7a;
}
.tbl-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.tbl-info {
  font-size: 10px;
  font-style: italic;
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
.gt tfoot td {
  background: #eceff1;
  border: 1px solid #bdbdbd;
  height: 26px;
  padding: 0 6px;
  font-size: 11px;
}
.kosong {
  padding: 14px 10px !important;
  color: #757575;
  font-style: italic;
  font-size: 11px;
  text-align: center;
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
.ci.tr {
  text-align: right;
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
/* Nama Order: teks panjang dibungkus supaya terbaca seluruhnya */
.gt tbody td.td-wrap {
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
  vertical-align: top;
}
.ci-wrap {
  min-height: 25px;
  padding: 4px 5px;
  font-size: 11px;
  line-height: 1.3;
  box-sizing: border-box;
  white-space: normal;
  overflow-wrap: anywhere;
  color: #212121;
}
.kain-info {
  padding: 3px 6px;
  font-size: 11px;
  color: #546e7a;
  background: #eceff1;
  border: 1px solid #bdbdbd;
  border-top: none;
  border-radius: 0 0 3px 3px;
}
.kain-info.over {
  color: #c62828;
  font-weight: 700;
  background: #ffebee;
}
.tbl-header-maklon {
  background: #e65100;
}
.mk-card {
  border-bottom: 2px solid #bdbdbd;
}
.mk-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  background: #fff8e1;
  font-size: 11px;
}
.mk-lbl {
  font-weight: 600;
}
.mk-prog {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 3px;
  white-space: nowrap;
}
.mk-prog.open {
  background: #fff3e0;
  color: #e65100;
}
.mk-prog.done {
  background: #e8f5e9;
  color: #2e7d32;
}
.mk-add {
  padding: 2px 8px;
  background: #fafafa;
}
.mk-link {
  border: none;
  background: transparent;
  color: #1565c0;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.sj-badge {
  font-size: 10px;
  font-weight: 700;
  color: #e65100;
  background: #fff3e0;
  padding: 1px 5px;
  border-radius: 3px;
}
.sj-badge.terima {
  color: #2e7d32;
  background: #e8f5e9;
}
</style>
