<script setup lang="ts">
import { ref, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { useAuthStore } from "@/stores/authStore";
import { useTabsStore } from "@/stores/tabsStore";
import BaseForm from "@/components/BaseForm.vue";
import { useForm } from "@/composables/useForm";
import { poNonBahanFormService } from "@/services/garmen/poNonBahanFormService";
import { IconFileInvoice, IconSearch, IconPrinter } from "@tabler/icons-vue";
import SupplierSearchModal from "@/components/lookups/SupplierSearchModal.vue";

// PO Pekerjaan: PO Non Bahan jenis PEKERJAAN (nomor POP...). Barang free text
// (belum ada master), tanpa permintaan pembelian, Tujuan Turun, dan BPB.
// Dipakai service yang sama dengan PO Non Bahan (menu 66).
const JENIS = "PEKERJAAN";
const MAX_URAIAN = 100; // sama dengan backend (pod_namaext)
const MAX_KET = 200; // sama dengan backend (pod_ket)
const MAX_SAT = 30; // sama dengan backend (pod_satuan_ext)

interface BarisPekerjaan {
  uraian: string;
  ket: string;
  vol: number | null;
  satuan: string;
  harga: number | null;
}

interface HeaderPekerjaan {
  po_nomor: string;
  po_tanggal: string;
  po_sup_kode: string;
  sup_nama: string;
  sup_alamat: string;
  sup_kota: string;
  po_ppn: number;
  po_disc_tipe: "N" | "P";
  po_disc_nilai: number;
  po_ket: string;
  pin_status: string;
  isTutupBuku: boolean;
}

interface FormPekerjaan {
  header: HeaderPekerjaan;
  items: BarisPekerjaan[];
}

interface SupplierPilihan {
  Kode: string;
  Nama: string;
  Alamat: string;
  Kota: string;
}

interface DetailApi {
  namaExt?: string;
  Nama?: string;
  ket?: string;
  jumlah?: number | string;
  satuanExt?: string;
  harga?: number | string;
}

const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();
const toast = useToast();
const tabsStore = useTabsStore();

const isEditMode = computed(() => !!route.params.nomor);
const todayLocal = new Date().toLocaleDateString("sv-SE");

const showSupModal = ref(false);
const showPrintDialog = ref(false);
const nomorToPrint = ref("");

// Pola sama dengan form PO Non Bahan: supplier dan harga ikut hak lihat user
const canSeeSup = computed(() => authStore.user?.flags.lihatSup === 1);
const canSeeBeli = computed(() => authStore.user?.flags.lihatBeli === 1);

const barisKosong = (): BarisPekerjaan => ({
  uraian: "",
  ket: "",
  vol: null,
  satuan: "",
  harga: null,
});

const headerAwal = (): HeaderPekerjaan => ({
  po_nomor: "",
  po_tanggal: todayLocal,
  po_sup_kode: "",
  sup_nama: "",
  sup_alamat: "",
  sup_kota: "",
  po_ppn: 0,
  po_disc_tipe: "N",
  po_disc_nilai: 0,
  po_ket: "",
  pin_status: "",
  isTutupBuku: false,
});

const defaultData: FormPekerjaan = {
  header: headerAwal(),
  items: [barisKosong()],
};

const bulat = (n: number, desimal: number) =>
  Math.round(n * 10 ** desimal) / 10 ** desimal;

const formatCurrency = (val: number) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);

const totalBaris = (b: BarisPekerjaan) =>
  bulat((Number(b.vol) || 0) * (Number(b.harga) || 0), 2);

