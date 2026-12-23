<script lang="ts">
// Tipe, pembuat state, pemeta server, validasi dan payload dipakai juga oleh
// PoJasaFormView (cabang P02 / spanduk). Perhitungan di sini hanya untuk tampilan;
// total yang disimpan dihitung ulang di server.

export interface SpandukTarif {
  jahit: number | null;
  lipat: number | null;
  tali: number | null;
  listrikJahit: number | null;
  listrikLipat: number | null;
}
export interface SpandukSpk {
  nomor: string;
  nama: string;
  jumlah: number;
  panjang: number;
  sisa: { JAHIT: number; LIPAT: number };
  tarif: SpandukTarif | null;
}
export interface JahitState {
  aktif: boolean;
  pcs: number;
  tarif_dasar: number;
  tarif_listrik: number;
  pjg_tambah: number;
  pcs_tambah: number;
  tarif_tambah: number;
  pcs_tali: number;
  tarif_tali: number;
}
export interface LipatState {
  aktif: boolean;
  pcs: number;
  tarif_dasar: number;
  tarif_listrik: number;
  jml_plong: number;
  pcs_plong: number;
  tarif_plong: number;
}
export interface LainRow {
  _key: number;
  nama: string;
  jumlah: number;
  nominal: number;
}
export interface SpandukState {
  spk: SpandukSpk | null;
  terima: { JAHIT: number; LIPAT: number };
  jahit: JahitState;
  lipat: LipatState;
  lain: LainRow[];
}

// Bentuk respons server
interface SpkServer {
  nomor: string;
  nama: string;
  jumlah: number | string;
  panjang: number | string;
  sisa?: { JAHIT?: number | string; LIPAT?: number | string };
  tarif?: Partial<SpandukTarif> | null;
}
interface JasaServer {
  spj_jasa: string;
  spj_pcs: number | string;
  spj_tarif_dasar: number | string;
  spj_tarif_listrik: number | string;
  spj_pjg_tambah: number | string;
  spj_tarif_tambah: number | string;
  spj_pcs_tambah: number | string;
  spj_pcs_tali: number | string;
  spj_tarif_tali: number | string;
  spj_jml_plong: number | string;
  spj_pcs_plong: number | string;
  spj_tarif_plong: number | string;
}
interface LainServer {
  spl_nama: string;
  spl_jumlah: number | string;
  spl_nominal: number | string;
}
export interface SpandukServer {
  jasa: JasaServer[];
  lain: LainServer[];
  terima?: { JAHIT?: number | string; LIPAT?: number | string };
  spk: SpkServer | null;
}

const angka = (v: unknown): number => Number(v) || 0;
const bulat2 = (v: number): number => Math.round(v * 100) / 100;

let keyLain = 1;
export const buatLain = (): LainRow => ({
  _key: keyLain++,
  nama: "",
  jumlah: 1,
  nominal: 0,
});

export const buatSpandukKosong = (): SpandukState => ({
  spk: null,
  terima: { JAHIT: 0, LIPAT: 0 },
  jahit: {
    aktif: false,
    pcs: 0,
    tarif_dasar: 0,
    tarif_listrik: 0,
    pjg_tambah: 0,
    pcs_tambah: 0,
    tarif_tambah: 0,
    pcs_tali: 0,
    tarif_tali: 0,
  },
  lipat: {
    aktif: false,
    pcs: 0,
    tarif_dasar: 0,
    tarif_listrik: 0,
    jml_plong: 0,
    pcs_plong: 0,
    tarif_plong: 0,
  },
  lain: [],
});

export const hitungNilaiJahit = (j: JahitState): number =>
  j.aktif
    ? bulat2(
        angka(j.pcs) * (angka(j.tarif_dasar) + angka(j.tarif_listrik)) +
          angka(j.pcs_tambah) * angka(j.tarif_tambah) +
          angka(j.pcs_tali) * angka(j.tarif_tali),
      )
    : 0;

export const hitungNilaiLipat = (l: LipatState): number =>
  l.aktif
    ? bulat2(
        angka(l.pcs) * (angka(l.tarif_dasar) + angka(l.tarif_listrik)) +
          angka(l.pcs_plong) * angka(l.tarif_plong),
      )
    : 0;

