<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconEye } from "@tabler/icons-vue";
import {
  voucherPembayaranFormService,
  type NotaOption,
  type NotaItemResult,
  type NotaItemNilai,
} from "@/services/piutang/voucherPembayaranFormService";

const props = defineProps<{
  modelValue: boolean;
  type: string;
  supKode: string;
  usedNomor: string[];
  statusPpn?: boolean; // status PPN voucher; daftar nota BPJ disaring sesuai ini
}>();
const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "selected", value: NotaOption[]): void;
}>();

const toast = useToast();

const TIPE_CONFIG: Record<string, { title: string; color: string }> = {
  RTG: { title: "Retur Barang", color: "#e65100" },
  BPB: { title: "BPB Bahan", color: "#1565c0" },
  BPJ: { title: "BPB Jasa", color: "#2e7d32" },
  POE: { title: "PO External", color: "#6a1b9a" },
  POJ: { title: "PO Jasa MMT", color: "#00838f" },
  PJG: { title: "Potongan Jasa", color: "#4e342e" },
  MMT: { title: "BPB MMT", color: "#00695c" },
  BPE: { title: "BPB PO External MMT", color: "#0277bd" },
  BPG: { title: "BPB Non Bahan", color: "#6a1b9a" },
  POL: { title: "Rekap Belanja", color: "#ef6c00" },
  POB: { title: "PO Bahan, Greige, Celup", color: "#ad1457" },
  PON: { title: "PO Non Bahan", color: "#00838f" },
  RES: { title: "Resi Surat Jalan", color: "#546e7a" },
};
const TIPE_DENGAN_DETAIL = ["BPB", "MMT", "BPG"];
const TIPE_SPK = ["POE", "BPE", "POJ"];

const config = computed(
  () => TIPE_CONFIG[props.type] ?? { title: "Cari Nota", color: "#1565c0" },
);
const punyaDetail = computed(() => TIPE_DENGAN_DETAIL.includes(props.type));
const tipeSpk = computed(() => TIPE_SPK.includes(props.type));
const tampilCab = computed(() => props.type === "BPJ");
const tampilDivisi = computed(() => props.type === "BPB");
const tampilNamaSpk = computed(() => ["POE", "POJ"].includes(props.type));
// PO/BPB MMT: tampilkan sisa yang masih bisa divoucherkan
const tampilSisa = computed(() => TIPE_SPK.includes(props.type));
const rupiah = (v: any) => Number(v || 0).toLocaleString("id-ID");
// checkbox, nomor, tanggal, keterangan/SPK, supplier + kolom opsional
const jumlahKolom = computed(
  () =>
    5 +
    (punyaDetail.value ? 1 : 0) +
    (props.type === "BPG" ? 1 : 0) +
    (tampilNamaSpk.value ? 1 : 0) +
    (tampilSisa.value ? 1 : 0) +
    (tampilCab.value ? 1 : 0) +
    (tampilDivisi.value ? 1 : 0),
);

const search = ref("");
const options = ref<NotaOption[]>([]);
const isLoading = ref(false);
const selected = ref<NotaOption[]>([]);

const expandedNomor = ref("");
const detailCache = ref<Record<string, NotaItemResult>>({});
const detailLoading = ref<Record<string, boolean>>({});
const detailError = ref<Record<string, string>>({});

const terpakai = computed(() => new Set(props.usedNomor));
const isUsed = (n: NotaOption) => terpakai.value.has(n.Nomor);
const isSelected = (n: NotaOption) =>
  selected.value.some((s) => s.Nomor === n.Nomor);

const filterDivisi = ref("");
const daftar = computed(() =>
  filterDivisi.value
    ? options.value.filter((n) => n.Divisi === filterDivisi.value)
    : options.value,
);
const selectable = computed(() => daftar.value.filter((n) => !isUsed(n)));
const allSelected = computed(
  () =>
    selectable.value.length > 0 && selectable.value.every((n) => isSelected(n)),
);

const toggleNota = (n: NotaOption) => {
  if (isUsed(n)) return;
  if (isSelected(n)) {
    selected.value = selected.value.filter((s) => s.Nomor !== n.Nomor);
  } else {
    selected.value.push(n);
  }
};

const toggleAll = () => {
  if (allSelected.value) {
    const ids = new Set(selectable.value.map((n) => n.Nomor));
    selected.value = selected.value.filter((s) => !ids.has(s.Nomor));
  } else {
    for (const n of selectable.value) {
      if (!isSelected(n)) selected.value.push(n);
    }
  }
};