const {
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  executeSave,
  executeCancel,
  executeClose,
} = useForm<FormPekerjaan>({
  menuId: "66",
  initialData: defaultData,
  onFormReset: () => {
    formData.value.header = headerAwal();
    formData.value.items = [barisKosong()];
    showSupModal.value = false;
    showPrintDialog.value = false;
    nomorToPrint.value = "";
  },
  fetchApi: async () => {
    const res = await poNonBahanFormService.getDetail(
      route.params.nomor as string,
    );
    const d = res.data.data;
    if (d.header.po_jenis !== JENIS) {
      throw new Error("Bukan PO Pekerjaan.");
    }
    const items: BarisPekerjaan[] = (d.detail as DetailApi[]).map((r) => ({
      uraian: r.namaExt || r.Nama || "",
      ket: r.ket || "",
      vol: Number(r.jumlah) || null,
      satuan: r.satuanExt || "",
      harga: r.harga === undefined ? null : Number(r.harga),
    }));
    return {
      header: {
        po_nomor: d.header.po_nomor,
        po_tanggal: d.header.po_tanggal,
        po_sup_kode: d.header.po_sup_kode || "",
        sup_nama: d.header.sup_nama || "",
        sup_alamat: d.header.sup_alamat || "",
        sup_kota: d.header.sup_kota || "",
        po_ppn: Number(d.header.po_ppn) || 0,
        po_disc_tipe: d.header.po_disc_tipe === "P" ? "P" : "N",
        po_disc_nilai: Number(d.header.po_disc_nilai) || 0,
        po_ket: d.header.po_ket || "",
        pin_status: d.header.pin_status || "",
        isTutupBuku: !!d.header.isTutupBuku,
      },
      items: items.length ? items : [barisKosong()],
    };
  },
  submitApi: async (data: FormPekerjaan) => {
    return await poNonBahanFormService.saveData({
      isEdit: isEditMode.value,
      po_nomor: data.header.po_nomor,
      po_jenis: JENIS,
      po_tanggal: data.header.po_tanggal,
      po_direksi: 1,
      po_ppn: Number(data.header.po_ppn) || 0,
      po_disc_tipe: data.header.po_disc_tipe === "P" ? "P" : "N",
      po_disc_nilai: Number(data.header.po_disc_nilai) || 0,
      po_ket: data.header.po_ket,
      po_sup_kode: data.header.po_sup_kode,
      detail: data.items.map((b) => ({
        Nama: b.uraian,
        ket: b.ket,
        jumlah: b.vol,
        satuan: b.satuan,
        harga: b.harga,
      })),
    });
  },
  onSuccess: (res: unknown) => {
    toast.success("PO berhasil disimpan!");
    const hasil = res as { data?: { data?: { po_nomor?: string } } };
    nomorToPrint.value =
      hasil.data?.data?.po_nomor || formData.value.header.po_nomor;
    showPrintDialog.value = true;
  },
});

// Ubah isi hanya bila periode belum diclose (atau sudah di-ACC lewat pengajuan ubah)
const terkunci = computed(() => formData.value.header.isTutupBuku);

const subtotal = computed(() =>
  formData.value.items.reduce((sum, b) => sum + totalBaris(b), 0),
);
const diskonNilai = computed(() => {
  const h = formData.value.header;
  const n = Number(h.po_disc_nilai) || 0;
  return h.po_disc_tipe === "P" ? Math.round(subtotal.value * n) / 100 : n;
});
const dasarPpn = computed(() => subtotal.value - diskonNilai.value);
const ppnNilai = computed(
  () => (dasarPpn.value * (Number(formData.value.header.po_ppn) || 0)) / 100,
);
const grandTotal = computed(() => dasarPpn.value + ppnNilai.value);

// Ganti tipe diskon: nilai dikosongkan supaya angka Rp tidak terbawa jadi persen
const setDiscTipe = (t: "N" | "P") => {
  if (terkunci.value || formData.value.header.po_disc_tipe === t) return;
  formData.value.header.po_disc_tipe = t;
  formData.value.header.po_disc_nilai = 0;
};

const tambahBaris = () => {
  if (terkunci.value) return;
  formData.value.items.push(barisKosong());
};

const hapusBaris = (idx: number) => {
  if (terkunci.value) return;
  formData.value.items.splice(idx, 1);
  if (!formData.value.items.length) formData.value.items.push(barisKosong());
};

// Enter di kolom Harga baris terakhir menambah baris baru
const onHargaEnter = (idx: number) => {
  if (idx === formData.value.items.length - 1) tambahBaris();
};

