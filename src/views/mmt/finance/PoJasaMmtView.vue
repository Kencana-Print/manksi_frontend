<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseBrowse from "@/components/BaseBrowse.vue";
import { useBrowse } from "@/composables/useBrowse";
import {
    IconTools,
    IconPrinter,
    IconTruckDelivery,
    IconTableExport,
    IconAlertTriangle,
} from "@tabler/icons-vue";
import api from "@/services/api";
import { exportExcelSingle } from "@/utils/excelExport";
import { formatTanggal, formatTanggalJam } from "@/utils/dateFormat";
import { useAuthStore } from "@/stores/authStore";

// Tertanam di menu PO Jasa (Lintas Divisi, cabang P05): cabang dan tanggal dikendalikan induknya.
const props = defineProps<{
    cab: string;
    tglAwal: string;
    tglAkhir: string;
    cabLocked?: boolean;
}>();
const emit = defineEmits<{
    (e: "update:cab", v: string): void;
    (e: "update:tglAwal", v: string): void;
    (e: "update:tglAkhir", v: string): void;
}>();

const router = useRouter();
const toast = useToast();
const authStore = useAuthStore();
const user = computed(() => authStore.user);

const API = "/mmt/po-jasa-mmt";

const startDate = ref(props.tglAwal);
const endDate = ref(props.tglAkhir);
watch(startDate, (v) => emit("update:tglAwal", v));
watch(endDate, (v) => emit("update:tglAkhir", v));

// ── Otoritas lihat harga ──
const canSeePrice = computed(() => {
    const u = user.value as any;
    if (!u) return true;
    if (u.flags && u.flags.lihatHarga !== undefined)
        return u.flags.lihatHarga !== 0;
    if (u.zLihatHarga !== undefined) return u.zLihatHarga !== 0;
    return true;
});

// ── Headers ──
const headers = computed(() => {
    const cols: any[] = [
        { title: "Nomor", key: "Nomor", width: "140px" },
        { title: "Cab", key: "Cab", width: "50px" },
        { title: "Tanggal", key: "Tanggal", width: "95px" },
        { title: "Kode Sup", key: "KdSup", width: "80px" },
        { title: "Supplier", key: "Supplier", width: "180px" },
        { title: "SPK", key: "SPK", width: "140px" },
        { title: "Nama SPK", key: "NamaSPK", width: "220px" },
        { title: "Jumlah", key: "QtyPO", width: "80px", align: "end" as const },
    ];
    if (canSeePrice.value) {
        cols.push(
            {
                title: "Total Upah",
                key: "Nominal",
                width: "110px",
                align: "end" as const,
            },
            {
                title: "Tagihan",
                key: "TagihanBersih",
                width: "130px",
                align: "end" as const,
            },
            {
                title: "Voucher",
                key: "Voucher",
                width: "100px",
                align: "end" as const,
            },
            {
                title: "Sisa Tagihan",
                key: "BelumBayar",
                width: "110px",
                align: "end" as const,
            },
        );
    }
    cols.push(
        { title: "Status", key: "Status", width: "80px" },
        { title: "User", key: "Usr", width: "80px" },
        { title: "Dibuat", key: "Created", width: "160px" },
    );
    return cols;
});

// ── useBrowse ──
const {
    items,
    isLoading,
    selected,
    canInsert,
    canEdit,
    canDelete,
    canExport,
    fetchData,
    clearSelection,
} = useBrowse<any>({
    menuId: "102",
    immediate: false,
    fetchApi: async () => {
        const res = await api.get(API, {
            params: { startDate: startDate.value, endDate: endDate.value },
        });
        const rawList = Array.isArray(res.data)
            ? res.data
            : res.data?.data || [];
        return rawList.map((row: any) => ({
            ...row,
            BelumBayar: Math.max(
                0,
                Number(row.TagihanBersih || 0) - Number(row.Voucher || 0),
            ),
        }));
    },
});

onMounted(fetchData);
let filterTimer: ReturnType<typeof setTimeout> | null = null;
watch([startDate, endDate], () => {
    if (filterTimer) clearTimeout(filterTimer);
    filterTimer = setTimeout(() => fetchData(), 400);
});

// Objek stabil (computed) agar BaseBrowse tidak menyimpan ulang tiap render.
const filterStateObj = computed(() => ({
    tglAwal: startDate.value,
    tglAkhir: endDate.value,
    cab: props.cab,
}));