const muatDaftar = async () => {
  isLoading.value = true;
  try {
    const res = await voucherPembayaranFormService.searchNota(
      props.type,
      props.supKode,
      search.value,
      props.type === "BPJ" ? props.statusPpn : undefined,
    );
    options.value = res.data.data || [];
  } catch {
    toast.error("Gagal memuat daftar nota.");
  } finally {
    isLoading.value = false;
  }
};

const toggleDetail = async (nomor: string) => {
  if (expandedNomor.value === nomor) {
    expandedNomor.value = "";
    return;
  }
  expandedNomor.value = nomor;
  if (detailCache.value[nomor] || detailLoading.value[nomor]) return;
  detailLoading.value[nomor] = true;
  detailError.value[nomor] = "";
  try {
    const res = await voucherPembayaranFormService.getNotaItems(
      props.type,
      nomor,
    );
    detailCache.value[nomor] = res.data.data;
  } catch {
    detailError.value[nomor] = "Gagal memuat detail nota.";
  } finally {
    detailLoading.value[nomor] = false;
  }
};

const fmtCell = (v: NotaItemNilai | undefined): string => {
  if (v === null || v === undefined || v === "") return "-";
  if (typeof v === "number") {
    return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
  }
  return v;
};

const tutup = () => emit("update:modelValue", false);