// Dipanggil saat SPK dipilih: simpan info SPK, isi tarif awal dari master.
export const terapkanSpandukSpk = (st: SpandukState, d: SpkServer): void => {
  const t = d.tarif ?? null;
  st.spk = {
    nomor: d.nomor,
    nama: d.nama,
    jumlah: angka(d.jumlah),
    panjang: angka(d.panjang),
    sisa: { JAHIT: angka(d.sisa?.JAHIT), LIPAT: angka(d.sisa?.LIPAT) },
    tarif: t
      ? {
          jahit: t.jahit ?? null,
          lipat: t.lipat ?? null,
          tali: t.tali ?? null,
          listrikJahit: t.listrikJahit ?? null,
          listrikLipat: t.listrikLipat ?? null,
        }
      : null,
  };
  const baru = buatSpandukKosong();
  st.jahit = baru.jahit;
  st.lipat = baru.lipat;
  st.jahit.tarif_dasar = angka(t?.jahit);
  st.jahit.tarif_listrik = angka(t?.listrikJahit);
  st.jahit.tarif_tali = angka(t?.tali);
  st.lipat.tarif_dasar = angka(t?.lipat);
  st.lipat.tarif_listrik = angka(t?.listrikLipat);
};

// Mode ubah: isi state dari data tersimpan.
export const petaSpandukDariServer = (d: SpandukServer): SpandukState => {
  const st = buatSpandukKosong();
  if (d.spk) terapkanSpandukSpk(st, d.spk);
  st.terima = { JAHIT: angka(d.terima?.JAHIT), LIPAT: angka(d.terima?.LIPAT) };
  for (const r of d.jasa || []) {
    if (r.spj_jasa === "JAHIT") {
      st.jahit = {
        aktif: true,
        pcs: angka(r.spj_pcs),
        tarif_dasar: angka(r.spj_tarif_dasar),
        tarif_listrik: angka(r.spj_tarif_listrik),
        pjg_tambah: angka(r.spj_pjg_tambah),
        pcs_tambah: angka(r.spj_pcs_tambah),
        tarif_tambah: angka(r.spj_tarif_tambah),
        pcs_tali: angka(r.spj_pcs_tali),
        tarif_tali: angka(r.spj_tarif_tali),
      };
    } else if (r.spj_jasa === "LIPAT") {
      st.lipat = {
        aktif: true,
        pcs: angka(r.spj_pcs),
        tarif_dasar: angka(r.spj_tarif_dasar),
        tarif_listrik: angka(r.spj_tarif_listrik),
        jml_plong: angka(r.spj_jml_plong),
        pcs_plong: angka(r.spj_pcs_plong),
        tarif_plong: angka(r.spj_tarif_plong),
      };
    }
  }
  st.lain = (d.lain || []).map((r) => ({
    _key: keyLain++,
    nama: r.spl_nama || "",
    jumlah: angka(r.spl_jumlah),
    nominal: angka(r.spl_nominal),
  }));
  return st;
};

// Payload ke server: hanya jasa aktif dengan pcs > 0.
export const bentukPayloadSpanduk = (st: SpandukState) => {
  const JasaRows: Record<string, number | string>[] = [];
  const j = st.jahit;
  if (j.aktif && angka(j.pcs) > 0) {
    const tambah = angka(j.pcs_tambah) > 0;
    const tali = angka(j.pcs_tali) > 0;
    JasaRows.push({
      jasa: "JAHIT",
      pcs: angka(j.pcs),
      tarif_dasar: angka(j.tarif_dasar),
      tarif_listrik: angka(j.tarif_listrik),
      pjg_tambah: tambah ? angka(j.pjg_tambah) : 0,
      pcs_tambah: tambah ? angka(j.pcs_tambah) : 0,
      tarif_tambah: tambah ? angka(j.tarif_tambah) : 0,
      pcs_tali: tali ? angka(j.pcs_tali) : 0,
      tarif_tali: tali ? angka(j.tarif_tali) : 0,
    });
  }
  const l = st.lipat;
  if (l.aktif && angka(l.pcs) > 0) {
    const plong = angka(l.pcs_plong) > 0;
    JasaRows.push({
      jasa: "LIPAT",
      pcs: angka(l.pcs),
      tarif_dasar: angka(l.tarif_dasar),
      tarif_listrik: angka(l.tarif_listrik),
      jml_plong: plong ? angka(l.jml_plong) : 0,
      pcs_plong: plong ? angka(l.pcs_plong) : 0,
      tarif_plong: plong ? angka(l.tarif_plong) : 0,
    });
  }
  const LainRows = st.lain
    .filter((r) => r.nama.trim() || angka(r.nominal) !== 0)
    .map((r) => ({
      nama: r.nama.trim(),
      jumlah: angka(r.jumlah),
      nominal: angka(r.nominal),
    }));
  return { JasaRows, LainRows };
};

