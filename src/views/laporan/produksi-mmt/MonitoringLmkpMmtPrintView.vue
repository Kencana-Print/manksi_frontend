<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { formatTanggal } from "@/utils/dateFormat";
import {
    monitoringLmkpMmtService,
    type MonitoringLmkpMmtRow,
    type LmkpSummary,
    type LmkpSizeDetail,
} from "@/services/laporan/mmt/monitoringLmkpMmtService";
import { kolomPcs, kolomMesin, KOLOM_METER } from "@/utils/lmkpMmtKolom";
import {
    IconPrinter,
    IconX,
    IconChevronDown,
    IconChevronUp,
} from "@tabler/icons-vue";

const route = useRoute();
const isLoaded = ref(false);
const isError = ref(false);
const rows = ref<MonitoringLmkpMmtRow[]>([]);
const summary = ref<LmkpSummary>({
    outputPerHari: 0,
    totalWaitingList: 0,
    estimasiSelesaiHari: 0,
});

// UI state
const showSizeDetail = ref(false);
const expandedGroups = ref<Set<string>>(new Set());

const pad2 = (n: number) => String(n).padStart(2, "0");
const getLocalDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const getAwalBulan = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
};

const q = route.query;
const startDate = String(q.startDate || getAwalBulan());
const endDate = String(q.endDate || getLocalDate());
const jenisIndex = String(q.jenisIndex || "0");

const jenisLabelMap: Record<string, string> = {
    "0": "MT (Mesin Outdoor)",
    "1": "MX (Mesin Tekstil)",
    "2": "PAPERPRINT",
    "3": "SUBLIM (RTR)",
    "4": "MAKLON",
};

// Kolom produksi mengikuti kategori, sama dengan halaman browse
const pcsCols = kolomPcs(jenisIndex);
const mesinCols = kolomMesin(jenisIndex);
const jumlahKolom =
    10 + pcsCols.length + 1 + mesinCols.length + KOLOM_METER.length + 1;

const sel = (r: any, key: string, dec: number) =>
    r[key] === "-" ? "-" : fmtNum(r[key], dec);
const kurang = (r: any, key: string) =>
    r[key] !== "-" && Number(r[key] || 0) > 0;

const waktuCetak = computed(() => {
    const d = new Date();
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
});

const fmtNum = (v: number | string | undefined, dec = 0) => {
    if (v === "-" || v === "") return "-";
    return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
    }).format(Number(v) || 0);
};

// Group rows by workshop
const groupedRows = computed(() => {
    const groups = new Map<string, MonitoringLmkpMmtRow[]>();
    for (const r of rows.value) {
        const workshop = r.spk_workshop || "Tanpa Workshop";
        if (!groups.has(workshop)) groups.set(workshop, []);
        groups.get(workshop)!.push(r);
    }
    return groups;
});

// Compute totals for a group of rows
const computeGroupTotals = (groupRows: MonitoringLmkpMmtRow[]) => {
    return groupRows.reduce(
        (acc, r: any) => {
            acc.order += Number(r.spk_jumlah || 0);
            acc.kirim += Number(r.spk_jumlah_kirim || 0);
            acc.krgKirim += Number(r.krg_kirim || 0);
            acc.krgCetak += Number(r.krg_Cetak || 0);
            acc.krgSeam +=
                r.krg_Seaming === "-" ? 0 : Number(r.krg_Seaming || 0);
            acc.krgMa +=
                r.krg_mataayam === "-" ? 0 : Number(r.krg_mataayam || 0);
            acc.krgJahit += r.krg_Jahit === "-" ? 0 : Number(r.krg_Jahit || 0);
            acc.krgColy += Number(r.krg_coly || 0);
            acc.luar += Number(r.cetak_luarx || 0);
            acc.finLuar += Number(r.finishing_luar || 0);
            acc.krgCetakMtr += Number(r.krg_Cetak_meter || 0);
            for (const k of [
                ...pcsCols.map((x) => x[0]),
                "cetak_luarx",
                ...mesinCols.map((x) => x[0]),
                ...KOLOM_METER.map((x) => x[0]),
            ]) {
                const v = r[k];
                acc.kolom[k] =
                    (acc.kolom[k] || 0) + (v === "-" ? 0 : Number(v || 0));
            }
            return acc;
        },
        {
            order: 0,
            kirim: 0,
            krgKirim: 0,
            krgCetak: 0,
            krgSeam: 0,
            krgMa: 0,
            krgJahit: 0,
            krgColy: 0,
            luar: 0,
            finLuar: 0,
            krgCetakMtr: 0,
            kolom: {} as Record<string, number>,
        },
    );
};