const setSupplier = (v: SupplierPilihan) => {
  formData.value.header.po_sup_kode = v.Kode;
  formData.value.header.sup_nama = v.Nama;
  formData.value.header.sup_alamat = v.Alamat;
  formData.value.header.sup_kota = v.Kota;
};

const onSupKeydown = (e: KeyboardEvent) => {
  if (e.key === "F1") {
    e.preventDefault();
    showSupModal.value = true;
  }
};

const onSupEnter = async () => {
  const kode = formData.value.header.po_sup_kode.trim();
  if (!kode) return;
  try {
    isLoading.value = true;
    const res = await poNonBahanFormService.getSupplierByKode(kode);
    const sup = res.data.data as SupplierPilihan | null;
    if (!sup) throw new Error("Supplier tidak ditemukan.");
    setSupplier(sup);
  } catch (e) {
    const pesan =
      (e as { response?: { data?: { message?: string } } }).response?.data
        ?.message || "Kode supplier tidak ditemukan.";
    toast.error(pesan);
    formData.value.header.po_sup_kode = "";
    formData.value.header.sup_nama = "";
    formData.value.header.sup_alamat = "";
    formData.value.header.sup_kota = "";
  } finally {
    isLoading.value = false;
  }
};

const barisTerisi = (b: BarisPekerjaan) =>
  b.uraian.trim() !== "" ||
  b.satuan.trim() !== "" ||
  !!Number(b.vol) ||
  !!Number(b.harga);

const validateSave = () => {
  const hdr = formData.value.header;
  if (hdr.isTutupBuku) {
    return toast.error(
      "Transaksi tsb sudah diclose.\nSilahkan minta approve PIN untuk bisa menyimpan perubahan data.",
    );
  }
  if (!hdr.po_sup_kode) {
    return toast.warning("Supplier harus di isi. Tidak bisa disimpan.");
  }
  const ppn = Number(hdr.po_ppn) || 0;
  if (ppn < 0 || ppn > 100) {
    return toast.warning("PPN harus antara 0 sampai 100.");
  }
  const discNilai = Number(hdr.po_disc_nilai) || 0;
  if (discNilai < 0) return toast.warning("Diskon tidak boleh negatif.");
  if (hdr.po_disc_tipe === "P" && discNilai > 100) {
    return toast.warning("Diskon persen harus antara 0 sampai 100.");
  }
  if (hdr.po_disc_tipe !== "P" && discNilai > subtotal.value) {
    return toast.warning("Diskon melebihi subtotal PO.");
  }

  const terisi = formData.value.items.filter(barisTerisi);
  if (!terisi.length) {
    return toast.warning("Isi minimal satu baris pekerjaan.");
  }
  for (let i = 0; i < terisi.length; i++) {
    const b = terisi[i];
    const no = i + 1;
    if (!b.uraian.trim())
      return toast.warning(`Baris ${no}: Uraian harus diisi.`);
    if (!(Number(b.vol) > 0)) {
      return toast.warning(`Baris ${no}: VOL harus lebih dari 0.`);
    }
    if (!b.satuan.trim()) return toast.warning(`Baris ${no}: SAT harus diisi.`);
    if (b.harga === null || String(b.harga) === "" || !(Number(b.harga) >= 0)) {
      return toast.warning(
        `Baris ${no}: HARGA harus diisi (isi 0 bila gratis).`,
      );
    }
  }

  formData.value.items = terisi;
  showSaveDialog.value = true;
};

const keBrowse = () => {
  const currentPath = route.path;
  showPrintDialog.value = false;
  router
    .push({ name: "PoNonBahanGarmenBrowse" })
    .catch(() => {})
    .then(() => {
      tabsStore.closeTab(currentPath);
    });
};

const onPrintConfirm = () => {
  window.open(
    `/garmen/barang/po-nonbahan/print/${encodeURIComponent(nomorToPrint.value)}`,
    "_blank",
  );
  keBrowse();
};
</script>