// Pulihkan tanggal tersimpan; cabang dikendalikan induk.
const onFilterStateRestored = (saved: Record<string, any>) => {
    if (saved.tglAwal) startDate.value = saved.tglAwal;
    if (saved.tglAkhir) endDate.value = saved.tglAkhir;
};

const rowOf = (it: any) => it?.raw || it;
const selectedRows = computed(() =>
    (selected.value || []).map(rowOf).filter((r: any) => r?.Nomor),
);
const selectedItem = computed(() =>
    selectedRows.value.length === 1 ? selectedRows.value[0] : null,
);

// ── Format ──
const num = (v: any, d = 0) =>
    Number(v || 0).toLocaleString("id-ID", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
    });

// Tanpa desimal bila bulat, maksimal 2 desimal bila ada
const numD = (v: any) =>
    Number(v || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 });

// ── Detail expand ──
const expanded = ref<any[]>([]);
const detailCache = ref<Record<string, any[]>>({});
const loadingDetails = ref<Set<string>>(new Set());

const onUpdateExpanded = async (val: any[]) => {
    expanded.value = val;
    for (const v of val) {
        const nomor = typeof v === "object" ? rowOf(v).Nomor : v;
        if (!nomor || detailCache.value[nomor]) continue;
        loadingDetails.value = new Set([...loadingDetails.value, nomor]);
        try {
            const res = await api.get(`${API}/${encodeURIComponent(nomor)}`);
            detailCache.value[nomor] = res.data?.kerja || [];
        } catch {
            detailCache.value[nomor] = [];
        } finally {
            const next = new Set(loadingDetails.value);
            next.delete(nomor);
            loadingDetails.value = next;
        }
    }
};

const rowPropsFn = (data: any) => {
    const item = rowOf(data.item);
    return item?.hapus === "Y" ? { style: "color: #9e9e9e;" } : {};
};

// ── Edit ──
const handleEdit = (item?: any) => {
    const row = item?.Nomor ? rowOf(item) : selectedRows.value[0];
    if (!row?.Nomor) return;
    if (row.Ngedit === "WAIT") {
        toast.warning(
            "Pengajuan edit data PO Jasa ini masih menunggu persetujuan (ACC).",
        );
        return;
    }
    if (row.Ngedit === "TOLAK") {
        toast.error("Pengajuan edit data PO Jasa ini telah DITOLAK.");
        return;
    }
    router.push(`/mmt/finance/po-jasa/edit/${encodeURIComponent(row.Nomor)}`);
};

// ── Pengajuan ubah / hapus ──
const showPengajuanDialog = ref(false);
const pengajuanMode = ref<"ubah" | "hapus">("ubah");
const pengajuanAlasan = ref("");
const isPengajuanLoading = ref(false);

const isCekTutupBukuLoading = ref(false);

// Sama dengan PO Jasa garmen: server menentukan isClose (periode tutup buku).
const openPengajuanUbah = async () => {
    const row = selectedItem.value;
    if (!row) return;

    isCekTutupBukuLoading.value = true;
    try {
        const res = await api.get(`${API}/${encodeURIComponent(row.Nomor)}`);
        if (!res.data?.isClose) {
            toast.info("Tidak perlu pengajuan perubahan data.");
            return;
        }
    } catch (err: any) {
        toast.error(err.response?.data?.message ?? "Gagal cek status data.");
        return;
    } finally {
        isCekTutupBukuLoading.value = false;
    }

    pengajuanMode.value = "ubah";
    pengajuanAlasan.value = "";
    showPengajuanDialog.value = true;
};

// Hapus langsung bila dibuat hari ini; bila tidak, server minta pengajuan.
const openPengajuanHapus = async () => {
    const row = selectedItem.value;
    if (!row) return;
    try {
        await api.delete(`${API}/${encodeURIComponent(row.Nomor)}`);
        toast.success(`Data ${row.Nomor} berhasil dihapus.`);
        delete detailCache.value[row.Nomor];
        clearSelection();
        await fetchData();
    } catch (err: any) {
        const msg = err.response?.data?.message || "Gagal menghapus.";
        if (msg === "Perlu Pengajuan Hapus Data.") {
            pengajuanMode.value = "hapus";
            pengajuanAlasan.value = "";
            showPengajuanDialog.value = true;
        } else {
            toast.error(msg);
        }
    }
};

