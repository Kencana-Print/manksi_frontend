<template>
    <div v-if="isLoading" class="loading-screen">
        Memuat Dokumen Cetak...
    </div>

    <div v-else-if="loadError" class="loading-screen error-screen">
        {{ loadError }}
    </div>

    <div v-else class="print-container" :class="{ 'landscape-mode': hasAlokasi }">
        <div
            id="print-area"
            class="print-sheet"
            :class="{ 'landscape-mode': hasAlokasi }"
        >
            <!-- Header Perusahaan & Judul -->
            <div class="header-section">
                <div class="company-info">
                    <h2 class="company-title">CV. KENCANA PRINT</h2>
                    <p class="company-address">
                        Padakan, RT. 04 / RW. 04, Sawahan<br />
                        Ngemplak, Boyolali<br />
                        Telp. 0271-740634 Fax. 0271-740634
                    </p>
                </div>

                <div class="document-meta">
                    <h1 class="document-title">PURCHASE ORDER</h1>
                    <table class="header-meta-table">
                        <tr>
                            <td>Date</td>
                            <td>: {{ safeFormatDate(poData.poe_tanggal) }}</td>
                        </tr>
                        <tr>
                            <td>Dateline</td>
                            <td>: {{ safeFormatDate(poData.poe_dateline) }}</td>
                        </tr>
                        <tr>
                            <td>P.O. Number</td>
                            <td class="font-weight-bold">
                                : {{ poData.poe_nomor || "-" }}
                            </td>
                        </tr>
                        <tr>
                            <td>Ref. Dokumen</td>
                            <td>: {{ poData.poe_spk_nomor || "-" }}</td>
                        </tr>
                    </table>
                </div>
            </div>

            <!-- Informasi Vendor -->
            <div class="vendor-section">
                <div class="vendor-box-title">VENDORS / SUPPLIER</div>
                <div class="vendor-content">
                    <div class="vendor-name">{{ poData.Sup_nama || "-" }}</div>
                    <div class="vendor-address">
                        {{ poData.Sup_alamat || "" }}
                        {{ poData.Sup_kota ? `- ` + poData.Sup_kota : "" }}
                    </div>
                </div>
            </div>

            <!-- Layout Utama: Tabel Barang -->
            <div class="main-layout-content">
                <table class="print-table items-table">
                    <thead>
                        <tr>
                            <th class="col-no">No.</th>
                            <th class="col-pesanan">Nama Pesanan</th>
                            <th class="col-bahan">Bahan</th>
                            <th class="col-ukuran">Ukuran</th>
                            <th class="col-finishing">Finishing</th>
                            <th class="col-jumlah">Jumlah</th>
                            <th class="col-desain">Desain</th>
                            <th class="col-harga">Harga/Pcs</th>
                            <th class="col-subtotal">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="(item, index) in poItems" :key="index">
                            <td class="text-center">{{ index + 1 }}</td>
                            <td>
                                <div class="item-name">
                                    {{ item.NamaPesanan }}
                                </div>
                            </td>
                            <td class="text-center">{{ item.Bahan }}</td>
                            <td class="text-center">{{ item.Ukuran }}</td>
                            <td>{{ item.Finishing }}</td>
                            <td class="text-right font-weight-medium">
                                {{ formatNumber(item.Jumlah) }}
                                {{ item.Satuan }}
                            </td>
                            <td class="text-center align-middle">
                                <div class="design-img-container">
                                    <img
                                        v-if="resolvedImageUrl"
                                        :src="resolvedImageUrl"
                                        class="design-thumb"
                                        alt="Desain"
                                    />
                                    <span
                                        v-else-if="!isLoadingImage"
                                        class="text-caption text-grey"
                                        >-</span
                                    >
                                    <span v-else class="text-caption"
                                        >Memuat...</span
                                    >
                                </div>
                            </td>
                            <td class="text-right">
                                {{ formatRupiah(item.Harga) }}
                            </td>
                            <td class="text-right font-weight-medium">
                                {{ formatRupiah(item.TotalSub) }}
                            </td>
                        </tr>
                        <tr v-if="poItems.length === 0">
                            <td colspan="9" class="text-center py-4 text-grey">
                                Tidak ada item pesanan.
                            </td>
                        </tr>
                    </tbody>
                    <tfoot>
                        <tr class="font-weight-bold table-footer-row">
                            <td colspan="5" class="text-right">TOTAL QTY:</td>
                            <td class="text-right">
                                {{ formatNumber(totalQty) }} PCS
                            </td>
                            <td colspan="2" class="text-right">SUBTOTAL</td>
                            <td class="text-right">
                                {{ formatRupiah(subtotalKotor) }}
                            </td>
                        </tr>
                        <tr
                            v-if="potonganBahanPrint > 0"
                            class="font-weight-bold table-footer-row potongan-row"
                        >
                            <td colspan="8" class="text-right potongan-label">
                                POTONGAN BAHAN (BAHAN SENDIRI)
                            </td>
                            <td class="text-right potongan-value">
                                - {{ formatRupiah(potonganBahanPrint) }}
                            </td>
                        </tr>
                        <tr
                            class="font-weight-bold table-footer-row grand-total-row"
                        >
                            <td
                                colspan="8"
                                class="text-right grand-total-label"
                            >
                                GRAND TOTAL
                            </td>
                            <td
                                class="text-right grand-total-value"
                            >
                                {{ formatRupiah(grandTotal) }}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <!-- Tabel Alokasi Pengiriman (di bawah pesanan, dibagi per 10 baris) -->
            <div v-if="hasAlokasi" class="alokasi-section">
                <div class="alokasi-title font-weight-bold">
                    ALOKASI PENGIRIMAN:
                </div>
                <table class="print-table alokasi-table">
                    <thead>
                        <tr>
                            <template
                                v-for="(chunk, ci) in alokasiChunks"
                                :key="'h-' + ci"
                            >
                                <th
                                    class="col-no"
                                    :class="{ 'chunk-start': ci > 0 }"
                                >
                                    No.
                                </th>
                                <th>Kota / Tujuan</th>
                                <th class="col-jml">Jumlah</th>
                            </template>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="rowIdx in alokasiRowCount"
                            :key="'r-' + rowIdx"
                        >
                            <template
                                v-for="(chunk, ci) in alokasiChunks"
                                :key="'c-' + ci"
                            >
                                <template v-if="chunk[rowIdx - 1]">
                                    <td
                                        class="text-center col-no"
                                        :class="{ 'chunk-start': ci > 0 }"
                                    >
                                        {{
                                            (rowIdx - 1) +
                                            ci * alokasiPerColumn +
                                            1
                                        }}
                                    </td>
                                    <td>
                                        {{ chunk[rowIdx - 1].poeda_kota }}
                                    </td>
                                    <td class="text-right font-weight-medium">
                                        {{
                                            formatNumber(
                                                chunk[rowIdx - 1].poeda_jumlah,
                                            )
                                        }}
                                    </td>
                                </template>
                                <template v-else>
                                    <td
                                        class="col-no"
                                        :class="{ 'chunk-start': ci > 0 }"
                                    ></td>
                                    <td></td>
                                    <td></td>
                                </template>
                            </template>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Bagian Catatan / NB -->
            <div class="nb-section">
                <div class="nb-title">
                    Catatan / Keterangan :
                </div>
                <div class="nb-content">
                    {{
                        poData.poe_ket ||
                        "Dateline pengiriman sesuai ketentuan."
                    }}
                </div>
            </div>

            <!-- Bagian Tanda Tangan -->
            <div class="signature-section">
                <table class="signature-table">
                    <tr>
                        <td class="text-center" style="width: 50%">
                            <div class="font-weight-bold mb-1">
                                Hormat Kami,
                            </div>
                            <div class="font-weight-bold">
                                CV. Kencana Print
                            </div>
                        </td>
                        <td class="text-center" style="width: 50%">
                            <div class="font-weight-bold mb-1">
                                Disetujui Oleh,
                            </div>
                            <div class="font-weight-bold text-uppercase">
                                {{ poData.Sup_nama || "VENDOR" }}
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="height: 65px"></td>
                        <td></td>
                    </tr>
                    <tr>
                        <td class="text-center font-weight-bold">
                            <span class="text-decoration-underline">
                                {{
                                    poData.user_create ||
                                    "Sukiman Setyo Manunggal"
                                }}
                            </span>
                        </td>
                        <td class="text-center font-weight-bold">
                            <span class="text-decoration-underline">
                                {{
                                    poData.Sup_nama
                                        ? "( " + poData.Sup_nama + " )"
                                        : "____________________"
                                }}
                            </span>
                        </td>
                    </tr>
                </table>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { useToast } from "vue-toastification";
