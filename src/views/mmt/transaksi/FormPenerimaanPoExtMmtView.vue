<script setup lang="ts">
import { ref, onMounted, computed, reactive } from "vue";
import { useRouter, useRoute } from "vue-router";
import {
    IconCheck,
    IconPlus,
    IconSearch,
    IconX,
    IconReceipt2,
    IconTruck,
    IconRuler,
    IconFileText,
} from "@tabler/icons-vue";
import api from "@/services/api";
import PageLayout from "@/components/PageLayout.vue";
import POLookupModal from "@/modal/PoExternalMmtLookupModal.vue";
import { format } from "date-fns";
import { useToast } from "vue-toastification";

// --- Interfaces ---
interface FormDataState {
    nomor: string;
    tanggal: string;
    nomorPo: string;
    dateline: string;
    nomorSpk: string;
    namaSpk: string;
    divisi: string;
    joKode: string;
    joNama: string;
    bahan: string;
    ukuran: string;
    panjang: number;
    lebar: number;
    jumlahSpk: number;
    supKode: string;
    supNama: string;
    supAlamat: string;
    supKota: string;
    cabang: string;
    finishing: string;
    keteranganHeader: string; // Memo catatan asli dari PO
    keteranganBpb: string; // Catatan baru untuk penerimaan barang ini
    jmlPo: number;
    sudahTerima: number;
    terimaBaru: number;
    sudahFinishing: number;
    terimaFinishing: number;
    gpAsalKode: string;
    gpAsalNama: string;
    gpTujuanKode: string;
    gpTujuanNama: string;
    bahanSendiri: boolean;
}

// --- Setup & State ---
const router = useRouter();
const route = useRoute();
const toast = useToast();

const API_URL = "/mmt/po-external-mmt";
const API_PENERIMAAN_URL = "/mmt/penerimaan-po-ext-mmt";

const isEditMode = ref(!!route.params.nomor);
const isSaving = ref(false);
const isPoModalVisible = ref(false);
const currentUserKode = ref("");

const getCurrentUser = () => {
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
            try {
                const item = localStorage.getItem(key);
                const parsed = JSON.parse(item || "");
                if (parsed && parsed.kdUser) {
                    currentUserKode.value = parsed.kdUser;
                    return;
                }
            } catch (e) {
                /* bukan JSON */
            }
        }
    }
    currentUserKode.value = localStorage.getItem("kdUser") || "";
};

const formData = reactive<FormDataState>({
    nomor: "AUTO",
    tanggal: format(new Date(), "yyyy-MM-dd"),
    nomorPo: "",
    dateline: "",
    nomorSpk: "",
    namaSpk: "",
    divisi: "",
    joKode: "",
    joNama: "",
    bahan: "",
    ukuran: "",
    panjang: 0,
    lebar: 0,
    jumlahSpk: 0,
    supKode: "",
    supNama: "",
    supAlamat: "",
    supKota: "",
    cabang: "",
    finishing: "",
    keteranganHeader: "",
    keteranganBpb: "",
    jmlPo: 0,
    sudahTerima: 0,
    terimaBaru: 0,
    sudahFinishing: 0,
    terimaFinishing: 0,
    gpAsalKode: "GP0033",
    gpAsalNama: "GUDANG MITRA",
    gpTujuanKode: "",
    gpTujuanNama: "",
    bahanSendiri: false,
});

// --- Computed ---
const sisaKurang = computed(() => {
    const totalPo = Number(formData.jmlPo) || 0;
    const sudah = Number(formData.sudahTerima) || 0;
    const baru = Number(formData.terimaBaru) || 0;
    return String(Math.round((totalPo - (sudah + baru)) * 100) / 100);
});

const sisaFinishing = computed(() => {
    const totalPo = Number(formData.jmlPo) || 0;
    const sudah = Number(formData.sudahFinishing) || 0;
    const baru = Number(formData.terimaFinishing) || 0;
    return String(Math.round((totalPo - (sudah + baru)) * 100) / 100);
});

const isFormValid = computed(() => {
    return !!formData.nomorPo && Number(formData.terimaBaru) > 0;
});