const onDelete = async (item: any) => {
    selected.value = [item];
    await openPengajuanHapus();
};

const submitPengajuan = async () => {
    const row = selectedItem.value;
    if (!pengajuanAlasan.value.trim()) {
        toast.warning("Alasan harus diisi.");
        return;
    }
    if (!row) return;
    isPengajuanLoading.value = true;
    try {
        if (pengajuanMode.value === "ubah") {
            await api.post(`${API}/submit-pin`, {
                pin_nomor: row.Nomor,
                pin_alasan: pengajuanAlasan.value.trim(),
            });
        } else {
            await api.post(`${API}/pengajuan-hapus`, {
                nomor: row.Nomor,
                tanggal: row.Tanggal,
                keterangan: row.Supplier || "",
                alasan: pengajuanAlasan.value.trim(),
            });
        }
        toast.success("Berhasil diajukkan. Nunggu ACC.");
        showPengajuanDialog.value = false;
        await fetchData();
    } catch (e: any) {
        toast.error(e.response?.data?.message || "Gagal pengajuan.");
    } finally {
        isPengajuanLoading.value = false;
    }
};

// ── Cetak (bisa beberapa PO satu mitra: laporan tarif / kwitansi gabungan) ──
const bukaCetak = (rute: "print" | "print-sj") => {
    const rows = selectedRows.value;
    if (rows.length === 0) {
        toast.warning("Pilih minimal 1 PO Jasa MMT.");
        return;
    }
    if (new Set(rows.map((r: any) => r.KdSup)).size > 1) {
        toast.warning("PO yang dipilih harus milik mitra yang sama.");
        return;
    }
    const nomor = rows.map((r: any) => r.Nomor).join(",");
    window.open(
        `/mmt/finance/po-jasa/${rute}/${encodeURIComponent(nomor)}`,
        "_blank",
    );
};

// ── Export ──
const isExportingDetail = ref(false);

const onExport = async () => {
    try {
        await exportExcelSingle(
            `POJasaMMT_${startDate.value}_${endDate.value}.xlsx`,
            "PO Jasa MMT",
            [
                { header: "Nomor", key: "Nomor", width: 18 },
                { header: "Cab", key: "Cab", width: 6 },
                { header: "Tanggal", key: "Tanggal", width: 12 },
                { header: "Kode Supplier", key: "KdSup", width: 12 },
                { header: "Supplier", key: "Supplier", width: 24 },
                { header: "SPK", key: "SPK", width: 16 },
                { header: "Nama SPK", key: "NamaSPK", width: 28 },
                {
                    header: "Jumlah",
                    key: "QtyPO",
                    width: 10,
                    numFmt: "#,##0",
                    align: "right",
                },
                {
                    header: "Total Upah",
                    key: "Nominal",
                    width: 14,
                    numFmt: "#,##0",
                    align: "right",
                },
                {
                    header: "Tagihan",
                    key: "TagihanBersih",
                    width: 16,
                    numFmt: "#,##0",
                    align: "right",
                },
                {
                    header: "Voucher",
                    key: "Voucher",
                    width: 14,
                    numFmt: "#,##0",
                    align: "right",
                },
                { header: "Status", key: "Status", width: 10 },
                { header: "User", key: "Usr", width: 12 },
                { header: "Dibuat", key: "Created", width: 18 },
            ],
            items.value ?? [],
            `PO Jasa MMT — ${startDate.value} s/d ${endDate.value}`,
        );
        toast.success("Export berhasil.");
    } catch {
        toast.error("Gagal export.");
    }
};