import api from "@/services/api";
import { format, isValid, parseISO } from "date-fns";
import { hitungPoExternal } from "@/utils/poExternalMmtCalc";

const route = useRoute();
const toast = useToast();

const nomorPo = String(route.params.nomor || "");

// State Data Cetak
const poData = ref<any>({});
const poAlokasi = ref<any[]>([]);
const resolvedImageUrl = ref("");
const isLoadingImage = ref(false);
const isLoading = ref(true);
const loadError = ref("");
const kaosanExtIndex = ref(0);

const hasAlokasi = computed(() => poAlokasi.value.length > 0);

const getBaseUrl = () => {
    const rawBase = api.defaults.baseURL || import.meta.env.VITE_API_URL || "";
    return rawBase.replace(/\/api\/?$/, "").replace(/\/$/, "");
};

const imageExists = (url: string) =>
    new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = url;
    });

const tryKaosanExt = async (
    cabang: string,
    invdc: string,
): Promise<string> => {
    const base = getBaseUrl();
    const extensions = [".jpg", ".png", ".jpeg", ".webp"];

    for (const ext of extensions) {
        const url = `${base}/images/${cabang}/kaosan/${encodeURIComponent(invdc)}${ext}`;
        if (await imageExists(url)) return url;
    }
    return "";
};

