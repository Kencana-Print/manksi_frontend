<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { useToast } from "vue-toastification";
import { IconCalendarStats } from "@tabler/icons-vue";
import { useBrowse } from "@/composables/useBrowse";
import BaseBrowse from "@/components/BaseBrowse.vue";
import ConfirmDeleteDialog from "@/components/dialogs/ConfirmDeleteDialog.vue";
import TanggalInput from "@/components/TanggalInput.vue";
import { formatTanggal } from "@/utils/dateFormat";
import {
  getBrowse,
  getOptions,
  createKapasitas,
  updateKapasitas,
  removeKapasitas,
  pesanError,
  type DivisiKapasitas,
  type KapasitasRow,
  type KapasitasOptions,
} from "@/services/master/kapasitasMingguanService";

const toast = useToast();
// 4 = Garmen (Corporate), 3 = Retail Kaosan
const divisi = ref<DivisiKapasitas>(4);

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const now = new Date();
const dtAwal = ref(isoDate(new Date(now.getFullYear(), now.getMonth(), 1)));
const dtAkhir = ref(
  isoDate(new Date(now.getFullYear(), now.getMonth() + 3, 0)),
);

const {
  items,
  isLoading,
  canInsert,
  canEdit,
  canDelete,
  canExport,
  selected,
  fetchData,
  exportToExcel,
} = useBrowse({
  menuId: "1331",
  immediate: true,
  fetchApi: () => getBrowse(dtAwal.value, dtAkhir.value, divisi.value),
});

watch([dtAwal, dtAkhir, divisi], () => {
  selected.value = [];
  fetchData();
});

const headers = [
  { title: "TGL AWAL", key: "TglAwal", width: "110px" },
  { title: "TGL AKHIR", key: "TglAkhir", width: "110px" },
  { title: "HARI KERJA", key: "Hari", width: "100px", align: "end" },
  { title: "JAM/HARI", key: "Jam", width: "90px", align: "end" },
  { title: "OPERATOR", key: "Operator", width: "100px", align: "end" },
  {
    title: "KAPASITAS (MENIT)",
    key: "KapasitasMenit",
    width: "140px",
    align: "end",
  },
  { title: "KOMITMEN KIRIM", key: "NomorKK", minWidth: "170px" },
  { title: "KETERANGAN", key: "Keterangan", minWidth: "200px" },
  { title: "DIUBAH OLEH", key: "UserModified", width: "110px" },
];

const angka = (v: number | string) => Number(v).toLocaleString("id-ID");

// ── Dialog Tambah / Ubah ──
const showDialog = ref(false);
const editId = ref<number | null>(null);
const isSaving = ref(false);
const form = ref({
  tglAwal: "",
  tglAkhir: "",
  hari: 6,
  jam: 6.5,
  operator: 0,
  keterangan: "",
  line: [] as string[],
});

const kapasitasMenit = computed(() =>
  Math.round(
    (Number(form.value.hari) || 0) *
      (Number(form.value.jam) || 0) *
      (Number(form.value.operator) || 0) *
      60,
  ),
);