// --- Methods ---
const handlePoSelect = async (po: any, sebelumBpb = "") => {
    isSaving.value = true;
    try {
        // Saat ubah/lihat BPB: "sudah terima/finishing" hanya BPB PO ini yang nomornya lebih kecil,
        // jadi sisa = posisi saat BPB itu dibuat (BPE terkecil ke terbesar)
        const response = await api.get(
            `/mmt/po-external-mmt/detail/${po.Nomor}`,
            { params: sebelumBpb ? { sebelum: sebelumBpb } : undefined },
        );
        const d = response.data.data;

        if (!d) {
            toast.error("Data Detail PO tidak ditemukan dalam respon server");
            return;
        }

        // Mapping Data ke Form
        formData.nomorPo = d.poe_nomor;
        formData.dateline = d.poe_dateline;
        formData.nomorSpk = d.poe_spk_nomor;
        formData.namaSpk = d.spk_nama;
        formData.divisi = d.nama_divisi;
        formData.joKode = d.spk_jo_kode;
        formData.joNama = d.jo_nama;
        formData.bahan = d.spk_kain;
        formData.ukuran = d.spk_ukuran;
        formData.panjang = d.spk_panjang;
        formData.lebar = d.spk_lebar;
        formData.jumlahSpk = d.spk_jumlah;

        // 🌟 MAPPING SUPPLIER (Menampilkan Kode & Nama)
        formData.supKode = d.poe_sup;
        formData.supNama = d.Sup_nama;
        formData.supAlamat = d.Sup_alamat;
        formData.supKota = d.Sup_kota;

        formData.cabang = d.poe_cab;
        formData.finishing = d.poe_finishing;
        formData.keteranganHeader = d.poe_ket; // Keterangan asli dari PO
        formData.jmlPo = d.poe_jumlah;
        formData.bahanSendiri = d.poe_bahansendiri === "Y";
        formData.sudahTerima = d.totalTerima || 0;
        formData.sudahFinishing = d.totalFinishing || 0;

        // Logika penentuan kode gudang belakang layar (Tetap dipertahankan untuk payload simpan)
        if (formData.cabang === "P02") {
            formData.gpTujuanKode = "GP020";
            formData.gpTujuanNama = "06.GD KOLI P1";
        } else {
            formData.gpTujuanKode = "GP013";
            formData.gpTujuanNama = "06.GD KOLI P4";
        }

        toast.success(`Berhasil memuat data PO ${d.poe_nomor}`);
    } catch (error: any) {
        console.error("Error Detail PO:", error);
        toast.error("Gagal memuat detail PO.");
    } finally {
        isSaving.value = false;
        isPoModalVisible.value = false;
    }
};

const loaddataall = async (nomor: string) => {
    isSaving.value = true;
    try {
        // 🌟 PERBAIKAN: Gunakan API_PENERIMAAN_URL, bukan API_URL!
        const response = await api.get(`${API_PENERIMAAN_URL}/${nomor}`);

        // Ambil object data dari backend
        const d = response.data.data || response.data;

        if (!d) {
            toast.error("Data Penerimaan (BPB) tidak ditemukan.");
            return;
        }

        // Mapping state dari response database tbpbpoexternal_hdr
        formData.nomor = d.bpe_nomor;
        formData.tanggal = format(new Date(d.bpe_tanggal), "yyyy-MM-dd");
        formData.nomorPo = d.bpe_po;
        formData.terimaBaru = Number(d.bpe_jumlah) || 0;
        formData.terimaFinishing = Number(d.bpe_finishing) || 0;
        formData.keteranganBpb = d.bpe_ket || "";

        // 🌟 Sinkronisasi Otomatis: Tarik data spesifikasi PO referensinya
        if (formData.nomorPo) {
            await handlePoSelect({ Nomor: formData.nomorPo }, formData.nomor);
        }
    } catch (error: any) {
        console.error("Error Load BPB:", error);
        toast.error("Gagal memuat data riwayat BPB.");
    } finally {
        isSaving.value = false;
    }
};

const saveForm = async (saveAndNew: boolean) => {
    if (!isFormValid.value) return;
    if (Number(formData.terimaFinishing) > Number(formData.terimaBaru)) {
        toast.error(
            `Finishing baru (${formData.terimaFinishing}) tidak boleh melebihi terima baru (${formData.terimaBaru}).`,
        );
        return;
    }
    isSaving.value = true;
    try {
        const payload = {
            Nomor: isEditMode.value ? formData.nomor : null,
            Tanggal: formData.tanggal,
            NomorPO: formData.nomorPo,
            NomorSPK: formData.nomorSpk,
            Cabang: formData.cabang,
            Supplier: formData.supKode,
            GpAsal: formData.gpAsalKode,
            GpTujuan: formData.gpTujuanKode,
            Keterangan: formData.keteranganBpb,
            JumlahTerima: formData.terimaBaru,
            JumlahFinishing: formData.terimaFinishing,
        };

        if (isEditMode.value) {
            await api.put(`${API_PENERIMAAN_URL}/${formData.nomor}`, payload);
        } else {
            await api.post(API_PENERIMAAN_URL, payload);
        }

        toast.success("Data BPB berhasil disimpan!");
        if (saveAndNew) {
            window.location.reload();
        } else {
            router.back();
        }
    } catch (error: any) {
        toast.error(error.response?.data?.message || "Gagal menyimpan data.");
    } finally {
        isSaving.value = false;
    }
};

