<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import {
    IconTools,
    IconPlus,
    IconTrash,
    IconSearch,
    IconAlertTriangle,
    IconClock,
    IconCircleCheck,
    IconCircleX,
    IconPrinter,
} from "@tabler/icons-vue";
import api from "@/services/api";

import SpkLookupModal from "@/modal/SpkLookupModal.vue";
import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";

const route = useRoute();
const router = useRouter();

// Cabang PO Jasa MMT dikunci di P05.
const cabangBoleh = computed(() => ["P05"]);
// PO lama dengan cabang lain tetap tampil apa adanya (pilihan dikunci, tidak bisa diganti)
const cabangTampil = computed(() =>
    formData.value.cab && formData.value.cab !== "P05"
        ? [formData.value.cab]
        : ["P05"],
);

type Satuan = "M2" | "PCS" | "TITIK";

interface KerjaRow {
    jenis: string;
    satuan: Satuan;
    titik: number; // dipakai bila satuan = TITIK
    tarif: number;
    output: number; // jumlah lembar
}

interface KomponenRow {
    nama: string;
    qty: number;
    satuan: string;
}

// Satu PO = satu SPK. Laporan tarif mitra / kwitansi menggabungkan beberapa PO di halaman browse.
interface PoJasaForm {
    nomor: string;
    tanggal: string;
    cab: string;
    gdgAsal: string;
    supKode: string;
    supNama: string;
    supAlamat: string;
    supRekening: string;
    spkNomor: string;
    spkNama: string;
    panjang: number;
    lebar: number;
    jumlahSpk: number;
    finishing: string;
    keterangan: string;
    kerja: KerjaRow[];
    komponen: KomponenRow[];
}

const API_URL = "/mmt/po-jasa-mmt";

// Jenis pekerjaan mengikuti Excel "Laporan Tarif Mitra Finishing".
// tarifDefault = isian awal tarif @ (Rp) pada PO baru; tetap bisa diubah manual.
const JENIS_KERJA: { jenis: string; satuan: Satuan; tarifDefault: number }[] = [
    { jenis: "SEAMING", satuan: "M2", tarifDefault: 75 },
    { jenis: "LIPAT/GULUNG", satuan: "M2", tarifDefault: 50 },
    { jenis: "PACKING", satuan: "M2", tarifDefault: 75 },
    { jenis: "MATA AYAM", satuan: "TITIK", tarifDefault: 40 },
];
const SATUAN_OPSI: { value: Satuan; label: string }[] = [
    { value: "M2", label: "/m²" },
    { value: "PCS", label: "/pcs" },
    { value: "TITIK", label: "/titik" },
];

const todayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const newKerja = (): KerjaRow[] =>
    JENIS_KERJA.map((j) => ({
        jenis: j.jenis,
        satuan: j.satuan,
        titik: 0,
        tarif: j.tarifDefault,
        output: 0,
    }));

const initialData: PoJasaForm = {
    nomor: "AUTO",
    tanggal: todayStr(),
    cab: "P05",
    gdgAsal: "",
    supKode: "",
    supNama: "",
    supAlamat: "",
    supRekening: "",
    spkNomor: "",
    spkNama: "",
    panjang: 0,
    lebar: 0,
    jumlahSpk: 0,
    finishing: "",
    keterangan: "",
    kerja: newKerja(),
    komponen: [{ nama: "", qty: 0, satuan: "pcs" }],
};

// --- Status approval / kunci periode ---
const xminta5 = ref<"WAIT" | "ACC" | "TOLAK" | "">("");
const xurut5 = ref(0);
const zCloseDate = ref<string | null>(null);

// Cabang PO baru selalu P05
initialData.cab = "P05";

// Gudang asal: daftar gudang terkait MMT dari master gudang (server)
const gudangAsalList = ref<{ Kode: string; Nama: string }[]>([]);
const gudangAsalAktif = ref(false);
const loadGudangAsal = async () => {
    try {
        const res = await api.get(`${API_URL}/gudang-asal`);
        gudangAsalList.value = res.data?.items || [];
        gudangAsalAktif.value = !!res.data?.aktif;
    } catch {
        gudangAsalList.value = [];
    }
};

const isSpkModalVisible = ref(false);
const isSupplierModalVisible = ref(false);
const isSyncingSpk = ref(false);

// --- Perhitungan (sama dengan server: output x basis x tarif) ---
const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

const basisOf = (k: KerjaRow): number => {
    if (k.satuan === "M2")
        return (
            (Number(formData.value.panjang) || 0) *
            (Number(formData.value.lebar) || 0)
        );
    if (k.satuan === "TITIK") return Number(k.titik) || 0;
    return 1;
};

const upahOf = (k: KerjaRow): number =>
    round2((Number(k.output) || 0) * basisOf(k) * (Number(k.tarif) || 0));

const totalUpah = computed(() =>
    round2(formData.value.kerja.reduce((s, k) => s + upahOf(k), 0)),
);
// Sama dengan ROUNDUP(total, -2) di Excel.
const totalPembulatan = computed(() => Math.ceil(totalUpah.value / 100) * 100);

