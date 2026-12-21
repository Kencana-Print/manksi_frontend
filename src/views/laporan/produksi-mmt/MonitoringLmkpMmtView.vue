<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useToast } from "vue-toastification";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
    LaporanKolom,
    LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import SpkPreviewDialog from "@/components/laporan/SpkPreviewDialog.vue";
import { useBrowse } from "@/composables/useBrowse";
import { formatTanggal } from "@/utils/dateFormat";
import { kolomPcs, kolomMesin, KOLOM_METER } from "@/utils/lmkpMmtKolom";
import {
    IconPrinter,
    IconInfoCircle,
    IconClipboardList,
    IconMapRoute,
} from "@tabler/icons-vue";
import {
    monitoringLmkpMmtService,
    type MonitoringLmkpMmtRow,
    type LmkpSummary,
} from "@/services/laporan/mmt/monitoringLmkpMmtService";
import { laporanLhkService } from "@/services/laporan/mmt/laporanLhkService";

const toast = useToast();

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filterState = ref({
    dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
    dtAkhir: ymd(sekarang),
    jenisIndex: "0",
});

const jenisOptions = [
    { label: "MT", value: "0" },
    { label: "MX", value: "1" },
    { label: "PAPERPRINT", value: "2" },
    { label: "SUBLIM", value: "3" },
    { label: "MAKLON", value: "4" },
];

const selectedSpk = ref("");
const selectedRowSpk = ref<string | null>(null);
const showSpkPreview = ref(false);
const previewPrintUrl = ref("");
const showLacakDialog = ref(false);
const lacakSpk = ref("");
const lacakData = ref<any>([]);
const lacakLoading = ref(false);
const periodeTampil = ref({ awal: "", akhir: "" });
const summaryData = ref<LmkpSummary>({
    outputPerHari: 0,
    totalWaitingList: 0,
    estimasiSelesaiHari: 0,
});

const muatData = async (): Promise<MonitoringLmkpMmtRow[]> => {
    const { dtAwal, dtAkhir, jenisIndex } = filterState.value;
    if (!dtAwal || !dtAkhir) {
        toast.warning("Periode tanggal harus diisi.");
        return [];
    }
    if (dtAwal > dtAkhir) {
        toast.warning(
            "Tanggal awal tidak boleh lebih besar dari tanggal akhir.",
        );
        return [];
    }

    const res = await monitoringLmkpMmtService.getReport({
        jenisIndex,
        startDate: dtAwal,
        endDate: dtAkhir,
    });

    periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };
    summaryData.value = res.summary;

    return res.data.map((r: any) => ({
        ...r,
        NOMOR: r.NOMOR || "-",
        spk_nama: r.spk_nama || "-",
        spk_tanggal: r.spk_tanggal || "",
        deadline: r.deadline || "",
        spk_gramasi: r.spk_gramasi || "-",
        PANJANG: Number(r.PANJANG || 0),
        LEBAR: Number(r.LEBAR || 0),
        KAIN: r.KAIN || "-",
        FINISHING: r.FINISHING || "-",
        spk_jumlah: Number(r.spk_jumlah || 0),
        spk_jumlah_kirim: Number(r.spk_jumlah_kirim || 0),
        krg_kirim: Number(r.krg_kirim || 0),
        krg_Cetak: Number(r.krg_Cetak || 0),
        krg_Seaming: r.krg_Seaming === "-" ? "-" : Number(r.krg_Seaming || 0),
        krg_mataayam:
            r.krg_mataayam === "-" ? "-" : Number(r.krg_mataayam || 0),
        krg_Jahit: r.krg_Jahit === "-" ? "-" : Number(r.krg_Jahit || 0),
        krg_coly: Number(r.krg_coly || 0),
        finishing_luar: Number(r.finishing_luar || 0),
        cetak_luarx: Number(r.cetak_luarx || 0),
        krg_Cetak_meter: Number(r.krg_Cetak_meter || 0),
        krg_kirim_meter: Number(r.krg_kirim_meter || 0),
        krg_coly_meter: Number(r.krg_coly_meter || 0),
        krg_mutasi_p04: Number(r.krg_mutasi_p04 || 0),
        status: r.status || "-",
    }));
};

const { items, isLoading, canExport, fetchData } =
    useBrowse<MonitoringLmkpMmtRow>({
        menuId: "5559",
        fetchApi: muatData,
        immediate: false,
    });

onMounted(() => fetchData());