<template>
  <BaseForm
    :title="(isEditMode ? 'Ubah PO ' : 'PO ') + 'Pekerjaan'"
    menu-id="66"
    :icon="IconFileInvoice"
    :is-loading="isLoading"
    :is-saving="isSaving"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #left-column>
      <div class="header-section">
        <div class="fr">
          <label class="lbl">Nomor PO</label>
          <input
            :value="formData.header.po_nomor"
            class="inp ro text-primary font-weight-bold"
            placeholder="<-- Otomatis"
            readonly
          />
        </div>
        <div class="fr mt-1">
          <label class="lbl">Tanggal</label>
          <input
            v-model="formData.header.po_tanggal"
            type="date"
            class="idate"
            :readonly="terkunci"
          />
        </div>

        <div class="sep mt-2 mb-2" />

        <div class="fr">
          <label class="lbl">Permintaan Direksi</label>
          <label class="chk">
            <input type="checkbox" checked disabled />
            <span>Tanpa permintaan pembelian</span>
          </label>
        </div>

        <template v-if="canSeeSup">
          <div class="sep mt-2 mb-2" />
          <div class="fr">
            <label class="lbl">Supplier</label>
            <div class="cell-grp">
              <input
                v-model="formData.header.po_sup_kode"
                class="inp font-weight-bold text-primary"
                :class="{ ro: terkunci }"
                placeholder="F1 / kode + Enter"
                :readonly="terkunci"
                @keydown="onSupKeydown"
                @keydown.enter.prevent="onSupEnter"
              />
              <button
                type="button"
                class="ci-btn"
                :disabled="terkunci"
                title="Cari Supplier (F1)"
                @click="showSupModal = true"
              >
                <IconSearch :size="13" />
              </button>
            </div>
          </div>
          <div class="fr mt-1">
            <label class="lbl">Nama Supplier</label>
            <input :value="formData.header.sup_nama" class="inp ro" readonly />
          </div>
          <div class="fr mt-1">
            <label class="lbl">Alamat / Kota</label>
            <input
              :value="
                formData.header.sup_alamat
                  ? `${formData.header.sup_alamat}, ${formData.header.sup_kota}`
                  : ''
              "
              class="inp ro"
              readonly
            />
          </div>
        </template>

        <template v-if="canSeeBeli">
          <div class="fr mt-1">
            <label class="lbl">PPN %</label>
            <input
              v-model.number="formData.header.po_ppn"
              type="number"
              min="0"
              max="100"
              step="any"
              class="inp inp-sm"
              :class="{ ro: terkunci }"
              :readonly="terkunci"
              v-select-on-focus
            />
          </div>
        </template>

        <div class="sep mt-2 mb-2" />
        <div class="fr fr-top">
          <label class="lbl pt-1">Keterangan</label>
          <textarea
            v-model="formData.header.po_ket"
            class="ta"
            rows="3"
            placeholder="Notes PO..."
            :readonly="terkunci"
          />
        </div>
      </div>
    </template>

    <template #right-column>
      <div class="right-content-wrapper d-flex flex-column h-100 gap-2 pa-2">
        <div class="tbl-header blue">
          <span class="font-weight-bold">Rincian Pekerjaan</span>
          <button
            type="button"
            class="btn-add"
            :disabled="terkunci"
            @click="tambahBaris"
          >
            + Tambah Baris
          </button>
        </div>
        <div class="tbl-wrap flex-grow-1">
          <table class="gt">
            <thead>
              <tr>
                <th class="w-no text-center">NO</th>
                <th>URAIAN</th>
                <th class="w-ket">KETERANGAN</th>
                <th class="w-vol text-right">VOL</th>
                <th class="w-sat">SAT</th>
                <template v-if="canSeeBeli">
                  <th class="w-harga text-right">HARGA</th>
                  <th class="w-jumlah text-right">JUMLAH</th>
                </template>
                <th class="w-del"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in formData.items" :key="idx">
                <td class="text-center">{{ idx + 1 }}</td>
                <td class="p0">
                  <input
                    v-model="item.uraian"
                    class="ci"
                    :class="{ ro: terkunci }"
                    :readonly="terkunci"
                    :maxlength="MAX_URAIAN"
                    placeholder="Uraian pekerjaan"
                    :title="item.uraian"
                  />
                </td>
                <td class="p0">
                  <input
                    v-model="item.ket"
                    class="ci"
                    :class="{ ro: terkunci }"
                    :readonly="terkunci"
                    :maxlength="MAX_KET"
                    placeholder="mis. ex catylac/setara"
                    :title="item.ket"
                  />
                </td>
                <td class="p0">
                  <input
                    v-model.number="item.vol"
                    type="number"
                    min="0"
                    step="any"
                    class="ci text-right"
                    :class="{ ro: terkunci }"
                    :readonly="terkunci"
                    v-select-on-focus
                  />
                </td>
                <td class="p0">
                  <input
                    v-model="item.satuan"
                    class="ci"
                    :class="{ ro: terkunci }"
                    :readonly="terkunci"
                    :maxlength="MAX_SAT"
                    placeholder="m2"
                  />
                </td>
                <template v-if="canSeeBeli">
                  <td class="p0">
                    <input
                      v-model.number="item.harga"
                      type="number"
                      min="0"
                      step="any"
                      class="ci text-right"
                      :class="{ ro: terkunci }"
                      :readonly="terkunci"
                      v-select-on-focus
                      @keydown.enter.prevent="onHargaEnter(idx)"
                    />
                  </td>
                  <td class="text-right font-weight-bold text-error">
                    {{ formatCurrency(totalBaris(item)) }}
                  </td>
                </template>
                <td class="text-center p0">
                  <button
                    type="button"
                    class="btn-del"
                    title="Hapus baris"
                    :disabled="terkunci"
                    @click="hapusBaris(idx)"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="canSeeBeli" class="sum-box">
          <div>
            <span>Subtotal</span><b>{{ formatCurrency(subtotal) }}</b>
          </div>
          <div class="sum-disc">
            <div class="sum-disc-ctrl">
              <span>Diskon</span>
              <div class="seg">
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ on: formData.header.po_disc_tipe !== 'P' }"
                  :disabled="terkunci"
                  @click="setDiscTipe('N')"
                >
                  Rp
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ on: formData.header.po_disc_tipe === 'P' }"
                  :disabled="terkunci"
                  @click="setDiscTipe('P')"
                >
                  %
                </button>
              </div>
              <input
                v-model.number="formData.header.po_disc_nilai"
                type="number"
                min="0"
                :max="formData.header.po_disc_tipe === 'P' ? 100 : undefined"
                step="any"
                class="inp sum-disc-inp"
                :class="{ ro: terkunci }"
                :readonly="terkunci"
                v-select-on-focus
              />
            </div>
            <b class="sum-disc-val">{{
              diskonNilai > 0
                ? "-" + formatCurrency(diskonNilai)
                : formatCurrency(0)
            }}</b>
          </div>
          <div>
            <span>PPN {{ Number(formData.header.po_ppn) || 0 }}%</span
            ><b>{{ formatCurrency(ppnNilai) }}</b>
          </div>
          <div class="sum-grand">
            <span>GRAND TOTAL</span><b>{{ formatCurrency(grandTotal) }}</b>
          </div>
        </div>
      </div>
    </template>
  </BaseForm>

  <SupplierSearchModal
    v-model="showSupModal"
    :jenis="JENIS"
    @selected="setSupplier"
  />

  <v-dialog v-model="showPrintDialog" max-width="400px" persistent>
    <v-card rounded="lg">
      <v-card-title
        class="bg-primary text-white pa-3 text-subtitle-1 d-flex align-center"
      >
        <IconPrinter :size="18" class="mr-2" /> Konfirmasi Cetak
      </v-card-title>
      <v-card-text class="pa-4 text-body-2">
        PO Pekerjaan berhasil disimpan dengan nomor
        <span class="font-weight-bold text-primary">{{ nomorToPrint }}</span
        >.<br /><br />
        Apakah Anda ingin langsung mencetak dokumen PO ini?
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="keBrowse">Tidak</v-btn>
        <v-btn color="primary" variant="elevated" @click="onPrintConfirm"
          >Ya, Cetak PO</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.header-section {
  display: flex;
  flex-direction: column;
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e0e0e0;
}
.fr {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
  min-height: 26px;
}
.fr-top {
  align-items: flex-start;
}
.lbl {
  width: 110px;
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: #424242;
}
.inp,
.idate,
.ta {
  flex: 1;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 12px;
  outline: none;
  background: white;
  box-sizing: border-box;
}
.inp:focus,
.idate:focus,
.ta:focus {
  border-color: #1565c0;
}
.inp-sm {
  max-width: 90px;
  flex: none;
}
.ro {
  background: #eeeeee !important;
  color: #555555 !important;
}
.ta {
  resize: vertical;
}
.sep {
  height: 1px;
  background: #e0e0e0;
  width: 100%;
}
.chk {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #424242;
}
.cell-grp {
  display: flex;
  align-items: stretch;
  height: 28px;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  background: white;
  flex: 1;
  min-width: 0;
}
.cell-grp .inp {
  border: none;
  height: 100%;
  flex: 1;
  min-width: 0;
  padding: 0 6px;
}
.ci-btn {
  width: 28px;
  border: none;
  border-left: 1px solid #bdbdbd;
  background: #f5f5f5;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ci-btn:hover:not(:disabled) {
  background: #e3f2fd;
}
.ci-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.tbl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  font-size: 12px;
  border-radius: 4px 4px 0 0;
}
.tbl-header.blue {
  background: #1565c0;
  color: white;
}
.btn-add {
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 600;
  color: #1565c0;
  background: white;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}
