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
        const res = await laporanLhkService.getLacakSpk(
            spk,
            filterState.value.jenisIndex,
        );
        lacakData.value = res.data?.data || null;
        // Buka otomatis tahapan yang masih kurang / lebih, supaya langsung kelihatan
        panelTerbuka.value = (lacakData.value?.tahapan || [])
            .filter((t: any) => t.status !== "LENGKAP")
            .map((t: any) => t.kode);
    } catch (e: any) {
        const status = e?.response?.status;
        lacakData.value = {
            error:
                status === 404
                    ? "Data LHK untuk SPK ini tidak ditemukan."
                    : "Gagal mengambil data LHK.",
            spk,
        };
    } finally {
        lacakLoading.value = false;
    }
};

const panelTerbuka = ref<string[]>([]);

const lacakOrder = computed(() => lacakData.value?.order || 0);
const lacakTahapan = computed<any[]>(() => lacakData.value?.tahapan || []);
const lacakKurangTotal = computed(
    () => lacakTahapan.value.filter((t) => t.status === "KURANG").length,
);

const lacakError = computed<string | null>(() =>
    lacakData.value && lacakData.value.error ? lacakData.value.error : null,
);

const warnaStatus = (st: string) =>
    st === "KURANG"
        ? "red"
        : st === "LEBIH"
          ? "orange"
          : st === "TIDAK ADA"
            ? "grey"
            : "green";