onMounted(() => {
    getCurrentUser();
    if (isEditMode.value && route.params.nomor)
        loaddataall(route.params.nomor as string);
});
</script>

<template>
    <PageLayout title="Penerimaan PO External (BPB)" icon="mdi-truck-delivery">
        <template #header-actions>
            <v-btn
                size="small"
                color="primary"
                variant="elevated"
                class="text-none font-weight-medium"
                @click="saveForm(false)"
                :loading="isSaving"
                :disabled="!isFormValid"
            >
                <template #prepend><IconCheck :size="15" /></template>
                Simpan
            </v-btn>

            <v-btn
                size="small"
                color="success"
                variant="elevated"
                class="text-none font-weight-medium ml-1"
                @click="saveForm(true)"
                :disabled="isSaving || !isFormValid"
            >
                <template #prepend><IconPlus :size="15" /></template>
                Simpan &amp; Baru
            </v-btn>

            <v-btn
                size="small"
                variant="elevated"
                class="text-none font-weight-medium ml-1"
                @click="router.back()"
            >
                <template #prepend><IconX :size="15" /></template>
                Tutup
            </v-btn>
        </template>

        <div class="form-grid-container">
            <div class="left-column">
                <div class="sec">
                    <div class="sec-title">
                        <IconReceipt2 :size="14" /> Informasi Transaksi
                    </div>

                    <div class="fr">
                        <label class="lbl">Nomor BPB</label>
                        <input
                            v-model="formData.nomor"
                            readonly
                            class="inp ro nomor-po"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Tgl Terima</label>
                        <input
                            type="date"
                            v-model="formData.tanggal"
                            class="idate flex-1 edit-field"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl"
                            >Nomor PO <span class="req">*</span></label
                        >
                        <div class="igrp flex-1 edit-field">
                            <input
                                v-model="formData.nomorPo"
                                readonly
                                class="inp font-monospace fw text-primary"
                                placeholder="Cari..."
                                @click="
                                    !isEditMode && (isPoModalVisible = true)
                                "
                            />
                            <button
                                type="button"
                                class="blkp"
                                title="Cari PO External"
                                :disabled="isEditMode"
                                @click="isPoModalVisible = true"
                            >
                                <IconSearch :size="13" />
                            </button>
                        </div>
                    </div>

                    <div class="fr">
                        <label class="lbl">No. Dokumen</label>
                        <input
                            v-model="formData.nomorSpk"
                            readonly
                            class="inp flex-1 ro font-weight-medium"
                        />
                    </div>

                    <div class="fr">
                        <label class="lbl">Nama Dokumen</label>
                        <input
                            v-model="formData.namaSpk"
                            readonly
                            class="inp flex-1 ro font-weight-medium"
                        />
                    </div>
                </div>

                <div class="sec">
                    <div class="sec-title">
                        <IconTruck :size="14" /> Supplier &amp; Catatan PO
                    </div>

                    <div class="fr">
                        <label class="lbl">Kode Supplier</label>
                        <div class="igrp" style="width: 140px">
                            <input
                                v-model="formData.supKode"
                                readonly
                                class="inp font-monospace"
                                placeholder="AUTO"
                            />
                        </div>
                    </div>

                    <div class="fr">
                        <label class="lbl">Supplier</label>
                        <input
                            v-model="formData.supNama"
                            readonly
                            class="inp flex-1 ro font-weight-medium"
                            placeholder="AUTO"
                        />
                    </div>

                    <div class="fr" style="align-items: flex-start">
                        <label class="lbl" style="padding-top: 4px"
                            >Ket. Header PO</label
                        >
                        <textarea
                            v-model="formData.keteranganHeader"
                            readonly
                            class="memo-inp flex-1 ro-textarea"
                            rows="2"
                        ></textarea>
                    </div>
                </div>
            </div>

            <div class="right-column">
                <div class="sec">
                    <div class="sec-title">
                        <IconRuler :size="14" /> Spesifikasi Bahan dari PO
                    </div>
                    <div class="d-flex gap-2">
                        <div class="pf flex-1">
                            <div class="pf-lbl">Bahan</div>
                            <input
                                v-model="formData.bahan"
                                readonly
                                class="inp ro font-weight-medium"
                            />
                        </div>
                        <div class="pf flex-1">
                            <div class="pf-lbl">Ukuran</div>
                            <input
                                v-model="formData.ukuran"
                                readonly
                                class="inp ro"
                            />
                        </div>
                        <div class="pf" style="width: 80px">
                            <div class="pf-lbl">Panjang</div>
                            <input
                                v-model="formData.panjang"
                                readonly
                                class="inp ro tr"
                            />
                        </div>
                        <div class="pf" style="width: 80px">
                            <div class="pf-lbl">Lebar</div>
                            <input
                                v-model="formData.lebar"
                                readonly
                                class="inp ro tr"
                            />
                        </div>
                    </div>
                </div>

                <div class="pricing-bar">
                    <div class="pricing-fields">
                        <div class="pf">
                            <div class="pf-lbl">Total Qty PO</div>
                            <div class="pf-val" style="min-width: 100px">
                                {{ formData.jmlPo }}
                            </div>
                        </div>
                        <div class="pf">
                            <div class="pf-lbl">Sudah Terima</div>
                            <div
                                class="pf-val text-orange-darken-3"
                                style="min-width: 100px"
                            >
                                {{ formData.sudahTerima }}
                            </div>
                        </div>
                        <div class="pf">
                            <div class="pf-lbl">
                                Terima Baru <span class="req">*</span>
                            </div>
                            <div class="d-flex align-center gap-2">
                                <input
                                    type="number"
                                    v-model.number="formData.terimaBaru"
                                    class="inp tr fw edit-field"
                                    style="width: 110px"
                                    min="0"
                                />
                            </div>
                        </div>
                    </div>

                    <div class="pricing-total">
                        <div class="pt-sub">SISA KURANG</div>
                        <div
                            class="pt-val"
                            :class="{ neg: Number(sisaKurang) < 0 }"
                        >
                            {{ sisaKurang }}
                        </div>
                    </div>
                </div>

                <div class="pricing-bar">
                    <div class="pricing-fields">
                        <div class="pf">
                            <div class="pf-lbl">Sudah Finishing</div>
                            <div
                                class="pf-val text-teal-darken-2"
                                style="min-width: 110px"
                            >
                                {{ formData.sudahFinishing }}
                            </div>
                        </div>
                        <div class="pf">
                            <div class="pf-lbl">Finishing Baru</div>
                            <div class="d-flex align-center gap-2">
                                <input
                                    type="number"
                                    v-model.number="formData.terimaFinishing"
                                    class="inp tr fw edit-field"
                                    style="width: 110px"
                                    min="0"
                                />
                                <div class="field-hint">
                                    Misal PO 1000, yang selesai finishing 700
                                    — input 700 di FINISHING BARU.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="pricing-total">
                        <div class="pt-sub">SISA FINISHING</div>
                        <div
                            class="pt-val"
                            :class="{ neg: Number(sisaFinishing) < 0 }"
                        >
                            {{ sisaFinishing }}
                        </div>
                    </div>
                </div>

                <div class="sec memo-sec">
                    <div class="sec-title">
                        <IconFileText :size="14" /> Keterangan / Catatan
                        Penerimaan
                    </div>
                    <textarea
                        v-model="formData.keteranganBpb"
                        class="memo-inp edit-field"
                        rows="3"
                        placeholder="Catatan penerimaan..."
                    ></textarea>
                </div>
            </div>
        </div>

        <POLookupModal
            :isVisible="isPoModalVisible"
            @close="isPoModalVisible = false"
            @select="handlePoSelect"
        />
    </PageLayout>