const onExportDetail = async () => {
    isExportingDetail.value = true;
    try {
        const res = await api.get(`${API}/export-detail`, {
            params: { startDate: startDate.value, endDate: endDate.value },
        });
        await exportExcelSingle(
            `POJasaMMTDetail_${startDate.value}_${endDate.value}.xlsx`,
            "Detail",
            [
                { header: "Nomor", key: "Nomor", width: 18 },
                { header: "Cab", key: "Cab", width: 6 },
                { header: "Tanggal", key: "Tanggal", width: 12 },
                { header: "Supplier", key: "Supplier", width: 24 },
                { header: "SPK", key: "SPK", width: 16 },
                { header: "Nama SPK", key: "NamaSPK", width: 28 },
                { header: "Item Kerja", key: "Item", width: 16 },
                { header: "Satuan", key: "Satuan", width: 8 },
                {
                    header: "Luas/Jml",
                    key: "Basis",
                    width: 10,
                    numFmt: "#,##0.00",
                    align: "right",
                },
                {
                    header: "Tarif",
                    key: "Tarif",
                    width: 10,
                    numFmt: "#,##0.00",
                    align: "right",
                },
                {
                    header: "Output",
                    key: "Output",
                    width: 10,
                    numFmt: "#,##0",
                    align: "right",
                },
                {
                    header: "Upah",
                    key: "Upah",
                    width: 14,
                    numFmt: "#,##0.00",
                    align: "right",
                },
            ],
            res.data?.data ?? [],
            `Detail PO Jasa MMT — ${startDate.value} s/d ${endDate.value}`,
        );
        toast.success("Export detail berhasil.");
    } catch {
        toast.error("Gagal export detail.");
    } finally {
        isExportingDetail.value = false;
    }
};
</script>

