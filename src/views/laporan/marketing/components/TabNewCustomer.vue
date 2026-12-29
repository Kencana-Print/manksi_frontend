<script setup lang="ts">
import { computed, ref, watch } from "vue";
import BaseTable from "@/components/BaseTable.vue";
import { formatTanggal } from "@/utils/dateFormat";

const props = defineProps<{ items: any[]; isLoading?: boolean }>();

const headers = [
    { title: "Nama Customer", key: "CusNama", minWidth: "220px" },
    { title: "Tgl SO Pertama", key: "Tanggal", width: "110px" },
    { title: "No. SO Pertama", key: "Nomor", width: "150px" },
    {
        title: "Nominal SO Pertama",
        key: "Nominal",
        width: "150px",
        align: "end",
    },
    { title: "Jml SO Bulan Itu", key: "JmlSo", width: "100px", align: "end" },
    { title: "Sales", key: "Sales", minWidth: "140px" },
    { title: "Dibuat Oleh", key: "Pembuat", minWidth: "140px" },
];

const rupiah = (v: any) => Math.round(Number(v) || 0).toLocaleString("id-ID");

const totalPertama = computed(() =>
    props.items.reduce((n, r) => n + (Number(r.Nominal) || 0), 0),
);
const totalBulan = computed(() =>
    props.items.reduce((n, r) => n + (Number(r.TotalBulan) || 0), 0),
);

const expanded = ref<any[]>([]);
watch(
    () => props.items,
    () => (expanded.value = []),
);
</script>

<template>
    <div class="tab-new">
        <div class="ringkas">
            <div class="kartu">
                <span class="kartu-label">Customer baru</span>
                <span class="kartu-angka">{{ items.length }}</span>
            </div>
            <div class="kartu">
                <span class="kartu-label">Nominal SO pertama</span>
                <span class="kartu-angka">Rp {{ rupiah(totalPertama) }}</span>
            </div>
            <div class="kartu">
                <span class="kartu-label">Total SO di bulan pertama</span>
                <span class="kartu-angka">Rp {{ rupiah(totalBulan) }}</span>
            </div>
        </div>

        <div class="tabel">
            <BaseTable
                :headers="headers"
                :items="items"
                :is-loading="isLoading"
                item-value="CusKode"
                show-expand
                v-model:expanded="expanded"
                search-placeholder="Cari customer, sales, no. SO..."
            >
                <template #item.CusNama="{ item }">
                    <span class="nama">{{ item.CusNama }}</span>
                </template>
                <template #item.Tanggal="{ item }">{{
                    formatTanggal(item.Tanggal)
                }}</template>
                <template #item.Nominal="{ item }">{{
                    rupiah(item.Nominal)
                }}</template>

                <template #detail="{ item }">
                    <table class="rincian">
                        <thead>
                            <tr>
                                <th>Tanggal</th>
                                <th>No. SO</th>
                                <th>Nama SO</th>
                                <th class="kanan">Nominal</th>
                                <th>Sales</th>
                                <th>Dibuat Oleh</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="so in item.Detail" :key="so.Nomor">
                                <td>{{ formatTanggal(so.Tanggal) }}</td>
                                <td>{{ so.Nomor }}</td>
                                <td>{{ so.NamaSo }}</td>
                                <td class="kanan">{{ rupiah(so.Nominal) }}</td>
                                <td>{{ so.Sales }}</td>
                                <td>{{ so.Pembuat }}</td>
                            </tr>
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="3">Total bulan itu</td>
                                <td class="kanan">
                                    {{ rupiah(item.TotalBulan) }}
                                </td>
                                <td colspan="2"></td>
                            </tr>
                        </tfoot>
                    </table>
                </template>
            </BaseTable>
        </div>
    </div>
</template>

<style scoped>
.tab-new {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    min-height: 0;
}
.ringkas {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}
.kartu {
    display: flex;
    flex-direction: column;
    border: 1px solid #e0e0e0;
    border-left: 4px solid #1565c0;
    border-radius: 6px;
    padding: 6px 16px;
    background: white;
}
.kartu-label {
    font-size: 11px;
    color: #616161;
}
.kartu-angka {
    font-size: 18px;
    font-weight: 700;
    color: #1565c0;
}
.tabel {
    flex: 1;
    min-height: 0;
}
.nama {
    font-weight: 600;
}
.rincian .kanan {
    text-align: right;
}
.rincian tfoot td {
    background: #e3f2fd;
    border-top: 2px solid #1565c0;
    font-size: 11px;
    font-weight: 700;
    padding: 4px 10px;
}
</style>