.btn-add:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.tbl-wrap {
  border: 1px solid #bdbdbd;
  border-top: none;
  background: white;
  overflow: auto;
}
.gt {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11px;
  min-width: 900px;
}
.gt thead th {
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  padding: 6px 8px;
  font-weight: 700;
  color: #424242;
  position: sticky;
  top: 0;
  z-index: 1;
}
.gt tbody td {
  border: 1px solid #e0e0e0;
  height: 28px;
  padding: 0 8px;
}
.gt tbody td.p0 {
  padding: 0;
}
.w-no {
  width: 40px;
}
.w-ket {
  width: 200px;
}
.w-vol {
  width: 90px;
}
.w-sat {
  width: 70px;
}
.w-harga {
  width: 120px;
}
.w-jumlah {
  width: 130px;
}
.w-del {
  width: 36px;
}
.ci {
  width: 100%;
  height: 27px;
  border: none;
  background: transparent;
  padding: 0 8px;
  font-size: 11px;
  outline: none;
  box-sizing: border-box;
}
.ci:focus:not(.ro) {
  background: #fffde7;
}
.btn-del {
  width: 100%;
  height: 27px;
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  font-weight: bold;
}
.btn-del:hover:not(:disabled) {
  background: #ffebee;
}
.btn-del:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.sum-box {
  align-self: flex-end;
  min-width: 340px;
  background: #e8f5e9;
  border: 1px solid #a5d6a7;
  border-radius: 4px;
  padding: 6px 12px;
  font-size: 12px;
}
.sum-box > div {
  display: flex;
  justify-content: space-between;
  gap: 24px;
}
.sum-grand {
  border-top: 1px solid #a5d6a7;
  margin-top: 3px;
  padding-top: 3px;
  color: #b71c1c;
}
.sum-disc {
  align-items: center;
  margin: 2px 0;
}
.sum-disc-ctrl {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sum-disc-inp {
  flex: none;
  width: 110px;
  height: 24px;
  text-align: right;
  padding: 2px 8px;
}
.sum-disc-val {
  color: #e65100;
}
.seg {
  display: inline-flex;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  overflow: hidden;
  background: white;
}
.seg-btn {
  min-width: 30px;
  height: 22px;
  padding: 0 8px;
  border: none;
  background: white;
  color: #616161;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.seg-btn + .seg-btn {
  border-left: 1px solid #bdbdbd;
}
.seg-btn.on {
  background: #1565c0;
  color: white;
}
.seg-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