const isPeriodClosed = computed(() => {
    if (!zCloseDate.value) return false;
    try {
        return (
            new Date(formData.value.tanggal) < new Date(zCloseDate.value) &&
            xminta5.value !== "ACC"
        );
    } catch {
        return false;
    }
});

const isFormReadOnly = computed(
    () => ["WAIT", "TOLAK"].includes(xminta5.value) || isPeriodClosed.value,
);

// Baris yang tidak bisa dihitung (output terisi tapi basis/tarif kosong)
const barisBermasalah = computed(() => {
    const out: string[] = [];
    for (const k of formData.value.kerja) {
        if (!(Number(k.output) > 0)) continue;
        if (!(basisOf(k) > 0))
            out.push(
                `${k.jenis}: ${k.satuan === "M2" ? "panjang x lebar SPK" : "jumlah titik"} kosong`,
            );
        else if (!(Number(k.tarif) > 0)) out.push(`${k.jenis}: tarif kosong`);
    }
    return out;
});

const fmt = (n: number | string | null | undefined) =>
    new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(Number(n) || 0);

const fmtBasis = (k: KerjaRow) => {
    const b = basisOf(k);
    return b > 0 ? String(Math.round(b * 10000) / 10000) : "-";
};

// Rekening mitra: hanya terisi bila user berhak melihat (diputuskan server).
const fmtRekening = (r?: any) =>
    r?.Rekening
        ? `${r.Bank || ""} ${r.Rekening}${r.AtasNama ? ` a/n ${r.AtasNama}` : ""}`.trim()
        : "";

// --- useForm ---
const {
    isEditMode,
    isLoading,
    isSaving,
    formData,
    showSaveDialog,
    showCancelDialog,
    showCloseDialog,
    executeSave,
    executeCancel,
    executeClose,
} = useForm<PoJasaForm>({
    menuId: "102",
    initialData,
    fetchApi: async () => {
        const nomor = String(route.params.nomor);
        const res = await api.get(`${API_URL}/${encodeURIComponent(nomor)}`);
        const data = res.data;
        const h = data.header || {};

        try {
            const pinRes = await api.get(
                `${API_URL}/check-pin/${encodeURIComponent(nomor)}`,
            );
            const pin = pinRes.data?.data || pinRes.data;
            if (pin) {
                xurut5.value = Number(pin.pin_urut) || 0;
                const acc = pin.pin_acc ?? "";
                const dipakai = pin.pin_dipakai ?? "";
                if (acc === "" && dipakai === "") xminta5.value = "WAIT";
                else if (acc === "Y" && dipakai === "") xminta5.value = "ACC";
                else if (acc === "N") xminta5.value = "TOLAK";
                else xminta5.value = "";
            } else {
                xminta5.value = "";
                xurut5.value = 0;
            }
        } catch {
            xminta5.value = "";
        }

        const tgl = (v: any) => (v ? String(v).substring(0, 10) : "");
        // Baris kerja tersimpan dipetakan ke 4 baris tetap; titik = basis tersimpan.
        const kerja = newKerja().map((base) => {
            const saved = (data.kerja || []).find(
                (k: any) => k.jenis === base.jenis,
            );
            if (!saved) return base;
            const satuan = saved.satuan as Satuan;
            return {
                jenis: base.jenis,
                satuan,
                titik: satuan === "TITIK" ? Number(saved.basis) || 0 : 0,
                tarif: Number(saved.tarif) || 0,
                output: Number(saved.output) || 0,
            };
        });

        rekeningTerkunci.value = !!data.rekeningTerkunci;
        return {
            nomor: h.poe_nomor,
            tanggal: tgl(h.poe_tanggal),
            cab: h.poe_cab || "P05",
            gdgAsal: h.poe_gdgp_kode || "",
            supKode: h.poe_sup || "",
            supNama: h.Sup_nama || "",
            supAlamat: h.sup_alamat || "",
            supRekening: fmtRekening(data.rekening?.[0]),
            spkNomor: h.poe_spk_nomor || "",
            spkNama: h.spk_nama || "",
            panjang: Number(h.spk_panjang) || 0,
            lebar: Number(h.spk_lebar) || 0,
            jumlahSpk: Number(h.spk_jumlah) || 0,
            finishing: h.spk_finishing || "",
            keterangan: h.poe_ket || "",
            kerja,
            komponen:
                (data.komponen || []).length > 0
                    ? data.komponen.map((k: any) => ({
                          nama: k.nama,
                          qty: Number(k.qty) || 0,
                          satuan: k.satuan || "",
                      }))
                    : [{ nama: "", qty: 0, satuan: "pcs" }],
        };
    },
    submitApi: async (d) => {
        if (!d.supKode.trim())
            throw new Error(
                "Mitra / vendor harus dipilih dari master (tombol cari).",
            );
        if (!d.spkNomor.trim()) throw new Error("Nomor SPK harus diisi.");
        if (barisBermasalah.value.length > 0)
            throw new Error(
                `Lengkapi dulu: ${barisBermasalah.value.join("; ")}`,
            );
        if (!(totalUpah.value > 0))
            throw new Error(
                "Total upah masih 0. Isi output (lembar) dan tarif.",
            );

        const isEdit = Boolean(
            route.params.nomor || (d.nomor && d.nomor !== "AUTO"),
        );
        return await api.post(`${API_URL}/save`, {
            isEditMode: isEdit,
            poe_nomor: isEdit && d.nomor !== "AUTO" ? d.nomor : null,
            poe_tanggal: d.tanggal,
            poe_cab: d.cab || "P05",
            poe_gdgp_kode: d.gdgAsal || "",
            poe_sup: d.supKode,
            poe_spk_nomor: d.spkNomor,
            poe_ket: d.keterangan,
            xminta5: xminta5.value,
            xurut5: xurut5.value,
            kerja: d.kerja,
            komponen: d.komponen.filter(
                (k) => k.nama.trim() !== "" && Number(k.qty) > 0,
            ),
        });
    },
    onSuccessRoute: "/mmt/finance/po-jasa",
});

