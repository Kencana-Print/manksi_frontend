<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import api from "@/services/api";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const nomorPo = route.params.nomor as string;
// Dua dokumen dari data yang sama: laporan upah borong dan surat jalan (tanda terima).
const isSuratJalan = computed(() => route.name === "PoJasaMmtPrintSj");

interface KerjaApi {
    poek_spk_urut: number;
    poek_nourut: number;
    poek_jenis: string;
    poek_satuan: "M2" | "PCS" | "TITIK";
    poek_basis: number | string;
    poek_tarif: number | string;
    poek_output: number | string;
    poek_upah: number | string;
}
interface SpkApi {
    poes_nourut: number;
    poes_tanggal: string | null;
    poes_spk_nomor: string;
    poes_spk_nama: string;
    poes_panjang: number | string;
    poes_lebar: number | string;
    kerja: KerjaApi[];
}

const header = ref<any>({});
const spkList = ref<SpkApi[]>([]);
const komponen = ref<any[]>([]);

// route param berisi satu atau beberapa nomor PO (dipisah koma), satu SPK per PO.
const daftarNomor = nomorPo
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const round2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;
const totalBulatan = ref(0);

const fetchPrintData = async () => {
    try {
        const hasil = await Promise.all(
            daftarNomor.map((no) =>
                api.get(`/mmt/po-jasa-mmt/print/${encodeURIComponent(no)}`),
            ),
        );
        const dokumen = hasil.map((r) => r.data);
        const h0 = dokumen[0]?.header || {};
        if (dokumen.some((d) => d.header?.poe_sup !== h0.poe_sup)) {
            toast.error("PO yang dipilih harus milik mitra yang sama.");
            return;
        }

        const tanggalPo = dokumen
            .map((d) => String(d.header?.poe_tanggal || "").substring(0, 10))
            .filter(Boolean)
            .sort();

        spkList.value = dokumen.map((d, i) => ({
            poes_nourut: i + 1,
            poes_tanggal: d.header?.poe_tanggal || null,
            poes_spk_nomor: d.header?.poe_spk_nomor || "",
            poes_spk_nama: d.header?.spk_nama || "",
            poes_panjang: d.header?.spk_panjang || 0,
            poes_lebar: d.header?.spk_lebar || 0,
            kerja: (d.kerja || []).map((k: any, ki: number) => ({
                poek_spk_urut: i + 1,
                poek_nourut: ki + 1,
                poek_jenis: k.jenis,
                poek_satuan: k.satuan,
                poek_basis: k.basis,
                poek_tarif: k.tarif,
                poek_output: k.output,
                poek_upah: k.upah,
            })),
        }));

        // Komponen digabung: nama dan satuan sama dijumlahkan.
        const gabung = new Map<string, any>();
        for (const d of dokumen) {
            for (const c of d.komponen || []) {
                const key = `${String(c.nama).toLowerCase()}|${String(c.satuan).toLowerCase()}`;
                const ada = gabung.get(key);
                if (ada) ada.poem_qty += Number(c.qty) || 0;
                else
                    gabung.set(key, {
                        poem_nama: c.nama,
                        poem_qty: Number(c.qty) || 0,
                        poem_satuan: c.satuan,
                    });
            }
        }
        komponen.value = [...gabung.values()];

        // Seperti Excel: pembulatan dihitung dari total seluruh SPK, bukan per PO.
        const total = round2(
            spkList.value.reduce(
                (t, s) => t + s.kerja.reduce((a, k) => a + n(k.poek_upah), 0),
                0,
            ),
        );
        totalBulatan.value = Math.ceil(total / 100) * 100;

        header.value = {
            ...h0,
            poe_nomor: daftarNomor.join(", "),
            poe_tanggal: tanggalPo[tanggalPo.length - 1] || h0.poe_tanggal,
            poe_periode_awal: tanggalPo[0] || null,
            poe_periode_akhir: tanggalPo[tanggalPo.length - 1] || null,
            poe_bank: dokumen[0]?.rekening?.[0]?.Bank || "",
            poe_rekening: dokumen[0]?.rekening?.[0]?.Rekening || "",
            poe_atasnama: dokumen[0]?.rekening?.[0]?.AtasNama || "",
        };
    } catch {
        toast.error("Gagal memuat data cetak.");
    }
};

