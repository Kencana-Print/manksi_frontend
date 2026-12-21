<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useToast } from "vue-toastification";
import LaporanTable from "@/components/laporan/LaporanTable.vue";
import type {
    LaporanKolom,
    LaporanTableApi,
} from "@/components/laporan/laporanTypes";
import { useBrowse } from "@/composables/useBrowse";
import { formatTanggal } from "@/utils/dateFormat";
import { exportPemakaianBahanMmt } from "@/utils/exportPemakaianBahanMmt";
import {
    IconPrinter,
    IconFileSpreadsheet,
    IconScissors,
} from "@tabler/icons-vue";
import {
    pemakaianBahanMmtService,
    type PemakaianBahanMmtRow,
} from "@/services/laporan/mmt/pemakaianBahanMmtService";

const toast = useToast();

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const sekarang = new Date();
const filterState = ref({
    dtAwal: ymd(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)),
    dtAkhir: ymd(sekarang),
});

const periodeTampil = ref({ awal: "", akhir: "" });

const muatData = async (): Promise<PemakaianBahanMmtRow[]> => {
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

    const res = await pemakaianBahanMmtService.getReport({
        startDate: dtAwal,
        endDate: dtAkhir,
        tipeLhk: "ALL",
    });

    const raw = Array.isArray(res.data) ? res.data : [];
    periodeTampil.value = { awal: dtAwal, akhir: dtAkhir };

    return raw.map((r: any, i: number) => ({
        ...r,
        _key: String(i),
        p: Number(r.p || 0),
        l: Number(r.l || 0),
        s12: Number(r.s12 || 0),
        s34: Number(r.s34 || 0),
        lebarBahan: Number(r.lebarBahan || 0),
        pRoll: Number(r.pRoll || 0),
        toleransiPersen: Number(r.toleransiPersen || 0),
        // Aturan sama dengan sistem MMT lama: SPK gabungan (child) tidak menambah order,
        // LO tidak menambah hasil cetak
        orderPcs: r.isGabunganChild ? 0 : Number(r.orderPcs || 0),
        orderLuas: r.isGabunganChild ? 0 : Number(r.orderLuas || 0),
        toleransiM2: Number(r.toleransiM2 || 0),
        persenToleransi: Number(r.persenToleransi || 0),
        hasilPRoll: r.isLO ? 0 : Number(r.hasilPRoll || 0),
        hasilQty: r.isLO ? 0 : Number(r.hasilQty || 0),
        hasilLuas: r.isLO ? 0 : Number(r.hasilLuas || 0),
        ambilP: Number(r.ambilP || 0),
        ambilL: Number(r.ambilL || 0),
        ambilLuas: Number(r.ambilLuas || 0),
        sisaBisaPakaiP: Number(r.sisaBisaPakaiP || 0),
        sisaBisaPakaiL: Number(r.sisaBisaPakaiL || 0),
        sisaBisaPakaiLuas: Number(r.sisaBisaPakaiLuas || 0),
        sisaRongsokP: Number(r.sisaRongsokP || 0),
        sisaRongsokL: Number(r.sisaRongsokL || 0),
        sisaRongsokLuas: Number(r.sisaRongsokLuas || 0),
        aktualLuasPakai: Number(r.aktualLuasPakai || 0),
        wasteM2: Number(r.wasteM2 || 0),
        wastePersen: Number(r.wastePersen || 0),
        lostM2: Number(r.lostM2 || 0),
        lostPersen: Number(r.lostPersen || 0),
        totalWasteM2: Number(r.totalWasteM2 || 0),
        totalWastePersen: Number(r.totalWastePersen || 0),
        ...Object.fromEntries(
            Object.keys(r)
                .filter((k) => k.startsWith("ink"))
                .map((k) => [k, Number(r[k] || 0)]),
        ),
    }));
};

const { items, isLoading, canExport, fetchData } =
    useBrowse<PemakaianBahanMmtRow>({
        menuId: "5562",
        fetchApi: muatData,
        immediate: false,
    });

onMounted(() => fetchData());