// Tgl akhir otomatis 6 hari kerja (mis. Senin s.d. Sabtu), tetap bisa diubah
const onTglAwal = () => {
  if (!form.value.tglAwal) return;
  const d = new Date(`${form.value.tglAwal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 5);
  form.value.tglAkhir = d.toISOString().slice(0, 10);
};

const options = ref<KapasitasOptions>({
  line: [],
  periode: [],
  lineDefault: [],
});

const periodeItems = computed(() =>
  options.value.periode.map((p) => ({
    value: p.Nomor,
    title: `${p.Nomor} (${formatTanggal(p.TglAwal)} - ${formatTanggal(p.TglAkhir)})`,
  })),
);
const lineItems = computed(() =>
  options.value.line.map((l) => ({
    value: l.Bagian,
    title: `${l.Bagian} (${l.Operator})`,
  })),
);
const periodeDipilih = computed({
  get: () =>
    options.value.periode.find((p) => p.TglAwal === form.value.tglAwal)
      ?.Nomor ?? null,
  set: (nomor: string | null) => {
    const p = options.value.periode.find((x) => x.Nomor === nomor);
    if (!p) return;
    form.value.tglAwal = p.TglAwal;
    form.value.tglAkhir = p.TglAkhir;
  },
});
const onLine = (dipilih: string[]) => {
  form.value.operator = options.value.line
    .filter((l) => dipilih.includes(l.Bagian))
    .reduce((s, l) => s + Number(l.Operator), 0);
};
const muatOptions = async () => {
  try {
    options.value = await getOptions(divisi.value);
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat data line dan periode."));
  }
};

const handleAdd = async () => {
  editId.value = null;
  form.value = {
    tglAwal: "",
    tglAkhir: "",
    hari: 6,
    jam: 6.5,
    operator: 0,
    line: [],
    keterangan: "",
  };
  showDialog.value = true;
  await muatOptions();
  form.value.line = options.value.line
    .map((l) => l.Bagian)
    .filter((b) => options.value.lineDefault.includes(b));
  onLine(form.value.line);
};

const handleEdit = (item: KapasitasRow) => {
  editId.value = item.Id;
  form.value = {
    tglAwal: item.TglAwal,
    tglAkhir: item.TglAkhir,
    hari: Number(item.Hari),
    jam: Number(item.Jam),
    operator: Number(item.Operator),
    line: item.Line ? item.Line.split(",") : [],
    keterangan: item.Keterangan ?? "",
  };
  showDialog.value = true;
  muatOptions();
};

const handleSave = async () => {
  isSaving.value = true;
  try {
    if (editId.value === null) await createKapasitas(form.value, divisi.value);
    else await updateKapasitas(editId.value, form.value, divisi.value);
    toast.success("Kapasitas berhasil disimpan.");
    showDialog.value = false;
    fetchData();
  } catch (e) {
    toast.error(pesanError(e, "Gagal menyimpan data."));
  } finally {
    isSaving.value = false;
  }
};

// ── Hapus ──
const showDelete = ref(false);
const itemToDelete = ref<KapasitasRow | null>(null);
const isDeleting = ref(false);

const confirmDelete = (item: KapasitasRow) => {
  itemToDelete.value = item;
  showDelete.value = true;
};

const executeDelete = async () => {
  if (!itemToDelete.value) return;
  isDeleting.value = true;
  try {
    await removeKapasitas(itemToDelete.value.Id, divisi.value);
    toast.success("Data berhasil dihapus.");
    showDelete.value = false;
    fetchData();
  } catch (e) {
    toast.error(pesanError(e, "Gagal menghapus data."));
  } finally {
    isDeleting.value = false;
  }
};
</script>

<template>
  <BaseBrowse
    title="Master Kapasitas Mingguan"
    menu-id="1331"
    :icon="IconCalendarStats"
    :headers="headers"
    :items="items ?? []"
    :is-loading="isLoading"
    v-model:selected="selected"
    :can-insert="canInsert"
    :can-edit="canEdit"
    :can-delete="canDelete"
    :can-export="canExport"
    item-value="Id"
    @refresh="fetchData"
    @add="handleAdd"
    @edit="handleEdit"
    @delete="confirmDelete"
    @export="
      exportToExcel(`Kapasitas_Mingguan_${divisi === 4 ? 'Garmen' : 'Kaosan'}`)
    "
  >
    <template #filter-left>
      <v-radio-group
        v-model="divisi"
        inline
        density="compact"
        hide-details
        class="radio-filter"
      >
        <v-radio label="GARMEN" :value="4" color="primary" />
        <v-radio label="KAOSAN" :value="3" color="primary" />
      </v-radio-group>
      <v-divider vertical class="mx-3 my-2"></v-divider>
      <TanggalInput
        v-model="dtAwal"
        class="f-date"
        ikon
        placeholder="Pilih tanggal"
      />
      <span class="mx-2 text-caption">s.d.</span>
      <TanggalInput
        v-model="dtAkhir"
        class="f-date"
        ikon
        placeholder="Pilih tanggal"
      />
    </template>
    <template #item.NomorKK="{ item }">
      <template
        v-for="n in (item.NomorKK || '').split(',').filter(Boolean)"
        :key="n"
      >
        <router-link
          v-if="divisi === 4"
          :to="{ name: 'PenjadwalanPpicEdit', params: { nomor: n } }"
          class="mr-2"
          >{{ n }}</router-link
        >
        <!-- Header Kaosan tidak bisa dibuka di form Komitmen Kirim biasa -->
        <span v-else class="mr-2">{{ n }}</span>
      </template>
    </template>

    <template #item.TglAwal="{ item }">{{
      formatTanggal(item.TglAwal)
    }}</template>
    <template #item.TglAkhir="{ item }">{{
      formatTanggal(item.TglAkhir)
    }}</template>
    <template #item.Hari="{ item }">{{ angka(item.Hari) }}</template>
    <template #item.Jam="{ item }">{{ angka(item.Jam) }}</template>
    <template #item.KapasitasMenit="{ item }">{{
      angka(item.KapasitasMenit)
    }}</template>
  </BaseBrowse>

  <v-dialog v-model="showDialog" persistent max-width="440px">
    <v-card class="rounded-lg dialog-compact">
      <v-card-title
        class="pa-3 bg-primary text-white"
        style="font-size: 13px; font-weight: 700"
      >
        {{ editId === null ? "Tambah" : "Ubah" }} Kapasitas Mingguan ·
        {{ divisi === 4 ? "Garmen" : "Kaosan" }}
      </v-card-title>
      <v-card-text class="pa-4">
        <v-row class="ga-y-2" dense>
          <v-col cols="6">
            <v-text-field
              v-model="form.tglAwal"
              type="date"
              label="Tgl Awal"
              density="compact"
              variant="outlined"
              hide-details
              @change="onTglAwal"
            />
          </v-col>
          <v-col cols="6">
            <v-text-field
              v-model="form.tglAkhir"
              type="date"
              label="Tgl Akhir"
              density="compact"
              variant="outlined"
              hide-details
            />
          </v-col>
          <v-col cols="12">
            <v-select
              v-model="periodeDipilih"
              :items="periodeItems"
              label="Periode Komitmen Kirim"
              density="compact"
              variant="outlined"
              hide-details
            />
          </v-col>
          <v-col cols="12">
            <v-select
              v-model="form.line"
              :items="lineItems"
              label="Line (data HRD)"
              multiple
              chips
              density="compact"
              variant="outlined"
              hide-details
              @update:model-value="onLine"
            />
          </v-col>
          <v-col cols="4">
            <v-text-field
              v-model.number="form.hari"
              type="number"
              step="0.5"
              label="Hari Kerja"
              density="compact"
              variant="outlined"
              hide-details
            />
          </v-col>
          <v-col cols="4">
            <v-text-field
              v-model.number="form.jam"
              type="number"
              step="0.5"
              label="Jam/Hari"
              density="compact"
              variant="outlined"
              hide-details
            />
          </v-col>
          <v-col cols="4">
            <v-text-field
              v-model.number="form.operator"
              type="number"
              label="Operator"
              density="compact"
              variant="outlined"
              hide-details
            />
          </v-col>
          <v-col cols="12">
            <v-text-field
              v-model="form.keterangan"
              label="Keterangan"
              maxlength="100"
              density="compact"
              variant="outlined"
              hide-details
            />
          </v-col>
        </v-row>
        <div class="kapasitas-info mt-3">
          Kapasitas: <b>{{ angka(kapasitasMenit) }}</b> menit ({{
            angka(kapasitasMenit / 60)
          }}
          jam)
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn
          variant="text"
          size="small"
          :disabled="isSaving"
          @click="showDialog = false"
          >Batal</v-btn
        >
        <v-spacer />
        <v-btn
          variant="flat"
          size="small"
          color="primary"
          :loading="isSaving"
          @click="handleSave"
          >Simpan</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>

  <ConfirmDeleteDialog
    v-model="showDelete"
    :item-name="
      itemToDelete ? `periode ${formatTanggal(itemToDelete.TglAwal)}` : ''
    "
    :is-loading="isDeleting"
    @confirm="executeDelete"
  />
</template>

<style scoped>
.f-date {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 4px;
  font-size: 11px;
  background: white;
}

.radio-filter :deep(.v-selection-control) {
  margin-right: 16px;
}
.radio-filter :deep(.v-label) {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}

.dialog-compact :deep(.v-field),
.dialog-compact :deep(.v-label),
.dialog-compact :deep(.v-field__input),
.dialog-compact .kapasitas-info,
.dialog-compact .v-btn {
  font-size: 12px !important;
}

.dialog-compact :deep(.v-chip) {
  font-size: 11px !important;
  height: 20px;
}
</style>