const resolveDesignImage = async () => {
    const spkNomor = String(poData.value.poe_spk_nomor || "");
    const poNomor = String(poData.value.poe_nomor || "");

    if (!spkNomor && !poNomor) {
        resolvedImageUrl.value = "";
        return;
    }

    const isKaosan = Boolean(poData.value.is_kaosan);
    const isNewFormatSO = Boolean(poData.value.is_new_format_so);
    const invdc = String(poData.value.spk_invdc || "");
    const cab = String(poData.value.poe_cab || "HO-");

    isLoadingImage.value = true;
    resolvedImageUrl.value = "";

    try {
        if (isKaosan && isNewFormatSO && invdc) {
            const cabangKaosan = invdc.includes(".")
                ? invdc.split(".")[0]
                : cab;
            kaosanExtIndex.value = 0;
            resolvedImageUrl.value = await tryKaosanExt(cabangKaosan, invdc);
            return;
        }

        const base = getBaseUrl();

        // Referensi MPPB: gambarnya tersimpan bersama dokumen MPPB
        if (spkNomor.startsWith("MPB.")) {
            const mppb = `${base}/images/mppb/${encodeURIComponent(spkNomor)}`;
            for (const url of [`${mppb}.jpg`, `${mppb}-doc.jpg`]) {
                if (await imageExists(url)) {
                    resolvedImageUrl.value = url;
                    break;
                }
            }
            return;
        }

        const nomor = spkNomor || poNomor;
        const soRef = String(
            poData.value.spk_so_ref ||
                (spkNomor.startsWith("SPK-")
                    ? spkNomor.replace("SPK-", "SO-")
                    : `SO-${spkNomor}`),
        );
        const mapNomor = String(poData.value.spk_memo || "");
        // Gambar MAP disimpan di folder cabang MAP, bukan cabang PO.
        const mapCab = String(poData.value.mspk_cab || cab);

        const fallbackSoNomor = nomor.startsWith("SPK-")
            ? nomor.replace("SPK-", "SO-")
            : nomor.startsWith("SO-")
              ? nomor
              : `SO-${nomor}`;

        const isLegacyFormat = !nomor.startsWith("SPK-");
        const mapCandidates = mapNomor
            ? [
                  `${base}/images/${mapCab}/map/${encodeURIComponent(mapNomor)}.jpg`,
                  `/file-gambar/map/${encodeURIComponent(mapNomor)}.jpg`,
                  `${base}/images/${mapCab}/${encodeURIComponent(mapNomor)}.jpg`,
                  `/file-gambar/${encodeURIComponent(mapNomor)}.jpg`,
              ]
            : [];

        const ownCandidates = [
            `${base}/images/${cab}/${encodeURIComponent(nomor)}.jpg`,
            `/file-gambar/${encodeURIComponent(nomor)}.jpg`,
        ];

        const candidates: string[] = isLegacyFormat
            ? [...ownCandidates, ...mapCandidates]
            : [...mapCandidates, ...ownCandidates];

        if (soRef && soRef !== nomor) {
            candidates.push(
                `${base}/images/${cab}/${encodeURIComponent(soRef)}.jpg`,
                `/file-gambar/${encodeURIComponent(soRef)}.jpg`,
            );
        }

        if (fallbackSoNomor !== nomor && fallbackSoNomor !== soRef) {
            candidates.push(
                `${base}/images/${cab}/${encodeURIComponent(fallbackSoNomor)}.jpg`,
                `/file-gambar/${encodeURIComponent(fallbackSoNomor)}.jpg`,
            );
        }

        // Opsi cadangan terakhir: sama dengan urutan gambar di halaman MAP.
        const referensi = String(poData.value.mspk_referensi || "");
        const mhNomor = String(poData.value.mspk_mh_nomor || "");
        if (referensi) {
            candidates.push(
                `${base}/images/${mapCab}/map/${encodeURIComponent(referensi)}.jpg`,
                `/file-gambar/${encodeURIComponent(referensi)}.jpg`,
            );
        }
        if (mhNomor) {
            candidates.push(
                `/file-gambar/mintaharga/${encodeURIComponent(mhNomor)}.jpg`,
            );
        }

        for (const candidate of candidates) {
            if (await imageExists(candidate)) {
                resolvedImageUrl.value = candidate;
                return;
            }
        }
    } finally {
        isLoadingImage.value = false;
    }
};