// Watch for filter changes to re-fetch
watch(
    () => filterState.value,
    () => {
        fetchData();
    },
    { deep: true },
);

const kolom = computed<LaporanKolom[]>(() => {
    const jenis = filterState.value.jenisIndex;
    const pcs: LaporanKolom[] = kolomPcs(jenis).map(([key, title]) => ({
        key,
        title,
        group: "Produksi (PCS)",
        width: 100,
        tipe: "number",
        desimal: 0,
        total: true,
        ...(key === "krg_Cetak" || key === "krg_mutasi_p04"
            ? { sorotPositif: true, negativeRed: true }
            : {}),
        ...(["krg_Seaming", "krg_mataayam", "krg_Jahit", "krg_coly"].includes(
            key,
        )
            ? { sorotPositif: true }
            : {}),
        ...(key === "spk_jumlah_kirim" ? { warnaTetap: "#2e7d32" } : {}),
    }));
    const mesin: LaporanKolom[] = kolomMesin(jenis).map(([key, title]) => ({
        key,
        title,
        group: "Mesin",
        width: 90,
        align: "center",
        tipe: "number",
        desimal: 0,
        total: true,
    }));
    const meter: LaporanKolom[] = KOLOM_METER.map(([key, title]) => ({
        key,
        title,
        group: "Produksi (Meter)",
        width: 100,
        tipe: "number" as const,
        desimal: 2,
        total: true,
        ...(key === "krg_Cetak_meter"
            ? { sorotPositif: true, negativeRed: true }
            : {}),
    }));

    return [
        {
            key: "NOMOR",
            title: "No. SPK",
            width: 150,
            excelWidth: 18,
            sticky: "left",
            link: true,
        },
        {
            key: "spk_nama",
            title: "Nama Order",
            width: 250,
            excelWidth: 38,
            sticky: "left",
        },
        { key: "spk_workshop", title: "Workshop", width: 130, excelWidth: 18 },
        { key: "DIVISI", title: "Divisi", width: 110, excelWidth: 15 },
        {
            key: "spk_tanggal",
            title: "Tanggal",
            width: 125,
            tipe: "date",
            align: "center",
        },
        {
            key: "deadline",
            title: "Deadline",
            width: 125,
            tipe: "date",
            align: "center",
            warnaTetap: "#e53935",
        },
        { key: "KAIN", title: "Bahan", width: 140 },
        { key: "spk_gramasi", title: "Gramasi", width: 115, align: "center" },
        {
            key: "PANJANG",
            title: "Panjang",
            width: 115,
            tipe: "number",
            desimal: 2,
            align: "center",
        },
        {
            key: "LEBAR",
            title: "Lebar",
            width: 105,
            tipe: "number",
            desimal: 2,
            align: "center",
        },
        { key: "FINISHING", title: "Finishing", width: 140 },
        {
            key: "spk_statuskerja",
            title: "Status Kerja",
            width: 130,
            align: "center",
        },
        ...pcs,
        {
            key: "cetak_luarx",
            title: "Ctk L.",
            width: 100,
            tipe: "number",
            desimal: 0,
            total: true,
        },
        ...mesin,
        ...meter,
        { key: "status", title: "Status", width: 105, align: "center" },
    ];
});

const tableRef = ref<LaporanTableApi | null>(null);

// Klik nomor SPK membuka preview SPK (seperti sistem MMT lama)
const onCellClick = (row: MonitoringLmkpMmtRow, key: string) => {
    if (key !== "NOMOR") return;
    const spk = (row.NOMOR || "").trim();
    if (!spk || spk === "-") {
        toast.warning("SPK belum dibuat atau nomor SPK tidak valid.");
        return;
    }
    // Maklon: nomornya dokumen maklon (MKL.), bukan SPK, tampilkan di preview dialog (tidak tab baru)
    if (filterState.value.jenisIndex === "4") {
        selectedSpk.value = "";
        previewPrintUrl.value = `/mmt/maklon/barang/print/${encodeURIComponent(spk)}`;
        showSpkPreview.value = true;
        return;
    }
    previewPrintUrl.value = "";
    selectedSpk.value = spk;
    showSpkPreview.value = true;
};

const bukaPrint = () => {
    const { dtAwal, dtAkhir, jenisIndex } = filterState.value;
    const p = new URLSearchParams({
        startDate: dtAwal,
        endDate: dtAkhir,
        jenisIndex,
    });
    window.open(
        `/laporan/produksi-mmt/monitoring-lmkp/print?${p.toString()}`,
        "_blank",
    );
};

