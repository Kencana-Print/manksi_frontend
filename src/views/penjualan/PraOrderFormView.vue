<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRouter } from "vue-router";
import { useForm } from "@/composables/useForm";
import {
  praOrderService,
  WORKSHOP_DEFAULT,
  DIVISI_BER_WORKSHOP,
} from "@/services/penjualan/praOrderService";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import PraOrderTabRencana from "./components/PraOrderTabRencana.vue";
import PraOrderTabUkuran from "./components/PraOrderTabUkuran.vue";
import PraOrderTabKatalog from "./components/PraOrderTabKatalog.vue";
import { IconNotebook, IconRuler2, IconPhoto } from "@tabler/icons-vue";
import { formatTanggal, formatTanggalJam } from "@/utils/dateFormat";

type PraOrderForm = typeof initialData;
type RouteParams = { nomor?: string };

const toast = useToast();
const router = useRouter();
const pendingFile = ref<File | null>(null);
const showPrintDialog = ref(false);
const savedNomor = ref("");
// kode jenis order tersimpan saat load; kosong = Pra Order lama yang belum diisi
const joKodeLama = ref("");
// workshop tersimpan saat load; kosong = Pra Order Garmen lama yang belum diisi
const workshopLama = ref("");

const formatDateLocal = (value?: string | Date) => {
  if (!value) return "";
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const initialData = {
  Nomor: "",
  Tanggal: formatDateLocal(new Date()),
  Divisi: "1",
  CustKode: "",
  CustNama: "",
  SalesKode: "",
  SalesNama: "",
  NamaPekerjaan: "",
  Finishing: "",
  Spesifikasi: "",
  Sampel: "N",
  TglKirim: formatDateLocal(new Date()),
  CatatanDeadline: "",
  Keterangan: "",
  UkuranBebas: "",
  QtyRencana: 0,
  Panjang: 0,
  Lebar: 0,
  JmlDesain: null as number | null,
  BrgKode: null as string | null,
  BahanStatus: "",
  BahanSpandukNama: "",
  JoKode: "",
  JenisOrder: "",
  Workshop: "P02", // Divisi awal = Spanduk; bawaan per divisi diatur di PraOrderTabRencana
  StatusBahan: "BELUM DICEK",
  StatusPpic: "PENDING",
  CatatanPpic: "",
  SyaratKetentuan: "",
  NomorMH: "",
  Status: "OPEN",
  StatusEdit: "",
  isTutupBuku: false,
  Created: "",
  User: "",
  Bahan: [] as {
    ProbId?: number;
    Kode: string;
    Nama: string;
    StatusReady?: string;
  }[],
  Ukuran: [] as { Kode: string; Ukuran: string; Qty: number }[],
  Gambar: [] as { Id?: number; Path: string; Keterangan: string }[],
};

const ukuranMasterList = ref<{ kode: string; ukuran: string }[]>([]);

const mergeUkuranRow = (masterRow: any, existingRow: any | undefined) => ({
  Kode: String(masterRow.kode),
  Ukuran: masterRow.ukuran,
  Qty: existingRow ? Number(existingRow.Qty) || 0 : 0,
});

const {
  isEditMode,
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData,
  fetchData,
  executeSave,
  executeCancel,
  executeClose,
  params,
} = useForm<PraOrderForm, RouteParams>({
  menuId: "175",
  initialData,
  fetchApi: async (): Promise<PraOrderForm> => {
    const res = await praOrderService.getById(params.nomor!);
    const d: any = res.data.data;
    joKodeLama.value = d.pro_jo_kode || "";
    workshopLama.value = d.pro_workshop || "";
    return {
      Nomor: d.pro_nomor,
      Tanggal: formatDateLocal(d.pro_tanggal),
      Divisi: String(d.pro_divisi),
      CustKode: d.pro_cus_kode,
      CustNama: d.pro_cus_nama,
      SalesKode: d.pro_sal_kode,
      SalesNama: d.SalesNama,
      NamaPekerjaan: d.pro_nama_pekerjaan,
      Finishing: d.pro_finishing,
      Spesifikasi: d.pro_spesifikasi,
      Sampel: d.pro_sampel,
      TglKirim: formatDateLocal(d.pro_tgl_kirim),
      CatatanDeadline: d.pro_catatan_deadline,
      Keterangan: d.pro_keterangan,
      UkuranBebas: d.pro_ukuran_bebas || "",
      QtyRencana: Number(d.pro_qty_rencana) || 0,
      Panjang: Number(d.pro_panjang) || 0,
      Lebar: Number(d.pro_lebar) || 0,
      JmlDesain: d.pro_jml_desain == null ? null : Number(d.pro_jml_desain),
      BrgKode: d.pro_brg_kode ? String(d.pro_brg_kode) : null,
      BahanStatus: d.pro_bahan_status || "",
      BahanSpandukNama: d.BahanSpandukNama || "",
      JoKode: d.pro_jo_kode || "",
      JenisOrder: d.JenisOrderNama || "",
      Workshop: d.pro_workshop || WORKSHOP_DEFAULT[String(d.pro_divisi)] || "",
      StatusBahan: d.pro_status_bahan,
      StatusPpic: d.pro_status_ppic,
      CatatanPpic: d.pro_catatan_ppic,
      SyaratKetentuan: d.pro_syarat_ketentuan || "",
      NomorMH: d.pro_mh_nomor,
      Status: d.pro_status,
      StatusEdit: d.StatusEdit,
      isTutupBuku: d.isTutupBuku,
      Created: d.date_create ? formatTanggalJam(d.date_create) : "",
      User: d.user_create || "",
      Bahan: (d.bahan || []).map((b: any) => ({
        ProbId: b.prob_id,
        Kode: b.prob_bahan_kode,
        Nama: b.NamaBahan,
        StatusReady: b.prob_status_ready,
      })),
      Ukuran: (d.ukuran || []).map((u: any) => ({
        Kode: u.prou_ukuran,
        Ukuran: u.NamaUkuran,
        Qty: Number(u.prou_qty) || 0,
      })),
      Gambar: (d.gambar || []).map((g: any) => ({
        Id: g.prog_id,
        Path: g.prog_file_path,
        Keterangan: g.prog_keterangan,
      })),
    };
  },
  submitApi: async (dataToSave: PraOrderForm): Promise<unknown> => {
    return await praOrderService.save(
      {
        nomor: dataToSave.Nomor,
        tanggal: dataToSave.Tanggal,
        cusKode: dataToSave.CustKode,
        cusNama: dataToSave.CustNama,
        salKode: dataToSave.SalesKode,
        namaPekerjaan: dataToSave.NamaPekerjaan,
        divisi: dataToSave.Divisi,
        finishing: dataToSave.Finishing,
        spesifikasi: dataToSave.Spesifikasi,
        sampel: dataToSave.Sampel,
        tglKirim: dataToSave.TglKirim,
        catatanDeadline: dataToSave.CatatanDeadline,
        keterangan: dataToSave.Keterangan,
        ukuranBebas: dataToSave.UkuranBebas,
        qtyRencana: dataToSave.QtyRencana,
        panjang: dataToSave.Panjang,
        lebar: dataToSave.Lebar,
        jmlDesain: dataToSave.JmlDesain,
        brgKode: dataToSave.BrgKode,
        joKode: dataToSave.JoKode,
        workshop: dataToSave.Workshop,
        bahan: dataToSave.Bahan.map((b) => ({ kode: b.Kode })),
        ukuran: dataToSave.Ukuran.map((u) => ({ kode: u.Kode, qty: u.Qty })),
        StatusEdit: dataToSave.StatusEdit,
      },
      isEditMode.value,
    );
  },
  onSuccess: async (response: any) => {
    const nomor = response.data?.nomor || formData.value.Nomor;
    if (pendingFile.value && nomor) {
      try {
        const fd = new FormData();
        fd.append("files", pendingFile.value);
        await praOrderService.uploadGambar(nomor, fd);
        toast.success("Data dan gambar berhasil disimpan!");
      } catch {
        toast.error("Data tersimpan, tapi gagal mengunggah gambar.");
      }
    } else {
      toast.success("Data berhasil disimpan!");
    }
    // ⬅ DIUBAH: jangan langsung navigasi ke browse — tampilkan dialog
    // konfirmasi cetak dulu, sama pola BpbJasaFormView
    savedNomor.value = nomor;
    showPrintDialog.value = true;
  },
});

const doCetak = () => {
  const url = router.resolve({
    name: "PraOrderPrint",
    params: { nomor: savedNomor.value },
  }).href;
  window.open(url, "_blank");
  showPrintDialog.value = false;
  router.push("/penjualan/pra-order");
};

const skipPrint = () => {
  showPrintDialog.value = false;
  router.push("/penjualan/pra-order");
};

onMounted(async () => {
  try {
    const res = await praOrderService.getInitGrids();
    ukuranMasterList.value = res.data.data.ukuran || [];
  } catch {
    console.error("Gagal load master ukuran");
  }

  if (!isEditMode.value) {
    formData.value.Ukuran = ukuranMasterList.value.map((m) =>
      mergeUkuranRow(m, undefined),
    );
    return;
  }

  await fetchData();
  await nextTick();
  const existingUkuran = formData.value.Ukuran || [];
  formData.value.Ukuran = ukuranMasterList.value.map((m) =>
    mergeUkuranRow(
      m,
      existingUkuran.find((e: any) => String(e.Kode) === String(m.kode)),
    ),
  );
});

const currentTab = ref(0);
const tabs = computed(() => [
  { text: "1. Rencana Order", icon: IconNotebook },
  {
    text:
      String(formData.value.Divisi) === "1"
        ? "2. Keterangan"
        : "2. Ukuran & Keterangan",
    icon: IconRuler2,
  },
  { text: "3. Katalog Referensi", icon: IconPhoto },
]);

const handleFileSelected = (file: File | null) => {
  pendingFile.value = file;
};

const onValidateSave = () => {
  if (!(Number(formData.value.QtyRencana) > 0)) {
    toast.warning("Rencana Order wajib diisi.");
    currentTab.value = 0;
    return;
  }
  if (
    String(formData.value.Divisi) === "4" &&
    !formData.value.JoKode &&
    !(isEditMode.value && !joKodeLama.value)
  ) {
    toast.warning("Jenis Order belum dipilih.");
    currentTab.value = 0;
    return;
  }
  if (
    DIVISI_BER_WORKSHOP.includes(String(formData.value.Divisi)) &&
    !formData.value.Workshop &&
    !(isEditMode.value && !workshopLama.value)
  ) {
    toast.warning("Workshop belum dipilih.");
    currentTab.value = 0;
    return;
  }
  if (String(formData.value.Divisi) === "1") {
    // hapus blok ini kalau P x L Spanduk tidak jadi wajib
    if (
      !(Number(formData.value.Panjang) > 0 && Number(formData.value.Lebar) > 0)
    ) {
      toast.warning("Ukuran (Panjang x Lebar) wajib diisi.");
      currentTab.value = 0;
      return;
    }
  }
  showSaveDialog.value = true;
};
</script>

<template>
  <BaseForm
    :title="isEditMode ? 'Ubah Pra Order' : 'Tambah Pra Order'"
    menu-id="175"
    :icon="IconNotebook"
    :is-loading="isLoading"
    :is-saving="isSaving"
    item-name="Pra Order"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="onValidateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <div class="po-container">
      <div class="po-tab-nav">
        <button
          v-for="(tab, idx) in tabs"
          :key="idx"
          class="po-tab-btn"
          :class="{ active: currentTab === idx }"
          @click="currentTab = idx"
        >
          <component :is="tab.icon" :size="13" class="mr-1" />
          {{ tab.text }}
        </button>
      </div>
      <div class="po-tab-body">
        <div v-show="currentTab === 0" class="po-tab-pane">
          <PraOrderTabRencana
            :form-data="formData"
            :is-edit="isEditMode"
            @file-selected="handleFileSelected"
          />
        </div>
        <div v-show="currentTab === 1" class="po-tab-pane">
          <PraOrderTabUkuran :form-data="formData" :is-edit="isEditMode" />
        </div>
        <div
          v-show="currentTab === 2"
          class="po-tab-pane"
          style="padding: 0; overflow: hidden; height: 100%"
        >
          <PraOrderTabKatalog
            :cust-kode="formData.CustKode"
            :cust-nama="formData.CustNama"
          />
        </div>
      </div>
    </div>
  </BaseForm>

  <v-dialog v-model="showPrintDialog" max-width="360px" persistent>
    <v-card class="rounded-lg">
      <v-card-title
        class="pa-3 bg-primary text-white"
        style="font-size: 13px; font-weight: 700"
      >
        Simpan Berhasil
      </v-card-title>
      <v-card-text class="pa-4" style="font-size: 12px">
        Data <b>{{ savedNomor }}</b> berhasil disimpan.<br />
        Ingin mencetak Pra Order?
      </v-card-text>
      <v-card-actions class="pa-3 border-t">
        <v-btn variant="text" size="small" @click="skipPrint">Tidak</v-btn>
        <v-spacer />
        <v-btn variant="flat" size="small" color="primary" @click="doCetak"
          >Ya, Cetak</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.po-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.po-tab-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 6px 10px 0;
  background: #fafafa;
  border-bottom: 2px solid #e0e0e0;
  flex-shrink: 0;
}
.po-tab-btn {
  display: inline-flex;
  align-items: center;
  padding: 5px 14px;
  font-size: 12px;
  font-weight: 600;
  color: #757575;
  background: transparent;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 4px 4px 0 0;
  cursor: pointer;
  transition: all 0.15s;
  margin-bottom: -2px;
}
.po-tab-btn:hover {
  color: #1565c0;
  background: #e3f2fd;
}
.po-tab-btn.active {
  color: #1565c0;
  background: white;
  border-color: #e0e0e0;
  border-bottom-color: white;
}
.po-tab-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
  background: #f4f5f7;
}
.po-tab-pane {
  padding: 10px;
}
</style>