const konfirmasi = () => {
  if (!selected.value.length) {
    toast.warning("Pilih minimal satu nota.");
    return;
  }
  emit("selected", [...selected.value]);
  tutup();
};

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    search.value = "";
    options.value = [];
    selected.value = [];
    expandedNomor.value = "";
    detailCache.value = {};
    detailLoading.value = {};
    detailError.value = {};
    muatDaftar();
  },
);
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="800px"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="rounded-lg">
      <v-card-title
        class="pa-3 text-subtitle-1 text-white"
        :style="{ background: config.color }"
      >
        {{ config.title }}
      </v-card-title>

      <v-card-text class="pa-3">
        <div class="nm-search">
          <input
            v-model="search"
            class="nm-input"
            placeholder="Cari nomor atau supplier..."
            @keydown.enter="muatDaftar"
          />
          <select v-if="tampilDivisi" v-model="filterDivisi" class="nm-input" style="max-width: 130px">
            <option value="">Semua divisi</option>
            <option value="GARMEN">GARMEN</option>
            <option value="MMT">MMT</option>
          </select>
          <v-btn
            size="small"
            :style="{ background: config.color, color: 'white' }"
            :loading="isLoading"
            @click="muatDaftar"
            >Cari</v-btn
          >
        </div>

        <div class="nm-wrap">
          <div v-if="isLoading" class="nm-state">Memuat...</div>
          <table v-else class="nm-table">
            <thead>
              <tr>
                <th style="width: 32px" class="text-center">
                  <input
                    type="checkbox"
                    :checked="allSelected"
                    :disabled="!selectable.length"
                    @change="toggleAll"
                  />
                </th>
                <th v-if="punyaDetail" style="width: 32px"></th>
                <th style="width: 150px">Nomor</th>
                <th style="width: 100px">Tanggal</th>
                <th v-if="tampilCab" style="width: 60px">Cab</th>
                <th v-if="tampilDivisi" style="width: 80px">Divisi</th>
                <th v-if="type === 'BPG'" style="width: 90px">Jenis</th>
                <th v-if="!tipeSpk">Keterangan</th>
                <th v-if="tipeSpk">SPK</th>
                <th v-if="tampilNamaSpk">Nama SPK</th>
                <th>{{ type === "RES" ? "Ekspedisi" : "Supplier" }}</th>
                <th v-if="tampilSisa" style="width: 110px; text-align: right">
                  Sisa
                </th>
              </tr>
            </thead>
            <tbody>
              <template v-for="n in daftar" :key="n.Nomor">
                <tr
                  class="nm-row"
                  :class="{
                    'nm-row--selected': isSelected(n),
                    'nm-row--used': isUsed(n),
                  }"
                  @click="toggleNota(n)"
                >
                  <td class="text-center">
                    <input
                      type="checkbox"
                      :checked="isSelected(n)"
                      :disabled="isUsed(n)"
                      @click.stop
                      @change="toggleNota(n)"
                    />
                  </td>
                  <td v-if="punyaDetail" class="text-center">
                    <button
                      type="button"
                      class="nm-eye"
                      :class="{ active: expandedNomor === n.Nomor }"
                      title="Lihat isi nota ini"
                      @click.stop="toggleDetail(n.Nomor)"
                    >
                      <IconEye :size="14" />
                    </button>
                  </td>
                  <td>{{ n.Nomor }}</td>
                  <td>{{ n.Tanggal }}</td>
                  <td v-if="tampilCab">{{ n.Cab }}</td>
                  <td v-if="tampilDivisi">{{ n.Divisi }}</td>
                  <td v-if="type === 'BPG'">{{ n.Jenis }}</td>
                  <td v-if="!tipeSpk">{{ n.Keterangan }}</td>
                  <td v-if="tipeSpk">{{ n.Spk }}</td>
                  <td v-if="tampilNamaSpk">{{ n.NamaSpk }}</td>
                  <td>{{ n.Supplier }}</td>
                  <td v-if="tampilSisa" style="text-align: right">
                    {{ rupiah(n.Sisa) }}
                  </td>
                </tr>

                <tr v-if="expandedNomor === n.Nomor" class="nm-detail-row">
                  <td :colspan="jumlahKolom" class="nm-detail-cell">
                    <div v-if="detailLoading[n.Nomor]" class="nm-detail-state">
                      Memuat isi nota...
                    </div>
                    <div
                      v-else-if="detailError[n.Nomor]"
                      class="nm-detail-state nm-error"
                    >
                      {{ detailError[n.Nomor] }}
                    </div>
                    <div
                      v-else-if="
                        (detailCache[n.Nomor]?.baris.length ?? 0) === 0
                      "
                      class="nm-detail-state"
                    >
                      Tidak ada isi pada nota ini.
                    </div>
                    <table v-else class="nm-detail-table">
                      <thead>
                        <tr>
                          <th
                            v-for="k in detailCache[n.Nomor].kolom"
                            :key="k.key"
                            :class="{ 'text-right': k.rata === 'kanan' }"
                          >
                            {{ k.label }}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="(d, i) in detailCache[n.Nomor].baris"
                          :key="i"
                        >
                          <td
                            v-for="k in detailCache[n.Nomor].kolom"
                            :key="k.key"
                            :class="{ 'text-right': k.rata === 'kanan' }"
                          >
                            {{ fmtCell(d[k.key]) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
              </template>
              <tr v-if="!daftar.length">
                <td :colspan="jumlahKolom" class="text-center text-grey py-3">
                  Tidak ada data
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </v-card-text>

      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <span class="text-caption text-grey-darken-1">
          {{ selected.length }} nota dipilih
        </span>
        <v-spacer />
        <v-btn variant="text" color="grey-darken-1" @click="tutup">Batal</v-btn>
        <v-btn
          variant="flat"
          :style="{ background: config.color, color: 'white' }"
          :disabled="!selected.length"
          @click="konfirmasi"
        >
          Pilih ({{ selected.length }})
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.nm-search {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.nm-input {
  flex: 1;
  height: 30px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 8px;
  font-size: 11px;
  outline: none;
}
.nm-input:focus {
  border-color: #1565c0;
}
.nm-wrap {
  max-height: 380px;
  overflow-y: auto;
}
.nm-state {
  text-align: center;
  padding: 16px;
  color: #9e9e9e;
  font-size: 11px;
}
.nm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.nm-table th {
  background: #f5f5f5;
  padding: 6px 8px;
  text-align: left;
  border-bottom: 2px solid #e0e0e0;
  font-size: 11px;
  font-weight: 700;
  position: sticky;
  top: 0;
  z-index: 1;
}
.nm-table td {
  padding: 5px 8px;
  border-bottom: 1px solid #f0f0f0;
}
.nm-row {
  cursor: pointer;
}
.nm-row:hover td,
.nm-row--selected td {
  background: #e3f2fd;
}
.nm-row--used {
  cursor: not-allowed;
  opacity: 0.45;
}
.nm-row--used:hover td {
  background: transparent;
}
.nm-table input[type="checkbox"] {
  accent-color: #1565c0;
  cursor: pointer;
}
.nm-eye {
  background: transparent;
  border: none;
  color: #757575;
  cursor: pointer;
  padding: 2px;
  border-radius: 3px;
  display: inline-flex;
  align-items: center;
}
.nm-eye:hover,
.nm-eye.active {
  background: #bbdefb;
  color: #1565c0;
}
.nm-detail-row:hover td {
  background: #f5faff;
}
.nm-detail-cell {
  padding: 6px 10px 10px 40px !important;
  background: #f5faff;
}
.nm-detail-state {
  font-size: 11px;
  color: #757575;
  padding: 6px 0;
}
.nm-error {
  color: #c62828;
}
.nm-detail-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
}
.nm-detail-table th {
  position: static;
  background: #eeeeee;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 8px;
  border: 1px solid #e0e0e0;
}
.nm-detail-table td {
  font-size: 11px;
  padding: 3px 8px;
  border: 1px solid #e0e0e0;
}
</style>