// --- SPK: pilih dari lookup lalu ambil data lengkap (P x L, jumlah) dari server ---
const openSpkLookup = () => {
    if (isFormReadOnly.value) return;
    isSpkModalVisible.value = true;
};

// Output awal tiap item kerja = jumlah order SPK; tetap bisa diubah manual.
const isiOutputDariOrder = () => {
    const jml = Number(formData.value.jumlahSpk) || 0;
    if (jml <= 0) return;
    formData.value.kerja.forEach((k) => {
        k.output = jml;
    });
};

const handleSpkSelect = async (payload: any) => {
    if (!payload) return;
    const spk = payload.raw || payload.item || payload;
    const noSpk = spk.Spk || spk.SPK || spk.spk || spk.spk_nomor || "";
    if (!noSpk) return;
    isSpkModalVisible.value = false;
    isSyncingSpk.value = true;
    try {
        const res = await api.get(
            `${API_URL}/sync-spk/${encodeURIComponent(noSpk)}`,
        );
        const s = res.data?.data?.spk;
        if (!s) throw new Error("not found");
        formData.value.spkNomor = s.SPK || noSpk;
        formData.value.spkNama = s.Nama || "";
        formData.value.panjang = Number(s.Panjang) || 0;
        formData.value.lebar = Number(s.Lebar) || 0;
        formData.value.jumlahSpk = Number(s.Jumlah) || 0;
        formData.value.finishing = s.Finishing || "";
        isiOutputDariOrder();
        const cab = String(s.Cabang || "")
            .trim()
            .toUpperCase();
        if (cab && cabangBoleh.value.includes(cab)) formData.value.cab = cab;
    } catch {
        formData.value.spkNomor = noSpk;
        formData.value.spkNama = spk.Nama || spk.nama || "";
        formData.value.panjang = Number(spk.Panjang || spk.panjang || 0);
        formData.value.lebar = Number(spk.Lebar || spk.lebar || 0);
        formData.value.jumlahSpk = Number(spk.Jumlah || spk.jumlah || 0);
        formData.value.finishing = spk.Finishing || spk.finishing || "";
        isiOutputDariOrder();
    } finally {
        isSyncingSpk.value = false;
    }
};

// Rekening dikosongkan server untuk bagian yang tidak berwenang; tampilkan keterangannya agar tidak membingungkan
const rekeningTerkunci = ref(false);
const rekeningTampil = computed(() =>
    rekeningTerkunci.value && formData.value.supKode
        ? "(Disembunyikan)"
        : formData.value.supRekening,
);

// --- Cari mitra berdasarkan nama (ketik di kolom Mitra) ---
// Teks yang diketik bukan data: kode mitra baru terisi setelah memilih dari hasil master supplier.
const supQuery = ref("");
const supHasil = ref<any[]>([]);
const supBuka = ref(false);
const supMencari = ref(false);
let supTimer: ReturnType<typeof setTimeout> | null = null;
let supSeq = 0;

watch(
    () => formData.value.supNama,
    (n) => {
        supQuery.value = n || "";
    },
    { immediate: true },
);

const cariSupplier = async (q: string) => {
    const seq = ++supSeq;
    supMencari.value = true;
    try {
        const res = await api.get(`${API_URL}/mitra`, {
            params: { q, page: 1, limit: 30 },
        });
        if (seq !== supSeq) return; // hasil ketikan lama diabaikan
        const baris: any[] = res.data?.data?.items ?? [];
        // Satu supplier tampil sekali (supplier dengan banyak rekening dipilih lewat tombol cari)
        const sudah = new Set<string>();
        supHasil.value = baris.filter((b) =>
            sudah.has(b.Kode) ? false : (sudah.add(b.Kode), true),
        );
    } catch {
        if (seq === supSeq) supHasil.value = [];
    } finally {
        if (seq === supSeq) supMencari.value = false;
    }
};

const onKetikMitra = (e: Event) => {
    if (isFormReadOnly.value) return;
    const q = (e.target as HTMLInputElement).value;
    supQuery.value = q;
    // Mengetik membatalkan pilihan sebelumnya: mitra wajib dari master
    formData.value.supKode = "";
    formData.value.supNama = "";
    formData.value.supAlamat = "";
    formData.value.supRekening = "";
    supBuka.value = true;
    if (supTimer) clearTimeout(supTimer);
    if (q.trim().length < 2) {
        supHasil.value = [];
        return;
    }
    supTimer = setTimeout(() => cariSupplier(q.trim()), 300);
};