<template>
    <BaseBrowse
        title="PO Jasa"
        menu-id="102"
        :icon="IconTools"
        :headers="headers"
        :items="items ?? []"
        :is-loading="isLoading"
        item-value="Nomor"
        :can-insert="canInsert"
        :can-edit="canEdit"
        :can-delete="canDelete"
        :can-export="canExport"
        :show-expand="true"
        :expanded="expanded"
        :selected="selected"
        select-strategy="page"
        :row-props-fn="rowPropsFn"
        :filter-state="filterStateObj"
        search-placeholder="Cari nomor, SPK, supplier..."
        @refresh="fetchData"
        @add="router.push('/mmt/finance/po-jasa/create')"
        @edit="handleEdit"
        @delete="onDelete"
        @export="onExport"
        @update:expanded="onUpdateExpanded"
        @update:selected="(val) => (selected = val)"
        @update:filter-state="onFilterStateRestored"
    >
        <!-- ── Filter kiri (sama dengan PO Jasa garmen) ── -->
        <template #filter-left>
            <div class="f-grp">
                <label class="f-lbl">Dari</label>
                <input type="date" v-model="startDate" class="f-date" />
            </div>
            <div class="f-grp">
                <label class="f-lbl">S/D</label>
                <input type="date" v-model="endDate" class="f-date" />
            </div>
            <div class="f-grp">
                <label class="f-lbl">Cabang</label>
                <select
                    class="f-sel"
                    :value="props.cab"
                    :disabled="props.cabLocked"
                    @change="
                        emit(
                            'update:cab',
                            ($event.target as HTMLSelectElement).value,
                        )
                    "
                >
                    <option value="P01">P01</option>
                    <option value="P04">P04</option>
                    <option value="P05">P05</option>
                </select>
            </div>
        </template>

        <!-- ── Extra actions: Cetak, Cetak SJ, Export Detail, Tindakan ── -->
        <template #extra-actions>
            <v-btn
                size="small"
                color="indigo"
                :disabled="selectedRows.length < 1"
                @click="bukaCetak('print')"
            >
                <template #prepend>
                    <IconPrinter :size="15" :stroke-width="1.7" />
                </template>
                Cetak
            </v-btn>

            <v-btn
                size="small"
                color="teal"
                :disabled="selectedRows.length < 1"
                @click="bukaCetak('print-sj')"
            >
                <template #prepend>
                    <IconTruckDelivery :size="15" :stroke-width="1.7" />
                </template>
                Cetak SJ
            </v-btn>

            <v-btn
                size="small"
                color="green-darken-2"
                :loading="isExportingDetail"
                @click="onExportDetail"
            >
                <template #prepend>
                    <IconTableExport :size="15" :stroke-width="1.7" />
                </template>
                Export Detail
            </v-btn>

            <v-menu>
                <template #activator="{ props: menuProps }">
                    <v-btn
                        size="small"
                        color="orange-darken-1"
                        :disabled="!selectedItem"
                        v-bind="menuProps"
                    >
                        <template #prepend>
                            <IconAlertTriangle :size="15" :stroke-width="1.7" />
                        </template>
                        Tindakan
                    </v-btn>
                </template>
                <v-list density="compact" min-width="220">
                    <v-list-item
                        prepend-icon="mdi-pencil-lock"
                        title="Pengajuan Perubahan Data"
                        @click="openPengajuanUbah"
                    />
                    <v-list-item
                        prepend-icon="mdi-delete-clock"
                        title="Pengajuan Penghapusan Data"
                        @click="openPengajuanHapus"
                    />
                </v-list>
            </v-menu>
        </template>

        <!-- ── Kolom Nomor dengan warna sesuai Ngedit ── -->
        <template #item.Nomor="{ item }">
            <span
                :class="{
                    'nomor-wait': rowOf(item).Ngedit === 'WAIT',
                    'nomor-acc': rowOf(item).Ngedit === 'ACC',
                    'nomor-tolak': rowOf(item).Ngedit === 'TOLAK',
                }"
                :style="rowOf(item).hapus === 'Y' ? 'color: #9e9e9e' : ''"
                >{{ rowOf(item).Nomor }}</span
            >
        </template>

        <template #item.Tanggal="{ item }">
            {{ formatTanggal(rowOf(item).Tanggal) }}
        </template>

        <template #item.Created="{ item }">
            {{ formatTanggalJam(rowOf(item).Created) }}
        </template>

        <template #item.QtyPO="{ item }">
            <span class="tr">{{ num(rowOf(item).QtyPO) }}</span>
        </template>
        <template #item.Nominal="{ item }">
            <span class="tr">{{ numD(rowOf(item).Nominal) }}</span>
        </template>
        <template #item.TagihanBersih="{ item }">
            <span class="tr">{{ num(rowOf(item).TagihanBersih) }}</span>
        </template>
        <template #item.Voucher="{ item }">
            <span class="tr">{{ num(rowOf(item).Voucher) }}</span>
        </template>
        <template #item.BelumBayar="{ item }">
            <span class="tr">{{ num(rowOf(item).BelumBayar) }}</span>
        </template>

        <template #item.Status="{ item }">
            <span
                :class="{
                    'status-proses': rowOf(item).Status === 'PROSES',
                    'status-closed': ['CLOSE', 'SELESAI'].includes(
                        rowOf(item).Status,
                    ),
                    'status-belum': rowOf(item).Status === 'OPEN',
                }"
                >{{ rowOf(item).Status }}</span
            >
        </template>

        <!-- ── Expanded detail: rincian upah ── -->
        <template #detail="{ item }">
            <div
                v-if="loadingDetails.has(rowOf(item).Nomor)"
                class="detail-loading"
            >
                <v-progress-circular indeterminate size="18" color="primary" />
                <span>Memuat detail...</span>
            </div>
            <table
                v-else-if="detailCache[rowOf(item).Nomor]?.length"
                class="det-table"
            >
                <thead>
                    <tr>
                        <th>Item Kerja</th>
                        <th>Satuan</th>
                        <th class="tre">Luas/Jml</th>
                        <th class="tre">Tarif @</th>
                        <th class="tre">Output</th>
                        <th class="tre">Upah</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="(k, idx) in detailCache[rowOf(item).Nomor]"
                        :key="idx"
                        :style="idx % 2 === 1 ? 'background:#f5f5f5' : ''"
                    >
                        <td>{{ k.jenis }}</td>
                        <td class="tc">{{ k.satuan }}</td>
                        <td class="tre">{{ numD(k.basis) }}</td>
                        <td class="tre">{{ numD(k.tarif) }}</td>
                        <td class="tre">{{ num(k.output) }}</td>
                        <td class="tre">{{ numD(k.upah) }}</td>
                    </tr>
                </tbody>
            </table>
            <div v-else class="detail-empty">
                Tidak ada detail untuk {{ rowOf(item).Nomor }}
            </div>
        </template>

        <!-- ── Legend warna ── -->
        <template #footer-left>
            <div class="legend">
                <span class="leg-item"
                    ><span class="leg-dot leg-wait"></span>Nunggu ACC</span
                >
                <span class="leg-item"
                    ><span class="leg-dot leg-acc"></span>Sudah ACC</span
                >
                <span class="leg-item"
                    ><span class="leg-dot leg-tolak"></span>Tolak</span
                >
                <span class="leg-item"
                    ><span class="leg-dot leg-hapus"></span>Diajukan hapus</span
                >
            </div>
        </template>
    </BaseBrowse>

    <!-- ── Dialog Pengajuan Ubah/Hapus ── -->
    <v-dialog v-model="showPengajuanDialog" max-width="480px" persistent>
        <v-card class="rounded-lg">
            <v-card-title
                class="pa-3 text-white"
                :class="
                    pengajuanMode === 'ubah'
                        ? 'bg-orange-darken-2'
                        : 'bg-red-darken-2'
                "
            >
                {{
                    pengajuanMode === "ubah"
                        ? "Pengajuan Ubah Data"
                        : "Pengajuan Hapus Data"
                }}
                — {{ selectedItem?.Nomor }}
            </v-card-title>
            <v-card-text class="pa-4">
                <div style="font-size: 12px; color: #555; margin-bottom: 8px">
                    Alasan pengajuan:
                </div>
                <v-textarea
                    v-model="pengajuanAlasan"
                    variant="outlined"
                    density="compact"
                    rows="3"
                    placeholder="Isi alasan..."
                    autofocus
                />
            </v-card-text>
            <v-card-actions class="pa-3 border-t">
                <v-btn
                    variant="text"
                    size="small"
                    @click="showPengajuanDialog = false"
                    >Batal</v-btn
                >
                <v-spacer />
                <v-btn
                    variant="flat"
                    size="small"
                    :color="
                        pengajuanMode === 'ubah'
                            ? 'orange-darken-2'
                            : 'red-darken-2'
                    "
                    :loading="isPengajuanLoading"
                    @click="submitPengajuan"
                >
                    Ajukkan
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<style scoped>
/* ── Filter bar ── */
.f-grp {
    display: flex;
    align-items: center;
    gap: 5px;
}
.f-lbl {
    font-size: 11px;
    font-weight: 600;
    color: #555;
    white-space: nowrap;
}
.f-date {
    height: 30px;
    border: 1px solid #bdbdbd;
    border-radius: 4px;
    padding: 0 6px;
    font-size: 12px;
    outline: none;
    background: white;
}
.f-date:focus {
    border-color: #1565c0;
}
.f-sel {
    height: 30px;
    border: 1px solid #bdbdbd;
    border-radius: 4px;
    padding: 0 6px;
    font-size: 12px;
    outline: none;
    background: white;
    cursor: pointer;
}