// Validasi sisi klien (server memvalidasi ulang). Kembalian "" = lolos.
export const validasiSpanduk = (st: SpandukState): string => {
  const sp = st.spk;
  if (!sp) return "Isi SPK dengan benar.";
  const j = st.jahit;
  const l = st.lipat;
  const pakaiJahit = j.aktif && angka(j.pcs) > 0;
  const pakaiLipat = l.aktif && angka(l.pcs) > 0;
  if (!pakaiJahit && !pakaiLipat)
    return "Isi minimal satu jasa (jahit atau lipat) dengan pcs lebih dari 0.";

  if (pakaiJahit) {
    if (angka(j.pcs) > sp.sisa.JAHIT)
      return `Pcs jahit melebihi sisa SPK (${sp.sisa.JAHIT}).`;
    if (angka(j.pcs) < st.terima.JAHIT)
      return `Pcs jahit tidak boleh kurang dari yang sudah diterima (${st.terima.JAHIT}).`;
    if (angka(j.tarif_dasar) <= 0) return "Tarif dasar jahit belum diisi.";
    if (angka(j.tarif_listrik) < 0)
      return "Upah listrik jahit tidak boleh minus.";
    if (angka(j.pcs_tambah) > angka(j.pcs))
      return "Pcs jahit tambahan melebihi pcs jahit.";
    if (
      angka(j.pcs_tambah) > 0 &&
      (angka(j.pjg_tambah) <= 0 || angka(j.tarif_tambah) <= 0)
    )
      return "Jahit tambahan: panjang dan tarif tambahan wajib diisi.";
    if (angka(j.pcs_tali) > angka(j.pcs))
      return "Pcs tambah tali melebihi pcs jahit.";
    if (angka(j.pcs_tali) > 0 && angka(j.tarif_tali) <= 0)
      return "Tambah tali: tarif wajib diisi.";
  }
  if (pakaiLipat) {
    if (angka(l.pcs) > sp.sisa.LIPAT)
      return `Pcs lipat melebihi sisa SPK (${sp.sisa.LIPAT}).`;
    if (angka(l.pcs) < st.terima.LIPAT)
      return `Pcs lipat tidak boleh kurang dari yang sudah diterima (${st.terima.LIPAT}).`;
    if (angka(l.tarif_dasar) <= 0) return "Tarif dasar lipat belum diisi.";
    if (angka(l.tarif_listrik) < 0)
      return "Upah listrik lipat tidak boleh minus.";
    if (angka(l.pcs_plong) > angka(l.pcs))
      return "Pcs plong melebihi pcs lipat.";
    if (angka(l.pcs_plong) > 0) {
      const n = angka(l.jml_plong);
      if (!Number.isInteger(n) || n < 1 || n > 10)
        return "Jumlah plong harus 1 sampai 10.";
      if (angka(l.tarif_plong) <= 0) return "Tarif plong wajib diisi.";
    }
  }
  for (const r of st.lain) {
    const ada = r.nama.trim() || angka(r.nominal) !== 0;
    if (!ada) continue;
    if (!r.nama.trim()) return "Nama biaya lain-lain wajib diisi.";
    if (angka(r.jumlah) <= 0)
      return `Jumlah biaya "${r.nama.trim()}" harus lebih dari 0.`;
    if (angka(r.nominal) < 0)
      return `Nominal biaya "${r.nama.trim()}" tidak boleh minus.`;
  }
  return "";
};
</script>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useToast } from "vue-toastification";
import api from "@/services/api";
import { IconPlus, IconTrash } from "@tabler/icons-vue";