const pilihMitraDariHasil = (sup: any) => {
    handleSupplierSelect(sup);
    supBuka.value = false;
};

const tutupHasilMitra = () => {
    // Beri waktu klik pada hasil sebelum daftar ditutup
    setTimeout(() => {
        supBuka.value = false;
        if (!formData.value.supKode)
            supQuery.value = formData.value.supNama || "";
    }, 150);
};

// --- Handlers Mitra ---
const openSupplierSearch = () => {
    if (isFormReadOnly.value) return;
    isSupplierModalVisible.value = true;
};

const handlePrint = () => {
    if (!formData.value.nomor || formData.value.nomor === "AUTO") return;
    router.push(
        `/mmt/finance/po-jasa/print/${encodeURIComponent(formData.value.nomor)}`,
    );
};

const handleSupplierSelect = (sup: any) => {
    if (!sup) return;
    formData.value.supKode = sup.Kode || sup.kode || "";
    formData.value.supNama = sup.Nama || sup.nama || "";
    formData.value.supAlamat = sup.Alamat || sup.alamat || "";
    formData.value.supRekening = fmtRekening(sup);
    rekeningTerkunci.value = !!sup.RekeningTerkunci;
    isSupplierModalVisible.value = false;
};

// --- Komponen kwitansi ---
const addKomponen = () =>
    formData.value.komponen.push({ nama: "", qty: 0, satuan: "pcs" });
const removeKomponen = (idx: number) => {
    formData.value.komponen.splice(idx, 1);
    if (formData.value.komponen.length === 0) addKomponen();
};

const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === "F1") {
        e.preventDefault();
        openSpkLookup();
    }
};

onMounted(async () => {
    window.addEventListener("keydown", handleKeydown);
    loadGudangAsal();
    try {
        const res = await api.get(`${API_URL}/date-close/PO JASA MMT`);
        zCloseDate.value =
            res.data?.closeDate || res.data?.data?.closeDate || null;
    } catch (err) {
        console.error("Gagal memeriksa tanggal close:", err);
    }
});