/* ── Nomor cell warna ── */
.nomor-wait,
.nomor-acc,
.nomor-tolak {
    color: white;
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 11px;
    font-weight: 700;
}
.nomor-wait {
    background: #1565c0;
}
.nomor-acc {
    background: #2e7d32;
}
.nomor-tolak {
    background: #c62828;
}

/* ── Status badge ── */
.status-proses,
.status-closed,
.status-belum {
    padding: 1px 6px;
    border-radius: 8px;
    font-size: 10px;
    font-weight: 700;
}
.status-proses {
    background: #e3f2fd;
    color: #1565c0;
}
.status-closed {
    background: #e8f5e9;
    color: #2e7d32;
}
.status-belum {
    background: #fff3e0;
    color: #e65100;
}

/* ── Detail ── */
.det-table {
    border-collapse: collapse;
    font-size: 11px;
    white-space: nowrap;
}
.det-table th {
    background: #1565c0;
    color: white;
    padding: 4px 10px;
    font-weight: 700;
    text-align: left;
}
.det-table td {
    padding: 3px 10px;
    border-bottom: 1px solid #e0e0e0;
}
.det-table .tre {
    text-align: right;
}
.detail-loading,
.detail-empty {
    padding: 8px 12px;
    font-size: 11px;
    color: #777;
    display: flex;
    align-items: center;
    gap: 8px;
}

/* ── Legend ── */
.legend {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 11px;
    color: #555;
}
.leg-item {
    display: flex;
    align-items: center;
    gap: 4px;
}
.leg-dot {
    width: 12px;
    height: 12px;
    border-radius: 2px;
    flex-shrink: 0;
}
.leg-wait {
    background: #1565c0;
}
.leg-acc {
    background: #2e7d32;
}
.leg-tolak {
    background: #c62828;
}
.leg-hapus {
    background: transparent;
    border: 1px solid #9e9e9e;
}

.tr {
    text-align: right;
    display: block;
}
.tc {
    text-align: center;
}
</style>