const jenisLabel = computed(() => {
    const opt = jenisOptions.find(
        (o) => o.value === filterState.value.jenisIndex,
    );
    return opt ? opt.label : "MT";
});

const judulLaporan = computed(() => {
    if (periodeTampil.value.awal && periodeTampil.value.akhir) {
        return `Laporan Monitoring Kurang Produksi (${jenisLabel.value}) Periode ${formatTanggal(periodeTampil.value.awal)} - ${formatTanggal(periodeTampil.value.akhir)}`;
    }
    return `Laporan Monitoring Kurang Produksi - ${jenisLabel.value}`;
});

const onExport = () => {
    const { awal, akhir } = periodeTampil.value;
    return tableRef.value?.exportToExcel({
        fileName: `Monitoring_LMKP_MMT_${jenisLabel.value}_${awal}_sd_${akhir}`,
        sheetName: "lmkp_mmt",
        judul: `LAPORAN MONITORING KURANG PRODUKSI MMT - ${jenisLabel.value.toUpperCase()}`,
        periode:
            awal && akhir
                ? `Periode: ${formatTanggal(awal)} s.d ${formatTanggal(akhir)}`
                : undefined,
    });
};

// Lacak SPK: ambil data LHK lintas kategori (MMT/Tekstil/Paperprint/Finishing/Sublim) per nomor SPK
const bukaLacak = () => {
    const spk = selectedRowSpk.value;
    if (!spk) {
        toast.warning("Pilih baris SPK terlebih dahulu.");
        return;
    }
    const row = items.value.find((r) => r.NOMOR === spk);
    lacakSpk.value = spk;
    lacakData.value = null;
    showLacakDialog.value = true;
    prosesLacak();
};

const prosesLacak = async () => {
    const spk = lacakSpk.value.trim();
    if (!spk) return;
    lacakLoading.value = true;
    try {
        const res = await laporanLhkService.getLhkBySpk(spk);
        lacakData.value = res.data?.data || null;
    } catch (e: any) {
        const status = e?.response?.status;
        lacakData.value = {
            error: status === 404 ? "Data LHK untuk SPK ini tidak ditemukan." : "Gagal mengambil data LHK.",
            spk,
        };
    } finally {
        lacakLoading.value = false;
    }
};

const expandedCategories = ref<string[]>([]);

const lacakOrder = computed(() => lacakData.value?.orderQty || 0);
const lacakTotalCetak = computed(() => lacakData.value?.totalCetak || 0);
const lacakKurangCetak = computed(() => lacakData.value?.kurangCetak || 0);
const lacakDetails = computed(() => lacakData.value?.details || []);

const lacakByCategory = computed(() => {
    const groups: Record<string, any[]> = {};
    for (const r of lacakDetails.value) {
        const cat = r.Kategori || "LAINNYA";
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(r);
    }
    return Object.entries(groups).map(([kategori, rows]) => ({
        kategori,
        rows,
        totalCetak: rows.reduce((s, r) => s + Number(r.Qty_Cetak || 0), 0),
        totalMeter: rows.reduce((s, r) => s + Number(r.Total_m2 || 0), 0),
    }));
});

const categoryColor = (cat: string) => {
    const c = String(cat).toUpperCase();
    if (c === "MMT") return "blue";
    if (c === "TEKSTIL") return "purple";
    if (c === "PAPERPRINT") return "orange";
    if (c === "FINISHING") return "green";
    if (c === "SUBLIM") return "pink";
    if (c === "SUBLIM_RTR") return "deep-purple";
    return "grey";
};

const categoryIcon = (cat: string) => {
    const c = String(cat).toUpperCase();
    if (c === "MMT") return "printer-3d";
    if (c === "TEKSTIL") return "spool";
    if (c === "PAPERPRINT") return "file-document";
    if (c === "FINISHING") return "polish";
    if (c === "SUBLIM") return "heat-wave";
    if (c === "SUBLIM_RTR") return "recycle";
    return "factory";
};

const lacakError = computed<string | null>(() =>
    lacakData.value && !lacakData.value.orderQty
        ? lacakData.value.error || null
        : null,
);