onUnmounted(() => {
    window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
    <BaseForm
        :title="
            isEditMode
                ? `Ubah PO Jasa MMT — ${formData.nomor}`
                : 'Tambah PO Jasa MMT'
        "
        menu-id="102"
        :icon="IconTools"
        :is-loading="isLoading"
        :is-saving="isSaving"
        :disabled-save="isFormReadOnly || isSaving"
        item-name="PO Jasa MMT"
        desktop-mode
        v-model:show-save-dialog="showSaveDialog"
        v-model:show-cancel-dialog="showCancelDialog"
        v-model:show-close-dialog="showCloseDialog"
        @validate-save="showSaveDialog = true"
        @confirm-save="executeSave"
        @confirm-cancel="executeCancel"
        @confirm-close="executeClose"
    >
        <!-- Status & aksi tambahan di toolbar -->
        <template #header-actions-prepend>
            <span v-if="xminta5 === 'WAIT'" class="status-badge badge-wait">
                <IconClock :size="12" /> MENUNGGU ACC
            </span>
            <span v-else-if="xminta5 === 'ACC'" class="status-badge badge-acc">
                <IconCircleCheck :size="12" /> SUDAH ACC
            </span>
            <span
                v-else-if="xminta5 === 'TOLAK'"
                class="status-badge badge-tolak"
            >
                <IconCircleX :size="12" /> DITOLAK
            </span>
            <span v-if="isPeriodClosed" class="status-badge badge-closed">
                <IconAlertTriangle :size="12" /> PERIODE TUTUP
            </span>

            <v-btn
                v-if="isEditMode"
                size="x-small"
                color="teal"
                variant="elevated"
                class="text-white"
                :disabled="isSaving"
                @click="handlePrint"
            >
                <template #prepend>
                    <IconPrinter :size="14" />
                </template>
                Cetak
            </v-btn>
        </template>

        <!-- ==================== KOLOM KIRI (HEADER, MITRA, SPK) ==================== -->
        <template #left-column>
            <div class="left-column-inner">
                <!-- Section 1: Data Header Dokumen -->
                <div class="desktop-form-section header-section">
                    <div class="section-label">Data Header Dokumen</div>

                    <div class="fr">
                        <label class="lbl">Nomor PO</label>
                        <input
                            :value="formData.nomor"
                            readonly
                            class="inp ro fw flex-1 text-primary"
                            placeholder="← AUTO"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Tanggal PO</label>
                        <input
                            type="date"
                            v-model="formData.tanggal"
                            class="idate flex-1"
                            :disabled="isFormReadOnly"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Cabang</label>
                        <select
                            v-model="formData.cab"
                            class="inp flex-1"
                            disabled
                            title="Cabang PO Jasa MMT dikunci di P05"
                        >
                            <option
                                v-for="c in cabangTampil"
                                :key="c"
                                :value="c"
                            >
                                {{ c }}
                            </option>
                        </select>
                    </div>

                    <div class="fr">
                        <label class="lbl">Gdg Asal</label>
                        <select
                            v-model="formData.gdgAsal"
                            class="inp flex-1"
                            :disabled="isFormReadOnly || !gudangAsalAktif"
                            :title="
                                gudangAsalAktif
                                    ? ''
                                    : 'Belum aktif: jalankan migrasi kolom poe_gdgp_kode'
                            "
                        >
                            <option value="">- pilih gudang -</option>
                            <option
                                v-for="g in gudangAsalList"
                                :key="g.Kode"
                                :value="g.Kode"
                            >
                                {{ g.Kode }} — {{ g.Nama }}
                            </option>
                        </select>
                    </div>
                </div>

                <!-- Section 2: Mitra / Vendor Jasa -->
                <div class="desktop-form-section">
                    <div class="section-label">Mitra / Vendor Jasa</div>

                    <div class="fr">
                        <label class="lbl">Mitra</label>
                        <div class="igrp flex-1 mitra-wrap">
                            <input
                                :value="supQuery"
                                class="inp"
                                :disabled="isFormReadOnly"
                                autocomplete="off"
                                placeholder="Ketik nama mitra, atau tekan tombol cari"
                                @input="onKetikMitra"
                                @focus="supBuka = supQuery.trim().length >= 2"
                                @blur="tutupHasilMitra"
                                @keydown.esc="supBuka = false"
                            />
                            <div v-if="supBuka" class="mitra-hasil">
                                <div v-if="supMencari" class="mitra-info">
                                    Mencari...
                                </div>
                                <div
                                    v-else-if="supHasil.length === 0"
                                    class="mitra-info"
                                >
                                    Tidak ada mitra bernama "{{ supQuery }}"
                                </div>
                                <div
                                    v-for="m in supHasil"
                                    :key="m.Kode"
                                    class="mitra-item"
                                    @mousedown.prevent="pilihMitraDariHasil(m)"
                                >
                                    <span class="mitra-nama">{{ m.Nama }}</span>
                                    <span class="mitra-kode">
                                        {{ m.Kode
                                        }}<template v-if="m.Kota">
                                            · {{ m.Kota }}</template
                                        >
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                class="blkp"
                                title="Cari mitra dari master supplier"
                                :disabled="isFormReadOnly"
                                @click="openSupplierSearch"
                            >
                                <IconSearch :size="13" />
                            </button>
                        </div>
                    </div>

                    <div class="fr">
                        <label class="lbl">Alamat</label>
                        <input
                            :value="formData.supAlamat"
                            readonly
                            class="inp ro flex-1"
                            placeholder="Alamat Mitra"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Rekening</label>
                        <input
                            :value="rekeningTampil"
                            readonly
                            class="inp ro flex-1"
                            :class="{
                                'rek-terkunci':
                                    rekeningTerkunci && formData.supKode,
                            }"
                            placeholder="Rekening Mitra"
                        />
                    </div>
                </div>

                <!-- Section 3: SPK -->
                <div class="desktop-form-section">
                    <div class="section-label">SPK yang Dikerjakan</div>

                    <div class="fr">
                        <label class="lbl">No. SPK</label>
                        <div class="igrp flex-1">
                            <input
                                :value="formData.spkNomor"
                                readonly
                                class="inp ro cursor-pointer"
                                placeholder="Cari SPK (F1)..."
                                @click="openSpkLookup"
                            />
                            <button
                                type="button"
                                class="blkp"
                                title="Cari SPK (F1)"
                                :disabled="isFormReadOnly || isSyncingSpk"
                                @click="openSpkLookup"
                            >
                                <IconSearch :size="13" />
                            </button>
                        </div>
                    </div>

                    <div class="fr">
                        <label class="lbl">Nama SPK</label>
                        <input
                            :value="formData.spkNama"
                            readonly
                            class="inp ro flex-1"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Ukuran (P x L)</label>
                        <input
                            :value="`${formData.panjang} x ${formData.lebar} m`"
                            readonly
                            class="inp ro flex-1"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Jumlah Order</label>
                        <input
                            :value="fmt(formData.jumlahSpk)"
                            readonly
                            class="inp ro flex-1"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Finishing</label>
                        <textarea
                            :value="formData.finishing || '-'"
                            readonly
                            rows="3"
                            class="inp ro flex-1 inp-finishing"
                        />
                    </div>
                </div>

                <div class="left-bottom-spacer"></div>
            </div>
        </template>

        <!-- ==================== KOLOM KANAN (DETAIL & SUMMARY) ==================== -->
        <template #right-column>
            <!-- Section 1: Detail Upah Borong -->
            <div class="desktop-form-section detail-section">
                <div class="d-flex align-center justify-space-between mb-2">
                    <div class="section-label mb-0">
                        Detail Upah Borong (tarif diketik manual)
                    </div>
                </div>

                <v-alert
                    v-if="barisBermasalah.length > 0"
                    type="warning"
                    variant="tonal"
                    density="compact"
                    class="mb-2"
                >
                    Belum lengkap: {{ barisBermasalah.join("; ") }}
                </v-alert>

                <div class="tbl-wrap">
                    <table class="gt">
                        <thead>
                            <tr>
                                <th style="width: 32px" class="tc">No</th>
                                <th style="min-width: 150px">Item Kerja</th>
                                <th style="width: 92px" class="tc">Satuan</th>
                                <th style="width: 75px" class="tr">Titik</th>
                                <th style="width: 85px" class="tr">Luas/Jml</th>
                                <th style="width: 100px" class="tr">Tarif @</th>
                                <th style="width: 100px" class="tr">Output</th>
                                <th style="width: 120px" class="tr">Upah</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(k, ki) in formData.kerja" :key="ki">
                                <td class="tc ro text-caption">{{ ki + 1 }}</td>
                                <td class="ro fw">{{ k.jenis }}</td>
                                <td class="p0">
                                    <select
                                        v-model="k.satuan"
                                        class="ci tc"
                                        :disabled="isFormReadOnly"
                                    >
                                        <option
                                            v-for="o in SATUAN_OPSI"
                                            :key="o.value"
                                            :value="o.value"
                                        >
                                            {{ o.label }}
                                        </option>
                                    </select>
                                </td>
                                <td class="p0">
                                    <input
                                        v-if="k.satuan === 'TITIK'"
                                        type="number"
                                        v-model.number="k.titik"
                                        min="0"
                                        class="ci tr"
                                        :disabled="isFormReadOnly"
                                    />
                                </td>
                                <td class="tr ro text-caption">
                                    {{ fmtBasis(k) }}
                                </td>
                                <td class="p0">
                                    <div class="rp-wrap">
                                        <span class="rp-pre">Rp</span>
                                        <input
                                            type="number"
                                            v-model.number="k.tarif"
                                            min="0"
                                            class="ci tr rp-inp"
                                            :disabled="isFormReadOnly"
                                        />
                                    </div>
                                </td>
                                <td class="p0">
                                    <input
                                        type="number"
                                        v-model.number="k.output"
                                        min="0"
                                        class="ci tr"
                                        :disabled="isFormReadOnly"
                                    />
                                </td>
                                <td class="ro fw">
                                    <div class="rp-txt">
                                        <span class="rp-lbl">Rp</span>
                                        <span>{{ fmt(upahOf(k)) }}</span>
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Section 2: Komponen yang dikirim ke mitra -->
            <div class="desktop-form-section mt-2">
                <div class="d-flex align-center justify-space-between mb-2">
                    <div class="section-label mb-0">
                        Komponen yang Dikirim ke Mitra (Kwitansi)
                    </div>
                    <v-btn
                        size="x-small"
                        color="primary"
                        variant="elevated"
                        :disabled="isFormReadOnly"
                        @click="addKomponen"
                    >
                        <template #prepend>
                            <IconPlus :size="13" />
                        </template>
                        Tambah Komponen
                    </v-btn>
                </div>
                <datalist id="komponen-saran">
                    <option value="Karung Kecil" />
                    <option value="Karung Sedang" />
                    <option value="Karung Besar" />
                    <option value="Karung Super" />
                    <option value="Mata Ayam" />
                    <option value="Lakban" />
                </datalist>
                <div class="tbl-wrap" style="max-height: 220px">
                    <table class="gt">
                        <thead>
                            <tr>
                                <th style="width: 32px" class="tc">No</th>
                                <th style="min-width: 200px">Nama Komponen</th>
                                <th style="width: 110px" class="tr">Jumlah</th>
                                <th style="width: 100px">Satuan</th>
                                <th style="width: 32px" class="tc"></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(k, i) in formData.komponen" :key="i">
                                <td class="tc ro text-caption">{{ i + 1 }}</td>
                                <td class="p0">
                                    <input
                                        v-model="k.nama"
                                        class="ci"
                                        list="komponen-saran"
                                        placeholder="Nama komponen..."
                                        :disabled="isFormReadOnly"
                                    />
                                </td>
                                <td class="p0">
                                    <input
                                        type="number"
                                        v-model.number="k.qty"
                                        min="0"
                                        class="ci tr"
                                        :disabled="isFormReadOnly"
                                    />
                                </td>
                                <td class="p0">
                                    <input
                                        v-model="k.satuan"
                                        class="ci"
                                        placeholder="pcs / pack"
                                        :disabled="isFormReadOnly"
                                    />
                                </td>
                                <td class="tc p0">
                                    <button
                                        type="button"
                                        class="btn-del"
                                        title="Hapus Baris"
                                        :disabled="isFormReadOnly"
                                        @click="removeKomponen(i)"
                                    >
                                        <IconTrash :size="13" />
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Section 3: Catatan & Ringkasan -->
            <div class="desktop-form-section mt-2">
                <div class="d-flex ga-4 flex-wrap flex-md-nowrap">
                    <div class="flex-1" style="min-width: 250px">
                        <div class="section-label">Catatan / Note</div>
                        <textarea
                            v-model="formData.keterangan"
                            class="inp ta"
                            rows="3"
                            style="width: 100%; height: 74px; resize: none"
                            placeholder="Catatan tambahan untuk PO Jasa..."
                            :disabled="isFormReadOnly"
                        ></textarea>
                    </div>

                    <div style="width: 320px; flex-shrink: 0">
                        <div class="section-label">Ringkasan Biaya</div>
                        <div class="fr justify-space-between mb-1">
                            <span class="lbl-calc">Total Upah:</span>
                            <span class="val-calc fw">{{
                                fmt(totalUpah)
                            }}</span>
                        </div>
                        <div class="sec-divider my-1"></div>
                        <div class="pricing-total-card">
                            <div class="pt-sub">
                                TOTAL PEMBAYARAN (PEMBULATAN RATUSAN)
                            </div>
                            <div class="pt-val">
                                Rp {{ fmt(totalPembulatan) }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div style="height: 16px; flex-shrink: 0"></div>
        </template>
    </BaseForm>

    <SpkLookupModal
        :is-visible="isSpkModalVisible"
        @close="isSpkModalVisible = false"
        @select="handleSpkSelect"
    />
    <SupplierSearchModal
        v-model="isSupplierModalVisible"
        :endpoint="`${API_URL}/mitra`"
        @selected="handleSupplierSelect"
    />
</template>

<style scoped>
:deep(.form-grid-container.two-column) {
    --left-col-width: 370px;
    height: calc(100vh - 180px);
}
@media (max-width: 1400px) {
    :deep(.form-grid-container.two-column) {
        --left-col-width: 340px;
    }
}

*,
*::before,
*::after {
    box-sizing: border-box;
}

/* ── Left & Right Scroll Containers ── */
:deep(.left-column) {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding-right: 6px;
    padding-bottom: 36px; /* Gap aman agar tidak tertutup footer */
}

:deep(.right-column) {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding-right: 4px;
    padding-bottom: 24px;
}

/* Custom Scrollbars */
:deep(.left-column)::-webkit-scrollbar,
:deep(.right-column)::-webkit-scrollbar {
    width: 5px;
}
:deep(.left-column)::-webkit-scrollbar-track,
:deep(.right-column)::-webkit-scrollbar-track {
    background: transparent;
}
:deep(.left-column)::-webkit-scrollbar-thumb,
:deep(.right-column)::-webkit-scrollbar-thumb {
    background: #c1c1c1;
    border-radius: 3px;
}
:deep(.left-column)::-webkit-scrollbar-thumb:hover,
:deep(.right-column)::-webkit-scrollbar-thumb:hover {
    background: #999;
}

/* ── Section Cards (Manksi Desktop Standard) ── */
.desktop-form-section {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    padding: 10px 12px;
    margin-bottom: 8px;
    font-family: "Segoe UI", system-ui, sans-serif;
    font-size: 11px;
    box-sizing: border-box;
}
.header-section {
    padding-right: 32px; /* Ruang aman untuk tombol collapse panel kiri */
}
.section-label {
    font-size: 11px;
    font-weight: 700;
    color: #1565c0;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    border-bottom: 1px solid #f0f0f0;
    padding-bottom: 4px;
    margin-bottom: 8px;
}
.sec-divider {
    height: 1px;
    background: #f0f0f0;
    margin: 6px 0 7px;
}

/* ── Form Row ── */
.fr {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    min-height: 24px;
}
.fr:last-child {
    margin-bottom: 0;
}
.lbl {
    width: 95px;
    flex-shrink: 0;
    font-size: 11px;
    font-weight: 600;
    color: #444;
}
.lbl-calc {
    font-size: 11px;
    color: #555;
}
.val-calc {
    font-size: 11px;
    color: #222;
}

/* ── Standard Inputs ── */
.inp {
    height: 24px;
    border: 1px solid #ccc;
    border-radius: 3px;
    padding: 0 6px;
    font-size: 11px;
    background: white;
    outline: none;
    min-width: 0;
    box-sizing: border-box;
}
.inp-finishing {
    height: auto;
    padding: 4px 6px;
    resize: vertical;
    font-family: inherit;
}
.inp:focus {
    border-color: #1565c0;
    box-shadow: 0 0 0 1px #1565c033;
}
.inp:disabled {
    background: #f5f5f5;
    color: #999;
    cursor: not-allowed;
}
.idate {
    height: 24px;
    border: 1px solid #ccc;
    border-radius: 3px;
    padding: 0 4px;
    font-size: 11px;
    background: white;
    outline: none;
    min-width: 0;
    box-sizing: border-box;
}
.idate:focus {
    border-color: #1565c0;
}
.idate:disabled {
    background: #f5f5f5;
    color: #999;
}
.flex-1 {
    flex: 1 1 0;
    min-width: 0;
}
.ro {
    background: #f8f9fa !important;
    color: #495057 !important;
}
.fw {
    font-weight: 600;
}
.cursor-pointer {
    cursor: pointer;
}

/* ── Input Group (Lookup) ── */
.igrp {
    display: flex;
    border: 1px solid #ccc;
    border-radius: 3px;
    height: 24px;
    overflow: hidden;
    min-width: 0;
    box-sizing: border-box;
}
.rek-terkunci {
    color: #9e9e9e;
    font-style: italic;
}
.igrp.mitra-wrap {
    position: relative;
    overflow: visible; /* daftar hasil keluar dari kotak input */
}
.mitra-hasil {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: 50;
    max-height: 260px;
    overflow-y: auto;
    background: #fff;
    border: 1px solid #bdbdbd;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
}
.mitra-item {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 5px 8px;
    cursor: pointer;
    font-size: 11px;
}
.mitra-item:hover {
    background: #e3f2fd;
}
.mitra-nama {
    font-weight: 700;
}
.mitra-kode {
    color: #757575;
    white-space: nowrap;
}
.mitra-info {
    padding: 6px 8px;
    font-size: 11px;
    color: #757575;
}
.igrp .inp {
    border: none;
    border-radius: 0;
    flex: 1;
}
.blkp {
    background: #f0f0f0;
    border: none;
    border-left: 1px solid #ccc;
    height: 100%;
    padding: 0 6px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #555;
    transition: background 0.15s;
}
.blkp:hover {
    background: #e0e0e0;
    color: #1565c0;
}
.blkp:disabled {
    background: #f5f5f5;
    color: #bbb;
    cursor: not-allowed;
}

/* ── Checkbox & Radio ── */
.ck {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    cursor: pointer;
    user-select: none;
}
.ck-disabled {
    opacity: 0.5;
    cursor: default;
}

/* ── Status Badges ── */
.status-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 3px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.5px;
    margin-right: 4px;
}
.badge-wait {
    background: #fff3e0;
    color: #e65100;
    border: 1px solid #ffb74d;
}
.badge-acc {
    background: #e8f5e9;
    color: #2e7d32;
    border: 1px solid #81c784;
}
.badge-tolak {
    background: #ffebee;
    color: #c62828;
    border: 1px solid #ef9a9a;
}
.badge-closed {
    background: #f3e5f5;
    color: #6a1b9a;
    border: 1px solid #ce93d8;
}

/* ── Grand Total Highlight ── */
.pricing-total-card {
    background: #1565c0;
    color: white;
    border-radius: 5px;
    padding: 6px 12px;
    text-align: right;
}
.pt-sub {
    font-size: 10px;
    font-weight: 600;
    color: #bbdefb;
    letter-spacing: 0.5px;
}
.pt-val {
    font-size: 18px;
    font-weight: 800;
    line-height: 1.2;
}

/* ── Bottom Spacers ── */
.left-bottom-spacer {
    height: 36px;
    flex-shrink: 0;
}

/* ── MMT Desktop Compact Table Grid (gt) ── */
.tbl-wrap {
    overflow: auto;
    border: 1px solid #ccc;
    background: white;
    border-radius: 4px;
}

.gt {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
    font-size: 11px;
}

.gt th {
    background: #f5f5f5;
    border-bottom: 2px solid #ddd;
    border-right: 1px solid #e0e0e0;
    padding: 6px 6px;
    text-align: left;
    font-weight: 700;
    position: sticky;
    top: 0;
    z-index: 2;
    white-space: nowrap;
    color: #333;
}

.gt td {
    border-bottom: 1px solid #eee;
    border-right: 1px solid #f0f0f0;
    padding: 2px 4px;
    height: 26px;
    vertical-align: middle;
}

.ci {
    width: 100%;
    height: 24px;
    border: none;
    outline: none;
    padding: 0 4px;
    font-size: 11px;
    background: transparent;
    box-sizing: border-box;
}

/* Awalan "Rp" di dalam sel (bukan di header) */
.rp-wrap {
    position: relative;
}
.rp-pre {
    position: absolute;
    left: 6px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 10px;
    color: #777;
    pointer-events: none;
}
.rp-inp {
    padding-left: 24px;
}
.rp-txt {
    display: flex;
    justify-content: space-between;
}
.rp-lbl {
    font-size: 10px;
    color: #777;
    font-weight: 400;
}

.cell-warn {
    background: rgba(255, 193, 7, 0.25);
}
.ci:focus {
    background: #e3f2fd;
}

.cell-igrp {
    display: flex;
    align-items: center;
    height: 100%;
    width: 100%;
    box-sizing: border-box;
}

.cell-btn-lookup {
    background: transparent;
    border: none;
    cursor: pointer;
    color: #1565c0;
    padding: 0 4px;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.cell-btn-lookup:hover {
    background: #e3f2fd;
    border-radius: 2px;
}

.bg-qty-edit {
    background-color: #fffde7 !important;
}

.btn-del {
    background: transparent;
    border: none;
    color: #e53935;
    cursor: pointer;
    padding: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto;
}

.btn-del:hover:not(:disabled) {
    color: #b71c1c;
    background: #ffebee;
    border-radius: 2px;
}

.btn-del:disabled {
    color: #ccc;
    cursor: not-allowed;
}

.tc {
    text-align: center;
}
.tr {
    text-align: right;
}
.fw {
    font-weight: 700;
}
select.ci {
    cursor: pointer;
}
.ci:disabled {
    background: #f5f5f5;
    color: #999;
    cursor: not-allowed;
}
.p0 {
    padding: 0 !important;
}
.ro {
    background: #f8f9fa !important;
    color: #495057 !important;
}
.cursor-pointer {
    cursor: pointer;
}
</style>