const props = defineProps<{
  tanggal: string;
  canEdit: boolean;
}>();
const s = defineModel<SpandukState>({ required: true });
const statusPpn = defineModel<number>("statusPpn", { required: true });
const ppn = defineModel<number>("ppn", { required: true });

const toast = useToast();

const fmt = (v: number, d = 0) =>
  Number(v || 0).toLocaleString("id-ID", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const sel = (e: FocusEvent) => (e.target as HTMLInputElement).select();
const centang = (e: Event) => (e.target as HTMLInputElement).checked;

// ── Aktif / nonaktif jasa ──────────────────────────────────────────────
const toggleJahit = (on: boolean) => {
  const j = s.value.jahit;
  j.aktif = on;
  j.pcs = on ? Math.max(s.value.spk?.sisa.JAHIT ?? 0, 0) : 0;
};
const toggleLipat = (on: boolean) => {
  const l = s.value.lipat;
  l.aktif = on;
  l.pcs = on ? Math.max(s.value.spk?.sisa.LIPAT ?? 0, 0) : 0;
};

// ── Tarif dari master (tier terdekat di bawahnya) ──────────────────────
const tambahKosong = ref(false);
const plongKosong = ref(false);

const muatTarif = async (jenis: "tambah" | "plong") => {
  const sp = s.value.spk;
  if (!sp) return;
  const j = s.value.jahit;
  const l = s.value.lipat;
  if (jenis === "tambah" && angka(j.pjg_tambah) <= 0) {
    j.tarif_tambah = 0;
    tambahKosong.value = false;
    return;
  }
  if (jenis === "plong" && angka(l.jml_plong) <= 0) {
    l.tarif_plong = 0;
    plongKosong.value = false;
    return;
  }
  try {
    const r = await api.get("/garmen/po-jasa-form/spanduk/tarif", {
      params: {
        tanggal: props.tanggal,
        panjang: sp.panjang,
        pjgTambah: jenis === "tambah" ? j.pjg_tambah : 0,
        jmlPlong: jenis === "plong" ? l.jml_plong : 0,
      },
    });
    const d = r.data.data as {
      jahitTambah: number | null;
      plong: number | null;
    };
    if (jenis === "tambah") {
      j.tarif_tambah = d.jahitTambah ?? 0;
      tambahKosong.value = d.jahitTambah == null;
    } else {
      l.tarif_plong = d.plong ?? 0;
      plongKosong.value = d.plong == null;
    }
  } catch {
    toast.error("Gagal memuat tarif dari master.");
  }
};

// ── Biaya lain-lain ────────────────────────────────────────────────────
const tambahLain = () => s.value.lain.push(buatLain());
const hapusLain = (i: number) => s.value.lain.splice(i, 1);
const totalLain = (r: LainRow) => angka(r.jumlah) * angka(r.nominal);

// ── Ringkasan ──────────────────────────────────────────────────────────
const nilaiJahit = computed(() => hitungNilaiJahit(s.value.jahit));
const nilaiLipat = computed(() => hitungNilaiLipat(s.value.lipat));
const ringkas = computed(() => {
  const jasa = nilaiJahit.value + nilaiLipat.value;
  const lain = s.value.lain.reduce((a, r) => a + totalLain(r), 0);
  const total = jasa + lain;
  const pcs =
    (s.value.jahit.aktif ? angka(s.value.jahit.pcs) : 0) +
    (s.value.lipat.aktif ? angka(s.value.lipat.pcs) : 0);
  const nilaiPpn = statusPpn.value === 1 ? (total * angka(ppn.value)) / 100 : 0;
  return {
    jasa,
    lain,
    total,
    pcs,
    rata: pcs > 0 ? total / pcs : 0,
    nilaiPpn,
    grand: total + nilaiPpn,
  };
});

const ubahPpn = () => {
  ppn.value = statusPpn.value === 1 ? 11 : 0;
};
</script>

<template>
  <div class="sp-wrap">
    <div v-if="!s.spk" class="sp-empty">
      Pilih SPK (divisi 1) terlebih dahulu.
    </div>

    <template v-else>
      <div class="sp-info">
        <span
          >Panjang SPK: <b>{{ fmt(s.spk.panjang, 2) }}</b></span
        >
        <span
          >Jumlah SPK: <b>{{ fmt(s.spk.jumlah) }}</b></span
        >
        <span
          >Sisa Jahit: <b>{{ fmt(s.spk.sisa.JAHIT) }}</b></span
        >
        <span
          >Sisa Lipat: <b>{{ fmt(s.spk.sisa.LIPAT) }}</b></span
        >
      </div>

      <div class="sp-cards">
        <!-- ══ JASA JAHIT ══ -->
        <section class="sp-card">
          <label class="sp-head">
            <input
              type="checkbox"
              :checked="s.jahit.aktif"
              :disabled="!canEdit"
              @change="toggleJahit(centang($event))"
            />
            Jasa Jahit
          </label>
          <fieldset class="sp-body" :disabled="!canEdit || !s.jahit.aktif">
            <label class="sp-lb">Pcs</label>
            <input
              v-model.number="s.jahit.pcs"
              type="number"
              min="0"
              class="sp-in"
              :class="{ 'sp-err': s.jahit.pcs > s.spk.sisa.JAHIT }"
              @focus="sel"
            />
            <label class="sp-lb">Tarif dasar /pcs</label>
            <input
              v-model.number="s.jahit.tarif_dasar"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />
            <span v-if="s.spk.tarif?.jahit == null" class="sp-note">
              Panjang SPK di bawah tier terendah, isi tarif manual.
            </span>
            <label class="sp-lb">Upah listrik /pcs</label>
            <input
              v-model.number="s.jahit.tarif_listrik"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />

            <div class="sp-sub">Jahit tambahan</div>
            <label class="sp-lb">Panjang tambah (m)</label>
            <input
              v-model.number="s.jahit.pjg_tambah"
              type="number"
              min="0"
              step="0.1"
              class="sp-in"
              @focus="sel"
              @change="muatTarif('tambah')"
            />
            <label class="sp-lb">Pcs tambahan</label>
            <input
              v-model.number="s.jahit.pcs_tambah"
              type="number"
              min="0"
              class="sp-in"
              :class="{ 'sp-err': s.jahit.pcs_tambah > s.jahit.pcs }"
              @focus="sel"
            />
            <label class="sp-lb">Tarif tambahan /pcs</label>
            <input
              v-model.number="s.jahit.tarif_tambah"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />
            <span v-if="tambahKosong" class="sp-note">
              Tarif untuk panjang ini tidak ada di master, isi manual.
            </span>

            <div class="sp-sub">Tambah tali</div>
            <label class="sp-lb">Pcs tambah tali</label>
            <input
              v-model.number="s.jahit.pcs_tali"
              type="number"
              min="0"
              class="sp-in"
              :class="{ 'sp-err': s.jahit.pcs_tali > s.jahit.pcs }"
              @focus="sel"
            />
            <label class="sp-lb">Tarif tali /pcs</label>
            <input
              v-model.number="s.jahit.tarif_tali"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />
          </fieldset>
          <div class="sp-nilai">
            <span>Nilai jasa jahit</span>
            <b>{{ fmt(nilaiJahit, 2) }}</b>
          </div>
        </section>

        <!-- ══ JASA LIPAT ══ -->
        <section class="sp-card">
          <label class="sp-head">
            <input
              type="checkbox"
              :checked="s.lipat.aktif"
              :disabled="!canEdit"
              @change="toggleLipat(centang($event))"
            />
            Jasa Lipat
          </label>
          <fieldset class="sp-body" :disabled="!canEdit || !s.lipat.aktif">
            <label class="sp-lb">Pcs</label>
            <input
              v-model.number="s.lipat.pcs"
              type="number"
              min="0"
              class="sp-in"
              :class="{ 'sp-err': s.lipat.pcs > s.spk.sisa.LIPAT }"
              @focus="sel"
            />
            <label class="sp-lb">Tarif dasar /pcs</label>
            <input
              v-model.number="s.lipat.tarif_dasar"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />
            <span v-if="s.spk.tarif?.lipat == null" class="sp-note">
              Panjang SPK di bawah tier terendah, isi tarif manual.
            </span>
            <label class="sp-lb">Upah listrik /pcs</label>
            <input
              v-model.number="s.lipat.tarif_listrik"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />

            <div class="sp-sub">Plong / kemplong</div>
            <label class="sp-lb">Jumlah plong (1-10)</label>
            <input
              v-model.number="s.lipat.jml_plong"
              type="number"
              min="0"
              max="10"
              class="sp-in"
              @focus="sel"
              @change="muatTarif('plong')"
            />
            <label class="sp-lb">Pcs kena plong</label>
            <input
              v-model.number="s.lipat.pcs_plong"
              type="number"
              min="0"
              class="sp-in"
              :class="{ 'sp-err': s.lipat.pcs_plong > s.lipat.pcs }"
              @focus="sel"
            />
            <label class="sp-lb">Tarif plong /pcs</label>
            <input
              v-model.number="s.lipat.tarif_plong"
              type="number"
              min="0"
              class="sp-in"
              @focus="sel"
            />
            <span v-if="plongKosong" class="sp-note">
              Tarif untuk jumlah plong ini tidak ada di master, isi manual.
            </span>
          </fieldset>
          <div class="sp-nilai">
            <span>Nilai jasa lipat</span>
            <b>{{ fmt(nilaiLipat, 2) }}</b>
          </div>
        </section>
      </div>

      <!-- ══ BIAYA LAIN-LAIN ══ -->
      <section class="sp-lain">
        <div class="sp-lain-head">
          <span class="sp-title">Biaya Lain-lain</span>
          <button
            v-if="canEdit"
            type="button"
            class="sp-btn"
            @click="tambahLain"
          >
            <IconPlus :size="12" /> Tambah
          </button>
        </div>
        <table class="sp-tbl">
          <thead>
            <tr>
              <th class="w-no">No</th>
              <th>Nama</th>
              <th class="w-num">Jumlah</th>
              <th class="w-nom">Nominal</th>
              <th class="w-nom">Total</th>
              <th v-if="canEdit" class="w-del"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!s.lain.length">
              <td :colspan="canEdit ? 6 : 5" class="sp-kosong">
                Tidak ada biaya lain-lain.
              </td>
            </tr>
            <tr v-for="(r, i) in s.lain" :key="r._key">
              <td class="tc">{{ i + 1 }}</td>
              <td>
                <input v-model="r.nama" class="sp-ci" :readonly="!canEdit" />
              </td>
              <td>
                <input
                  v-model.number="r.jumlah"
                  type="number"
                  min="0"
                  class="sp-ci tr"
                  :readonly="!canEdit"
                  @focus="sel"
                />
              </td>
              <td>
                <input
                  v-model.number="r.nominal"
                  type="number"
                  min="0"
                  class="sp-ci tr"
                  :readonly="!canEdit"
                  @focus="sel"
                />
              </td>
              <td class="tr">{{ fmt(totalLain(r), 2) }}</td>
              <td v-if="canEdit" class="tc">
                <button type="button" class="sp-del" @click="hapusLain(i)">
                  <IconTrash :size="11" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- ══ RINGKASAN ══ -->
      <section class="sp-sum">
        <div class="sp-sum-row">
          <span>Total pcs</span><b>{{ fmt(ringkas.pcs) }}</b>
        </div>
        <div class="sp-sum-row">
          <span>Total jasa</span><b>{{ fmt(ringkas.jasa, 2) }}</b>
        </div>
        <div class="sp-sum-row">
          <span>Biaya lain-lain</span><b>{{ fmt(ringkas.lain, 2) }}</b>
        </div>
        <div class="sp-sum-row sp-strong">
          <span>Total</span><b>{{ fmt(ringkas.total, 2) }}</b>
        </div>
        <div class="sp-sum-row">
          <span>Tarif rata-rata /pcs</span><b>{{ fmt(ringkas.rata, 4) }}</b>
        </div>
        <div class="sp-sum-row">
          <span class="sp-ppn">
            <input
              v-model="statusPpn"
              type="checkbox"
              :true-value="1"
              :false-value="0"
              :disabled="!canEdit"
              @change="ubahPpn"
            />
            PPN
            <input
              v-if="statusPpn === 1"
              v-model.number="ppn"
              type="number"
              min="0"
              class="sp-in sp-ppn-in"
              :readonly="!canEdit"
              @focus="sel"
            />
            <template v-if="statusPpn === 1">%</template>
          </span>
          <b>{{ fmt(ringkas.nilaiPpn, 2) }}</b>
        </div>
        <div class="sp-sum-row sp-strong">
          <span>Total + PPN</span><b>{{ fmt(ringkas.grand, 2) }}</b>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.sp-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 11px;
  overflow: auto;
  min-height: 0;
}
.sp-empty {
  padding: 16px;
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
}
.sp-info {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding: 4px 8px;
  background: #e3f2fd;
  border-radius: 3px;
  color: #0d47a1;
}
.sp-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 8px;
}
.sp-card {
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  background: #fff;
  display: flex;
  flex-direction: column;
}
.sp-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: #1565c0;
  color: #fff;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-radius: 3px 3px 0 0;
}
.sp-body {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  align-items: center;
  gap: 4px 6px;
  padding: 6px 8px;
  border: none;
  margin: 0;
  min-inline-size: 0;
}
.sp-body:disabled {
  opacity: 0.55;
}
.sp-lb {
  color: #444;
  font-weight: 500;
}
.sp-sub {
  grid-column: 1 / -1;
  margin-top: 4px;
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  border-bottom: 1px solid #e0e0e0;
}
.sp-note {
  grid-column: 1 / -1;
  font-size: 10px;
  color: #e65100;
}
.sp-in {
  height: 22px;
  width: 100%;
  max-width: 130px;
  box-sizing: border-box;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 5px;
  font-size: 11px;
  text-align: right;
  background: #fff;
  outline: none;
  font-family: inherit;
}
.sp-in:focus {
  border-color: #1565c0;
}
.sp-in:disabled,
.sp-in[readonly] {
  background: #f0f0f0;
}
.sp-err {
  border-color: #c62828;
  background: #ffebee;
}
.sp-nilai {
  display: flex;
  justify-content: space-between;
  padding: 4px 8px;
  margin-top: auto;
  background: #fffde7;
  border-top: 1px solid #e0e0e0;
}
.sp-lain {
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  background: #fff;
}
.sp-lain-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
}
.sp-title {
  font-size: 10px;
  font-weight: 700;
  color: #1565c0;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.sp-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  border: 1px solid #1565c0;
  border-radius: 3px;
  background: #e3f2fd;
  color: #1565c0;
  font-size: 11px;
  cursor: pointer;
}
.sp-btn:hover {
  background: #bbdefb;
}
.sp-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.sp-tbl th {
  background: #1565c0;
  color: #fff;
  padding: 3px 4px;
  font-weight: 700;
  white-space: nowrap;
}
.sp-tbl td {
  padding: 2px 4px;
  border-bottom: 1px solid #e0e0e0;
}
.w-no {
  width: 36px;
}
.w-num {
  width: 80px;
}
.w-nom {
  width: 110px;
}
.w-del {
  width: 30px;
}
.sp-ci {
  width: 100%;
  height: 20px;
  box-sizing: border-box;
  border: 1px solid transparent;
  background: transparent;
  font-size: 11px;
  padding: 0 3px;
  outline: none;
  font-family: inherit;
}
.sp-ci:focus {
  border-color: #1565c0;
  background: #fff;
}
.sp-del {
  border: none;
  background: transparent;
  color: #c62828;
  cursor: pointer;
  display: inline-flex;
}
.sp-kosong {
  padding: 10px;
  text-align: center;
  color: #9e9e9e;
  font-style: italic;
}
.sp-sum {
  align-self: flex-end;
  width: 100%;
  max-width: 340px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  background: #fff;
  padding: 4px 8px;
}
.sp-sum-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 2px 0;
}
.sp-strong {
  font-weight: 700;
  border-top: 1px solid #e0e0e0;
  color: #0d47a1;
}
.sp-ppn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.sp-ppn-in {
  width: 50px;
}
.tr {
  text-align: right;
}
.tc {
  text-align: center;
}
</style>