// Export Lacak ke Excel
const exportLacakToExcel = async () => {
    if (lacakDetails.value.length === 0) {
        toast.warning("Tidak ada data untuk diexport.");
        return;
    }
    try {
        const wb = (await import("exceljs")).default;
        const workbook = new wb.Workbook();
        const ws = workbook.addWorksheet("Lacak LHK");

        // Title rows
        ws.addRow(["Lacak Proses SPK", lacakSpk.value]);
        ws.addRow(["Tanggal Export", new Date().toLocaleDateString("id-ID")]);
        ws.addRow([]);

        // Summary
        ws.addRow(["Ringkasan"]);
        ws.addRow(["Qty Order", lacakOrder.value]);
        ws.addRow(["Total Cetak", lacakTotalCetak.value]);
        ws.addRow(["Kurang Cetak", lacakKurangCetak.value]);
        ws.addRow([]);

        // Headers
        ws.addRow(["Kategori", "Nomor LHK", "Tanggal", "Mesin", "Qty Cetak"]);
        const headerRow = ws.lastRow;
        headerRow.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1565C0" } };
            cell.alignment = { horizontal: "center" };
        });

        // Data grouped by category
        for (const group of lacakByCategory.value) {
            ws.addRow([group.kategori, "", "", "", ""]);
            const catRow = ws.lastRow;
            catRow.font = { bold: true };
            catRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE3F2FD" } };

            for (const r of group.rows) {
                ws.addRow([
                    group.kategori,
                    r.Nomor_LHK || "-",
                    r.Tanggal || "-",
                    r.Mesin || "-",
                    Number(r.Qty_Cetak || 0),
                ]);
            }
            ws.addRow(["Total " + group.kategori, "", "", "", group.totalCetak]);
            const totalRow = ws.lastRow;
            totalRow.font = { bold: true };
        }

        // Grand total
        ws.addRow(["GRAND TOTAL", "", "", "", lacakTotalCetak.value]);
        const grandRow = ws.lastRow;
        grandRow.font = { bold: true, size: 12 };
        grandRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3E0" } };

        // Column widths
        ws.columns = [
            { key: "A", width: 18 },
            { key: "B", width: 28 },
            { key: "C", width: 14 },
            { key: "D", width: 14 },
            { key: "E", width: 14 },
        ];

        const buf = await workbook.xlsx.writeBuffer();
        const { saveAs } = await import("file-saver");
        saveAs(
            new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
            `Lacak_LHK_${lacakSpk.value}_${new Date().toISOString().slice(0, 10)}.xlsx`
        );
        toast.success("Berhasil export Lacak ke Excel.");
    } catch (e) {
        console.error(e);
        toast.error("Gagal export Excel.");
    }
};

// Detail ukuran dihapus: API /mmt/laporan/lmkp-mmt/lmkp tidak mengembalikan field sizes,
// sehingga detailRows selalu [] dan export master-detail gagal ("Tidak ada data untuk diexport.").
</script>

