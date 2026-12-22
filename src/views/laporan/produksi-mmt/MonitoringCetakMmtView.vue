<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useToast } from "vue-toastification";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
    LaporanKolom,
    LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import SpkPreviewDialog from "@/components/laporan/SpkPreviewDialog.vue";
import { useBrowse } from "@/composables/useBrowse";
import { formatTanggal } from "@/utils/dateFormat";
import { IconPrinter, IconMapRoute } from "@tabler/icons-vue";
import { laporanLhkService } from "@/services/laporan/mmt/laporanLhkService";
import {
    monitoringCetakMmtService,
    type MonitoringCetakMmtRow,
} from "@/services/laporan/mmt/monitoringCetakMmtService";

const toast = useToast();

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filterState = ref({
    dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
    dtAkhir: ymd(sekarang),
});

const selectedSpk = ref("");
const showSpkPreview = ref(false);

const periodeTampil = ref({ awal: "", akhir: "" });

const muatData = async (): Promise<MonitoringCetakMmtRow[]> => {
    const { dtAwal, dtAkhir } = filterState.value;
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

    const res = await monitoringCetakMmtService.getReport({
        startDate: dtAwal,
        endDate: dtAkhir,
    });

    const raw = Array.isArray(res.data)
        ? res.data
        : (res.data as any)?.data || [];

    periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };

    const data = raw.map((r: any) => {
        const noSpk = r.NO_SPK || r.noSpk || "";
        let extractedJenis = "-";
        if (noSpk.length >= 5) {
            extractedJenis = noSpk.substring(3, 5);
        }
        return {
            ...r,
            PERUSH: r.PERUSH || r.perush || "-",
            TGL_SPK: r.TGL_SPK || r.tglSpk || "",
            DEADLINE: r.DEADLINE || r.deadline || "",
            NAMA_ORDER: r.NAMA_ORDER || r.namaOrder || "-",
            NO_SPK: noSpk,
            PANJANG: Number(r.PANJANG || r.panjang || 0),
            LEBAR: Number(r.LEBAR || r.lebar || 0),
            ORDER_SPK_PCS: Number(r.ORDER_SPK_PCS || r.pcs || 0),
            ORDER_SPK_METER: Number(r.ORDER_SPK_METER || r.order_meter || 0),
            JENIS: r.JENIS || r.jenis || extractedJenis,
            PCS_MT01: Number(r.PCS_MT01 || r.mt01 || 0),
            PCS_MT02: Number(r.PCS_MT02 || r.mt02 || 0),
            PCS_MT03: Number(r.PCS_MT03 || r.mt03 || 0),
            PCS_MT04: Number(r.PCS_MT04 || r.mt04 || 0),
            PCS_MT05: Number(r.PCS_MT05 || r.mt05 || 0),
            CETAK_LUAR: Number(r.CETAK_LUAR || r.cetak_luar || 0),
            JUMLAH_PCS: Number(r.JUMLAH_PCS || r.total_qty || 0),
            METER_MT01: Number(r.METER_MT01 || r.jmt01 || 0),
            METER_MT02: Number(r.METER_MT02 || r.jmt02 || 0),
            METER_MT03: Number(r.METER_MT03 || r.jmt03 || 0),
            METER_MT04: Number(r.METER_MT04 || r.jmt04 || 0),
            METER_MT05: Number(r.METER_MT05 || r.jmt05 || 0),
            JUMLAH_METER: Number(r.JUMLAH_METER || r.total_meter || 0),
            KURANG_VARIANT: Number(r.KURANG_VARIANT || r.jmlkurang || 0),
            LEBIH_VARIANT: Number(r.LEBIH_VARIANT || 0),
            KIRIM_SJ: Number(r.KIRIM_SJ || 0),
            STATUS_SPK: r.STATUS_SPK || "Open",
            PERLU_KOREKSI: r.PERLU_KOREKSI || "-",
            TANGGAL_LHK: r.TANGGAL_LHK || r.tglLhk || "-",
        };
    });

    return data;
};

const { items, isLoading, canExport, fetchData } =
    useBrowse<MonitoringCetakMmtRow>({
        menuId: "5551",
        fetchApi: muatData,
        immediate: false,
    });