// Export Lacak ke Excel (tanpa freeze pane)
const exportLacakToExcel = async () => {
    if (lacakTahapan.value.length === 0) {
        toast.warning("Tidak ada data untuk diexport.");
        return;
    }
    try {
        const wb = (await import("exceljs")).default;
        const workbook = new wb.Workbook();
        const ws = workbook.addWorksheet("Lacak SPK");

        ws.addRow(["Lacak Proses", lacakSpk.value]);
        ws.addRow(["Nama", lacakData.value?.nama || ""]);
        ws.addRow(["Qty Order", lacakOrder.value]);
        ws.addRow(["Tanggal Export", new Date().toLocaleDateString("id-ID")]);
        ws.addRow([]);

        const biru = {
            type: "pattern" as const,
            pattern: "solid" as const,
            fgColor: { argb: "FF1565C0" },
        };
        ws.addRow([
            "Tahapan",
            "Target",
            "Realisasi",
            "Luar",
            "Kurang",
            "Status",
        ]);
        ws.lastRow!.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
            cell.fill = biru;
            cell.alignment = { horizontal: "center" };
        });
        for (const t of lacakTahapan.value) {
            const tdk = t.status === "TIDAK ADA";
            ws.addRow([
                t.label,
                tdk ? "-" : t.target,
                tdk ? "-" : t.dalam,
                tdk ? "-" : t.luar,
                tdk ? "-" : t.kurang,
                t.status,
            ]);
        }
        ws.addRow([]);

        for (const t of lacakTahapan.value) {
            ws.addRow([
                `${t.label} — ${t.status}${t.kurang ? ` (kurang ${t.kurang})` : ""}`,
            ]);
            ws.lastRow!.font = { bold: true };
            const kirim = t.kode === "KIRIM";
            ws.addRow(
                kirim
                    ? [
                          "No",
                          "Nomor",
                          "Tanggal",
                          "Customer",
                          "Gudang Asal",
                          "Realisasi",
                          "Status",
                      ]
                    : [
                          "No",
                          "Nomor",
                          "Tanggal",
                          "Shift",
                          "Operator/Supplier",
                          "Mesin/Sumber",
                          "Realisasi",
                          "Kurang",
                          "Status",
                      ],
            );
            ws.lastRow!.eachCell((cell) => {
                cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
                cell.fill = biru;
                cell.alignment = { horizontal: "center" };
            });
            let n = 0;
            for (const r of t.luarRows || []) {
                ws.addRow([
                    ++n,
                    r.Nomor,
                    r.Tanggal,
                    r.Shift,
                    r.Operator,
                    r.Mesin,
                    r.Qty,
                    "",
                    r.Status,
                ]);
            }
            for (const r of t.rows || []) {
                ws.addRow(
                    kirim
                        ? [
                              ++n,
                              r.Nomor,
                              r.Tanggal,
                              r.Customer,
                              r.Gudang,
                              r.Qty,
                              r.Status,
                          ]
                        : [
                              ++n,
                              r.Nomor,
                              r.Tanggal,
                              r.Shift,
                              r.Operator,
                              r.Mesin,
                              r.Qty,
                              r.Sisa,
                              r.Status,
                          ],
                );
            }
            if (n === 0)
                ws.addRow([
                    "",
                    kirim ? "(belum ada Surat Jalan)" : "(belum ada LHK)",
                ]);
            ws.addRow([]);
        }

        ws.columns = [
            { width: 22 },
            { width: 22 },
            { width: 14 },
            { width: 8 },
            { width: 24 },
            { width: 20 },
            { width: 10 },
            { width: 10 },
            { width: 14 },
        ];

        const buf = await workbook.xlsx.writeBuffer();
        const { saveAs } = await import("file-saver");
        saveAs(
            new Blob([buf], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            }),
            `Lacak_${lacakSpk.value}_${new Date().toISOString().slice(0, 10)}.xlsx`,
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
    <v-dialog v-model="showLacakDialog" width="980" scrollable max-width="95vw">
        <v-card>
            <v-card-title class="d-flex align-center justify-space-between">
                <span>Lacak Proses — {{ lacakSpk }}</span>
                <v-chip
                    v-if="!lacakLoading && !lacakError"
                    size="small"
                    :color="lacakKurangTotal > 0 ? 'red' : 'green'"
                >
                    {{
                        lacakKurangTotal > 0
                            ? `${lacakKurangTotal} tahap masih kurang`
                            : "Semua tahap lengkap"
                    }}
                </v-chip>
            </v-card-title>
            <v-card-text>
                <div v-if="lacakLoading" class="text-center py-6 text-grey">
                    <v-progress-circular
                        indeterminate
                        size="40"
                        color="primary"
                    ></v-progress-circular>
                    <div class="mt-2">Memuat data LHK...</div>
                </div>
                <div v-else-if="lacakError" class="text-center py-6 text-grey">
                    <v-icon size="48" color="error">mdi-alert-circle</v-icon>
                    <div class="mt-2">{{ lacakError }}</div>
                </div>
                <template v-else>
                    <div class="text-body-2 mb-2">
                        <b>{{ lacakData?.nama }}</b> &nbsp;·&nbsp; Qty Order:
                        <b>{{ lacakOrder }}</b>
                    </div>

                    <!-- Ringkasan per tahapan: langsung terlihat tahap mana yang kurang -->
                    <v-table density="compact" class="mb-3 lacak-sum">
                        <thead>
                            <tr>
                                <th>Tahapan</th>
                                <th class="text-right">Target</th>
                                <th class="text-right">Realisasi</th>
                                <th class="text-right">Luar</th>
                                <th class="text-right">Kurang</th>
                                <th class="text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="t in lacakTahapan" :key="t.kode">
                                <td class="font-weight-medium">
                                    {{ t.label }}
                                </td>
                                <td class="text-right">
                                    {{
                                        t.status === "TIDAK ADA"
                                            ? "-"
                                            : t.target
                                    }}
                                </td>
                                <td class="text-right">
                                    {{
                                        t.status === "TIDAK ADA" ? "-" : t.dalam
                                    }}
                                </td>
                                <td class="text-right">{{ t.luar || "-" }}</td>
                                <td
                                    class="text-right font-weight-bold"
                                    :class="
                                        t.kurang > 0 ? 'text-red-darken-2' : ''
                                    "
                                >
                                    {{
                                        t.status === "TIDAK ADA"
                                            ? "-"
                                            : t.kurang
                                    }}
                                </td>
                                <td class="text-center">
                                    <v-chip
                                        size="x-small"
                                        :color="warnaStatus(t.status)"
                                        variant="flat"
                                    >
                                        {{ t.status
                                        }}{{ t.lebih ? ` +${t.lebih}` : "" }}
                                    </v-chip>
                                </td>
                            </tr>
                        </tbody>
                    </v-table>

                    <!-- Rincian LHK per tahapan, urut tanggal, dengan sisa berjalan -->
                    <v-expansion-panels v-model="panelTerbuka" multiple>
                        <v-expansion-panel
                            v-for="t in lacakTahapan"
                            :key="t.kode"
                            :value="t.kode"
                        >
                            <v-expansion-panel-title>
                                <div class="d-flex align-center w-100">
                                    <span class="font-weight-medium">{{
                                        t.label
                                    }}</span>
                                    <span class="text-caption text-grey ml-2">
                                        {{ t.rows.length }} LHK{{
                                            t.luarRows.length
                                                ? ` + ${t.luarRows.length} luar`
                                                : ""
                                        }}
                                    </span>
                                    <v-spacer />
                                    <v-chip
                                        size="x-small"
                                        :color="warnaStatus(t.status)"
                                        variant="flat"
                                        class="mr-2"
                                    >
                                        {{
                                            t.status === "KURANG"
                                                ? `Kurang ${t.kurang}`
                                                : t.status
                                        }}
                                    </v-chip>
                                </div>
                            </v-expansion-panel-title>
                            <v-expansion-panel-text>
                                <div
                                    v-if="t.catatan"
                                    class="text-caption text-grey-darken-1 mb-2"
                                >
                                    {{ t.catatan }}
                                </div>
                                <v-table
                                    v-if="t.kode === 'KIRIM' && t.rows.length"
                                    density="compact"
                                >
                                    <thead>
                                        <tr>
                                            <th>No</th>
                                            <th>Nomor</th>
                                            <th>Tanggal</th>
                                            <th>Customer</th>
                                            <th>Gudang Asal</th>
                                            <th class="text-right">Realisasi</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="(r, i) in t.rows"
                                            :key="'k' + i"
                                        >
                                            <td>{{ i + 1 }}</td>
                                            <td>{{ r.Nomor }}</td>
                                            <td>{{ r.Tanggal }}</td>
                                            <td>{{ r.Customer || "-" }}</td>
                                            <td>{{ r.Gudang || "-" }}</td>
                                            <td
                                                class="text-right font-weight-medium"
                                            >
                                                {{ r.Qty }}
                                            </td>
                                            <td>{{ r.Status || "-" }}</td>
                                        </tr>
                                    </tbody>
                                </v-table>
                                <v-table
                                    v-else-if="
                                        t.rows.length || t.luarRows.length
                                    "
                                    density="compact"
                                >
                                    <thead>
                                        <tr>
                                            <th>No</th>
                                            <th>Nomor</th>
                                            <th>Tanggal</th>
                                            <th>Shift</th>
                                            <th>Operator / Supplier</th>
                                            <th>Mesin / Sumber</th>
                                            <th class="text-right">Realisasi</th>
                                            <th class="text-right">Kurang</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="(r, i) in t.luarRows"
                                            :key="'l' + i"
                                            class="lacak-luar"
                                        >
                                            <td>{{ i + 1 }}</td>
                                            <td>{{ r.Nomor }}</td>
                                            <td>{{ r.Tanggal }}</td>
                                            <td>{{ r.Shift || "-" }}</td>
                                            <td>{{ r.Operator || "-" }}</td>
                                            <td>{{ r.Mesin || "-" }}</td>
                                            <td class="text-right">
                                                {{ r.Qty }}
                                            </td>
                                            <td class="text-right">-</td>
                                            <td>{{ r.Status || "-" }}</td>
                                        </tr>
                                        <tr
                                            v-for="(r, i) in t.rows"
                                            :key="'d' + i"
                                        >
                                            <td>
                                                {{ t.luarRows.length + i + 1 }}
                                            </td>
                                            <td>{{ r.Nomor }}</td>
                                            <td>{{ r.Tanggal }}</td>
                                            <td>{{ r.Shift || "-" }}</td>
                                            <td>{{ r.Operator || "-" }}</td>
                                            <td>{{ r.Mesin || "-" }}</td>
                                            <td
                                                class="text-right font-weight-medium"
                                            >
                                                {{ r.Qty }}
                                            </td>
                                            <td
                                                class="text-right font-weight-bold"
                                                :class="
                                                    r.Sisa > 0
                                                        ? 'text-red-darken-2'
                                                        : 'text-green-darken-2'
                                                "
                                            >
                                                {{ r.Sisa }}
                                            </td>
                                            <td>{{ r.Status || "-" }}</td>
                                        </tr>
                                    </tbody>
                                </v-table>
                                <v-alert
                                    v-else
                                    type="warning"
                                    variant="tonal"
                                    density="compact"
                                    icon="mdi-alert"
                                >
                                    {{
                                        t.kode === "KIRIM"
                                            ? "Belum ada Surat Jalan untuk SPK ini."
                                            : "Belum ada LHK untuk tahap ini."
                                    }}
                                </v-alert>
                            </v-expansion-panel-text>
                        </v-expansion-panel>
                    </v-expansion-panels>

                    <v-divider class="my-3"></v-divider>
                    <v-btn
                        color="green"
                        size="small"
                        @click="exportLacakToExcel"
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
                <v-btn variant="tonal" @click="showLacakDialog = false"
                    >Tutup</v-btn
                >
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<style scoped>
/* Dialog Lacak: baris pekerjaan luar (PO External) diberi latar beda dari LHK */
.lacak-luar td {
    background: #e3f2fd;
}
.lacak-sum th,
.lacak-sum td {
    font-size: 12px;
}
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