const kolom: LaporanKolom[] = [
    { key: "tgl", title: "Tanggal", width: 129, tipe: "date", sticky: "left" },
    { key: "shift", title: "Shift", width: 115, sticky: "left" },
    { key: "tipeLhk", title: "Tipe LHK", width: 136 },
    { key: "kodeMesin", title: "Mesin", width: 115 },
    {
        key: "s12",
        title: "S 1,2 (M)",
        group: "Toleransi Bahan",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "s34",
        title: "S 3,4 (M)",
        group: "Toleransi Bahan",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "persenToleransi",
        title: "% Toleransi",
        group: "Toleransi Bahan",
        width: 157,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "toleransiM2",
        title: "Toleransi (M2)",
        group: "Toleransi Bahan",
        width: 178,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "toleransiPersen",
        title: "Toleransi (%)",
        group: "Toleransi Bahan",
        width: 171,
        tipe: "number",
        desimal: 2,
    },
    { key: "namaOrder", title: "Nama SPK", width: 220 },
    { key: "noSpk", title: "No SPK", width: 150 },
    { key: "barcodeRoll", title: "Barcode Roll", width: 170 },
    {
        key: "p",
        title: "P",
        group: "Ukuran",
        width: 87,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "l",
        title: "L",
        group: "Ukuran",
        width: 87,
        tipe: "number",
        desimal: 2,
    },
    { key: "gsm", title: "GSM", group: "Jenis Bahan", width: 101 },
    {
        key: "lebarBahan",
        title: "Lebar",
        group: "Jenis Bahan",
        width: 115,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "pRoll",
        title: "Panjang Roll",
        group: "Jenis Bahan",
        width: 164,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "orderPcs",
        title: "Jumlah",
        group: "Jumlah Order SPK",
        width: 122,
        tipe: "number",
        desimal: 0,
        total: true,
    },
    {
        key: "orderLuas",
        title: "Luas (M2)",
        group: "Jumlah Order SPK",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "hasilPRoll",
        title: "Panjang Roll",
        group: "Hasil Cetak",
        width: 164,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "hasilQty",
        title: "Jumlah",
        group: "Hasil Cetak",
        width: 122,
        tipe: "number",
        desimal: 0,
        total: true,
    },
    {
        key: "hasilLuas",
        title: "Luas (M2)",
        group: "Hasil Cetak",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "ambilP",
        title: "Panjang",
        group: "Ambil Bahan",
        width: 129,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "ambilL",
        title: "Lebar",
        group: "Ambil Bahan",
        width: 115,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "ambilLuas",
        title: "Luas (M2)",
        group: "Ambil Bahan",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "sisaBisaPakaiP",
        title: "Panjang",
        group: "Kembalian Bahan Bisa Pakai",
        width: 129,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "sisaBisaPakaiL",
        title: "Lebar",
        group: "Kembalian Bahan Bisa Pakai",
        width: 115,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "sisaBisaPakaiLuas",
        title: "Luas (M2)",
        group: "Kembalian Bahan Bisa Pakai",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "sisaRongsokP",
        title: "Panjang",
        group: "Kembalian Bahan Tidak Bisa Pakai",
        width: 129,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "sisaRongsokL",
        title: "Lebar",
        group: "Kembalian Bahan Tidak Bisa Pakai",
        width: 115,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "sisaRongsokLuas",
        title: "Luas (M2)",
        group: "Kembalian Bahan Tidak Bisa Pakai",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "aktualLuasPakai",
        title: "Aktual Luas Pakai (M2)",
        width: 234,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "wasteM2",
        title: "Waste (M2)",
        group: "Total Waste",
        width: 150,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "wastePersen",
        title: "Waste (%)",
        group: "Total Waste",
        width: 143,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "lostM2",
        title: "Lost (M2)",
        group: "Total Waste",
        width: 143,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "lostPersen",
        title: "Lost (%)",
        group: "Total Waste",
        width: 136,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "totalWasteM2",
        title: "Total (M2)",
        group: "Total Waste",
        width: 150,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "totalWastePersen",
        title: "Total (%)",
        group: "Total Waste",
        width: 143,
        tipe: "number",
        desimal: 2,
    },
    {
        key: "inkC_MT02",
        title: "C",
        group: "Penggunaan Tinta MT 02",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkM_MT02",
        title: "M",
        group: "Penggunaan Tinta MT 02",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkY_MT02",
        title: "Y",
        group: "Penggunaan Tinta MT 02",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkK_MT02",
        title: "K",
        group: "Penggunaan Tinta MT 02",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkC_MT03",
        title: "C",
        group: "Penggunaan Tinta MT 03",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkM_MT03",
        title: "M",
        group: "Penggunaan Tinta MT 03",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkY_MT03",
        title: "Y",
        group: "Penggunaan Tinta MT 03",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkK_MT03",
        title: "K",
        group: "Penggunaan Tinta MT 03",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkC_MT04",
        title: "C",
        group: "Penggunaan Tinta MT 04",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkM_MT04",
        title: "M",
        group: "Penggunaan Tinta MT 04",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkY_MT04",
        title: "Y",
        group: "Penggunaan Tinta MT 04",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkK_MT04",
        title: "K",
        group: "Penggunaan Tinta MT 04",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkC_MT05",
        title: "C",
        group: "Penggunaan Tinta MT 05",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkM_MT05",
        title: "M",
        group: "Penggunaan Tinta MT 05",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkY_MT05",
        title: "Y",
        group: "Penggunaan Tinta MT 05",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
    {
        key: "inkK_MT05",
        title: "K",
        group: "Penggunaan Tinta MT 05",
        width: 87,
        tipe: "number",
        desimal: 2,
        total: true,
    },
];

const tableRef = ref<LaporanTableApi | null>(null);

const bukaPrint = () => {
    const { dtAwal, dtAkhir } = filterState.value;
    const p = new URLSearchParams({
        startDate: dtAwal,
        endDate: dtAkhir,
    });
    window.open(
        `/laporan/produksi-mmt/lap-pemakaian-bahan/print?${p.toString()}`,
        "_blank",
    );
};

const judulLaporan = computed(() => {
    if (periodeTampil.value.awal && periodeTampil.value.akhir) {
        return `Lap. Pemakaian Bahan Periode ${formatTanggal(periodeTampil.value.awal)} - ${formatTanggal(periodeTampil.value.akhir)}`;
    }
    return "Lap. Pemakaian Bahan";
});

const onExport = async () => {
    const { awal, akhir } = periodeTampil.value;
    // Baris yang sedang tampil (ikut pencarian, filter dan urutan kolom)
    const baris = tableRef.value?.getFilteredItems?.() ?? items.value ?? [];
    if (!baris.length) {
        toast.warning("Tidak ada data untuk diexport.");
        return;
    }
    try {
        await exportPemakaianBahanMmt(baris, awal, akhir);
        toast.success("Berhasil export data.");
    } catch (e) {
        console.error(e);
        toast.error("Terjadi kesalahan saat export.");
    }
};
</script>

<template>
    <LaporanTable
        ref="tableRef"
        v-model:filter-state="filterState"
        :title="judulLaporan"
        menu-id="5562"
        storage-id="mmt-pemakaian-bahan"
        :icon="IconScissors"
        :columns="kolom"
        :items="items ?? []"
        :is-loading="isLoading"
        :can-export="canExport"
        row-key="_key"
        search-placeholder="Cari SPK, order, mesin, barcode..."
        satuan="baris"
        @refresh="fetchData"
        @export="onExport"
    >
        <template #filter="{ filter, updateFilter }">
            <div class="d-flex align-center flex-wrap ga-2">
                <v-text-field
                    :model-value="filter.dtAwal"
                    type="date"
                    label="Mulai"
                    density="compact"
                    variant="outlined"
                    hide-details
                    style="width: 145px"
                    @update:model-value="
                        (v: string) => updateFilter({ dtAwal: v })
                    "
                />
                <v-text-field
                    :model-value="filter.dtAkhir"
                    type="date"
                    label="Sampai"
                    density="compact"
                    variant="outlined"
                    hide-details
                    style="width: 145px"
                    @update:model-value="
                        (v: string) => updateFilter({ dtAkhir: v })
                    "
                />
            </div>
        </template>

        <template #actions-trailing>
            <v-btn
                color="secondary"
                variant="tonal"
                size="small"
                prepend-icon="mdi-printer"
                @click="bukaPrint"
            >
                Cetak
            </v-btn>
        </template>
    </LaporanTable>
</template>