// Ukuran kertas mengikuti dokumen: laporan upah landscape, surat jalan portrait.
let pageStyle: HTMLStyleElement | null = null;
onMounted(() => {
    pageStyle = document.createElement("style");
    pageStyle.textContent = `@media print { @page { size: A4 ${
        isSuratJalan.value ? "portrait" : "landscape"
    }; margin: 8mm; } }`;
    document.head.appendChild(pageStyle);
    fetchPrintData();
});
onUnmounted(() => pageStyle?.remove());

// --- Format ---
const n = (v: any) => Number(v) || 0;
const fmt = (v: any) =>
    new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(n(v));
const tgl = (v: any): string => {
    if (!v) return "";
    const s = String(v).substring(0, 10);
    const [y, m, d] = s.split("-");
    return y && m && d ? `${d}/${m}/${y}` : s;
};
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
];
const tglPanjang = (v: any): string => {
    if (!v) return "";
    const d = new Date(String(v).substring(0, 10));
    if (Number.isNaN(d.getTime())) return "";
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
};
const labelSatuan = (s: string) =>
    s === "M2" ? "/M²" : s === "TITIK" ? "/TITIK" : "/PCS";

// --- Hitungan tampilan (nilai tersimpan dari server, dipakai apa adanya) ---
const totalUpah = computed(() =>
    spkList.value.reduce(
        (t, s) => t + s.kerja.reduce((a, k) => a + n(k.poek_upah), 0),
        0,
    ),
);
const totalBulat = computed(() => totalBulatan.value);

// Banyaknya per SPK untuk surat jalan = output lembar terbesar dari baris kerjanya.
const qtySpk = (s: SpkApi) =>
    Math.max(0, ...s.kerja.map((k) => n(k.poek_output)));

const periodeText = computed(() => {
    const a = tgl(header.value.poe_periode_awal);
    const b = tgl(header.value.poe_periode_akhir);
    if (a && b) return `${a} s/d ${b}`;
    return a || b || "";
});

const handlePrint = () => window.print();

// --- Export Excel: mengikuti file "UPAH BORONG MMT" (Laporan Tarif Mitra Finishing) ---
const FILL_HIJAU = "FFFDEADA"; // theme accent6 tint 0.8 pada file asli
const FMT_ANGKA = '_(* #,##0_);_(* \\(#,##0\\);_(* "-"_);_(@_)';
const FMT_DESIMAL = '_(* #,##0.0_);_(* \\(#,##0.0\\);_(* "-"_);_(@_)';
const FMT_RP =
    '_([$Rp-421]* #,##0_);_([$Rp-421]* \\(#,##0\\);_([$Rp-421]* "-"??_);_(@_)';
const FMT_RP_POLOS = '"Rp"#,##0';