onMounted(() => fetchData());

const kolom: LaporanKolom[] = [
    { key: "PERUSH", title: "Perusahaan", width: 110, excelWidth: 15 },
    { key: "TGL_SPK", title: "Tgl SPK", width: 95, tipe: "date" },
    { key: "DEADLINE", title: "Deadline", width: 95, tipe: "date" },
    { key: "NAMA_ORDER", title: "Nama Order", width: 240, excelWidth: 40 },
    {
        key: "PANJANG",
        title: "Panjang",
        group: "Ukuran",
        width: 75,
        tipe: "number",
    },
    {
        key: "LEBAR",
        title: "Lebar",
        group: "Ukuran",
        width: 75,
        tipe: "number",
    },
    { key: "NO_SPK", title: "No SPK", width: 130, excelWidth: 18, link: true },
    {
        key: "ORDER_SPK_PCS",
        title: "PCS",
        group: "Order SPK",
        width: 75,
        tipe: "number",
        total: true,
    },
    {
        key: "ORDER_SPK_METER",
        title: "Meter",
        group: "Order SPK",
        width: 85,
        tipe: "number",
        total: true,
    },
    { key: "JENIS", title: "Jenis", width: 65, align: "center" },
    {
        key: "PCS_MT01",
        title: "MT01",
        group: "Hasil Cetak (PCS)",
        width: 70,
        tipe: "number",
        total: true,
    },
    {
        key: "PCS_MT02",
        title: "MT02",
        group: "Hasil Cetak (PCS)",
        width: 70,
        tipe: "number",
        total: true,
    },
    {
        key: "PCS_MT03",
        title: "MT03",
        group: "Hasil Cetak (PCS)",
        width: 70,
        tipe: "number",
        total: true,
    },
    {
        key: "PCS_MT04",
        title: "MT04",
        group: "Hasil Cetak (PCS)",
        width: 70,
        tipe: "number",
        total: true,
    },
    {
        key: "PCS_MT05",
        title: "MT05",
        group: "Hasil Cetak (PCS)",
        width: 70,
        tipe: "number",
        total: true,
    },
    {
        key: "CETAK_LUAR",
        title: "Luar",
        group: "Hasil Cetak (PCS)",
        width: 70,
        tipe: "number",
        total: true,
    },
    {
        key: "JUMLAH_PCS",
        title: "Total PCS",
        group: "Hasil Cetak (PCS)",
        width: 80,
        tipe: "number",
        total: true,
    },
    {
        key: "METER_MT01",
        title: "MT01",
        group: "Hasil Cetak (Meter)",
        width: 75,
        tipe: "number",
        total: true,
    },
    {
        key: "METER_MT02",
        title: "MT02",
        group: "Hasil Cetak (Meter)",
        width: 75,
        tipe: "number",
        total: true,
    },
    {
        key: "METER_MT03",
        title: "MT03",
        group: "Hasil Cetak (Meter)",
        width: 75,
        tipe: "number",
        total: true,
    },
    {
        key: "METER_MT04",
        title: "MT04",
        group: "Hasil Cetak (Meter)",
        width: 75,
        tipe: "number",
        total: true,
    },
    {
        key: "METER_MT05",
        title: "MT05",
        group: "Hasil Cetak (Meter)",
        width: 75,
        tipe: "number",
        total: true,
    },
    {
        key: "JUMLAH_METER",
        title: "Total Meter",
        group: "Hasil Cetak (Meter)",
        width: 85,
        tipe: "number",
        total: true,
    },
    {
        key: "KURANG_VARIANT",
        title: "Kurang",
        width: 80,
        tipe: "number",
        total: true,
        sorotPositif: true,
        negativeRed: true,
    },
    {
        key: "LEBIH_VARIANT",
        title: "Lebih",
        width: 80,
        tipe: "number",
        total: true,
        sorotPositif: true,
    },
    {
        key: "KIRIM_SJ",
        title: "Kirim (SJ)",
        width: 85,
        tipe: "number",
        total: true,
    },
    { key: "STATUS_SPK", title: "Status SPK", width: 90 },
    { key: "PERLU_KOREKSI", title: "Perlu Dikoreksi", width: 105 },
    { key: "TANGGAL_LHK", title: "Tgl LHK", width: 95, tipe: "date" },
];

