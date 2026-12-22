<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { IconAlertTriangle } from "@tabler/icons-vue";
import {
    tampilAlasan,
    pesanAlasan,
    perubahanAlasan,
    jawabAlasan,
} from "@/composables/useAlasanKoreksi";

const alasan = ref("");
const bisaSimpan = computed(() => alasan.value.trim().length > 0);

// Kotak alasan selalu kosong saat dialog dibuka
watch(tampilAlasan, (b) => {
    if (b) alasan.value = "";
});

const simpan = () => {
    if (bisaSimpan.value) jawabAlasan(alasan.value.trim());
};
</script>

<template>
    <!-- persistent: klik di luar / Esc tidak menutup, supaya tidak batal tanpa sengaja -->
    <v-dialog :model-value="tampilAlasan" max-width="520px" persistent>
        <v-card class="alasan-card rounded-lg">
            <v-card-title class="d-flex align-center pa-4 alasan-head">
                <IconAlertTriangle
                    :size="20"
                    :stroke-width="1.7"
                    color="#ed6c02"
                    class="mr-2"
                />
                <span class="alasan-judul">Alasan Perubahan Data</span>
            </v-card-title>

            <v-card-text class="pa-5 pt-4">
                <div class="alasan-pesan">{{ pesanAlasan }}</div>

                <v-table
                    v-if="perubahanAlasan.length"
                    density="compact"
                    class="mt-3 border rounded"
                >
                    <thead>
                        <tr>
                            <th>SPK</th>
                            <th>LHK Approval</th>
                            <th class="text-right">Qty Lama</th>
                            <th class="text-right">Qty Baru</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="(p, i) in perubahanAlasan" :key="i">
                            <td>{{ p.spk }}</td>
                            <td>{{ p.approval || "-" }}</td>
                            <td class="text-right">{{ p.qtyLama }}</td>
                            <td class="text-right font-weight-bold">
                                {{ p.qtyBaru }}
                            </td>
                        </tr>
                    </tbody>
                </v-table>

                <v-textarea
                    v-model="alasan"
                    label="Alasan perubahan"
                    placeholder="Contoh: salah input qty, seharusnya 90"
                    variant="outlined"
                    density="compact"
                    rows="3"
                    auto-grow
                    counter="255"
                    maxlength="255"
                    autofocus
                    hide-details="auto"
                    class="mt-4"
                    @keydown.ctrl.enter="simpan"
                />
            </v-card-text>

            <v-divider></v-divider>

            <v-card-actions class="pa-3 bg-grey-lighten-4">
                <v-spacer></v-spacer>
                <v-btn
                    variant="text"
                    class="font-weight-bold"
                    @click="jawabAlasan(null)"
                >
                    Batal
                </v-btn>
                <v-btn
                    color="primary"
                    variant="elevated"
                    class="font-weight-bold px-6"
                    :disabled="!bisaSimpan"
                    @click="simpan"
                >
                    Simpan Perubahan
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>
</template>

<style scoped>
.alasan-card :deep(*) {
    font-size: 11px !important;
}
.alasan-card :deep(.alasan-judul) {
    font-size: 13px !important;
    font-weight: 700;
}
.alasan-head {
    background-color: #fff3e0;
}
.alasan-pesan {
    white-space: pre-line;
}
</style>