const exportExcel = async () => {
    const wb = new ExcelJS.Workbook();
    const nama = String(header.value.Sup_nama || "MITRA")
        .replace(/[\\/?*[\]:]/g, " ")
        .substring(0, 31);
    const ws = wb.addWorksheet(nama, {
        properties: { tabColor: { argb: "FFFFC000" } },
        views: [{ zoomScale: 85 }],
        pageSetup: {
            paperSize: 9,
            orientation: "portrait",
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
        },
    });
    ws.pageSetup.margins = {
        left: 0.118,
        right: 0.118,
        top: 0.748,
        bottom: 0.748,
        header: 0.315,
        footer: 0.315,
    };
    [
        4.43, 4.71, 13, 20, 56.86, 11.71, 13.57, 6.29, 9.29, 14.57, 8.57, 9.43,
        8.86, 12.57,
    ].forEach((w, i) => (ws.getColumn(i + 1).width = w));

    const font = { name: "Calibri", size: 11 };
    const bold = { ...font, bold: true };
    const thin = { style: "thin" as const };
    const med = { style: "medium" as const };
    const fill = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: FILL_HIJAU },
    };
    const fillRed = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: "FFFF0000" },
    };
    const fillYellow = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: "FFFFFF00" },
    };
    const fillOrange = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: "FFFFC000" },
    };

    // --- Judul & identitas mitra ---
    ws.getCell("B2").value = "LAPORAN TARIF MITRA FINISHING DIGITAL PRINT";
    ws.getCell("B2").font = bold;
    ws.getRow(2).height = 15.75;

    ws.getCell("B3").value = "PERIODE:";
    ws.getCell("B3").font = bold;
    const periodeAkhir = String(
        header.value.poe_periode_akhir || header.value.poe_tanggal || "",
    ).substring(0, 10);
    if (periodeAkhir) {
        const c = ws.getCell("D3");
        c.value = new Date(`${periodeAkhir}T00:00:00Z`);
        c.numFmt = "dd/mm/yyyy";
        c.font = bold;
        c.alignment = { horizontal: "center" };
    }
    ws.getCell("F3").value = "Rek:";
    ws.getCell("F3").font = bold;
    ws.getCell("F3").alignment = { horizontal: "center" };
    ws.getCell("F3").border = { left: med, top: med };
    ws.getCell("G3").value =
        `${header.value.poe_bank || ""} ${header.value.poe_rekening || ""}`.trim();
    ws.getCell("G3").font = bold;
    ws.getCell("G3").alignment = { horizontal: "left" };
    ws.getCell("G3").border = { right: med, top: med };

    ws.getCell("B4").value = "NAMA MITRA :";
    ws.getCell("B4").font = bold;
    ws.getCell("D4").value = header.value.Sup_nama || "";
    ws.getCell("D4").font = bold;
    ws.getCell("E4").value = "TRANSFER";
    ws.getCell("E4").font = bold;
    ws.getCell("E4").fill = fillRed;
    ws.getCell("F4").value = "A/n:";
    ws.getCell("F4").font = bold;
    ws.getCell("F4").alignment = { horizontal: "center" };
    ws.getCell("F4").border = { left: med, bottom: med };
    ws.getCell("G4").value = header.value.poe_atasnama || "";
    ws.getCell("G4").font = bold;
    ws.getCell("G4").alignment = { horizontal: "left" };
    ws.getCell("G4").border = { right: med, bottom: med };
    ws.getRow(4).height = 15.75;

    // --- Header tabel (baris 6-7) ---
    const hCenter = {
        horizontal: "center" as const,
        vertical: "middle" as const,
        wrapText: true,
    };
    const kepala6: [string, string][] = [
        ["B", "NO"],
        ["C", "TANGGAL"],
        ["D", "NO SPK"],
        ["E", "NAMA SPK"],
        ["F", "UKURAN"],
        ["J", "ITEM"],
        ["K", "TARIF /SATUAN"],
        ["M", "OUTPUT"],
        ["N", "UPAH"],
    ];
    const kepala7: [string, string, boolean][] = [
        ["F", "P", false],
        ["G", "L", false],
        ["H", "LUAS/JML", false],
        ["I", "SATUAN", false],
        ["J", "KERJA", true],
        ["K", "@", false],
        ["L", "LUAS X @", false],
        ["M", "LEMBAR", false],
        ["N", "RP", false],
    ];
    for (let c = 2; c <= 14; c++) {
        const a = ws.getCell(6, c);
        a.fill = fill;
        a.font = bold;
        a.alignment = hCenter;
        a.border = {
            top: med,
            bottom:
                (c >= 6 && c <= 9) || c === 11 || c === 12 || c >= 13
                    ? thin
                    : undefined,
            left: c === 2 ? med : thin,
            right: c === 14 ? med : thin,
        };
        const b = ws.getCell(7, c);
        b.fill = fill;
        b.font = font;
        b.alignment = hCenter;
        b.border = {
            bottom: med,
            left: c === 2 ? med : thin,
            right: c === 14 ? med : thin,
            top: c >= 6 ? thin : undefined,
        };
    }
    for (const [col, text] of kepala6) ws.getCell(`${col}6`).value = text;
    for (const [col, text, tebal] of kepala7) {
        ws.getCell(`${col}7`).value = text;
        if (tebal) ws.getCell(`${col}7`).font = bold;
    }
    ws.getCell("I7").alignment = { vertical: "middle" };
    ws.mergeCells("F6:I6");
    ws.mergeCells("K6:L6");
    ws.getRow(7).height = 30.75;

    // --- Data: 4 baris per SPK ---
    let row = 8;
    spkList.value.forEach((s, idx) => {
        s.kerja.forEach((k, i) => {
            const r = row + i;
            const awal = i === 0;
            const akhir = i === s.kerja.length - 1;
            const isM2 = k.poek_satuan === "M2";
            const isTitik = k.poek_satuan === "TITIK";
            const adaOutput = n(k.poek_output) > 0;
            const topEdge = awal && idx === 0 ? med : thin;
            const bottomEdge = akhir ? med : thin;
            const edge = (left?: boolean, right?: boolean) => ({
                top: topEdge,
                bottom: bottomEdge,
                left: left ? med : thin,
                right: right ? med : thin,
            });

            const set = (col: string, value: any, opt: any = {}) => {
                const c = ws.getCell(`${col}${r}`);
                if (value !== undefined) c.value = value;
                c.font = font;
                if (opt.numFmt) c.numFmt = opt.numFmt;
                if (opt.fill) c.fill = opt.fill;
                c.alignment = opt.center
                    ? { horizontal: "center", vertical: "middle" }
                    : { vertical: "middle" };
                c.border = edge(col === "B", col === "N");
            };

            set("B", awal ? s.poes_nourut : undefined, { center: true });
            set(
                "C",
                awal && s.poes_tanggal
                    ? new Date(
                          `${String(s.poes_tanggal).substring(0, 10)}T00:00:00Z`,
                      )
                    : undefined,
                { center: true, numFmt: "dd/mm/yyyy" },
            );
            set("D", awal ? s.poes_spk_nomor : undefined, { center: true });
            set("E", awal ? s.poes_spk_nama : undefined);

            // P x L hanya diisi pada baris yang dihitung per m² dan ada outputnya (seperti file asli)
            if (isM2 && adaOutput) {
                set("F", n(s.poes_panjang), {
                    center: true,
                    numFmt: FMT_DESIMAL,
                });
                set("G", n(s.poes_lebar), {
                    center: true,
                    numFmt: FMT_DESIMAL,
                });
                set(
                    "H",
                    { formula: `F${r}*G${r}`, result: n(k.poek_basis) },
                    { center: true, numFmt: FMT_DESIMAL, fill },
                );
            } else if (isM2) {
                set("F", undefined, { center: true, numFmt: FMT_DESIMAL });
                set("G", undefined, { center: true, numFmt: FMT_DESIMAL });
                set(
                    "H",
                    { formula: `F${r}*G${r}`, result: 0 },
                    { center: true, numFmt: FMT_DESIMAL, fill },
                );
            } else {
                set("F", undefined, { center: true, numFmt: FMT_DESIMAL });
                set("G", undefined, { center: true, numFmt: FMT_DESIMAL });
                // TITIK: jumlah titik (kuning seperti file asli); PCS: 1 lembar
                set("H", n(k.poek_basis), {
                    center: true,
                    numFmt: FMT_DESIMAL,
                    fill: isTitik ? fillYellow : fill,
                });
            }

            set("I", labelSatuan(k.poek_satuan));
            set("J", k.poek_jenis);
            set("K", n(k.poek_tarif), {
                numFmt: FMT_RP_POLOS,
                fill: isTitik ? fillOrange : fill,
            });
            const basisAda = n(k.poek_basis) > 0 && (adaOutput || !isM2);
            set(
                "L",
                {
                    formula: `IF(H${r}=0," ",K${r}*H${r})`,
                    result: basisAda ? n(k.poek_tarif) * n(k.poek_basis) : " ",
                },
                { center: true, numFmt: FMT_RP, fill },
            );
            set("M", adaOutput ? n(k.poek_output) : undefined, {
                numFmt: FMT_ANGKA,
            });
            set(
                "N",
                {
                    formula: `IF(H${r}=0," ",M${r}*L${r})`,
                    result: basisAda ? n(k.poek_upah) : " ",
                },
                { center: true, numFmt: FMT_RP, fill },
            );
        });
        row += s.kerja.length;
    });
    const lastData = row - 1;

    // --- TOTAL PEMBAYARAN ---
    for (let c = 2; c <= 14; c++) {
        const cell = ws.getCell(row, c);
        cell.fill = fill;
        cell.font = bold;
        cell.alignment = {
            horizontal: c === 2 ? "left" : "center",
            vertical: "middle",
        };
        cell.border = {
            top: med,
            bottom: med,
            left: c === 2 ? med : c === 14 ? thin : undefined,
            right: c === 14 ? med : c === 13 ? thin : undefined,
        };
    }
    ws.getCell(`B${row}`).value = "TOTAL PEMBAYARAN";
    ws.getCell(`N${row}`).value = {
        formula: `SUM(N8:N${lastData})`,
        result: totalUpah.value,
    };
    ws.getCell(`N${row}`).numFmt = FMT_RP_POLOS;
    ws.getRow(row).height = 23.25;
    const totalRow = row;

    // --- PEMBULATAN ---
    row += 2;
    const pb = (col: string, value?: any) => {
        const c = ws.getCell(`${col}${row}`);
        if (value !== undefined) c.value = value;
        c.fill = fill;
        c.font = bold;
    };
    pb("K", "PEMBULATAN");
    ws.getCell(`K${row}`).alignment = {
        horizontal: "left",
        vertical: "middle",
    };
    ws.getCell(`K${row}`).border = { left: thin, top: thin, bottom: thin };
    pb("L");
    pb("M");
    for (const col of ["L", "M"]) {
        ws.getCell(`${col}${row}`).border = { top: thin, bottom: thin };
        ws.getCell(`${col}${row}`).alignment = {
            horizontal: "center",
            vertical: "middle",
        };
    }
    pb("N", { formula: `ROUNDUP(N${totalRow},-2)`, result: totalBulat.value });
    ws.getCell(`N${row}`).numFmt = FMT_RP_POLOS;
    ws.getCell(`N${row}`).alignment = {
        horizontal: "center",
        vertical: "middle",
    };
    ws.getCell(`N${row}`).border = {
        left: thin,
        right: thin,
        top: thin,
        bottom: thin,
    };

    // --- Tanda tangan ---
    row += 3;
    for (const [col, text] of [
        ["D", "Mengetahui"],
        ["H", "Mengetahui"],
        ["M", "Tertanda"],
    ] as const) {
        ws.getCell(`${col}${row}`).value = text;
        ws.getCell(`${col}${row}`).font = font;
        ws.getCell(`${col}${row}`).alignment = { horizontal: "center" };
    }
    row += 4;
    const garis = (col: string, text: string) => {
        const c = ws.getCell(`${col}${row}`);
        c.value = text;
        c.font = { ...font, underline: true };
        c.alignment = { horizontal: "center" };
    };
    garis("D", "(                                                 )");
    garis("H", "(                                                  )");
    garis("M", "(                                          )");

    const buf = await wb.xlsx.writeBuffer();
    saveAs(
        new Blob([buf], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `PO Jasa MMT${nama.replace(/\s+/g, "_")}_${periodeAkhir || header.value.poe_nomor || nomorPo}.xlsx`,
    );
};
</script>