<template>
    <LaporanTable
        ref="tableRef"
        v-model:filter-state="filterState"
        :title="judulLaporan"
        menu-id="5559"
        storage-id="mmt-monitoring-lmkp"
        :icon="IconClipboardList"
        :columns="kolom"
        :items="items"
        :is-loading="isLoading"
        :can-export="canExport"
        row-key="NOMOR"
        v-model:selected-key="selectedRowSpk"
        search-placeholder="Cari SPK, order, finishing, kain, workshop..."
        satuan="spk"
        @refresh="fetchData"
        @export="onExport"
        @cell-click="onCellClick"
    >
        <template #extra-actions>
            <v-btn
                size="small"
                color="primary"
                variant="tonal"
                :disabled="!selectedRowSpk"
                @click="bukaLacak"
            >
                <template #prepend
                    ><IconMapRoute :size="15" :stroke-width="2"
                /></template>
                Lacak
            </v-btn>
            <button
                type="button"
                class="lap-btn lap-btn-print"
                title="Buka halaman cetak laporan"
                @click="bukaPrint"
            >
                <IconPrinter :size="14" :stroke-width="1.8" />
                <span>Cetak</span>
            </button>
        </template>

        <template #footer-extra>
            <div class="kpi-footer">
                <div class="kpi-summary-box d-flex align-center ga-2">
                    <span class="kpi-label">Output/Hari:</span>
                    <span class="kpi-val">{{ summaryData.outputPerHari }}</span>
                    <span class="kpi-sep">|</span>
                    <span class="kpi-label">Waiting List:</span>
                    <span class="kpi-val text-red-darken-2 font-weight-bold">{{
                        summaryData.totalWaitingList
                    }}</span>
                    <span class="kpi-sep">|</span>
                    <span class="kpi-label">Est. Selesai:</span>
                    <span class="kpi-val text-primary font-weight-bold"
                        >{{ summaryData.estimasiSelesaiHari }} Hari</span
                    >
                </div>
            </div>
        </template>

        <template #filter-left>
            <div class="f-group">
                <span class="f-label">Periode</span>
                <input v-model="filterState.dtAwal" type="date" class="f-inp" />
                <span class="f-sep">s/d</span>
                <input
                    v-model="filterState.dtAkhir"
                    type="date"
                    class="f-inp"
                />
            </div>

            <div class="f-group">
                <span class="f-label">Kategori</span>
                <select
                    v-model="filterState.jenisIndex"
                    class="f-inp f-select"
                    @change="fetchData"
                >
                    <option
                        v-for="opt in jenisOptions"
                        :key="opt.value"
                        :value="opt.value"
                    >
                        {{ opt.label }}
                    </option>
                </select>
            </div>

            <div
                class="d-flex align-center text-grey-darken-1 ga-1 ml-2"
                style="font-size: 11px"
            >
                <IconInfoCircle :size="14" class="text-info" />
                <span
                    >Klik nomor SPK untuk preview SPK. Pilih baris lalu klik
                    Lacak untuk lihat data LHK.</span
                >
            </div>
        </template>
    </LaporanTable>

    <SpkPreviewDialog
        v-model="showSpkPreview"
        :no-spk="selectedSpk"
        :print-url="previewPrintUrl"
    />

    <!-- Dialog Lacak: data LHK dari nomor SPK baris terpilih -->
    <v-dialog v-model="showLacakDialog" width="720" scrollable max-width="90vw">
        <v-card>
            <v-card-title class="d-flex align-center justify-space-between">
                <span>Lacak Proses SPK — {{ lacakSpk }}</span>
                <v-chip size="small" :color="lacakKurangCetak > 0 ? 'red' : 'green'">
                    {{ lacakKurangCetak > 0 ? `Sisa ${lacakKurangCetak} pcs` : "Selesai" }}
                </v-chip>
            </v-card-title>
            <v-card-text>
                <div v-if="lacakLoading" class="text-center py-6 text-grey">
                    <v-progress-circular indeterminate size="40" color="primary"></v-progress-circular>
                    <div class="mt-2">Memuat data LHK...</div>
                </div>
                <div v-else-if="lacakError" class="text-center py-6 text-grey">
                    <v-icon size="48" color="error">mdi-alert-circle</v-icon>
                    <div class="mt-2">{{ lacakError }}</div>
                </div>
                <template v-else>
                    <!-- Ringkasan Utama -->
                    <v-row dense class="mb-3">
                        <v-col cols="4">
                            <v-card variant="tonal" class="pa-3 text-center">
                                <div class="text-caption text-grey">Qty Order</div>
                                <div class="text-h4 font-weight-bold">{{ lacakOrder }}</div>
                            </v-card>
                        </v-col>
                        <v-col cols="4">
                            <v-card variant="tonal" class="pa-3 text-center" color="green-lighten-4">
                                <div class="text-caption text-grey">Sudah Cetak</div>
                                <div class="text-h4 font-weight-bold text-green-darken-2">{{ lacakTotalCetak }}</div>
                            </v-card>
                        </v-col>
                        <v-col cols="4">
                            <v-card variant="tonal" class="pa-3 text-center" :color="lacakKurangCetak > 0 ? 'red-lighten-4' : 'green-lighten-4'">
                                <div class="text-caption text-grey">Kurang Cetak</div>
                                <div class="text-h4 font-weight-bold" :class="lacakKurangCetak > 0 ? 'text-red-darken-2' : 'text-green-darken-2'">{{ lacakKurangCetak }}</div>
                            </v-card>
                        </v-col>
                    </v-row>

                    <v-divider class="mb-3"></v-divider>

                    <!-- Group by Kategori (simple list) -->
                    <template v-if="lacakDetails.length === 0">
                        <v-alert type="info" variant="tonal" icon="mdi-information">
                            Tidak ada data LHK untuk SPK ini.
                        </v-alert>
                    </template>

                    <v-expansion-panels v-else v-model="expandedCategories" multiple accordion>
                        <v-expansion-panel v-for="(group, catIdx) in lacakByCategory" :key="group.kategori">
                            <v-expansion-panel-title>
                                <v-row dense align="center" class="pa-2">
                                    <v-col cols="2">
                                        <v-icon :color="categoryColor(group.kategori)" size="24">mdi-{{ categoryIcon(group.kategori) }}</v-icon>
                                    </v-col>
                                    <v-col cols="6">
                                        <span class="font-weight-medium">{{ group.kategori }}</span>
                                        <div class="text-caption text-grey">{{ group.rows.length }} LHK</div>
                                    </v-col>
                                    <v-col cols="4" class="text-right">
                                        <span class="font-weight-bold text-primary">{{ group.totalCetak }} pcs</span>
                                    </v-col>
                                </v-row>
                            </v-expansion-panel-title>
                            <v-expansion-panel-text>
                                <v-simple-table density="compact" class="mb-2">
                                    <template v-slot:default>
                                        <thead>
                                            <tr>
                                                <th class="text-caption text-grey">No</th>
                                                <th class="text-caption text-grey">Tanggal</th>
                                                <th class="text-caption text-grey">Mesin</th>
                                                <th class="text-caption text-grey text-right">Qty Cetak</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="(r, idx) in group.rows" :key="idx">
                                                <td>{{ idx + 1 }}</td>
                                                <td>{{ r.Tanggal || "-" }}</td>
                                                <td>{{ r.Mesin || "-" }}</td>
                                                <td class="text-right font-weight-medium text-primary">{{ Number(r.Qty_Cetak || 0) }}</td>
                                            </tr>
                                        </tbody>
                                        <tfoot>
                                            <tr>
                                                <td colspan="3" class="text-right font-weight-bold">Total {{ group.kategori }}</td>
                                                <td class="text-right font-weight-bold text-primary">{{ group.totalCetak }}</td>
                                            </tr>
                                        </tfoot>
                                    </template>
                                </v-simple-table>
                            </v-expansion-panel-text>
                        </v-expansion-panel>
                    </v-expansion-panels>

                    <!-- Overall Total -->
                    <v-card variant="tonal" class="pa-3 mt-3" style="background: #fff3e0;">
                        <v-row dense align="center">
                            <v-col cols="6">
                                <span class="font-weight-bold text-h6">GRAND TOTAL</span>
                            </v-col>
                            <v-col cols="6" class="text-right">
                                <span class="font-weight-bold text-h6 text-primary">{{ lacakTotalCetak }} pcs</span>
                            </v-col>
                        </v-row>
                    </v-card>

                    <!-- Export Button -->
                    <v-divider class="my-3"></v-divider>
                    <v-btn
                        color="green"
                        size="small"
                        @click="exportLacakToExcel"
                        class="mt-2"
                    >
                        <template #prepend>
                            <v-icon>mdi-file-excel</v-icon>
                        </template>
                        Export Excel
                    </v-btn>
                </template>
            </v-card-text>
            <v-card-actions>
                <v-spacer />
                <v-btn variant="tonal" @click="showLacakDialog = false">Tutup</v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<style scoped>