const fetchPrintData = async () => {
    if (!nomorPo) {
        loadError.value = "Nomor PO tidak ditemukan.";
        isLoading.value = false;
        return;
    }

    try {
        const res = await api.get(
            `/mmt/po-external-mmt/print/${encodeURIComponent(nomorPo)}`,
        );

        poData.value = {
            ...(res.data?.header || {}),
            custom: Array.isArray(res.data?.items) ? res.data.items : [],
        };
        poAlokasi.value = Array.isArray(res.data?.alokasi)
            ? res.data.alokasi
            : [];

        await resolveDesignImage();

        // Tunggu DOM dan gambar ter-render sebelum membuka dialog print.
        await new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
        );
        isLoading.value = false;
        setTimeout(() => window.print(), 500);
    } catch (error) {
        console.error("Gagal memuat data cetak PO MMT:", error);
        loadError.value = "Gagal memuat data cetak PO MMT.";
        toast.error(loadError.value);
        isLoading.value = false;
    }
};

// --- Komputasi total header untuk cetak ---
const hitungHeaderPrint = computed(() => {
    if (!poData.value || !poData.value.poe_nomor) return null;

    return hitungPoExternal({
        tipeHitung: poData.value.poe_tipe_hitung === "pcs" ? "pcs" : "meter",
        joKode: poData.value.spk_jo_kode || "",
        divisi: poData.value.divisi || poData.value.spk_divisi || "",
        panjang: Number(poData.value.spk_panjang || 0),
        lebar: Number(poData.value.spk_lebar || 0),
        jumlah: Number(poData.value.poe_jumlah || 0),
        tarif: Number(poData.value.poe_tarif || 0),
        bahanSendiri: poData.value.poe_bahansendiri === "Y",
        custom: (poData.value.custom || []).map((it: any) => ({
            nama: it.poed_nama || it.nama || "",
            panjang: Number(it.poed_panjang ?? it.panjang ?? 0),
            lebar: Number(it.poed_lebar ?? it.lebar ?? 0),
            jumlah: Number(it.poed_jumlah ?? it.jumlah ?? 0),
            harga: Number(it.poed_harga ?? it.harga ?? 0),
            total: Number(it.poed_total ?? it.total ?? 0),
        })),
    });
});

// --- Data item cetak (menggunakan total dari hitungHeaderPrint agar konsisten) ---
const poItems = computed(() => {
    if (!poData.value || !poData.value.poe_nomor) return [];

    const calc = hitungHeaderPrint.value;
    if (!calc) return [];

    return [
        {
            NamaPesanan: poData.value.spk_nama || "-",
            Bahan: poData.value.spk_kain || "-",
            Ukuran: poData.value.spk_ukuran || "-",
            Finishing: poData.value.poe_finishing || "-",
            Jumlah: Number(poData.value.poe_jumlah || 0),
            Satuan: "PCS",
            Harga: Number(poData.value.poe_tarif || 0),
            TotalSub: calc.totalKotor,
        },
    ];
});