const tableRef = ref<LaporanTableApi | null>(null);

// Lacak: LHK Cetak (Mesin) milik SPK terpilih, sumber sama dengan laporan ini
const selectedRowSpk = ref<string | null>(null);
const showLacak = ref(false);
const lacakLoading = ref(false);
const lacakError = ref("");
const lacakData = ref<any>(null);

const bukaLacak = async () => {
    const spk = selectedRowSpk.value;
    if (!spk) {
        toast.warning("Pilih baris SPK terlebih dahulu.");
        return;
    }
    lacakData.value = null;
    showLacak.value = true;
    await muatLacak();
};

const muatLacak = async () => {
    const spk = selectedRowSpk.value;
    if (!spk) return;
    lacakError.value = "";
    lacakLoading.value = true;
    try {
        const res = await laporanLhkService.getLacakCetakMesin(spk);
        lacakData.value = res.data?.data ?? null;
    } catch (e: any) {
        lacakError.value =
            e?.response?.data?.message || "Gagal memuat data lacak.";
    } finally {
        lacakLoading.value = false;
    }
};

// Semua jejak koreksi SPK ini (dari baris LHK + LHK Mesin yang sudah dihapus)
const riwayatKoreksi = computed<any[]>(() => {
    const d = lacakData.value;
    if (!d) return [];
    const semua = [
        ...d.rows.flatMap((r: any) => r.Koreksi || []),
        ...(d.koreksiYatim || []),
    ];
    // Satu LHK bisa punya beberapa baris untuk SPK yang sama: jangan tampilkan jejak ganda
    const unik = [...new Map(semua.map((k: any) => [k.id, k])).values()];
    return unik.sort((a: any, b: any) =>
        (a.tgl + a.id).localeCompare(b.tgl + b.id),
    );
});

const menungguAdmin = (k: any) => k.sisi === "MESIN" && k.status === "BELUM";

const warnaStatusLacak = (st: string) =>
    st === "KURANG" ? "red" : st === "LEBIH" ? "orange" : "green";

const onCellClick = (row: MonitoringCetakMmtRow, key: string) => {
    if (key !== "NO_SPK") return;
    const spk = (row.NO_SPK || row.noSpk || "").trim();
    if (spk && spk !== "-") {
        selectedSpk.value = spk;
        showSpkPreview.value = true;
    }
};

const bukaPrint = () => {
    const { dtAwal, dtAkhir } = filterState.value;
    const p = new URLSearchParams({ startDate: dtAwal, endDate: dtAkhir });
    window.open(
        `/laporan/produksi-mmt/monitoring-cetak/print?${p.toString()}`,
        "_blank",
    );
};

const judulLaporan = computed(() => {
    if (periodeTampil.value.awal && periodeTampil.value.akhir) {
        return `Laporan Monitoring Cetak MMT Periode ${formatTanggal(periodeTampil.value.awal)} s/d ${formatTanggal(periodeTampil.value.akhir)}`;
    }
    return "Laporan Monitoring Cetak MMT";
});

const onExport = () => {
    const { awal, akhir } = periodeTampil.value;
    return tableRef.value?.exportToExcel({
        fileName: `Monitoring_Cetak_MMT_${awal}_sd_${akhir}`,
        sheetName: "cetak_mmt",
        judul: "LAPORAN MONITORING CETAK MMT",
        periode:
            awal && akhir
                ? `Periode: ${formatTanggal(awal)} s.d ${formatTanggal(akhir)}`
                : undefined,
    });
};
</script>