const grandTotals = computed(() => {
    return computeGroupTotals(rows.value);
});

const handlePrint = () => window.print();
const handleClose = () => window.close();

const toggleGroup = (workshop: string) => {
    const s = new Set(expandedGroups.value);
    if (s.has(workshop)) s.delete(workshop);
    else s.add(workshop);
    expandedGroups.value = s;
};

const expandAll = () => {
    expandedGroups.value = new Set(groupedRows.value.keys());
};

const collapseAll = () => {
    expandedGroups.value.clear();
};

onMounted(async () => {
    try {
        const res = await monitoringLmkpMmtService.getReport({
            jenisIndex,
            startDate,
            endDate,
        });
        summary.value = res.summary;
        rows.value = res.data.map((r: any) => ({
            ...r,
            NOMOR: r.NOMOR || "-",
            spk_nama: r.spk_nama || "-",
            spk_tanggal: r.spk_tanggal || "",
            deadline: r.deadline || "",
            PANJANG: Number(r.PANJANG || 0),
            LEBAR: Number(r.LEBAR || 0),
            KAIN: r.KAIN || "-",
            FINISHING: r.FINISHING || "-",
            spk_jumlah: Number(r.spk_jumlah || 0),
            spk_jumlah_kirim: Number(r.spk_jumlah_kirim || 0),
            krg_kirim: Number(r.krg_kirim || 0),
            krg_Cetak: Number(r.krg_Cetak || 0),
            krg_Seaming:
                r.krg_Seaming === "-" ? "-" : Number(r.krg_Seaming || 0),
            krg_mataayam:
                r.krg_mataayam === "-" ? "-" : Number(r.krg_mataayam || 0),
            krg_Jahit: r.krg_Jahit === "-" ? "-" : Number(r.krg_Jahit || 0),
            krg_coly: Number(r.krg_coly || 0),
            cetak_luarx: Number(r.cetak_luarx || 0),
            finishing_luar: Number(r.finishing_luar || 0),
            krg_Cetak_meter: Number(r.krg_Cetak_meter || 0),
            krg_kirim_meter: Number(r.krg_kirim_meter || 0),
            krg_coly_meter: Number(r.krg_coly_meter || 0),
            krg_mutasi_p04: Number(r.krg_mutasi_p04 || 0),
            spk_gramasi: r.spk_gramasi || "-",
            status: r.status || "-",
            sizes: r.sizes || [],
        }));
        // Auto-expand all groups on load
        expandedGroups.value = new Set(groupedRows.value.keys());
        isLoaded.value = true;
    } catch {
        isError.value = true;
    }
});

// Transform sizes for detail display
const transformSizesForPrint = (sizes: LmkpSizeDetail[]) => {
    if (!sizes || sizes.length === 0) return [];
    const result: any[] = [];
    for (const sz of sizes) {
        result.push({
            size_name: sz.size_name,
            size_qty: sz.size_qty,
            size_krg_cetak: sz.size_krg_cetak,
            komponen_cetak: "",
            komponen_qty_order: "",
            komponen_qty_cetak: "",
            komponen_kurang_cetak: "",
            komponen_qty_mutasi: "",
            komponen_kurang_mutasi: "",
            _isSizeHeader: true,
        });
        if (sz.components && sz.components.length > 0) {
            for (const comp of sz.components) {
                result.push({
                    size_name: "",
                    size_qty: "",
                    size_krg_cetak: "",
                    komponen_cetak: comp.komponen,
                    komponen_qty_order: comp.qty_order,
                    komponen_qty_cetak: comp.qty_cetak,
                    komponen_kurang_cetak: comp.kurang_cetak,
                    komponen_qty_mutasi: comp.qty_mutasi || 0,
                    komponen_kurang_mutasi: comp.kurang_mutasi || 0,
                    _isSizeHeader: false,
                });
            }
        }
    }
    return result;
};
</script>