</template>

<style scoped>
.form-grid-container {
    display: grid;
    grid-template-columns: 380px 1fr;
    gap: 12px;
    padding: 12px;
    align-items: start;
}
.right-column {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
}

/* ── Section Card (header biru penuh, selaras form manksi) ── */
.sec {
    background: white;
    border: 1px solid #d7dee8;
    border-radius: 6px;
    padding: 0 12px 10px;
    margin-bottom: 10px;
    font-size: 11px;
    font-family: "Segoe UI", system-ui, sans-serif;
    box-shadow: 0 1px 3px rgba(15, 40, 80, 0.08);
    overflow: hidden;
}
.sec-title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 -12px 10px;
    padding: 7px 12px;
    background: linear-gradient(90deg, #0d47a1, #1565c0 60%, #1976d2);
    color: #fff;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.6px;
}

/* ── Form Row ── */
.fr {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    min-height: 24px;
    padding: 2px 6px;
    margin-left: -6px;
    margin-right: -6px;
    border-radius: 4px;
    transition: background 0.15s;
}
.fr:hover {
    background: #eef4fb;
}
.req {
    color: #d32f2f;
    font-weight: 800;
}
.hint-field {
    margin: -2px 0 8px 96px;
    font-size: 10px;
    color: #1565c0;
    font-style: italic;
}
.field-hint {
    font-size: 10px;
    line-height: 1.35;
    color: #607d8b;
    max-width: 180px;
}