<template>
    <div class="print-page-container">
        <div class="print-actions d-print-none mb-4">
            <v-btn
                color="grey-darken-1"
                variant="outlined"
                prepend-icon="mdi-arrow-left"
                @click="router.back()"
            >
                Kembali
            </v-btn>
            <v-btn
                color="primary"
                prepend-icon="mdi-printer"
                @click="handlePrint"
            >
                {{ isSuratJalan ? "Cetak Kwitansi" : "Cetak PO Jasa" }}
            </v-btn>
            <v-btn
                v-if="!isSuratJalan"
                color="success"
                prepend-icon="mdi-file-excel"
                @click="exportExcel"
            >
                Export Excel
            </v-btn>
        </div>

        <!-- ============ SURAT JALAN / TANDA TERIMA ============ -->
        <div v-if="isSuratJalan" id="print-area" class="print-sheet sj-sheet">
            <!-- Header: logo + alamat (kiri), tanggal dan tujuan (kanan) -->
            <div class="sj-head">
                <div class="sj-company">
                    <div class="sj-logo">KENCANA-PRINT</div>
                    <div class="sj-addr">
                        Jl. Padokan RT.02/V Sawahan<br />
                        Ngemplak Boyolali 57375<br />
                        Telp. 0271-740634 &nbsp; Fax. 0271-740634
                    </div>
                </div>
                <div class="sj-meta">
                    <div class="sj-row">
                        <span>Surakarta,</span>
                        <span class="sj-dot">{{ tglPanjang(header.poe_tanggal) }}</span>
                    </div>
                    <div class="sj-yth">Kepada Yth.</div>
                    <div class="sj-dot sj-dot-line">{{ header.Sup_nama }}</div>
                    <div class="sj-dot sj-dot-line">&nbsp;</div>
                    <div class="sj-dot sj-dot-line">&nbsp;</div>
                </div>
            </div>

            <div class="sj-tt">
                TANDA TERIMA NO :
                <span class="sj-dot sj-tt-no">{{ header.poe_nomor }}</span>
            </div>
            <p class="sj-intro">
                Dengan hormat,<br />
                Bersama ini kami kirimkan barang-barang tsb. dibawah ini.
            </p>

            <!-- Tabel 1: SPK -->
            <table class="sj-table">
                <thead>
                    <tr>
                        <th style="width: 40px">no</th>
                        <th style="width: 110px">banyaknya<br />(pcs)</th>
                        <th>nama spk</th>
                        <th style="width: 30%">nomer spk</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="i in Math.max(6, spkList.length)" :key="'s' + i">
                        <td class="tc">{{ i }}</td>
                        <td class="tc">
                            {{ spkList[i - 1] ? fmt(qtySpk(spkList[i - 1])) : "" }}
                        </td>
                        <td>{{ spkList[i - 1]?.poes_spk_nama || "" }}</td>
                        <td>{{ spkList[i - 1]?.poes_spk_nomor || "" }}</td>
                    </tr>
                </tbody>
            </table>

            <!-- Tabel 2: komponen -->
            <table class="sj-table sj-table-komponen">
                <thead>
                    <tr>
                        <th style="width: 40px">no</th>
                        <th style="width: 110px">banyaknya<br />(pcs)</th>
                        <th>nama komponen</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="i in Math.max(6, komponen.length)" :key="'k' + i">
                        <td class="tc">{{ i }}</td>
                        <td class="tc">
                            {{
                                komponen[i - 1]
                                    ? `${fmt(komponen[i - 1].poem_qty)} ${komponen[i - 1].poem_satuan || ""}`.trim()
                                    : ""
                            }}
                        </td>
                        <td>{{ komponen[i - 1]?.poem_nama || "" }}</td>
                    </tr>
                </tbody>
            </table>

            <!-- Footer -->
            <div class="sj-sign">
                <div>
                    Diterima dengan baik,
                    <div class="sj-line">(.................................)</div>
                </div>
                <div class="sj-sign-kanan">
                    Hormat kami,
                    <div class="sj-line">(.................................)</div>
                </div>
            </div>
        </div>

        <!-- ============ LAPORAN TARIF MITRA (PO JASA MMT) ============ -->
        <div v-else id="print-area" class="print-sheet upah-sheet">
            <h2 class="up-title">
                LAPORAN TARIF MITRA FINISHING DIGITAL PRINT
            </h2>
            <table class="up-meta">
                <tr>
                    <td>PERIODE :</td>
                    <td>{{ periodeText }}</td>
                    <td>Rek :</td>
                    <td>{{ header.poe_bank }} {{ header.poe_rekening }}</td>
                </tr>
                <tr>
                    <td>NAMA MITRA :</td>
                    <td>
                        <b>{{ header.Sup_nama }}</b> &nbsp; TRANSFER
                    </td>
                    <td>A/n :</td>
                    <td>{{ header.poe_atasnama }}</td>
                </tr>
                <tr>
                    <td>NO. DOKUMEN :</td>
                    <td colspan="3">{{ header.poe_nomor }}</td>
                </tr>
            </table>

            <table class="up-table">
                <thead>
                    <tr>
                        <th rowspan="2" style="width: 28px">NO</th>
                        <th rowspan="2" style="width: 66px">TANGGAL</th>
                        <th rowspan="2" style="width: 120px">NO SPK</th>
                        <th rowspan="2">NAMA SPK</th>
                        <th colspan="4">UKURAN</th>
                        <th>ITEM</th>
                        <th colspan="2">TARIF /SATUAN</th>
                        <th>OUTPUT</th>
                        <th>UPAH</th>
                    </tr>
                    <tr>
                        <th style="width: 34px">P</th>
                        <th style="width: 34px">L</th>
                        <th style="width: 52px">LUAS/JML</th>
                        <th style="width: 50px">SATUAN</th>
                        <th style="width: 92px">KERJA</th>
                        <th style="width: 36px">@</th>
                        <th style="width: 58px">LUAS X @</th>
                        <th style="width: 50px">LEMBAR</th>
                        <th style="width: 76px">RP</th>
                    </tr>
                </thead>
                <tbody>
                    <template v-for="s in spkList" :key="s.poes_nourut">
                        <tr
                            v-for="(k, i) in s.kerja"
                            :key="s.poes_nourut + '-' + k.poek_nourut"
                            :class="{ 'spk-first': i === 0 }"
                        >
                            <td
                                v-if="i === 0"
                                :rowspan="s.kerja.length"
                                class="tc"
                            >
                                {{ s.poes_nourut }}
                            </td>
                            <td
                                v-if="i === 0"
                                :rowspan="s.kerja.length"
                                class="tc"
                            >
                                {{ tgl(s.poes_tanggal) }}
                            </td>
                            <td v-if="i === 0" :rowspan="s.kerja.length">
                                {{ s.poes_spk_nomor }}
                            </td>
                            <td v-if="i === 0" :rowspan="s.kerja.length">
                                {{ s.poes_spk_nama }}
                            </td>
                            <td class="tr">
                                {{
                                    k.poek_satuan === "M2"
                                        ? n(s.poes_panjang) || ""
                                        : ""
                                }}
                            </td>
                            <td class="tr">
                                {{
                                    k.poek_satuan === "M2"
                                        ? n(s.poes_lebar) || ""
                                        : ""
                                }}
                            </td>
                            <td class="tr">{{ fmt(k.poek_basis) }}</td>
                            <td class="tc">{{ labelSatuan(k.poek_satuan) }}</td>
                            <td>{{ k.poek_jenis }}</td>
                            <td class="tr">{{ fmt(k.poek_tarif) }}</td>
                            <td class="tr">
                                {{ fmt(n(k.poek_tarif) * n(k.poek_basis)) }}
                            </td>
                            <td class="tr">{{ fmt(k.poek_output) }}</td>
                            <td class="tr">{{ fmt(k.poek_upah) }}</td>
                        </tr>
                    </template>
                </tbody>
                <tfoot>
                    <tr class="total-row">
                        <td colspan="12" class="tr"><b>TOTAL PEMBAYARAN</b></td>
                        <td class="tr">
                            <b>{{ fmt(totalUpah) }}</b>
                        </td>
                    </tr>
                    <tr class="total-row">
                        <td colspan="12" class="tr"><b>PEMBULATAN</b></td>
                        <td class="tr">
                            <b>{{ fmt(totalBulat) }}</b>
                        </td>
                    </tr>
                </tfoot>
            </table>

            <div class="up-sign">
                <div>
                    Mengetahui
                    <div class="sign-box">
                        (&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)
                    </div>
                </div>
                <div>
                    Mengetahui
                    <div class="sign-box">
                        (&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)
                    </div>
                </div>
                <div>
                    Tertanda
                    <div class="sign-box">
                        (&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;)
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.print-page-container {
    background: #eceff1;
    padding: 16px;
    min-height: 100vh;
}
.print-actions {
    display: flex;
    gap: 8px;
}
.print-sheet {
    background: white;
    margin: 0 auto;
    padding: 14mm 12mm;
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.2);
    color: #000;
    font-family: Arial, Helvetica, sans-serif;
}
.upah-sheet {
    width: 297mm;
    font-size: 10px;
}
.sj-sheet {
    width: 210mm;
    font-size: 13px;
}