<template>
    <div v-if="isError" class="loading-state text-error">
        Gagal memuat data LMKP MMT.
    </div>
    <div v-else-if="!isLoaded" class="loading-state">
        Mempersiapkan dokumen cetak...
    </div>
    <div v-else class="print-container">
        <div class="no-print print-actions">
            <button class="btn-action btn-print" @click="handlePrint">
                <IconPrinter :size="16" />
                <span>Cetak</span>
            </button>
            <button class="btn-action btn-close" @click="handleClose">
                <IconX :size="16" />
                <span>Tutup</span>
            </button>
            <div class="print-options">
                <label class="checkbox-wrap">
                    <input type="checkbox" v-model="showSizeDetail" />
                    <span>Tampilkan Detail Ukuran</span>
                </label>
                <button
                    class="btn-action btn-secondary"
                    @click="expandAll"
                    size="small"
                >
                    <IconChevronDown :size="14" /> Buka Semua
                </button>
                <button
                    class="btn-action btn-secondary"
                    @click="collapseAll"
                    size="small"
                >
                    <IconChevronUp :size="14" /> Tutup Semua
                </button>
            </div>
        </div>

        <div class="print-page">
            <div class="report-header">
                <div class="report-title">
                    Laporan Monitoring Kurang Produksi MMT —
                    {{ jenisLabelMap[jenisIndex] || jenisIndex }}
                </div>
                <div class="report-sub">
                    Periode: {{ formatTanggal(startDate) }} s.d.
                    {{ formatTanggal(endDate) }}
                </div>
                <div class="report-meta">
                    Output/Hari: <strong>{{ summary.outputPerHari }}</strong> ·
                    Total Waiting List:
                    <strong>{{ summary.totalWaitingList }}</strong> · Estimasi
                    Selesai:
                    <strong>{{ summary.estimasiSelesaiHari }} Hari</strong> ·
                    Waktu Cetak: {{ waktuCetak }}
                </div>
            </div>

            <table class="report-table">
                <thead>
                    <tr>
                        <th rowspan="2" style="width: 30px">No</th>
                        <th rowspan="2">No. SPK</th>
                        <th rowspan="2">Nama Order</th>
                        <th rowspan="2">Tanggal</th>
                        <th rowspan="2">Deadline</th>
                        <th rowspan="2">Bahan</th>
                        <th rowspan="2">Gramasi</th>
                        <th rowspan="2">Panjang</th>
                        <th rowspan="2">Lebar</th>
                        <th rowspan="2">Finishing</th>
                        <th :colspan="pcsCols.length" class="grp-pcs">
                            Produksi (PCS)
                        </th>
                        <th rowspan="2">Ctk L.</th>
                        <th
                            v-if="mesinCols.length"
                            :colspan="mesinCols.length"
                            class="grp-mesin"
                        >
                            Mesin
                        </th>
                        <th :colspan="KOLOM_METER.length" class="grp-meter">
                            Produksi (Meter)
                        </th>
                        <th rowspan="2">Status</th>
                    </tr>
                    <tr>
                        <th v-for="[k, t] in pcsCols" :key="k" class="sub-pcs">
                            {{ t }}
                        </th>
                        <th
                            v-for="[k, t] in mesinCols"
                            :key="k"
                            class="sub-mesin"
                        >
                            {{ t }}
                        </th>
                        <th
                            v-for="[k, t] in KOLOM_METER"
                            :key="k"
                            class="sub-meter"
                        >
                            {{ t }}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <template
                        v-for="(groupRows, workshop) in groupedRows"
                        :key="workshop"
                    >
                        <!-- Group header -->
                        <tr class="group-header" @click="toggleGroup(workshop)">
                            <td
                                :colspan="jumlahKolom"
                                class="group-header-cell"
                            >
                                <span class="group-toggle">
                                    <IconChevronDown
                                        v-if="expandedGroups.has(workshop)"
                                        :size="12"
                                    />
                                    <IconChevronUp v-else :size="12" />
                                </span>
                                <span class="group-name">{{ workshop }}</span>
                                <span class="group-count"
                                    >({{ groupRows.length }} SPK)</span
                                >
                                <span class="group-subtotal">
                                    Order:
                                    <strong>{{
                                        fmtNum(
                                            computeGroupTotals(groupRows).kolom
                                                .spk_jumlah,
                                        )
                                    }}</strong>
                                    | Krg Cetak:
                                    <strong class="cell-kurang">{{
                                        fmtNum(
                                            computeGroupTotals(groupRows).kolom
                                                .krg_Cetak,
                                        )
                                    }}</strong>
                                </span>
                            </td>
                        </tr>

                        <!-- Group rows -->
                        <template v-if="expandedGroups.has(workshop)">
                            <tr
                                v-for="(r, idx) in groupRows"
                                :key="r.NOMOR + '_' + idx"
                            >
                                <td class="text-center">{{ idx + 1 }}</td>
                                <td class="text-bold">{{ r.NOMOR }}</td>
                                <td>{{ r.spk_nama }}</td>
                                <td class="text-center">
                                    {{
                                        r.spk_tanggal
                                            ? formatTanggal(r.spk_tanggal)
                                            : "-"
                                    }}
                                </td>
                                <td class="text-center text-bold text-red">
                                    {{
                                        r.deadline
                                            ? formatTanggal(r.deadline)
                                            : "-"
                                    }}
                                </td>
                                <td>{{ r.KAIN }}</td>
                                <td class="text-center">{{ r.spk_gramasi }}</td>
                                <td class="text-center">
                                    {{ fmtNum(r.PANJANG, 2) }}
                                </td>
                                <td class="text-center">
                                    {{ fmtNum(r.LEBAR, 2) }}
                                </td>
                                <td>{{ r.FINISHING }}</td>
                                <td
                                    v-for="[k] in pcsCols"
                                    :key="k"
                                    :class="[
                                        r[k] === '-'
                                            ? 'text-center'
                                            : 'text-right',
                                        {
                                            'cell-kurang':
                                                k !== 'spk_jumlah' &&
                                                k !== 'spk_jumlah_kirim' &&
                                                kurang(r, k),
                                            'text-bold':
                                                k === 'spk_jumlah' ||
                                                k === 'krg_Cetak',
                                            'text-green':
                                                k === 'spk_jumlah_kirim',
                                        },
                                    ]"
                                >
                                    {{ sel(r, k, 0) }}
                                </td>
                                <td class="text-right">
                                    {{ fmtNum(r.cetak_luarx) }}
                                </td>
                                <td
                                    v-for="[k] in mesinCols"
                                    :key="k"
                                    class="text-center"
                                >
                                    {{ fmtNum(r[k] || 0) }}
                                </td>
                                <td
                                    v-for="[k] in KOLOM_METER"
                                    :key="k"
                                    class="text-right"
                                    :class="{
                                        'cell-kurang text-bold':
                                            k === 'krg_Cetak_meter',
                                    }"
                                >
                                    {{ fmtNum(r[k], 2) }}
                                </td>
                                <td class="text-center">{{ r.status }}</td>
                            </tr>

                            <!-- Size detail rows -->
                            <tr
                                v-if="showSizeDetail"
                                v-for="(r, rowIdx) in groupRows"
                                :key="'detail_' + r.NOMOR + '_' + rowIdx"
                                class="size-detail-row"
                            >
                                <td
                                    :colspan="jumlahKolom"
                                    class="size-detail-cell"
                                >
                                    <table class="size-detail-table">
                                        <thead>
                                            <tr>
                                                <th>Ukuran</th>
                                                <th>Qty Order</th>
                                                <th>Krg Cetak</th>
                                                <th>Komponen</th>
                                                <th>Order</th>
                                                <th>Cetak</th>
                                                <th>Krg Cetak</th>
                                                <th>Mutasi</th>
                                                <th>Krg Mutasi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <template
                                                v-for="(
                                                    sz, szIdx
                                                ) in transformSizesForPrint(
                                                    r.sizes || [],
                                                )"
                                                :key="szIdx"
                                            >
                                                <tr
                                                    :class="{
                                                        'size-header-row':
                                                            sz._isSizeHeader,
                                                        'component-row':
                                                            !sz._isSizeHeader,
                                                    }"
                                                >
                                                    <td
                                                        :colspan="
                                                            sz._isSizeHeader
                                                                ? 3
                                                                : 1
                                                        "
                                                    >
                                                        {{ sz.size_name }}
                                                    </td>
                                                    <td
                                                        v-if="sz._isSizeHeader"
                                                        class="text-right"
                                                    >
                                                        {{
                                                            fmtNum(sz.size_qty)
                                                        }}
                                                    </td>
                                                    <td
                                                        v-if="sz._isSizeHeader"
                                                        class="text-right cell-kurang"
                                                    >
                                                        {{
                                                            fmtNum(
                                                                sz.size_krg_cetak,
                                                            )
                                                        }}
                                                    </td>
                                                    <td
                                                        v-if="!sz._isSizeHeader"
                                                    >
                                                        {{ sz.komponen_cetak }}
                                                    </td>
                                                    <td
                                                        v-if="!sz._isSizeHeader"
                                                        class="text-right"
                                                    >
                                                        {{
                                                            fmtNum(
                                                                sz.komponen_qty_order,
                                                            )
                                                        }}
                                                    </td>
                                                    <td
                                                        v-if="!sz._isSizeHeader"
                                                        class="text-right"
                                                    >
                                                        {{
                                                            fmtNum(
                                                                sz.komponen_qty_cetak,
                                                            )
                                                        }}
                                                    </td>
                                                    <td
                                                        v-if="!sz._isSizeHeader"
                                                        class="text-right cell-kurang"
                                                    >
                                                        {{
                                                            fmtNum(
                                                                sz.komponen_kurang_cetak,
                                                            )
                                                        }}
                                                    </td>
                                                    <td
                                                        v-if="!sz._isSizeHeader"
                                                        class="text-right"
                                                    >
                                                        {{
                                                            fmtNum(
                                                                sz.komponen_qty_mutasi,
                                                            )
                                                        }}
                                                    </td>
                                                    <td
                                                        v-if="!sz._isSizeHeader"
                                                        class="text-right cell-kurang"
                                                    >
                                                        {{
                                                            fmtNum(
                                                                sz.komponen_kurang_mutasi,
                                                            )
                                                        }}
                                                    </td>
                                                </tr>
                                            </template>
                                            <tr
                                                v-if="
                                                    (r.sizes || []).length === 0
                                                "
                                            >
                                                <td
                                                    colspan="9"
                                                    class="text-center text-grey"
                                                >
                                                    Tidak ada detail ukuran
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </td>
                            </tr>
                        </template>

                        <!-- Group subtotal -->
                        <tr
                            v-if="expandedGroups.has(workshop)"
                            class="group-subtotal-row"
                        >
                            <td colspan="10" class="text-right text-bold">
                                SUBTOTAL {{ workshop }}:
                            </td>
                            <td
                                v-for="[k] in pcsCols"
                                :key="k"
                                class="text-right text-bold"
                                :class="{ 'cell-kurang': k === 'krg_Cetak' }"
                            >
                                {{
                                    fmtNum(
                                        computeGroupTotals(groupRows).kolom[k],
                                    )
                                }}
                            </td>
                            <td class="text-right text-bold">
                                {{
                                    fmtNum(
                                        computeGroupTotals(groupRows).kolom
                                            .cetak_luarx,
                                    )
                                }}
                            </td>
                            <td
                                v-for="[k] in mesinCols"
                                :key="k"
                                class="text-center text-bold"
                            >
                                {{
                                    fmtNum(
                                        computeGroupTotals(groupRows).kolom[k],
                                    )
                                }}
                            </td>
                            <td
                                v-for="[k] in KOLOM_METER"
                                :key="k"
                                class="text-right text-bold"
                                :class="{
                                    'cell-kurang': k === 'krg_Cetak_meter',
                                }"
                            >
                                {{
                                    fmtNum(
                                        computeGroupTotals(groupRows).kolom[k],
                                        2,
                                    )
                                }}
                            </td>
                        </tr>
                    </template>
                </tbody>
                <tfoot>
                    <tr class="tfoot-row grand-total">
                        <td colspan="10" class="text-right text-bold">
                            GRAND TOTAL:
                        </td>
                        <td
                            v-for="[k] in pcsCols"
                            :key="k"
                            class="text-right text-bold"
                            :class="{ 'cell-kurang': k === 'krg_Cetak' }"
                        >
                            {{ fmtNum(grandTotals.kolom[k]) }}
                        </td>
                        <td class="text-right text-bold">
                            {{ fmtNum(grandTotals.kolom.cetak_luarx) }}
                        </td>
                        <td
                            v-for="[k] in mesinCols"
                            :key="k"
                            class="text-center text-bold"
                        >
                            {{ fmtNum(grandTotals.kolom[k]) }}
                        </td>
                        <td
                            v-for="[k] in KOLOM_METER"
                            :key="k"
                            class="text-right text-bold"
                            :class="{ 'cell-kurang': k === 'krg_Cetak_meter' }"
                        >
                            {{ fmtNum(grandTotals.kolom[k], 2) }}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </div>