const totalQty = computed(() =>
    poItems.value.reduce((sum, item) => sum + Number(item.Jumlah || 0), 0),
);

const subtotalKotor = computed(() => hitungHeaderPrint.value?.totalKotor ?? 0);
const potonganBahanPrint = computed(
    () => hitungHeaderPrint.value?.potonganBahan ?? 0,
);
const grandTotal = computed(
    () => hitungHeaderPrint.value?.totalNota ?? subtotalKotor.value,
);

// Jumlah baris alokasi per kolom sebelum dipindah ke kolom berikutnya
const alokasiPerColumn = 10;

const alokasiChunks = computed(() => {
    const list = poAlokasi.value || [];
    const chunks: any[][] = [];
    for (let i = 0; i < list.length; i += alokasiPerColumn) {
        chunks.push(list.slice(i, i + alokasiPerColumn));
    }
    return chunks;
});

const alokasiRowCount = computed(() =>
    Math.max(1, ...alokasiChunks.value.map((chunk) => chunk.length)),
);

const safeFormatDate = (value: unknown) => {
    if (!value) return "-";
    try {
        const date =
            value instanceof Date
                ? value
                : typeof value === "string"
                  ? parseISO(value)
                  : new Date(value as any);
        return isValid(date) ? format(date, "dd MMM yyyy") : "-";
    } catch {
        return "-";
    }
};

const formatRupiah = (value: unknown) => {
    if (!value) return "0";
    return new Intl.NumberFormat("id-ID", {
        style: "decimal",
        maximumFractionDigits: 0,
    }).format(Number(value));
};

const formatNumber = (value: unknown) => {
    if (!value) return "0";
    return new Intl.NumberFormat("id-ID", {
        maximumFractionDigits: 0,
    }).format(Number(value));
};

onMounted(fetchPrintData);
</script>

<style scoped>
/* ---- Layar: putih bersih seperti cetak Garmen ---- */
.loading-screen {
    padding: 40px;
    text-align: center;
    font-family: "Arial", sans-serif;
    font-size: 16px;
    color: #555;
}

.error-screen {
    color: #b42318;
}

.print-container {
    font-family: "Arial", sans-serif;
    font-size: 11px;
    color: #000;
    line-height: 1.3;
    background: #fff;
    max-width: 210mm;
    margin: 0 auto;
}

.print-container.landscape-mode {
    max-width: 297mm;
}

.print-sheet {
    background: #fff;
    width: 100%;
    min-height: 297mm;
    padding: 20px;
    box-sizing: border-box;
    color: #111;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 10.5pt;
}

.print-sheet.landscape-mode {
    max-width: 297mm;
    page: mmt-landscape;
}

/* ---- Isi dokumen MMT ---- */
.header-section {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 14px;
    padding-bottom: 10px;
    border-bottom: 2px solid #0b2f5c;
}

.company-info {
    flex: 1;
}

.document-meta {
    text-align: right;
}

.company-title {
    font-size: 15pt;
    font-weight: 800;
    letter-spacing: 0.5px;
    color: #0b2f5c;
    margin: 0 0 2px 0;
}

.company-address {
    font-size: 8.5pt;
    line-height: 1.3;
    color: #555;
    margin: 0;
}

.document-title {
    font-size: 18pt;
    font-weight: 800;
    letter-spacing: 1px;
    color: #222;
    margin: 0 0 3px 0;
    text-transform: uppercase;
}

.header-meta-table {
    margin-left: auto;
    border-collapse: collapse;
}

.header-meta-table td {
    font-size: 9pt;
    padding: 1px 4px;
    color: #333;
    vertical-align: top;
}

.vendor-section {
    width: 320px;
    margin-bottom: 14px;
}

.vendor-box-title {
    background-color: #0b2f5c;
    color: white;
    font-size: 8pt;
    font-weight: bold;
    letter-spacing: 0.5px;
    padding: 3px 8px;
    display: inline-block;
    border-top-left-radius: 3px;
    border-top-right-radius: 3px;
}