/* --- Upah borong --- */
.up-title {
    text-align: center;
    font-size: 15px;
    margin: 0 0 8px;
}
.up-meta {
    font-size: 10px;
    margin-bottom: 6px;
}
.up-meta td {
    padding: 1px 12px 1px 0;
}
.up-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9.5px;
}
.up-table th,
.up-table td {
    border: 1px solid #000;
    padding: 2px 4px;
}
.up-table th {
    text-align: center;
    background: #f0f0f0;
}
.spk-first td {
    border-top: 1.5px solid #000;
}
.tc {
    text-align: center;
}
.tr {
    text-align: right;
}
.total-row td {
    font-size: 10.5px;
}
.up-sign {
    display: flex;
    justify-content: space-around;
    margin-top: 28px;
    font-size: 10px;
    text-align: center;
}
.sign-box {
    margin-top: 48px;
}

/* --- Surat jalan --- */
.sj-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
}
.sj-logo {
    font-size: 24px;
    font-weight: 800;
    color: #b71c1c;
    letter-spacing: 1px;
}
.sj-addr {
    font-size: 11px;
    line-height: 1.35;
}
.sj-meta {
    width: 300px;
    font-size: 12px;
}
.sj-row {
    display: flex;
    gap: 6px;
    align-items: flex-end;
}
.sj-row .sj-dot {
    flex: 1;
}
.sj-yth {
    margin-top: 6px;
}
.sj-dot {
    border-bottom: 1px dotted #000;
    min-height: 18px;
    padding: 0 4px;
}
.sj-dot-line {
    margin-top: 8px;
    font-weight: 600;
}
.sj-tt {
    margin: 20px 0 6px;
    font-size: 15px;
}
.sj-tt-no {
    display: inline-block;
    min-width: 260px;
    font-weight: 600;
}
.sj-intro {
    margin: 6px 0 10px;
}
.sj-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
}
.sj-table th,
.sj-table td {
    border: 1px solid #000;
    padding: 4px 8px;
    height: 24px;
}
.sj-table th {
    text-align: center;
    font-weight: 400;
}
.sj-table-komponen {
    width: 70%;
    margin-top: 18px;
}
.tc {
    text-align: center;
}
.sj-sign {
    display: flex;
    justify-content: space-between;
    margin-top: 20px;
    font-size: 13px;
}
.sj-sign-kanan {
    text-align: right;
}
.sj-line {
    margin-top: 70px;
}

@media print {
    .print-page-container {
        background: none;
        padding: 0;
    }
    .print-sheet {
        box-shadow: none;
        padding: 0;
        margin: 0;
    }
    .d-print-none {
        display: none !important;
    }
    .up-table thead {
        display: table-header-group;
    }
    .up-table tr {
        page-break-inside: avoid;
    }
}
</style>