.f-group {
    display: flex;
    align-items: center;
    gap: 6px;
}
.f-label {
    font-size: 11px;
    font-weight: 700;
    color: #555;
    white-space: nowrap;
}
.f-sep {
    font-size: 11px;
    color: #777;
}
.f-inp {
    height: 28px;
    border: 1px solid #ccc;
    border-radius: 4px;
    padding: 0 6px;
    font-size: 11px;
    background: white;
    outline: none;
}
.f-select {
    height: 28px;
    padding: 0 6px;
}
.kpi-footer {
    display: flex;
    justify-content: flex-end;
    padding: 4px 8px;
    border-top: 1px solid #e2e8f0;
    background: #f8fafc;
}
.kpi-summary-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    padding: 3px 8px;
    font-size: 11px;
}
.kpi-label {
    color: #64748b;
    font-weight: 500;
}
.kpi-val {
    color: #1e293b;
    font-weight: 600;
}
.kpi-sep {
    color: #cbd5e1;
}
.lap-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 10px;
    font-size: 11px;
    font-weight: 600;
    border-radius: 4px;
    cursor: pointer;
    border: 1px solid #ccc;
    background: #fff;
    color: #333;
}
.lap-btn-print:hover {
    background: #f0f7ff;
    border-color: #1976d2;
    color: #1976d2;
}
</style>