.vendor-content {
    font-size: 9pt;
    border: 1px solid #0b2f5c;
    border-bottom-left-radius: 4px;
    border-bottom-right-radius: 4px;
    border-top-right-radius: 4px;
    background-color: #f9fbfd;
    padding: 6px 9px;
}

.vendor-name {
    font-weight: 700;
}

.vendor-address {
    color: #333;
}

.main-layout-content {
    margin-bottom: 14px;
}

.print-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 9pt;
}

.print-table th,
.print-table td {
    border: 1px solid #bbb;
    padding: 5px 6px;
    vertical-align: middle;
    overflow-wrap: anywhere;
}

.print-table th {
    background-color: #f0f4f8;
    color: #1e293b;
    text-align: center;
    font-weight: 700;
    text-transform: uppercase;
    font-size: 8pt;
    letter-spacing: 0.3px;
}

.items-table .col-no {
    width: 4%;
}
.items-table .col-pesanan {
    width: 17%;
}
.items-table .col-bahan {
    width: 18%;
}
.items-table .col-ukuran {
    width: 8%;
}
.items-table .col-finishing {
    width: 9%;
}
.items-table .col-jumlah {
    width: 10%;
}
.items-table .col-desain {
    width: 10%;
}
.items-table .col-harga {
    width: 11%;
}
.items-table .col-subtotal {
    width: 13%;
}

.item-name {
    font-weight: 700;
}

.text-center {
    text-align: center;
}

.text-right {
    text-align: right;
}

.table-footer-row {
    background-color: #f8fafc;
}

.potongan-row {
    color: #b42318;
}

.grand-total-row {
    background-color: #eaf0f7;
    color: #0b2f5c;
    font-size: 9.5pt;
}

.design-img-container {
    width: 58px;
    height: 55px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff;
    border: 1px dashed #ccc;
    border-radius: 4px;
}

.design-thumb {
    max-width: 100%;
    max-height: 53px;
    object-fit: contain;
    display: block;
}

.alokasi-section {
    width: 100%;
    margin-bottom: 14px;
}

.alokasi-title {
    font-size: 8.5pt;
    color: #0b2f5c;
    margin-bottom: 4px;
}

.alokasi-table {
    font-size: 8pt;
}

.alokasi-table th,
.alokasi-table td {
    padding: 3px 6px;
}

.alokasi-table .col-no {
    width: 32px;
    color: #64748b;
}

.alokasi-table .col-jml {
    width: 70px;
}

.chunk-start {
    border-left: 2px solid #94a3b8 !important;
}

.nb-section {
    border: 1px solid #cbd5e1;
    background-color: #f8fafc;
    border-radius: 4px;
    font-size: 9pt;
    min-height: 40px;
    padding: 9px 11px;
    margin-bottom: 22px;
}

.nb-title {
    font-weight: 700;
    color: #555;
    font-size: 8pt;
    text-transform: uppercase;
    margin-bottom: 3px;
}

.nb-content {
    white-space: pre-line;
    overflow-wrap: anywhere;
}

.signature-section {
    margin-top: 28px;
}

.signature-table {
    width: 100%;
    font-size: 9pt;
}

.signature-table .font-weight-bold {
    font-weight: 700;
}

.signature-table .mb-1 {
    margin-bottom: 3px;
}

.signature-table .text-uppercase {
    text-transform: uppercase;
}

.signature-table .text-decoration-underline {
    text-decoration: underline;
    text-underline-offset: 2px;
}

@page {
    size: A4 portrait;
    margin: 15mm;
}

@page mmt-landscape {
    size: A4 landscape;
    margin: 15mm;
}

@media print {
    body {
        background: white;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }

    .print-container {
        max-width: none;
        margin: 0;
        background: #fff;
    }

    .print-sheet,
    .print-sheet.landscape-mode {
        width: 100%;
        max-width: none;
        min-height: 0;
        padding: 0;
        box-shadow: none;
    }

    .print-table thead {
        display: table-header-group;
    }

    .print-table tfoot {
        display: table-row-group;
    }

    .print-table tr,
    .header-section,
    .vendor-section,
    .alokasi-section,
    .nb-section,
    .signature-section {
        page-break-inside: avoid;
        break-inside: avoid;
    }

    * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
    }
}
</style>