/* ── Labels ── */
.lbl {
    width: 90px;
    flex-shrink: 0;
    font-weight: 600;
    color: #444;
    font-size: 11px;
}
.pf-lbl {
    font-size: 10px;
    font-weight: 700;
    color: #37474f;
    text-transform: uppercase;
    margin-bottom: 2px;
}
.pf {
    display: flex;
    flex-direction: column;
}
/* Nilai hanya-baca ditampilkan sebagai teks (bukan kotak isian), seperti sistem MMT */
.pf-val {
    font-size: 16px;
    font-weight: 700;
    line-height: 24px;
}

/* ── Inputs ── */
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
/* Field yang boleh diedit user — aksen biru agar mudah dikenali */
.edit-field {
    border-color: #64b5f6 !important;
    background: #f8fbff !important;
}
.edit-field:focus {
    border-color: #1565c0 !important;
    box-shadow:
        inset 2px 0 0 #1565c0,
        0 0 0 2px #1565c033;
}
.ro-textarea {
    background: #f8f9fa;
    color: #495057;
}
.tr {
    text-align: right;
}
.fw {
    font-weight: 700;
}
.nomor-po {
    width: 160px;
    font-weight: 700;
    color: #1565c0 !important;
    background: #e3f2fd !important;
    border-color: #90caf9 !important;
    letter-spacing: 0.5px;
}

/* ── Input Group Lookup Standar Manksi ── */
.igrp {
    display: flex;
    align-items: center;
    border: 1px solid #ccc;
    border-radius: 3px;
    background: white;
    height: 24px;
    overflow: hidden;
    min-width: 0;
    box-sizing: border-box;
}
.igrp .inp {
    border: none;
    border-radius: 0;
    flex: 1;
}
.blkp {
    background: #1565c0;
    border: none;
    border-left: 1px solid #0d47a1;
    height: 100%;
    padding: 0 8px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    transition: background 0.15s;
}
.blkp:hover {
    background: #0d47a1;
    color: #fff;
}
.blkp:disabled {
    background: #f5f5f5;
    color: #bbb;
    cursor: not-allowed;
}
/* Varian abu seperti tombol cari Supplier di form PO External MMT */
.blkp-plain {
    background: #f0f0f0;
    border-left: 1px solid #ccc;
    color: #555;
}
.blkp-plain:hover {
    background: #e0e0e0;
    color: #1565c0;
}
.blkp-plain:disabled {
    background: #f5f5f5;
    color: #bbb;
    cursor: not-allowed;
}

/* ── Pricing Banner (selaras form manksi) ── */
.pricing-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: linear-gradient(180deg, #f4f8fc, #e8f0f7);
    border: 1px solid #cfd8dc;
    border-left: 4px solid #1565c0;
    border-radius: 6px;
    padding: 8px 12px;
    flex-shrink: 0;
    font-size: 11px;
    box-shadow: 0 1px 3px rgba(15, 40, 80, 0.06);
}
.pricing-fields {
    display: flex;
    align-items: flex-end;
    gap: 12px;
    flex-wrap: wrap;
}
.pricing-total {
    background: linear-gradient(135deg, #1565c0, #0d47a1);
    color: white;
    border-radius: 5px;
    padding: 5px 14px;
    text-align: right;
    min-width: 170px;
    flex-shrink: 0;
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
.pt-val.neg {
    color: #ffcdd2;
}

/* ── Memo ── */
.memo-wrap {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex-shrink: 0;
}
.memo-lbl {
    font-size: 10px;
    font-weight: 700;
    color: #546e7a;
    text-transform: uppercase;
}
.memo-inp {
    border: 1px solid #ccc;
    border-radius: 4px;
    padding: 5px 8px;
    font-size: 11px;
    font-family: inherit;
    outline: none;
    resize: none;
    width: 100%;
    box-sizing: border-box;
}
.memo-inp:focus {
    border-color: #1565c0;
}
.memo-inp:disabled {
    background: #f5f5f5;
    color: #999;
}
</style>
