<script setup lang="ts">
import { ref, computed, onMounted, nextTick, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import LhkCetakSearchModal from "@/components/lookups/LhkCetakSearchModal.vue";
import LhkProofSearchModal from "@/components/lookups/LhkProofSearchModal.vue";
import { useForm } from "@/composables/useForm";
import { IconPalette, IconSearch } from "@tabler/icons-vue";
import * as lhkForm from "@/services/spanduk/lhk/lhkTintaFormService";
import type {
  BahanOption,
  CetakOption,
  HargaObatBulan,
  JenisRujukan,
  LhkTintaBahan,
  LhkTintaPayload,
  LhkTintaRingkasan,
  LhkTintaSpk,
  ProofOption,
  ResepBarisKosong,
  ResepMatriks,
  SaveResponse,
} from "@/services/spanduk/lhk/lhkTintaFormService";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isEditMode = computed(() => !!route.params.nomor);

const formatDateLocal = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const todayLocal = formatDateLocal(new Date());

// ── Model data ──
interface SpkRow {
  spk: string;
  nama: string;
  jumlahOrder: number;
  panjang: number;
  lebar: number;
}

interface BahanRow {
  spk: string; // SPK/MAP pemilik baris ini
  kode: string;
  nama: string;
  satuan: string; // satuan master (KG / LITER)
  stok: number | null; // stok per lokasi, null = lokasi belum dipilih
  kg: string; // teks agar kosong = tidak dipakai
  ons: string;
  gram: string;
  nonaktif: boolean; // sudah tercatat di LHK tapi kini tidak ada di daftar aktif
}

// Matriks resep: kolom = warna LHK Proof (otomatis), isi dalam gram
interface ResepRow {
  kode: string;
  nama: string;
  satuan: string;
  qty: string[]; // satu per kolom; kosong = 0
}

interface ResepState {
  kolom: string[];
  baris: ResepRow[];
  terkunci: boolean;
}

// Pembuatan dan Sisa per SPK/MAP (satu angka, KG/LTR); teks agar kosong = belum diisi
interface RingkasanRow {
  spk: string;
  pembuatan: string;
  sisa: string;
}

interface FormState {
  header: {
    nomor: string;
    tanggal: string;
    jenis: JenisRujukan; // PROOF = sampel/MAP, CETAK = massal
    nomorRujukan: string; // nomor LHK Proof atau LHK Cetak sesuai jenis
    tanggalRujukan: string;
    kodePabrik: string;
    namaPabrik: string;
  };
  spk: SpkRow[];
  bahan: BahanRow[];
  ringkasan: RingkasanRow[];
  resep: ResepState;
}

const num = (v: unknown) => Number(v) || 0;

const resepKosong = (): ResepState => ({
  kolom: [],
  baris: [],
  terkunci: false,
});

const defaultData = (): FormState => ({
  header: {
    nomor: "",
    tanggal: todayLocal,
    jenis: "CETAK",
    nomorRujukan: "",
    tanggalRujukan: "",
    kodePabrik: "",
    namaPabrik: "",
  },
  spk: [],
  bahan: [],
  ringkasan: [],
  resep: resepKosong(),
});

const spkDariServer = (r: LhkTintaSpk): SpkRow => ({
  spk: r.Nomor_SPK,
  nama: r.Nama_SPK ?? "",
  jumlahOrder: num(r.Jumlah_Order),
  panjang: num(r.Panjang),
  lebar: num(r.Lebar),
});

const teksGram = (n: number) => (n > 0 ? String(n) : "");

// Resep tersimpan (edit)
const resepDariServer = (m: ResepMatriks): ResepState => ({
  kolom: [...m.Kolom],
  terkunci: m.Terkunci,
  baris: m.Baris.map((b) => ({
    kode: b.Kode,
    nama: b.Nama,
    satuan: b.Satuan,
    qty: m.Kolom.map((_, k) => teksGram(b.Qty[k] ?? 0)),
  })),
});

// Resep baru dari warna LHK Proof yang dipilih
const resepBaru = (kolom: string[], baris: ResepBarisKosong[]): ResepState => ({
  kolom: [...kolom],
  terkunci: false,
  baris: baris.map((b) => ({
    kode: b.Kode,
    nama: b.Nama,
    satuan: b.Satuan,
    qty: kolom.map(() => ""),
  })),
});

// Pembuatan/Sisa per SPK/MAP: form baru kosong, edit dari data tersimpan
const ringkasanKosong = (daftarSpk: SpkRow[]): RingkasanRow[] =>
  daftarSpk.map((s) => ({ spk: s.spk, pembuatan: "", sisa: "" }));

const ringkasanDariServer = (
  daftarSpk: SpkRow[],
  tersimpan: LhkTintaRingkasan[],
): RingkasanRow[] =>
  daftarSpk.map((s) => {
    const t = tersimpan.find((r) => r.Nomor_SPK === s.spk);
    return {
      spk: s.spk,
      pembuatan: teksGram(t?.Pembuatan ?? 0),
      sisa: teksGram(t?.Sisa ?? 0),
    };
  });

// ── Qty & konversi satuan ──
// Hanya untuk tampilan. Hasil yang disimpan dihitung server (sumber kebenaran).
// Total dalam satuan master (KG/LITER), sama dengan LHK Proof:
// 1 ons = 0,1 dan 1 gram = 0,001
const FAKTOR_ONS = 0.1;
const FAKTOR_GRAM = 0.001;

type KolomQty = "kg" | "ons" | "gram";
const URUTAN: KolomQty[] = ["kg", "ons", "gram"];

const round4 = (n: number) => Math.round(n * 10000) / 10000;

const tampilAngka = (n: number) =>
  n.toLocaleString("id-ID", { maximumFractionDigits: 4 });

// Koma boleh dipakai sebagai pemisah desimal; maksimal 4 desimal
const normQty = (s: string) => s.trim().replace(",", ".");

// Kosong dianggap 0; null = format salah
const parseQty = (s: string): number | null => {
  const t = normQty(s);
  if (t === "") {
    return 0;
  }
  return /^\d+(\.\d{1,4})?$/.test(t) ? Number(t) : null;
};

const barisTerisi = (b: BahanRow) =>
  b.kg.trim() !== "" || b.ons.trim() !== "" || b.gram.trim() !== "";

const kolomInvalid = (b: BahanRow, k: KolomQty) => parseQty(b[k]) === null;

// null bila ada kolom yang formatnya salah
const totalBaris = (b: BahanRow): number | null => {
  const kg = parseQty(b.kg);
  const ons = parseQty(b.ons);
  const gram = parseQty(b.gram);
  if (kg === null || ons === null || gram === null) {
    return null;
  }
  return round4(kg + ons * FAKTOR_ONS + gram * FAKTOR_GRAM);
};

const tampilTotal = (b: BahanRow): string => {
  if (!barisTerisi(b)) {
    return "";
  }
  const t = totalBaris(b);
  return t === null ? "" : tampilAngka(t);
};

const labelSatuan = (s: string) => (s && s !== "0" ? s : "-");

// Rumus Excel LPO (tampilan; server menghitung ulang saat data dibaca):
// Persen = jumlah / Pembuatan · Sisa obat = Persen x Sisa SPK/MAP · Aktual = jumlah - Sisa obat
const hitungObat = (jumlah: number, pembuatan: number, sisa: number) => {
  const persen = pembuatan > 0 ? jumlah / pembuatan : 0;
  const sisaObat = persen * sisa;
  return { persen, sisaObat, aktual: jumlah - sisaObat };
};

const tampilPersen = (pecahan: number) =>
  `${(pecahan * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;

// Total tersimpan (satuan master) dipecah ke KG/Ons/Gram untuk ditampilkan.
// Dihitung dalam satuan 0,0001 supaya total tidak bergeser saat disimpan ulang.
const pecahQty = (total: number) => {
  const t = Math.round(total * 10000);
  const sisa = t % 10000;
  const teks = (n: number) => (n > 0 ? String(n) : "");
  return {
    kg: teks(Math.floor(t / 10000)),
    ons: teks(Math.floor(sisa / 1000)),
    gram: teks((sisa % 1000) / 10),
  };
};

// Gabungkan daftar obat aktif dengan isian yang sudah tersimpan.
// Obat tersimpan yang tidak ada di daftar ditambahkan di bawah.
const susunBahan = (
  master: BahanOption[],
  tersimpan: LhkTintaBahan[],
  spk: string,
): BahanRow[] => {
  const peta = new Map(tersimpan.map((t) => [t.Kode_Bahan, t]));
  const baris: BahanRow[] = master.map((m) => {
    const t = peta.get(m.Kode);
    return {
      spk,
      kode: m.Kode,
      nama: m.Nama,
      satuan: m.Satuan,
      stok: m.Stok,
      ...(t ? pecahQty(t.Qty) : { kg: "", ons: "", gram: "" }),
      nonaktif: false,
    };
  });
  const ada = new Set(master.map((m) => m.Kode));
  for (const t of tersimpan) {
    if (ada.has(t.Kode_Bahan)) {
      continue;
    }
    baris.push({
      spk,
      kode: t.Kode_Bahan,
      nama: t.Nama_Bahan ?? t.Kode_Bahan,
      satuan: t.Satuan ?? "",
      stok: null,
      ...pecahQty(t.Qty),
      nonaktif: true,
    });
  }
  return baris;
};

// Satu set baris obat per SPK/MAP di rujukan; isian tersimpan dibagi per SPK.
const bangunBahan = (
  master: BahanOption[],
  daftarSpk: SpkRow[],
  tersimpan: LhkTintaBahan[],
): BahanRow[] =>
  daftarSpk.flatMap((s) =>
    susunBahan(
      master,
      tersimpan.filter((t) => t.Nomor_SPK === s.spk),
      s.spk,
    ),
  );

// ── Resep: helper ──
const resepBarisTerisi = (r: ResepRow) => r.qty.some((q) => q.trim() !== "");

const resepCellInvalid = (v: string) => parseQty(v) === null;

// ── State UI ──
const showSelesai = ref(false);
const nomorTerakhir = ref("");
const cari = ref("");
const hanyaTerisi = ref(false);
const lewatBatas = ref(false); // LHK Cetak terpilih sudah lewat h+7 (hanya penanda)
const tabAktif = ref<"obat" | "resep">("obat");

const bangunPayload = (data: FormState): LhkTintaPayload => {
  const h = data.header;
  const payload: LhkTintaPayload = {
    Tanggal: h.tanggal,
    Kode_Pabrik: h.kodePabrik,
    // Hanya obat yang salah satu kolomnya diisi
    Bahan: data.bahan.filter(barisTerisi).map((b) => ({
      Nomor_SPK: b.spk,
      Kode_Bahan: b.kode,
      Kg: normQty(b.kg),
      Ons: normQty(b.ons),
      Gram: normQty(b.gram),
    })),
    // Pembuatan dan Sisa per SPK/MAP yang punya obat; AIR dihitung server
    Ringkasan: data.ringkasan
      .filter((r) => data.bahan.some((b) => b.spk === r.spk && barisTerisi(b)))
      .map((r) => ({
        Nomor_SPK: r.spk,
        Pembuatan: normQty(r.pembuatan),
        Sisa: normQty(r.sisa),
      })),
  };
  if (h.jenis === "PROOF") {
    payload.Nomor_Proof = h.nomorRujukan;
    // Resep terkunci tidak dikirim ulang (server mengabaikannya)
    payload.Resep_Matriks = {
      Baris: data.resep.terkunci
        ? []
        : data.resep.baris.filter(resepBarisTerisi).map((r) => ({
            Kode: r.kode,
            Qty: r.qty.map(normQty),
          })),
    };
  } else {
    payload.Nomor_Cetak = h.nomorRujukan;
  }
  return payload;
};

// Daftar obat master (stok per lokasi). Baris isian dibangun per SPK/MAP
// setelah rujukan dipilih, jadi sebelum itu daftar baris masih kosong.
const masterObat = ref<BahanOption[]>([]);

const isiBahanDefault = async () => {
  if (isEditMode.value) {
    return;
  }
  const h = formData.value.header;
  masterObat.value = await lhkForm.getLookupBahan(h.kodePabrik, "");
  formData.value.bahan = bangunBahan(masterObat.value, formData.value.spk, []);
  formData.value.ringkasan = ringkasanKosong(formData.value.spk);
};

// Dipanggil setelah rujukan/jenis berubah (mode tambah): lokasi dan daftar
// SPK/MAP berganti, jadi stok dimuat ulang dan baris isian dibangun ulang.
const segarkanStok = async () => {
  const h = formData.value.header;
  try {
    masterObat.value = await lhkForm.getLookupBahan(h.kodePabrik, h.nomor);
    formData.value.bahan = bangunBahan(
      masterObat.value,
      formData.value.spk,
      [],
    );
    formData.value.ringkasan = ringkasanKosong(formData.value.spk);
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat stok obat."));
  }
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
  menuId: "4",
  initialData: defaultData(),
  fetchApi: async (): Promise<FormState> => {
    const d = await lhkForm.getById(String(route.params.nomor));
    // stok per lokasi LHK ini, tanpa pemakaian LHK itu sendiri
    const master = await lhkForm.getLookupBahan(d.Kode_Pabrik ?? "", d.Nomor);
    const proof = d.Jenis === "PROOF";
    return {
      header: {
        nomor: d.Nomor,
        tanggal: d.Tanggal,
        jenis: proof ? "PROOF" : "CETAK",
        nomorRujukan: (proof ? d.Nomor_Proof : d.Nomor_Cetak) ?? "",
        tanggalRujukan: (proof ? d.Tanggal_Proof : d.Tanggal_Cetak) ?? "",
        kodePabrik: d.Kode_Pabrik ?? "",
        namaPabrik: d.Nama_Pabrik ?? "",
      },
      spk: d.Detail.map(spkDariServer),
      bahan: bangunBahan(master, d.Detail.map(spkDariServer), d.Bahan),
      ringkasan: ringkasanDariServer(d.Detail.map(spkDariServer), d.Ringkasan),
      resep: d.Resep_Matriks ? resepDariServer(d.Resep_Matriks) : resepKosong(),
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
    showSelesai.value = true;
  },
  onFormReset: () => {
    isiBahanDefault().catch(() => undefined);
  },
});

onMounted(async () => {
  try {
    await isiBahanDefault();
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat daftar bahan."));
  }
  // Dari baris merah browse: ?cetak=<nomor LHK Cetak>
  const cetak = route.query.cetak;
  if (!isEditMode.value && typeof cetak === "string" && cetak.trim()) {
    if (await pilihCetak(cetak)) {
      await fokusKunci("cari");
    }
  }
});

// ── Daftar obat: filter cari + hanya yang terisi ──
// SPK/MAP yang sedang dipilih untuk mengisi obat (default: yang pertama)
const spkPilih = ref("");
const spkAktif = computed(() =>
  formData.value.spk.some((s) => s.spk === spkPilih.value)
    ? spkPilih.value
    : (formData.value.spk[0]?.spk ?? ""),
);

const jumlahObatSpk = (spk: string) =>
  formData.value.bahan.filter((b) => b.spk === spk && barisTerisi(b)).length;

// ── Pembuatan / Sisa / AIR ──
const ringkasanSpk = (spk: string) => {
  const r = formData.value.ringkasan.find((x) => x.spk === spk);
  return {
    pembuatan: parseQty(r?.pembuatan ?? "") ?? 0,
    sisa: parseQty(r?.sisa ?? "") ?? 0,
  };
};

const jumlahObatDiSpk = (spk: string): number =>
  round4(
    formData.value.bahan
      .filter((b) => b.spk === spk && barisTerisi(b))
      .reduce((a, b) => a + (totalBaris(b) ?? 0), 0),
  );

const hitungBaris = (b: BahanRow) => {
  const total = barisTerisi(b) ? totalBaris(b) : null;
  if (total === null) {
    return null;
  }
  const { pembuatan, sisa } = ringkasanSpk(b.spk);
  return hitungObat(total, pembuatan, sisa);
};

const tampilPersenBaris = (b: BahanRow) => {
  const h = hitungBaris(b);
  return h ? tampilPersen(h.persen) : "";
};
const tampilSisaBaris = (b: BahanRow) => {
  const h = hitungBaris(b);
  return h ? tampilAngka(h.sisaObat) : "";
};
const tampilAktualBaris = (b: BahanRow) => {
  const h = hitungBaris(b);
  return h ? tampilAngka(h.aktual) : "";
};

const ringkasanAktif = computed(() =>
  formData.value.ringkasan.find((r) => r.spk === spkAktif.value),
);

// AIR = Pembuatan - jumlah obat; kosong bila Pembuatan belum diisi
const airAktif = computed(() => {
  const { pembuatan, sisa } = ringkasanSpk(spkAktif.value);
  if (pembuatan <= 0) {
    return null;
  }
  const qty = round4(pembuatan - jumlahObatDiSpk(spkAktif.value));
  return { qty, ...hitungObat(qty, pembuatan, sisa) };
});

const aktualAktif = computed(() => {
  const { pembuatan, sisa } = ringkasanSpk(spkAktif.value);
  return round4(pembuatan - sisa);
});

// ── Harga dan biaya pemakaian (rumus Excel LPO: Biaya = Harga x Aktual pakai) ──
// Harga = harga terakhir dari periode <= bulan tanggal LHK (master Harga Obat).
// Hanya tampilan; angka yang sama dihitung ulang server di laporan.
const round2 = (n: number) => Math.round(n * 100) / 100;

const hargaPeta = ref<Map<string, HargaObatBulan>>(new Map());
let tokenHarga = 0;

const muatHarga = async (bulan: string) => {
  const token = ++tokenHarga;
  if (!/^\d{4}-\d{2}$/.test(bulan)) {
    hargaPeta.value = new Map();
    return;
  }
  try {
    const d = await lhkForm.getHargaBulan(bulan);
    if (token !== tokenHarga) {
      return;
    }
    hargaPeta.value = new Map(d.Harga.map((h) => [h.Kode, h]));
  } catch (e) {
    if (token !== tokenHarga) {
      return;
    }
    hargaPeta.value = new Map();
    toast.error(lhkForm.pesanError(e, "Gagal memuat harga obat."));
  }
};

// Tanggal diubah ke bulan lain: harga berlaku ikut berganti
watch(() => formData.value.header.tanggal.slice(0, 7), muatHarga, {
  immediate: true,
});

const hargaObat = (kode: string): number | null =>
  hargaPeta.value.get(kode)?.Harga ?? null;

const biayaObat = (kode: string, aktual: number): number | null => {
  const h = hargaObat(kode);
  return h === null ? null : round2(h * aktual);
};

const tampilRupiah = (n: number | null) =>
  n === null ? "-" : n.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const tampilHargaBaris = (b: BahanRow) => tampilRupiah(hargaObat(b.kode));
const tampilBiayaBaris = (b: BahanRow) => {
  const h = hitungBaris(b);
  return h ? tampilRupiah(biayaObat(b.kode, h.aktual)) : "";
};

// Jumlah Biaya = jumlah biaya semua obat terisi + AIR; Biaya/M = Jumlah Biaya /
// (jumlah order x panjang). kurang = obat terpakai yang belum punya harga (total
// belum lengkap); lama = ada harga dari periode sebelum bulan LHK.
const biayaAktif = computed(() => {
  const spk = spkAktif.value;
  if (!spk) {
    return null;
  }
  const bulan = formData.value.header.tanggal.slice(0, 7);
  let total = 0;
  let kurang = 0;
  let lama = false;
  const tambah = (kode: string, aktual: number) => {
    const biaya = biayaObat(kode, aktual);
    if (biaya === null) {
      if (aktual > 0) {
        kurang += 1;
      }
      return;
    }
    total += biaya;
    if (hargaPeta.value.get(kode)?.Periode !== bulan) {
      lama = true;
    }
  };
  for (const b of formData.value.bahan) {
    if (b.spk !== spk || !barisTerisi(b)) {
      continue;
    }
    const h = hitungBaris(b);
    if (h) {
      tambah(b.kode, h.aktual);
    }
  }
  if (airAktif.value) {
    tambah("AIR", airAktif.value.aktual);
  }
  const info = formData.value.spk.find((s) => s.spk === spk);
  const meter = num(info?.jumlahOrder) * num(info?.panjang);
  return {
    total: round2(total),
    perMeter: meter > 0 ? round2(total / meter) : null,
    kurang,
    lama,
  };
});

const bahanTampil = computed(() => {
  const kata = cari.value.trim().toUpperCase();
  return formData.value.bahan.filter(
    (b) =>
      b.spk === spkAktif.value &&
      (!hanyaTerisi.value || barisTerisi(b)) &&
      (!kata || b.nama.toUpperCase().includes(kata) || b.kode.includes(kata)),
  );
});

const jumlahTerisi = computed(
  () => formData.value.bahan.filter(barisTerisi).length,
);

const jumlahResepTerisi = computed(
  () => formData.value.resep.baris.filter(resepBarisTerisi).length,
);

const adaProof = computed(() => formData.value.header.jenis === "PROOF");

const labelRujukan = computed(() =>
  adaProof.value ? "LHK Proof" : "LHK Cetak",
);

// ── Fokus & Enter ──
const fieldRefs = ref<Record<string, HTMLInputElement | HTMLSelectElement>>({});

const simpanRef = (el: unknown, kunci: string) => {
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
    fieldRefs.value[kunci] = el;
  }
};

const fokusKunci = async (kunci: string) => {
  await nextTick();
  const el = fieldRefs.value[kunci];
  if (el) {
    el.focus();
    if (el instanceof HTMLInputElement) {
      el.select();
    }
  }
};

// Enter: KG → Ons → Gram → KG obat berikutnya pada daftar yang tampil
const onEnterQty = async (kode: string, kolom: KolomQty) => {
  const i = URUTAN.indexOf(kolom);
  if (i < URUTAN.length - 1) {
    await fokusKunci(`${URUTAN[i + 1]}_${kode}`);
    return;
  }
  const daftar = bahanTampil.value;
  const berikut = daftar[daftar.findIndex((b) => b.kode === kode) + 1];
  if (berikut) {
    await fokusKunci(`kg_${berikut.kode}`);
  } else {
    await fokusKunci("pembuatan"); // obat terakhir: lanjut ke footer
  }
};

// Enter pada resep: kolom berikutnya → baris berikutnya (kolom pertama)
const onEnterResep = async (kode: string, k: number) => {
  const { baris, kolom } = formData.value.resep;
  if (k + 1 < kolom.length) {
    await fokusKunci(`rs_${kode}_${k + 1}`);
    return;
  }
  const berikut = baris[baris.findIndex((r) => r.kode === kode) + 1];
  if (berikut) {
    await fokusKunci(`rs_${berikut.kode}_0`);
  }
};

// ── Jenis rujukan (hanya saat tambah) ──
const gantiJenis = async (jenis: JenisRujukan) => {
  const h = formData.value.header;
  if (isEditMode.value || h.jenis === jenis) {
    return;
  }
  h.jenis = jenis;
  h.nomorRujukan = "";
  h.tanggalRujukan = "";
  h.kodePabrik = "";
  h.namaPabrik = "";
  formData.value.spk = [];
  formData.value.resep = resepKosong();
  lewatBatas.value = false;
  tabAktif.value = "obat";
  await segarkanStok();
};

// ── LHK Cetak (rujukan massal) ──
const pilihCetak = async (nomorInput: string): Promise<boolean> => {
  const nomor = nomorInput.trim();
  if (!nomor) {
    return false;
  }
  try {
    const info = await lhkForm.getInfoCetak(nomor);
    if (!["", "Y"].includes((info.Apv_Status ?? "").trim())) {
      toast.warning(
        `LHK Cetak ${info.Nomor} belum disetujui (menunggu atau ditolak approval).`,
      );
      return false;
    }
    const h = formData.value.header;
    h.nomorRujukan = info.Nomor;
    h.tanggalRujukan = info.Tanggal;
    h.kodePabrik = info.Kode_Pabrik ?? "";
    h.namaPabrik = info.Nama_Pabrik ?? "";
    formData.value.spk = info.Detail.map(spkDariServer);
    lewatBatas.value = info.Lewat_Batas === 1;
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat LHK Cetak."));
    return false;
  }
  await segarkanStok();
  return true;
};

// ── LHK Proof (rujukan sampel/MAP): warna Proof jadi kolom resep ──
const pilihProof = async (nomorInput: string): Promise<boolean> => {
  const nomor = nomorInput.trim();
  if (!nomor) {
    return false;
  }
  try {
    const info = await lhkForm.getInfoProof(nomor);
    if (info.Nomor_Tinta) {
      toast.warning(
        `LHK Proof ${info.Nomor} sudah dipakai LHK Pemakaian Obat ${info.Nomor_Tinta}.`,
      );
      return false;
    }
    const h = formData.value.header;
    h.nomorRujukan = info.Nomor;
    h.tanggalRujukan = info.Tanggal;
    h.kodePabrik = info.Kode_Pabrik ?? "";
    h.namaPabrik = info.Nama_Pabrik ?? "";
    formData.value.spk = info.Detail.map(spkDariServer);
    formData.value.resep = resepBaru(info.Kolom_Warna, info.Resep_Baris);
    lewatBatas.value = false;
    if (info.Kolom_Warna.length === 0) {
      toast.warning(`LHK Proof ${info.Nomor} tidak punya warna untuk resep.`);
    }
  } catch (e) {
    toast.error(lhkForm.pesanError(e, "Gagal memuat LHK Proof."));
    return false;
  }
  await segarkanStok();
  return true;
};

const pilihRujukan = (nomor: string): Promise<boolean> =>
  adaProof.value ? pilihProof(nomor) : pilihCetak(nomor);

const showCetakModal = ref(false);
const showProofModal = ref(false);

const bukaRujukan = () => {
  if (isEditMode.value) {
    return;
  }
  if (adaProof.value) {
    showProofModal.value = true;
  } else {
    showCetakModal.value = true;
  }
};

// Modal menutup dirinya sendiri setelah event selected
const onCetakDipilih = async (c: CetakOption) => {
  if (await pilihCetak(c.Nomor)) {
    await fokusKunci("cari");
  }
};

const onProofDipilih = async (p: ProofOption) => {
  if (await pilihProof(p.Nomor)) {
    await fokusKunci("cari");
  }
};

// Ketik nomor lalu Enter
const onEnterRujukan = async (e: KeyboardEvent) => {
  if (isEditMode.value) {
    return;
  }
  const el = e.target as HTMLInputElement;
  if (!el.value.trim()) {
    return;
  }
  if (await pilihRujukan(el.value)) {
    await fokusKunci("cari");
  } else {
    el.value = formData.value.header.nomorRujukan; // balikkan ke nilai valid terakhir
    el.select();
  }
};

// Keluar dari field tanpa Enter: buang ketikan yang belum divalidasi
const onBlurRujukan = (e: FocusEvent) => {
  (e.target as HTMLInputElement).value = formData.value.header.nomorRujukan;
};

// ── Validasi sebelum konfirmasi simpan ──
const tolakRingkasan = (spk: string, pesan: string, kunci: string) => {
  spkPilih.value = spk;
  tabAktif.value = "obat";
  toast.warning(`${spk}: ${pesan}`);
  fokusKunci(kunci).catch(() => undefined);
};
const validateSave = () => {
  const { tanggal, tanggalRujukan, nomorRujukan } = formData.value.header;
  if (!tanggal) {
    toast.warning("Tanggal tidak boleh kosong.");
    return;
  }
  if (!nomorRujukan) {
    toast.warning(`${labelRujukan.value} belum dipilih.`);
    return;
  }
  if (tanggalRujukan && tanggal < tanggalRujukan) {
    toast.warning(
      `Tanggal tidak boleh lebih awal dari tanggal ${labelRujukan.value} (${tanggalRujukan}).`,
    );
    return;
  }

  const terisi = formData.value.bahan.filter(barisTerisi);
  if (terisi.length === 0) {
    toast.warning("Minimal satu pemakaian obat harus diisi.");
    return;
  }
  const tanpaObat = formData.value.spk.filter(
    (s) => !terisi.some((b) => b.spk === s.spk),
  );
  if (tanpaObat.length > 0) {
    spkPilih.value = tanpaObat[0].spk;
    tabAktif.value = "obat";
    toast.warning(
      `SPK/MAP ${tanpaObat.map((s) => s.spk).join(", ")} belum ada pemakaian obat.`,
    );
    return;
  }
  for (const b of terisi) {
    const total = totalBaris(b);
    if (total === null) {
      spkPilih.value = b.spk;
      toast.warning(
        `${b.spk} · ${b.nama}: KG/Ons/Gram harus angka 0 atau lebih (maksimal 4 desimal).`,
      );
      return;
    }
    if (total <= 0) {
      spkPilih.value = b.spk;
      toast.warning(
        `${b.spk} · ${b.nama}: jumlah harus lebih dari 0, atau kosongkan barisnya.`,
      );
      return;
    }
  }

  // Pembuatan dan Sisa tiap SPK/MAP (rumus Excel LPO)
  for (const s of formData.value.spk) {
    const r = formData.value.ringkasan.find((x) => x.spk === s.spk);
    const pembuatan = parseQty(r?.pembuatan ?? "");
    const sisa = parseQty(r?.sisa ?? "");
    if (pembuatan === null || pembuatan <= 0) {
      tolakRingkasan(
        s.spk,
        "Pembuatan wajib diisi (angka lebih dari 0, maksimal 4 desimal).",
        "pembuatan",
      );
      return;
    }
    if (sisa === null) {
      tolakRingkasan(
        s.spk,
        "Sisa harus angka 0 atau lebih (maksimal 4 desimal).",
        "sisa",
      );
      return;
    }
    if (sisa > pembuatan) {
      tolakRingkasan(s.spk, "Sisa tidak boleh melebihi Pembuatan.", "sisa");
      return;
    }
    const jumlah = jumlahObatDiSpk(s.spk);
    if (jumlah > pembuatan) {
      tolakRingkasan(
        s.spk,
        `jumlah obat (${tampilAngka(jumlah)}) melebihi Pembuatan (${tampilAngka(pembuatan)}), AIR menjadi minus.`,
        "pembuatan",
      );
      return;
    }
  }

  const { resep } = formData.value;
  if (adaProof.value && !resep.terkunci) {
    for (const r of resep.baris) {
      const salah = r.qty.findIndex(resepCellInvalid);
      if (salah >= 0) {
        tabAktif.value = "resep";
        toast.warning(
          `Resep ${r.nama} (${resep.kolom[salah]}): harus angka 0 atau lebih (maksimal 4 desimal).`,
        );
        return;
      }
    }
  }

  showSaveDialog.value = true;
};

// ── Setelah simpan: tutup, atau input baru (pengganti Save & New) ──
const resetBaru = () => {
  showSelesai.value = false;
  if (isEditMode.value) {
    router.replace({ name: "SpandukLhkTintaCreate" });
    return;
  }
  formData.value = defaultData();
  cari.value = "";
  hanyaTerisi.value = false;
  spkPilih.value = "";
  lewatBatas.value = false;
  tabAktif.value = "obat";
  isiBahanDefault().catch(() => undefined);
};

const tutupSetelahSimpan = () => {
  showSelesai.value = false;
  goBack();
};
</script>

<template>
  <BaseForm
    :title="
      isEditMode ? 'Ubah LHK Pemakaian Obat' : 'Tambah LHK Pemakaian Obat'
    "
    menu-id="4"
    :icon="IconPalette"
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
          />
        </div>

        <div class="sep" />

        <div class="fr">
          <label class="lbl">Jenis</label>
          <label class="rd" :class="{ 'rd-off': isEditMode }">
            <input
              type="radio"
              name="jenis-tinta"
              :checked="formData.header.jenis === 'PROOF'"
              :disabled="isEditMode"
              @change="gantiJenis('PROOF')"
            />
            Sampel / MAP
          </label>
          <label class="rd" :class="{ 'rd-off': isEditMode }">
            <input
              type="radio"
              name="jenis-tinta"
              :checked="formData.header.jenis === 'CETAK'"
              :disabled="isEditMode"
              @change="gantiJenis('CETAK')"
            />
            Massal
          </label>
        </div>

        <div class="fr">
          <label class="lbl">{{ labelRujukan }}</label>
          <div class="cell-grp cetak-grp">
            <input
              :value="formData.header.nomorRujukan"
              class="ci"
              :class="{ ro: isEditMode }"
              :readonly="isEditMode"
              placeholder="Ketik nomor + Enter / F1 cari"
              autocomplete="off"
              :ref="(el) => simpanRef(el, 'rujukan')"
              @keydown.enter.prevent="onEnterRujukan"
              @keydown.f1.prevent="bukaRujukan"
              @blur="onBlurRujukan"
            />
            <button
              v-if="!isEditMode"
              type="button"
              class="ci-btn"
              :title="`Cari ${labelRujukan}`"
              @click="bukaRujukan"
            >
              <IconSearch :size="11" />
            </button>
          </div>
        </div>

        <div class="fr">
          <label class="lbl">Tgl {{ adaProof ? "Proof" : "Cetak" }}</label>
          <input
            :value="formData.header.tanggalRujukan"
            readonly
            class="inp ro"
            style="width: 150px"
          />
        </div>

        <div class="fr">
          <label class="lbl">Lokasi</label>
          <input
            :value="formData.header.kodePabrik"
            readonly
            class="inp ro"
            style="width: 90px"
          />
          <input
            :value="formData.header.namaPabrik"
            readonly
            class="inp ro ml-1"
            style="flex: 1"
          />
        </div>

        <div v-if="lewatBatas" class="peringatan">
          LHK Cetak ini sudah lewat batas input (h+7 dari tanggal LHK Cetak).
          Tetap bisa disimpan, tetapi akan ditandai terlambat.
        </div>

        <div v-if="isEditMode" class="catatan">
          Jenis dan {{ labelRujukan }} tidak dapat diubah. Hapus lalu buat LHK
          Pemakaian Obat baru bila salah pilih.
        </div>
      </div>
    </template>

    <!-- ══ KOLOM KANAN ══ -->
    <template #right-column>
      <div class="lhk-right">
        <div class="tbl-header" style="flex-shrink: 0">
          <span class="tbl-title">SPK / MAP pada {{ labelRujukan }}</span>
          <span class="hint">{{ formData.spk.length }} baris</span>
        </div>
        <div class="tbl-wrap" style="max-height: 170px; flex-shrink: 0">
          <table class="gt" style="min-width: 640px">
            <thead>
              <tr>
                <th style="width: 32px" class="tc">No</th>
                <th style="width: 150px">Nomor SPK/MAP</th>
                <th>Nama Order</th>
                <th style="width: 80px" class="tr">Jml Order</th>
                <th style="width: 70px" class="tr">Panjang</th>
                <th style="width: 70px" class="tr">Lebar</th>
                <th style="width: 70px" class="tr">Obat</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(r, idx) in formData.spk"
                :key="r.spk"
                :class="{ 'row-aktif': r.spk === spkAktif }"
                @click="spkPilih = r.spk"
              >
                <td class="tc gt-lbl">{{ idx + 1 }}</td>
                <td class="gt-ro">{{ r.spk }}</td>
                <td class="gt-ro" :title="r.nama">{{ r.nama }}</td>
                <td class="gt-ro tr">{{ r.jumlahOrder }}</td>
                <td class="gt-ro tr">{{ r.panjang }}</td>
                <td class="gt-ro tr">{{ r.lebar }}</td>
                <td class="tr">
                  <span v-if="jumlahObatSpk(r.spk) === 0" class="cnt-warn"
                    >0</span
                  >
                  <span v-else class="gt-lbl">{{ jumlahObatSpk(r.spk) }}</span>
                </td>
              </tr>
              <tr v-if="formData.spk.length === 0">
                <td colspan="7" class="plg-kosong-sel">
                  Pilih {{ labelRujukan }} untuk menampilkan SPK/MAP-nya.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Tab: pemakaian obat; resep hanya untuk jenis Sampel/MAP -->
        <div v-if="adaProof" class="tab-row">
          <button
            type="button"
            class="tab-btn"
            :class="{ aktif: tabAktif === 'obat' }"
            @click="tabAktif = 'obat'"
          >
            Pemakaian Obat
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ aktif: tabAktif === 'resep' }"
            @click="tabAktif = 'resep'"
          >
            Resep Warna
          </button>
        </div>

        <!-- Pemakaian obat: semua obat dalam daftar, isi yang dipakai saja -->
        <div v-show="!adaProof || tabAktif === 'obat'" class="plg">
          <div class="tbl-header tbl-header-sub">
            <span class="tbl-title"
              >Pemakaian Obat<template v-if="spkAktif">
                · {{ spkAktif }}</template
              ></span
            >
            <span class="hint"
              >1 ons = 0,1 · 1 gram = 0,001 (satuan master) · klik baris SPK/MAP
              untuk berpindah</span
            >
          </div>
          <div class="cari-row">
            <input
              v-model="cari"
              class="inp"
              style="flex: 1"
              placeholder="Cari obat (nama / kode)..."
              autocomplete="off"
              :ref="(el) => simpanRef(el, 'cari')"
            />
            <label class="chk">
              <input type="checkbox" v-model="hanyaTerisi" />
              Hanya yang terisi
            </label>
            <span class="cnt">{{ jumlahTerisi }} terisi</span>
          </div>
          <div class="tbl-wrap plg-wrap">
            <table class="gt tbl-obat">
              <thead>
                <tr>
                  <th style="width: 70px" class="tc">Kode</th>
                  <th>Obat</th>
                  <th style="width: 60px">Satuan</th>
                  <th style="width: 80px" class="tr">Stok</th>
                  <th style="width: 85px" class="tr bg-yellow">KG/LTR</th>
                  <th style="width: 70px" class="tr bg-yellow">Ons</th>
                  <th style="width: 70px" class="tr bg-yellow">Gram</th>
                  <th class="tr col-jml">Jumlah (KG)</th>
                  <th class="tr col-pct">%</th>
                  <th class="tr col-sisa">Sisa Obat</th>
                  <th class="tr col-akt">Aktual Pakai</th>
                  <th class="tr col-rp">Harga (Rp)</th>
                  <th class="tr col-rp">Biaya (Rp)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="b in bahanTampil" :key="b.kode">
                  <td class="tc gt-lbl">{{ b.kode }}</td>
                  <td class="gt-ro" :title="b.nama">
                    {{ b.nama }}
                    <span v-if="b.nonaktif" class="tag-nonaktif"
                      >di luar daftar</span
                    >
                  </td>
                  <td class="gt-lbl">{{ labelSatuan(b.satuan) }}</td>
                  <td class="gt-lbl tr">
                    {{ b.stok === null ? "-" : tampilAngka(b.stok) }}
                  </td>
                  <td v-for="k in URUTAN" :key="k" class="p0">
                    <input
                      v-model="b[k]"
                      type="text"
                      inputmode="decimal"
                      autocomplete="off"
                      class="ci tr bg-yellow-light"
                      :class="{ 'qty-bad': kolomInvalid(b, k) }"
                      :ref="(el) => simpanRef(el, `${k}_${b.kode}`)"
                      @keydown.enter.prevent="onEnterQty(b.kode, k)"
                      v-select-on-focus
                    />
                  </td>
                  <td class="gt-lbl tr">{{ tampilTotal(b) }}</td>
                  <td class="gt-lbl tr">{{ tampilPersenBaris(b) }}</td>
                  <td class="gt-lbl tr">{{ tampilSisaBaris(b) }}</td>
                  <td class="gt-lbl tr">{{ tampilAktualBaris(b) }}</td>
                  <td class="gt-lbl tr">{{ tampilHargaBaris(b) }}</td>
                  <td class="gt-lbl tr">{{ tampilBiayaBaris(b) }}</td>
                </tr>
                <tr v-if="bahanTampil.length === 0">
                  <td colspan="13" class="plg-kosong-sel">
                    Tidak ada obat yang cocok.
                  </td>
                </tr>
                <!-- AIR: dihitung sistem = Pembuatan - jumlah obat -->
                <tr v-if="spkAktif" class="air-row">
                  <td class="tc gt-lbl">AIR</td>
                  <td class="gt-ro">AIR (Pembuatan - jumlah obat)</td>
                  <td class="gt-lbl">-</td>
                  <td class="gt-lbl tr">-</td>
                  <td class="gt-lbl tr" colspan="3">dihitung sistem</td>
                  <td
                    class="gt-lbl tr"
                    :class="{ neg: airAktif !== null && airAktif.qty < 0 }"
                  >
                    {{ airAktif ? tampilAngka(airAktif.qty) : "" }}
                  </td>
                  <td class="gt-lbl tr">
                    {{ airAktif ? tampilPersen(airAktif.persen) : "" }}
                  </td>
                  <td class="gt-lbl tr">
                    {{ airAktif ? tampilAngka(airAktif.sisaObat) : "" }}
                  </td>
                  <td class="gt-lbl tr">
                    {{ airAktif ? tampilAngka(airAktif.aktual) : "" }}
                  </td>
                  <td class="gt-lbl tr">
                    {{ tampilRupiah(hargaObat("AIR")) }}
                  </td>
                  <td class="gt-lbl tr">
                    {{
                      airAktif
                        ? tampilRupiah(biayaObat("AIR", airAktif.aktual))
                        : ""
                    }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Footer per SPK/MAP: Pembuatan dan Sisa diinput, Aktual pakai dihitung -->
          <div v-if="ringkasanAktif" class="ft-bar">
            <label class="ft-item">
              <span class="ft-lbl">Pembuatan (KG/LTR)</span>
              <input
                v-model="ringkasanAktif.pembuatan"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                class="ci tr bg-yellow-light ft-inp"
                :class="{
                  'qty-bad': resepCellInvalid(ringkasanAktif.pembuatan),
                }"
                :ref="(el) => simpanRef(el, 'pembuatan')"
                @keydown.enter.prevent="fokusKunci('sisa')"
                v-select-on-focus
              />
            </label>
            <label class="ft-item">
              <span class="ft-lbl">Sisa (KG/LTR)</span>
              <input
                v-model="ringkasanAktif.sisa"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                class="ci tr bg-yellow-light ft-inp"
                :class="{ 'qty-bad': resepCellInvalid(ringkasanAktif.sisa) }"
                :ref="(el) => simpanRef(el, 'sisa')"
                @keydown.enter.prevent
                v-select-on-focus
              />
            </label>
            <div class="ft-item">
              <span class="ft-lbl">Aktual Pakai</span>
              <span class="ft-val" :class="{ neg: aktualAktif < 0 }">{{
                tampilAngka(aktualAktif)
              }}</span>
            </div>
            <div v-if="biayaAktif" class="ft-item">
              <span class="ft-lbl">Jumlah Biaya (Rp)</span>
              <span class="ft-val">{{ tampilRupiah(biayaAktif.total) }}</span>
            </div>
            <div v-if="biayaAktif" class="ft-item">
              <span class="ft-lbl">Biaya/M (Rp)</span>
              <span class="ft-val">{{
                tampilRupiah(biayaAktif.perMeter)
              }}</span>
            </div>
            <span v-if="biayaAktif && biayaAktif.kurang > 0" class="neg"
              >Harga belum lengkap ({{ biayaAktif.kurang }} obat tanpa
              harga)</span
            >
            <span v-else-if="biayaAktif && biayaAktif.lama" class="hint"
              >Memakai harga bulan sebelumnya</span
            >
          </div>
        </div>

        <!-- Resep warna: kolom = warna LHK Proof, isi dalam gram -->
        <div v-if="adaProof" v-show="tabAktif === 'resep'" class="plg">
          <div class="tbl-header tbl-header-sub">
            <span class="tbl-title">Resep Warna (gram)</span>
            <span class="hint">{{ jumlahResepTerisi }} obat terisi</span>
          </div>
          <div v-if="formData.resep.terkunci" class="peringatan peringatan-bar">
            Resep sudah terisi dan terkunci. Untuk mengubahnya, hapus LHK
            Pemakaian Obat ini lalu buat ulang.
          </div>
          <div v-if="formData.resep.kolom.length === 0" class="plg-kosong">
            {{
              formData.header.nomorRujukan
                ? "LHK Proof ini tidak punya warna, resep tidak tersedia."
                : "Pilih LHK Proof untuk memunculkan kolom warna resep."
            }}
          </div>
          <div v-else class="tbl-wrap plg-wrap">
            <table
              class="gt"
              :style="{
                minWidth: `${230 + formData.resep.kolom.length * 90}px`,
              }"
            >
              <thead>
                <tr>
                  <th style="width: 190px">Obat</th>
                  <th
                    v-for="(w, k) in formData.resep.kolom"
                    :key="`${k}-${w}`"
                    style="width: 90px"
                    class="tr bg-yellow"
                    :title="w"
                  >
                    {{ w }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in formData.resep.baris" :key="r.kode">
                  <td class="gt-ro" :title="r.nama">{{ r.nama }}</td>
                  <td
                    v-for="(w, k) in formData.resep.kolom"
                    :key="`${k}-${w}`"
                    class="p0"
                  >
                    <input
                      v-model="r.qty[k]"
                      type="text"
                      inputmode="decimal"
                      autocomplete="off"
                      class="ci tr"
                      :class="[
                        formData.resep.terkunci ? 'ro' : 'bg-yellow-light',
                        { 'qty-bad': resepCellInvalid(r.qty[k] ?? '') },
                      ]"
                      :title="`${r.nama} - ${w}`"
                      :readonly="formData.resep.terkunci"
                      :ref="(el) => simpanRef(el, `rs_${r.kode}_${k}`)"
                      @keydown.enter.prevent="onEnterResep(r.kode, k)"
                      v-select-on-focus
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>
  </BaseForm>

  <LhkCetakSearchModal v-model="showCetakModal" @selected="onCetakDipilih" />
  <LhkProofSearchModal v-model="showProofModal" @selected="onProofDipilih" />

  <!-- Setelah simpan: pengganti Save & New / Save & Close -->
  <v-dialog v-model="showSelesai" max-width="400" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="bg-primary text-white d-flex align-center pa-3">
        <IconPalette class="mr-2" :size="20" />
        <span>Simpan Berhasil</span>
      </v-card-title>
      <v-card-text class="pa-4 text-center">
        <div class="text-body-1 mb-2">
          LHK Pemakaian Obat <b>{{ nomorTerakhir }}</b> telah disimpan.
        </div>
        <div class="text-body-2 text-grey-darken-1">
          Mau input LHK Pemakaian Obat baru?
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
  overflow: hidden;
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
.gt tbody tr.row-aktif td {
  background: #fff8e1 !important;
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

/* Pemakaian tinta */
.plg {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  width: 100%;
}
.plg-wrap {
  flex: 1;
  min-height: 0;
}
.plg-tbl {
  width: 100%;
}
.plg-kosong {
  padding: 14px 10px;
  border: 1px solid #bdbdbd;
  border-top: none;
  background: white;
  color: #757575;
  font-style: italic;
  font-size: 11px;
}

.hint {
  font-size: 10px;
  opacity: 0.85;
}
.catatan {
  margin-top: 6px;
  font-size: 10px;
  color: #757575;
  font-style: italic;
}
.cetak-grp {
  flex: 1;
  border: 1px solid #a0a0a0;
  background: white;
}
.cari-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 6px;
  border: 1px solid #bdbdbd;
  border-top: none;
  background: #fafafa;
  flex-shrink: 0;
}
.chk {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #333;
  white-space: nowrap;
  cursor: pointer;
}
.cnt {
  font-size: 11px;
  font-weight: 700;
  color: #1565c0;
  white-space: nowrap;
}
.gt-ro {
  padding: 0 6px;
  font-size: 11px;
}
.ci.qty-bad {
  background: #ffebee !important;
  outline: 1px solid #d32f2f;
  outline-offset: -1px;
}
.tag-nonaktif {
  margin-left: 6px;
  font-size: 9px;
  color: #b71c1c;
  border: 1px solid #b71c1c;
  border-radius: 2px;
  padding: 0 3px;
}
.peringatan {
  margin-top: 6px;
  padding: 5px 8px;
  font-size: 10px;
  color: #e65100;
  background: #fff3e0;
  border: 1px solid #ffb74d;
  border-radius: 2px;
}
.cnt-warn {
  font-size: 11px;
  font-weight: 700;
  color: #d32f2f;
  white-space: nowrap;
}
.gt tbody td.stok-kurang {
  color: #d32f2f;
  font-weight: 700;
}
.plg-kosong-sel {
  padding: 12px 10px;
  color: #757575;
  font-style: italic;
  text-align: center;
}
.rd {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #333;
  white-space: nowrap;
  cursor: pointer;
  margin-right: 10px;
}
.rd-off {
  cursor: default;
  color: #777;
}
.tab-row {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
  margin-bottom: -8px;
}
.tab-btn {
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid #bdbdbd;
  border-bottom: none;
  background: #eceff1;
  color: #546e7a;
  cursor: pointer;
  border-radius: 3px 3px 0 0;
}
.tab-btn.aktif {
  background: #1565c0;
  border-color: #1565c0;
  color: white;
}
.peringatan-bar {
  margin: 0;
  border-radius: 0;
  border-top: none;
  flex-shrink: 0;
}
.tbl-obat {
  min-width: 1140px;
}
.col-jml {
  width: 90px;
}
.col-pct {
  width: 65px;
}
.col-sisa {
  width: 80px;
}
.col-akt {
  width: 95px;
}
.col-rp {
  width: 100px;
}
.gt tbody tr.air-row td {
  background: #e3f2fd !important;
  font-weight: 600;
}
.neg {
  color: #d32f2f;
  font-weight: 700;
}
.ft-bar {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 6px 8px;
  border: 1px solid #bdbdbd;
  border-top: none;
  background: #f0f4f8;
  flex-shrink: 0;
}
.ft-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.ft-lbl {
  font-weight: 700;
  color: #37474f;
  white-space: nowrap;
}
.ft-inp {
  width: 100px;
  border: 1px solid #bdbdbd;
}
.ft-val {
  min-width: 80px;
  text-align: right;
  font-weight: 700;
  color: #1565c0;
}
</style>