<template>
    <LaporanTable
        ref="tableRef"
        v-model:filter-state="filterState"
        :title="judulLaporan"
        menu-id="5551"
        storage-id="mmt-monitoring-cetak"
        :columns="kolom"
        :items="items ?? []"
        :is-loading="isLoading"
        :can-export="canExport"
        row-key="NO_SPK"
        v-model:selected-key="selectedRowSpk"
        search-placeholder="Cari SPK, perusahaan, order..."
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
        </template>
    </LaporanTable>

    <SpkPreviewDialog v-model="showSpkPreview" :no-spk="selectedSpk" />

    <v-dialog v-model="showLacak" width="1400" scrollable max-width="96vw">
        <v-card>
            <v-card-title class="d-flex align-center justify-space-between">
                <span>Lacak LHK Cetak — {{ selectedRowSpk }}</span>
                <v-chip
                    v-if="lacakData"
                    size="small"
                    :color="warnaStatusLacak(lacakData.status)"
                    variant="flat"
                >
                    {{
                        lacakData.status === "KURANG"
                            ? `Kurang ${lacakData.kurang}`
                            : lacakData.status === "LEBIH"
                              ? `Lebih ${lacakData.lebih}`
                              : "Lengkap"
                    }}
                </v-chip>
            </v-card-title>
            <v-card-text>
                <div v-if="lacakLoading" class="text-center py-6 text-grey">
                    Memuat data LHK...
                </div>
                <div v-else-if="lacakError" class="text-center py-6 text-error">
                    {{ lacakError }}
                </div>
                <template v-else-if="lacakData">
                    <div class="text-caption mb-2">{{ lacakData.nama }}</div>
                    <v-table density="compact" class="mb-3">
                        <thead>
                            <tr>
                                <th class="text-center">Order</th>
                                <th class="text-center">Realisasi</th>
                                <th class="text-center">Cetak Luar</th>
                                <th class="text-center">Kurang</th>
                                <th class="text-center">Lebih</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td class="text-center">
                                    {{ lacakData.order }}
                                </td>
                                <td class="text-center">
                                    {{ lacakData.dalam }}
                                </td>
                                <td class="text-center">
                                    {{ lacakData.luar || "-" }}
                                </td>
                                <td
                                    class="text-center font-weight-bold"
                                    :class="
                                        lacakData.kurang > 0
                                            ? 'text-red-darken-2'
                                            : ''
                                    "
                                >
                                    {{ lacakData.kurang }}
                                </td>
                                <td
                                    class="text-center font-weight-bold"
                                    :class="
                                        lacakData.lebih > 0
                                            ? 'text-orange-darken-2'
                                            : ''
                                    "
                                >
                                    {{ lacakData.lebih }}
                                </td>
                            </tr>
                        </tbody>
                    </v-table>
                    <v-alert
                        v-if="lacakData.tidakDihitung > 0"
                        type="warning"
                        variant="tonal"
                        density="compact"
                        class="mb-3"
                    >
                        {{ lacakData.tidakDihitung }} pcs ada di LHK yang belum
                        POSTED, tidak masuk hitungan laporan ini.
                    </v-alert>
                    <v-alert
                        v-if="lacakData.belumApproval > 0"
                        type="info"
                        variant="tonal"
                        density="compact"
                        class="mb-3"
                    >
                        {{ lacakData.belumApproval }} pcs sudah POSTED tapi
                        belum masuk LHK Approval Cetak (kolom "LHK Approval" =
                        Belum). LMKP baru menghitungnya setelah approval dibuat.
                    </v-alert>
                    <v-table
                        v-if="
                            lacakData.rows.length || lacakData.luarRows.length
                        "
                        density="compact"
                    >
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>LHK Cetak</th>
                                <th>Tanggal</th>
                                <th>Shift</th>
                                <th>Operator</th>
                                <th>Mesin</th>
                                <th class="text-center">Realisasi</th>
                                <th class="text-center">Kurang</th>
                                <th>Status</th>
                                <th>LHK Approval</th>
                                <th class="text-center">Qty Approval</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="(r, i) in lacakData.luarRows"
                                :key="'l' + i"
                                class="lacak-luar"
                            >
                                <td>{{ i + 1 }}</td>
                                <td>{{ r.Nomor }}</td>
                                <td>{{ r.Tanggal }}</td>
                                <td>-</td>
                                <td>{{ r.Operator || "-" }}</td>
                                <td>{{ r.Mesin }}</td>
                                <td class="text-center">{{ r.Qty }}</td>
                                <td class="text-center">-</td>
                                <td>{{ r.Status || "-" }}</td>
                                <td>-</td>
                                <td class="text-center">-</td>
                            </tr>
                            <tr
                                v-for="(r, i) in lacakData.rows"
                                :key="'d' + i"
                                :class="{ 'lacak-abaikan': !r.Dihitung }"
                            >
                                <td>{{ lacakData.luarRows.length + i + 1 }}</td>
                                <td>{{ r.Nomor }}</td>
                                <td>{{ r.Tanggal }}</td>
                                <td class="text-center">
                                    {{ r.Shift || "-" }}
                                </td>
                                <td>{{ r.Operator || "-" }}</td>
                                <td>{{ r.Mesin || "-" }}</td>
                                <td class="text-center font-weight-medium">
                                    {{ r.Qty }}
                                </td>
                                <td
                                    class="text-center font-weight-bold"
                                    :class="
                                        r.Sisa > 0
                                            ? 'text-red-darken-2'
                                            : 'text-green-darken-2'
                                    "
                                >
                                    {{ r.Dihitung ? r.Sisa : "-" }}
                                </td>
                                <td>{{ r.Status }}</td>
                                <td>{{ r.Approval || "Belum" }}</td>
                                <td
                                    class="text-center"
                                    :class="
                                        r.QtyApproval != null &&
                                        r.QtyApproval !== r.Qty
                                            ? 'text-red-darken-2 font-weight-bold'
                                            : ''
                                    "
                                >
                                    {{ r.QtyApproval ?? "-" }}
                                </td>
                            </tr>
                        </tbody>
                    </v-table>
                    <v-alert
                        v-else
                        type="warning"
                        variant="tonal"
                        density="compact"
                    >
                        Belum ada LHK Cetak (Mesin) untuk SPK ini.
                    </v-alert>

                    <div v-if="riwayatKoreksi.length" class="mt-4">
                        <div class="text-subtitle-2 font-weight-bold mb-1">
                            Riwayat koreksi
                        </div>
                        <v-table density="compact">
                            <thead>
                                <tr>
                                    <th>Waktu</th>
                                    <th>Oleh</th>
                                    <th>Sisi</th>
                                    <th>LHK Mesin</th>
                                    <th>Approval</th>
                                    <th class="text-center">Qty</th>
                                    <th>Alasan</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="k in riwayatKoreksi" :key="k.id">
                                    <td>{{ k.tgl }}</td>
                                    <td>{{ k.user }}</td>
                                    <td>
                                        {{
                                            k.sisi === "MESIN"
                                                ? "Operator (LHK Mesin)"
                                                : "Admin (Approval)"
                                        }}
                                        · {{ k.aksi }}
                                    </td>
                                    <td>{{ k.lhkMesin }}</td>
                                    <td>{{ k.approval || "-" }}</td>
                                    <td class="text-center">
                                        {{ k.qtyLama }} → {{ k.qtyBaru }}
                                    </td>
                                    <td>{{ k.alasan || "-" }}</td>
                                    <td>
                                        <v-chip
                                            size="x-small"
                                            variant="flat"
                                            :color="
                                                k.status === 'BELUM'
                                                    ? 'orange-darken-2'
                                                    : 'green'
                                            "
                                        >
                                            {{
                                                k.status === "BELUM"
                                                    ? "Belum ditarik ulang"
                                                    : "Selesai"
                                            }}
                                        </v-chip>
                                        <div
                                            v-if="k.tlUser"
                                            class="text-caption text-grey-darken-1"
                                        >
                                            {{ k.tlUser }}, {{ k.tlTgl
                                            }}<span v-if="k.tlKet">
                                                — {{ k.tlKet }}</span
                                            >
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </v-table>
                    </div>
                </template>
            </v-card-text>
            <v-card-actions>
                <v-spacer />
                <v-btn variant="tonal" @click="showLacak = false">Tutup</v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<style scoped>
.lacak-luar {
    background: #e3f2fd;
}
.lacak-abaikan {
    background: #fafafa;
    color: #9e9e9e;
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
.f-kode {
    width: 75px;
    cursor: pointer;
}
.f-nama {
    width: 170px;
}
.f-select {
    height: 28px;
    padding: 0 6px;
}
.f-ic {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 1px solid #ccc;
    border-radius: 4px;
    background: #f5f5f5;
    cursor: pointer;
    color: #444;
}
.f-ic:hover {
    background: #e9e9e9;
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