</template>

<style scoped>
.print-container {
    padding: 12px;
    background: #f7f7f7;
    min-height: 100vh;
    font-family: Arial, Helvetica, sans-serif;
    color: #111;
}
.no-print {
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
    flex-wrap: wrap;
    align-items: center;
}
.print-options {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-left: auto;
    flex-wrap: wrap;
}
.checkbox-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    cursor: pointer;
}
.btn-action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid #ccc;
    background: white;
}
.btn-action.btn-secondary {
    background: #f5f5f5;
    color: #333;
}
.btn-print {
    background: #1976d2;
    color: white;
    border-color: #1976d2;
}
.btn-close {
    background: #616161;
    color: white;
    border-color: #616161;
}
.print-page {
    background: white;
    padding: 16px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
}
.report-header {
    border-bottom: 2px solid #333;
    padding-bottom: 8px;
    margin-bottom: 10px;
}
.report-title {
    font-size: 15px;
    font-weight: bold;
}
.report-sub {
    font-size: 11px;
    color: #444;
    margin-top: 2px;
}
.report-meta {
    font-size: 10px;
    color: #666;
    margin-top: 4px;
}
.report-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9.5px;
}
.report-table th,
.report-table td {
    border: 1px solid #999;
    padding: 3px 4px;
}
.report-table th {
    background: #f0f0f0;
    font-weight: bold;
    text-align: center;
}
.report-table th.grp-pcs,
.report-table th.sub-pcs {
    background: #dbeafe;
}
.report-table th.grp-mesin,
.report-table th.sub-mesin {
    background: #cffafe;
}
.report-table th.grp-meter,
.report-table th.sub-meter {
    background: #ccfbf1;
}
.text-green {
    color: #2e7d32;
    font-weight: bold;
}
.tfoot-row td {
    background: #f4f4f4;
    border-top: 2px solid #333;
}
.grand-total td {
    background: #e8eaf6 !important;
    border-top: 3px solid #3f51b5;
}
.group-header {
    cursor: pointer;
    background: #e3f2fd;
}
.group-header:hover {
    background: #bbdefb;
}
.group-header-cell {
    padding: 6px 8px !important;
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
}
.group-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    background: #1976d2;
    color: white;
    border-radius: 3px;
    flex-shrink: 0;
}
.group-name {
    font-weight: bold;
    font-size: 11px;
    color: #1565c0;
}
.group-count {
    font-size: 10px;
    color: #666;
}
.group-subtotal {
    font-size: 10px;
    color: #333;
}
.group-subtotal-row {
    background: #fff3e0;
}
.group-subtotal-row td {
    border-top: 2px solid #ff9800;
}
.size-detail-row {
    background: #fafafa;
}
.size-detail-cell {
    padding: 4px 8px !important;
}
.size-detail-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9px;
    margin-top: 4px;
}
.size-detail-table th,
.size-detail-table td {
    border: 1px solid #ddd;
    padding: 2px 4px;
}
.size-detail-table th {
    background: #f5f5f5;
    font-weight: bold;
    text-align: center;
}
.size-header-row {
    background: #e8eaf6;
}
.size-header-row td {
    font-weight: bold;
}
.component-row td {
    padding-left: 20px !important;
}
.text-center {
    text-align: center;
}
.text-right {
    text-align: right;
}
.text-bold {
    font-weight: bold;
}
.text-red {
    color: #c62828;
}
.text-grey {
    color: #999;
}
.cell-kurang {
    background-color: #ffebee !important;
    color: #c62828 !important;
}
.loading-state {
    padding: 24px;
    text-align: center;
    font-size: 13px;
}

@media print {
    @page {
        size: A4 landscape;
        margin: 6mm;
    }
    .no-print {
        display: none !important;
    }
    .print-container {
        padding: 0;
        background: white;
        min-height: auto;
    }
    .print-page {
        box-shadow: none;
        padding: 0;
    }
    .size-detail-row {
        page-break-inside: avoid;
    }
    .group-header {
        page-break-after: avoid;
    }
}
</style>
