<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import BaseForm from "@/components/BaseForm.vue";
import MenuSearchModal from "@/components/lookups/MenuSearchModal.vue";
import { useForm } from "@/composables/useForm";
import {
  IconClipboardSearch,
  IconPlus,
  IconSend,
  IconCopy,
  IconSearch,
  IconTrash,
  IconChevronDown,
  IconChevronRight,
  IconUpload,
  IconPhoto,
  IconX,
  IconCheck,
  IconBan,
  IconHistory,
  IconShieldCheck,
  IconTool,
  IconDeviceFloppy,
} from "@tabler/icons-vue";
import {
  pengajuanSistemService,
  pesanError,
  type JenisPengajuan,
  type PengajuanSistemLampiran,
  type PengajuanSistemLog,
  type StatusPengajuan,
} from "@/services/tools/pengajuanSistemService";
import {
  pengajuanSistemFormService as svc,
  getImageUrl,
  type MenuLookupItem,
  type PicEdpItem,
  type PengajuanSistemFormData,
  type FormActionResponse,
} from "@/services/tools/pengajuanSistemFormService";

interface PendingFile {
  uid: string;
  file: File;
  previewUrl: string;
}

interface BarisPengajuan {
  localKey: string;
  id: number | null;
  urut: number;
  judul: string;
  modul: string;
  isi: string;
  noRefTransaksi: string;
  harapanManfaat: string;
  waktuKejadian: string;
  targetTgl: string;
  statusItem: StatusPengajuan;
  // Batal
  alasanBatal: string | null;
  userBatal: string | null;
  tglBatal: string | null;
  // Audit
  catatanAudit: string;
  alasanTolak: string;
  userAudit: string | null;
  tglAudit: string | null;
  // EDP
  picEdp: string;
  picEdpNama: string | null;
  progressPct: number;
  tahapEdp: string;
  catatanEdp: string;
  estimasiSelesai: string;
  tglMulai: string | null;
  tglSelesai: string | null;
  // Izin
  bisaEdit: boolean;
  bisaBatal: boolean;
  bisaAudit: boolean;
  bisaEdp: boolean;
  bisaUploadPengaju: boolean;
  bisaUploadEdp: boolean;
  // Lampiran
  lampiran: PengajuanSistemLampiran[];
  pendingPengaju: PendingFile[];
  // Buffer lokal panel Audit & EDP
  draftCatatanAudit: string;
  draftAlasanTolak: string;
  draftPicEdp: string;
  draftTahapEdp: string;
  draftProgressPct: number;
  draftEstimasiSelesai: string;
  draftCatatanEdp: string;
  isUploadingPengaju: boolean;
  isUploadingEdp: boolean;
  isDragPengaju: boolean;
  isDragEdp: boolean;
}

interface PengajuanFormState {
  nomor: string;
  tanggal: string;
  jenis: JenisPengajuan;
  status: StatusPengajuan;
  userKode: string;
  userNama: string;
  bagian: string;
  cabang: string;
  keterangan: string;
  refNomor: string;
  dateCreate: string;
  dateSubmit: string;
  actor: {
    kode: string;
    nama: string;
    bagian: string;
    cabang: string;
    role: string;
    isAdmin: boolean;
    isAudit: boolean;
    isEdp: boolean;
  };
  permissions: {
    isOwner: boolean;
    bisaUbahJenis: boolean;
    bisaSimpanDraft: boolean;
    bisaSubmit: boolean;
    bisaAudit: boolean;
    bisaEdp: boolean;
    bisaDuplikasi: boolean;
  };
  items: BarisPengajuan[];
  logs: PengajuanSistemLog[];
}

const MAX_FILES = 5;
const MAX_BYTES = 3 * 1024 * 1024;
const COMPRESS_THRESHOLD = 2.5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const TAHAP_OPTIONS = ["ANALISIS", "PENGERJAAN", "TESTING", "DEPLOY"];

const route = useRoute();
const router = useRouter();
const toast = useToast();

const nomorEdit = computed(() =>
  typeof route.params.nomor === "string" ? route.params.nomor : "",
);

// ── Helper ──
const pad = (n: number) => String(n).padStart(2, "0");
const tglLokal = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hariIni = (): string => tglLokal(new Date());

const fmtTgl = (v: string | null | undefined): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? ""));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "-";
};

const fmtDateTime = (v: string | null | undefined): string => {
  if (!v) return "-";
  const d = new Date(v.includes("T") ? v : v.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return String(v);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toDateInput = (val: string | null | undefined): string => {
  if (!val) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val.includes("T") ? val : val.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return tglLokal(d);
};

const toDateTimeLocalInput = (val: string | null | undefined): string => {
  if (!val) return "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val) && !val.endsWith("Z")) {
    return val.slice(0, 16);
  }
  const d = new Date(val.includes("T") ? val : val.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "";
  return `${tglLokal(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

let seq = 0;
const genKey = () => `k-${++seq}-${Date.now()}`;

const compressIfNeeded = async (file: File): Promise<File> => {
  if (!ALLOWED_MIME.has(file.type) || file.size <= COMPRESS_THRESHOLD) {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1920;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file);
          const baseName = file.name.replace(/\.[^.]+$/, "");
          resolve(
            new File([blob], `${baseName}.jpg`, {
              type: "image/jpeg",
              lastModified: Date.now(),
            }),
          );
        },
        "image/jpeg",
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
};

const buatBarisKosong = (urut: number): BarisPengajuan => ({
  localKey: genKey(),
  id: null,
  urut,
  judul: "",
  modul: "",
  isi: "",
  noRefTransaksi: "",
  harapanManfaat: "",
  waktuKejadian: "",
  targetTgl: "",
  statusItem: "DRAFT",
  alasanBatal: null,
  userBatal: null,
  tglBatal: null,
  catatanAudit: "",
  alasanTolak: "",
  userAudit: null,
  tglAudit: null,
  picEdp: "",
  picEdpNama: null,
  progressPct: 0,
  tahapEdp: "",
  catatanEdp: "",
  estimasiSelesai: "",
  tglMulai: null,
  tglSelesai: null,
  bisaEdit: true,
  bisaBatal: false,
  bisaAudit: false,
  bisaEdp: false,
  bisaUploadPengaju: true,
  bisaUploadEdp: false,
  lampiran: [],
  pendingPengaju: [],
  draftCatatanAudit: "",
  draftAlasanTolak: "",
  draftPicEdp: "",
  draftTahapEdp: "ANALISIS",
  draftProgressPct: 0,
  draftEstimasiSelesai: "",
  draftCatatanEdp: "",
  isUploadingPengaju: false,
  isUploadingEdp: false,
  isDragPengaju: false,
  isDragEdp: false,
});

const mapServerToState = (d: PengajuanSistemFormData): PengajuanFormState => ({
  nomor: d.header.Nomor,
  tanggal: toDateInput(d.header.Tanggal),
  jenis: d.header.Jenis,
  status: d.header.Status,
  userKode: d.header.UserKode,
  userNama: d.header.UserNama,
  bagian: d.header.Bagian,
  cabang: d.header.Cabang,
  keterangan: d.header.Keterangan ?? "",
  refNomor: d.header.RefNomor ?? "",
  dateCreate: d.header.DateCreate,
  dateSubmit: d.header.DateSubmit ?? "",
  actor: d.actor,
  permissions: d.permissions,
  items: d.items.map((r) => ({
    localKey: `id-${r.Id}`,
    id: r.Id,
    urut: r.Urut,
    judul: r.Judul,
    modul: r.Modul,
    isi: r.Isi,
    noRefTransaksi: r.NoRefTransaksi ?? "",
    harapanManfaat: r.HarapanManfaat ?? "",
    waktuKejadian: toDateTimeLocalInput(r.WaktuKejadian),
    targetTgl: toDateInput(r.TargetTgl),
    statusItem: r.StatusItem,
    alasanBatal: r.AlasanBatal,
    userBatal: r.UserBatal,
    tglBatal: r.TglBatal,
    catatanAudit: r.CatatanAudit ?? "",
    alasanTolak: r.AlasanTolak ?? "",
    userAudit: r.UserAudit,
    tglAudit: r.TglAudit,
    picEdp: r.PicEdp ?? "",
    picEdpNama: r.PicEdpNama,
    progressPct: Number(r.ProgressPct ?? 0),
    tahapEdp: r.TahapEdp ?? "",
    catatanEdp: r.CatatanEdp ?? "",
    estimasiSelesai: toDateInput(r.EstimasiSelesai),
    tglMulai: r.TglMulai,
    tglSelesai: r.TglSelesai,
    bisaEdit: r.BisaEdit,
    bisaBatal: r.BisaBatal,
    bisaAudit: r.BisaAudit,
    bisaEdp: r.BisaEdp,
    bisaUploadPengaju: r.BisaUploadPengaju,
    bisaUploadEdp: r.BisaUploadEdp,
    lampiran: r.Lampiran ?? [],
    pendingPengaju: [],
    draftCatatanAudit: r.CatatanAudit ?? "",
    draftAlasanTolak: r.AlasanTolak ?? "",
    draftPicEdp: r.PicEdp || (d.actor.isEdp ? d.actor.kode : ""),
    draftTahapEdp: r.TahapEdp || "ANALISIS",
    draftProgressPct: Number(r.ProgressPct ?? 0),
    draftEstimasiSelesai: toDateInput(r.EstimasiSelesai),
    draftCatatanEdp: r.CatatanEdp ?? "",
    isUploadingPengaju: false,
    isUploadingEdp: false,
    isDragPengaju: false,
    isDragEdp: false,
  })),
  logs: d.logs ?? [],
});

const buatInitial = (): PengajuanFormState => ({
  nomor: "",
  tanggal: hariIni(),
  jenis: "KOMPLAIN",
  status: "DRAFT",
  userKode: "",
  userNama: "",
  bagian: "",
  cabang: "",
  keterangan: "",
  refNomor: "",
  dateCreate: "",
  dateSubmit: "",
  actor: {
    kode: "",
    nama: "",
    bagian: "",
    cabang: "",
    role: "PENGAJU",
    isAdmin: false,
    isAudit: false,
    isEdp: false,
  },
  permissions: {
    isOwner: true,
    bisaUbahJenis: true,
    bisaSimpanDraft: true,
    bisaSubmit: false,
    bisaAudit: false,
    bisaEdp: false,
    bisaDuplikasi: false,
  },
  items: [buatBarisKosong(1)],
  logs: [],
});

const picEdpList = ref<PicEdpItem[]>([]);
const isSubmitting = ref(false);
const isDuplicating = ref(false);
const actionLoadingKey = ref("");
const skipNextWatchNomor = ref(false);

const buildDraftPayload = (data: PengajuanFormState) => ({
  jenis: data.jenis,
  keterangan: data.keterangan.trim() || null,
  refNomor: data.refNomor.trim() || null,
  items: data.items.map((it) => ({
    id: it.id,
    judul: it.judul.trim(),
    modul: it.modul.trim(),
    isi: it.isi.trim(),
    noRefTransaksi: it.noRefTransaksi.trim() || null,
    harapanManfaat: it.harapanManfaat.trim() || null,
    waktuKejadian: it.waktuKejadian || null,
    targetTgl: it.targetTgl || null,
  })),
});

const revokeAllPending = () => {
  for (const it of form.value.items) {
    for (const p of it.pendingPengaju) URL.revokeObjectURL(p.previewUrl);
  }
};

// Simpan draft + unggah file pending yang menunggu id server
const simpanDraftDanUpload = async (
  data: PengajuanFormState,
): Promise<{
  message: string;
  nomor: string;
  data: PengajuanSistemFormData;
  wasNew: boolean;
}> => {
  const wasNew = !nomorEdit.value;
  const draftPendingQueue = data.items
    .filter((it) => it.statusItem === "DRAFT")
    .map((it) => it.pendingPengaju.map((p) => p.file));
  const oldPendingSnapshot = data.items.map((it) => it.pendingPengaju);

  const payload = buildDraftPayload(data);
  const res = wasNew
    ? await svc.createDraft(payload)
    : await svc.updateDraft(nomorEdit.value, payload);

  const savedNomor = res.data.nomor || res.data.data.header.Nomor;
  let latestData = res.data.data;

  try {
    const savedDraftItems = latestData.items.filter(
      (d) => d.StatusItem === "DRAFT",
    );
    for (let i = 0; i < savedDraftItems.length; i++) {
      const files = draftPendingQueue[i] ?? [];
      if (!files.length) continue;
      const upRes = await svc.uploadLampiran(
        savedNomor,
        savedDraftItems[i].Id,
        "PENGAJU",
        files,
      );
      latestData = upRes.data.data;
    }
    for (const arr of oldPendingSnapshot) {
      for (const p of arr) URL.revokeObjectURL(p.previewUrl);
    }
  } catch (uploadErr) {
    // Tetap sinkronkan draft yang sudah tersimpan agar retry tidak menduplikasi nomor
    form.value = mapServerToState(latestData);
    if (wasNew) {
      skipNextWatchNomor.value = true;
      await router.replace(
        `/tools/pengajuan-sistem/edit/${encodeURIComponent(savedNomor)}`,
      );
    }
    throw uploadErr;
  }

  return {
    message: res.data.message,
    nomor: savedNomor,
    data: latestData,
    wasNew,
  };
};

// ── useForm ──
const {
  isEditMode,
  isLoading,
  isSaving,
  showSaveDialog,
  showCancelDialog,
  showCloseDialog,
  formData: form,
  executeSave,
  executeCancel,
  executeClose,
} = useForm<PengajuanFormState>({
  menuId: "1333",
  initialData: buatInitial(),
  fetchApi: async (): Promise<PengajuanFormState> => {
    const res = await svc.getFormData(nomorEdit.value);
    return mapServerToState(res.data);
  },
  submitApi: async (data: PengajuanFormState) => {
    return await simpanDraftDanUpload(data);
  },
  onSuccess: async (response: unknown) => {
    const hasil = response as {
      message: string;
      nomor: string;
      data: PengajuanSistemFormData;
      wasNew: boolean;
    };
    form.value = mapServerToState(hasil.data);
    toast.success(hasil.message);
    if (hasil.wasNew) {
      skipNextWatchNomor.value = true;
      await router.replace(
        `/tools/pengajuan-sistem/edit/${encodeURIComponent(hasil.nomor)}`,
      );
    }
  },
});

const isKomplain = computed(() => form.value.jenis === "KOMPLAIN");
const bisaSimpan = computed(
  () => !isEditMode.value || form.value.permissions.bisaSimpanDraft,
);
const bisaAjukan = computed(
  () =>
    !isEditMode.value ||
    form.value.permissions.bisaSubmit ||
    form.value.items.some((i) => i.id === null),
);
const totalLampiran = computed(() =>
  form.value.items.reduce(
    (sum, it) => sum + it.lampiran.length + it.pendingPengaju.length,
    0,
  ),
);

// ── Muat meta user (create mode) & list PIC EDP ──
const loadPendukung = async () => {
  try {
    const [metaRes, edpRes] = await Promise.all([
      pengajuanSistemService.getMeta(),
      svc.getPicEdpList(),
    ]);
    picEdpList.value = edpRes.data ?? [];
    if (!nomorEdit.value) {
      const u = metaRes.data.user;
      form.value.actor = u;
      form.value.userKode = u.kode;
      form.value.userNama = u.nama;
      form.value.bagian = u.bagian;
      form.value.cabang = u.cabang;
    }
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat data pendukung form."));
  }
};

// Reload saat pindah nomor edit (mis. setelah Duplikasi ke Draft)
watch(nomorEdit, async (newVal, oldVal) => {
  if (skipNextWatchNomor.value) {
    skipNextWatchNomor.value = false;
    return;
  }
  if (newVal === oldVal) return;
  revokeAllPending();
  tertutup.value = new Set();
  if (!newVal) {
    form.value = buatInitial();
    await loadPendukung();
    return;
  }
  try {
    const res = await svc.getFormData(newVal);
    form.value = mapServerToState(res.data);
  } catch (e) {
    toast.error(pesanError(e, "Gagal memuat pengajuan."));
  }
});

onMounted(loadPendukung);

// ── Buka/tutup baris (default terbuka) ──
const tertutup = ref<Set<string>>(new Set());
const isBuka = (key: string): boolean => !tertutup.value.has(key);
const toggleBaris = (key: string) => {
  const s = new Set(tertutup.value);
  if (s.has(key)) s.delete(key);
  else s.add(key);
  tertutup.value = s;
};
const bukaSemua = () => {
  tertutup.value = new Set();
};
const tutupSemua = () => {
  tertutup.value = new Set(form.value.items.map((it) => it.localKey));
};
const showLog = ref(true);

// ── Tambah / hapus baris ──
const tambahBaris = () => {
  form.value.items.push(buatBarisKosong(form.value.items.length + 1));
};

const hapusBaris = (idx: number) => {
  const target = form.value.items[idx];
  if (!target?.bisaEdit) return;
  if (form.value.items.length <= 1 && !isEditMode.value) {
    toast.warning("Minimal harus ada 1 poin pengajuan.");
    return;
  }
  for (const p of target.pendingPengaju) URL.revokeObjectURL(p.previewUrl);
  form.value.items.splice(idx, 1);
  form.value.items.forEach((it, i) => {
    it.urut = i + 1;
  });
};

// ── Lookup Menu (tmenu) via MenuSearchModal ──
const showMenuModal = ref(false);
const menuTargetIdx = ref<number | null>(null);
const openMenuModal = (idx: number) => {
  menuTargetIdx.value = idx;
  showMenuModal.value = true;
};
const selectMenu = (m: MenuLookupItem) => {
  if (menuTargetIdx.value !== null && form.value.items[menuTargetIdx.value]) {
    form.value.items[menuTargetIdx.value].modul = m.nama;
  }
};

// ── Merge parsial setelah aksi per item (menjaga baris draft baru yg belum disimpan) ──
const mergeServerItem = (
  serverData: PengajuanSistemFormData,
  targetId: number,
  resetBuffers = false,
) => {
  form.value.status = serverData.header.Status;
  form.value.permissions = serverData.permissions;
  form.value.logs = serverData.logs ?? [];
  const srv = serverData.items.find((r) => r.Id === targetId);
  const local = form.value.items.find((i) => i.id === targetId);
  if (!srv || !local) return;

  local.lampiran = srv.Lampiran ?? [];
  local.statusItem = srv.StatusItem;
  local.alasanBatal = srv.AlasanBatal;
  local.userBatal = srv.UserBatal;
  local.tglBatal = srv.TglBatal;
  local.catatanAudit = srv.CatatanAudit ?? "";
  local.alasanTolak = srv.AlasanTolak ?? "";
  local.userAudit = srv.UserAudit;
  local.tglAudit = srv.TglAudit;
  local.picEdp = srv.PicEdp ?? "";
  local.picEdpNama = srv.PicEdpNama;
  local.progressPct = Number(srv.ProgressPct ?? 0);
  local.tahapEdp = srv.TahapEdp ?? "";
  local.catatanEdp = srv.CatatanEdp ?? "";
  local.estimasiSelesai = toDateInput(srv.EstimasiSelesai);
  local.tglMulai = srv.TglMulai;
  local.tglSelesai = srv.TglSelesai;
  local.bisaEdit = srv.BisaEdit;
  local.bisaBatal = srv.BisaBatal;
  local.bisaAudit = srv.BisaAudit;
  local.bisaEdp = srv.BisaEdp;
  local.bisaUploadPengaju = srv.BisaUploadPengaju;
  local.bisaUploadEdp = srv.BisaUploadEdp;

  if (resetBuffers) {
    local.draftCatatanAudit = srv.CatatanAudit ?? "";
    local.draftAlasanTolak = srv.AlasanTolak ?? "";
    local.draftPicEdp =
      srv.PicEdp || (serverData.actor.isEdp ? serverData.actor.kode : "");
    local.draftTahapEdp = srv.TahapEdp || "ANALISIS";
    local.draftProgressPct = Number(srv.ProgressPct ?? 0);
    local.draftEstimasiSelesai = toDateInput(srv.EstimasiSelesai);
    local.draftCatatanEdp = srv.CatatanEdp ?? "";
  }
};

// ── Lampiran gambar ──
const lampiranByTipe = (it: BarisPengajuan, tipe: "PENGAJU" | "BUKTI_EDP") =>
  it.lampiran.filter((l) => l.Tipe === tipe);

const showLightbox = ref(false);
const lightboxSrc = ref("");
const lightboxTitle = ref("");
const openLightbox = (src: string, title: string) => {
  lightboxSrc.value = src;
  lightboxTitle.value = title;
  showLightbox.value = true;
};

const siapkanFilesValid = async (
  rawFiles: File[],
  existingCount: number,
): Promise<File[]> => {
  const sisa = MAX_FILES - existingCount;
  if (sisa <= 0) {
    toast.warning(`Maksimal ${MAX_FILES} gambar per item.`);
    return [];
  }
  const kandidat = rawFiles.slice(0, sisa);
  if (rawFiles.length > sisa) {
    toast.warning(
      `Hanya ${sisa} gambar pertama yang diambil (batas ${MAX_FILES} per item).`,
    );
  }
  const hasil: File[] = [];
  for (const raw of kandidat) {
    if (!ALLOWED_MIME.has(raw.type)) {
      toast.error(`"${raw.name}" ditolak. Hanya JPG, PNG, atau WEBP.`);
      continue;
    }
    const processed = await compressIfNeeded(raw);
    if (processed.size > MAX_BYTES) {
      toast.error(`"${raw.name}" masih melebihi 3 MB setelah kompresi.`);
      continue;
    }
    hasil.push(processed);
  }
  return hasil;
};

const prosesTambahGambar = async (
  it: BarisPengajuan,
  rawFiles: File[],
  tipe: "PENGAJU" | "BUKTI_EDP",
) => {
  if (!rawFiles.length) return;
  const savedCount = lampiranByTipe(it, tipe).length;
  const pendingCount = tipe === "PENGAJU" ? it.pendingPengaju.length : 0;
  const validFiles = await siapkanFilesValid(
    rawFiles,
    savedCount + pendingCount,
  );
  if (!validFiles.length) return;

  if (it.id !== null && nomorEdit.value) {
    const flag = tipe === "PENGAJU" ? "isUploadingPengaju" : "isUploadingEdp";
    it[flag] = true;
    try {
      const res = await svc.uploadLampiran(
        nomorEdit.value,
        it.id,
        tipe,
        validFiles,
      );
      mergeServerItem(res.data.data, it.id);
      toast.success(res.data.message);
    } catch (e) {
      toast.error(pesanError(e, "Gagal mengunggah gambar."));
    } finally {
      it[flag] = false;
    }
    return;
  }

  for (const f of validFiles) {
    it.pendingPengaju.push({
      uid: genKey(),
      file: f,
      previewUrl: URL.createObjectURL(f),
    });
  }
};

const hapusPending = (it: BarisPengajuan, uid: string) => {
  const idx = it.pendingPengaju.findIndex((p) => p.uid === uid);
  if (idx === -1) return;
  URL.revokeObjectURL(it.pendingPengaju[idx].previewUrl);
  it.pendingPengaju.splice(idx, 1);
};

const hapusLampiranServer = async (
  it: BarisPengajuan,
  lamp: PengajuanSistemLampiran,
) => {
  if (!nomorEdit.value || !it.id) return;
  actionLoadingKey.value = `lamp-${lamp.Id}`;
  try {
    const res = await svc.deleteLampiran(nomorEdit.value, lamp.Id);
    mergeServerItem(res.data.data, it.id);
    toast.success(res.data.message);
  } catch (e) {
    toast.error(pesanError(e, `Gagal menghapus lampiran item #${it.urut}.`));
  } finally {
    actionLoadingKey.value = "";
  }
};

const onFilePick = (
  ev: Event,
  it: BarisPengajuan,
  tipe: "PENGAJU" | "BUKTI_EDP",
) => {
  const input = ev.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files) : [];
  input.value = "";
  prosesTambahGambar(it, files, tipe);
};

const onDropFiles = (
  ev: DragEvent,
  it: BarisPengajuan,
  tipe: "PENGAJU" | "BUKTI_EDP",
) => {
  it.isDragPengaju = false;
  it.isDragEdp = false;
  const files = ev.dataTransfer?.files ? Array.from(ev.dataTransfer.files) : [];
  prosesTambahGambar(it, files, tipe);
};

const onPasteBaris = (ev: ClipboardEvent, it: BarisPengajuan) => {
  const tipe: "PENGAJU" | "BUKTI_EDP" | null = it.bisaUploadPengaju
    ? "PENGAJU"
    : it.bisaUploadEdp
      ? "BUKTI_EDP"
      : null;
  if (!tipe) return;
  const clipItems = ev.clipboardData?.items;
  if (!clipItems) return;

  const imageFiles: File[] = [];
  for (let i = 0; i < clipItems.length; i++) {
    const c = clipItems[i];
    if (c.kind === "file" && ALLOWED_MIME.has(c.type)) {
      const f = c.getAsFile();
      if (f) {
        const ext =
          f.type === "image/png"
            ? "png"
            : f.type === "image/webp"
              ? "webp"
              : "jpg";
        imageFiles.push(
          new File([f], `screenshot-${Date.now()}-${i + 1}.${ext}`, {
            type: f.type,
          }),
        );
      }
    }
  }
  if (!imageFiles.length) return;
  ev.preventDefault();
  prosesTambahGambar(it, imageFiles, tipe);
};

// ── Validasi Simpan (server tetap validasi ulang) ──
const cekValidasiLokal = (cekGambarKomplain: boolean): string | null => {
  if (!bisaSimpan.value) {
    return "Hanya pembuat dokumen atau Admin yang dapat menyimpan draft.";
  }
  if (!form.value.items.length) {
    return "Minimal satu poin pengajuan harus diisi.";
  }
  for (let i = 0; i < form.value.items.length; i++) {
    const it = form.value.items[i];
    if (!it.bisaEdit) continue;
    const lbl = `Item #${i + 1}`;
    if (!it.judul.trim()) return `${lbl}: judul singkat wajib diisi.`;
    if (!it.modul.trim()) return `${lbl}: modul / menu terdampak wajib diisi.`;
    if (!it.isi.trim()) return `${lbl}: isi pengajuan wajib diisi.`;
    if (cekGambarKomplain && isKomplain.value) {
      const jml =
        lampiranByTipe(it, "PENGAJU").length + it.pendingPengaju.length;
      if (jml < 1) {
        return `${lbl} ("${it.judul}"): wajib minimal 1 gambar untuk jenis KOMPLAIN.`;
      }
    }
  }
  return null;
};

const validateSave = () => {
  const err = cekValidasiLokal(false);
  if (err) {
    toast.warning(err);
    return;
  }
  showSaveDialog.value = true;
};

// ── Ajukan ke Audit ──
const showAjukanDialog = ref(false);
const mintaAjukan = () => {
  const err = cekValidasiLokal(true);
  if (err) {
    toast.warning(err);
    return;
  }
  showAjukanDialog.value = true;
};

const confirmAjukan = async () => {
  isSubmitting.value = true;
  try {
    const saved = await simpanDraftDanUpload(form.value);
    form.value = mapServerToState(saved.data);
    if (saved.wasNew) {
      skipNextWatchNomor.value = true;
      await router.replace(
        `/tools/pengajuan-sistem/edit/${encodeURIComponent(saved.nomor)}`,
      );
    }
    const subRes = await svc.submitDraft(saved.nomor);
    form.value = mapServerToState(subRes.data.data);
    showAjukanDialog.value = false;
    toast.success(subRes.data.message);
  } catch (e) {
    toast.error(pesanError(e, "Gagal mengajukan pengajuan."));
  } finally {
    isSubmitting.value = false;
  }
};

// ── Batalkan 1 item ──
const showBatalItem = ref(false);
const batalTarget = ref<BarisPengajuan | null>(null);
const batalAlasan = ref("");

const openBatalItem = (it: BarisPengajuan) => {
  batalTarget.value = it;
  batalAlasan.value = "";
  showBatalItem.value = true;
};

const confirmBatalItem = async () => {
  if (!batalTarget.value?.id || !nomorEdit.value) return;
  if (!batalAlasan.value.trim()) {
    toast.warning("Alasan pembatalan wajib diisi.");
    return;
  }
  actionLoadingKey.value = `batal-${batalTarget.value.id}`;
  try {
    const res = await svc.cancelItem(
      nomorEdit.value,
      batalTarget.value.id,
      batalAlasan.value.trim(),
    );
    mergeServerItem(res.data.data, batalTarget.value.id, true);
    showBatalItem.value = false;
    toast.success(res.data.message);
  } catch (e) {
    toast.error(pesanError(e, "Gagal membatalkan item."));
  } finally {
    actionLoadingKey.value = "";
  }
};

// ── Keputusan Audit ──
const submitAuditItem = async (
  it: BarisPengajuan,
  aksi: "DITINDAKLANJUTI" | "DITOLAK",
) => {
  if (!it.id || !nomorEdit.value) return;
  if (aksi === "DITOLAK" && !it.draftAlasanTolak.trim()) {
    toast.warning("Alasan penolakan wajib diisi saat menolak item.");
    return;
  }
  actionLoadingKey.value = `audit-${it.id}-${aksi}`;
  try {
    const res: { data: FormActionResponse } = await svc.auditDecisions(
      nomorEdit.value,
      [
        {
          dtlId: it.id,
          aksi,
          catatanAudit: it.draftCatatanAudit.trim() || null,
          alasanTolak: aksi === "DITOLAK" ? it.draftAlasanTolak.trim() : null,
        },
      ],
    );
    mergeServerItem(res.data.data, it.id, true);
    toast.success(res.data.message);
  } catch (e) {
    toast.error(pesanError(e, "Gagal menyimpan keputusan Audit."));
  } finally {
    actionLoadingKey.value = "";
  }
};

// ── Progress / Selesai EDP ──
const showSelesaiDialog = ref(false);
const selesaiTarget = ref<BarisPengajuan | null>(null);

const kirimUpdateEdp = async (
  it: BarisPengajuan,
  statusTujuan: "PROGRESS" | "SELESAI",
) => {
  if (!it.id || !nomorEdit.value) return;
  if (statusTujuan === "SELESAI" && !it.draftCatatanEdp.trim()) {
    toast.warning("Catatan penyelesaian wajib diisi saat menandai SELESAI.");
    return;
  }
  actionLoadingKey.value = `edp-${it.id}-${statusTujuan}`;
  try {
    const res = await svc.updateEdp(nomorEdit.value, it.id, {
      statusTujuan,
      picEdp: it.draftPicEdp || null,
      progressPct: statusTujuan === "SELESAI" ? 100 : it.draftProgressPct,
      tahapEdp: it.draftTahapEdp || null,
      catatanEdp: it.draftCatatanEdp.trim() || null,
      estimasiSelesai: it.draftEstimasiSelesai || null,
    });
    mergeServerItem(res.data.data, it.id, true);
    showSelesaiDialog.value = false;
    toast.success(res.data.message);
  } catch (e) {
    toast.error(pesanError(e, "Gagal memperbarui status EDP."));
  } finally {
    actionLoadingKey.value = "";
  }
};

const openSelesaiConfirm = (it: BarisPengajuan) => {
  if (!it.draftCatatanEdp.trim()) {
    toast.warning("Catatan penyelesaian EDP wajib diisi terlebih dahulu.");
    return;
  }
  selesaiTarget.value = it;
  showSelesaiDialog.value = true;
};

// ── Duplikasi ke Draft Baru ──
const handleDuplicate = async () => {
  if (!nomorEdit.value) return;
  isDuplicating.value = true;
  try {
    const res = await svc.duplicateToDraft(nomorEdit.value);
    toast.success(res.data.message);
    if (res.data.nomor) {
      await router.push(
        `/tools/pengajuan-sistem/edit/${encodeURIComponent(res.data.nomor)}`,
      );
    }
  } catch (e) {
    toast.error(pesanError(e, "Gagal menduplikasi pengajuan."));
  } finally {
    isDuplicating.value = false;
  }
};

const judulItemByLog = (dtlId: number | null) => {
  if (dtlId === null) return "Header";
  const found = form.value.items.find((i) => i.id === dtlId);
  return found ? `Item #${found.urut}` : `Item ID ${dtlId}`;
};

const statusClass = (s: StatusPengajuan) => `st-${s.toLowerCase()}`;
onBeforeUnmount(revokeAllPending);
</script>

<template>
  <BaseForm
    :title="
      isEditMode
        ? `Ubah / Proses Pengajuan Sistem (${form.nomor || nomorEdit})`
        : 'Tambah Pengajuan Sistem'
    "
    menu-id="1333"
    :icon="IconClipboardSearch"
    :is-loading="isLoading"
    :is-saving="isSaving"
    item-name="Pengajuan Sistem"
    v-model:show-save-dialog="showSaveDialog"
    v-model:show-cancel-dialog="showCancelDialog"
    v-model:show-close-dialog="showCloseDialog"
    @validate-save="validateSave"
    @confirm-save="executeSave"
    @confirm-cancel="executeCancel"
    @confirm-close="executeClose"
  >
    <template #left-column>
      <div class="desktop-form-section header-section">
        <div
          v-if="form.status === 'BATAL' || form.status === 'DITOLAK'"
          class="rk-banner"
        >
          Status dokumen: {{ form.status }}
        </div>

        <div class="rk-left">
          <div class="f-field">
            <label class="f-lbl">Nomor</label>
            <input :value="form.nomor || 'Otomatis'" readonly class="f-inp" />
          </div>

          <div class="f-field">
            <label class="f-lbl">Tanggal</label>
            <input :value="fmtTgl(form.tanggal)" readonly class="f-inp" />
          </div>

          <div class="f-field">
            <label class="f-lbl">Jenis <span class="req">*</span></label>
            <select
              v-model="form.jenis"
              class="f-inp"
              :disabled="!form.permissions.bisaUbahJenis"
            >
              <option value="KOMPLAIN">KOMPLAIN</option>
              <option value="UPDATE">UPDATE</option>
            </select>
          </div>

          <div class="f-field">
            <label class="f-lbl">Status Dokumen</label>
            <input :value="form.status" readonly class="f-inp" />
          </div>

          <div class="f-field">
            <label class="f-lbl">Pengaju</label>
            <input
              :value="
                form.userKode ? `${form.userKode} - ${form.userNama}` : '-'
              "
              readonly
              class="f-inp"
            />
          </div>

          <div class="f-field">
            <label class="f-lbl">Bagian / Cabang</label>
            <input
              :value="`${form.bagian || '-'} / ${form.cabang || '-'}`"
              readonly
              class="f-inp"
            />
          </div>

          <div v-if="form.refNomor" class="f-field">
            <label class="f-lbl">Ref. Pengajuan Lama</label>
            <input :value="form.refNomor" readonly class="f-inp" />
          </div>

          <div class="f-field">
            <label class="f-lbl">Keterangan Tambahan</label>
            <textarea
              v-model="form.keterangan"
              class="f-inp f-area"
              rows="3"
              maxlength="200"
              placeholder="Catatan umum dokumen (opsional)"
              :disabled="!bisaSimpan"
            />
          </div>

          <div
            class="jenis-note"
            :class="isKomplain ? 'jenis-komplain' : 'jenis-update'"
          >
            <template v-if="isKomplain">
              <b>Komplain:</b> minimal <b>1 gambar</b> wajib per item sebelum
              diajukan ke Audit.
            </template>
            <template v-else>
              <b>Update:</b> lampiran gambar bersifat opsional sebagai
              referensi.
            </template>
          </div>

          <div class="rk-ringkas">
            <div class="rk-ringkas-row">
              <span>Total Poin</span><b>{{ form.items.length }}</b>
            </div>
            <div class="rk-ringkas-row">
              <span>Total Gambar</span><b>{{ totalLampiran }}</b>
            </div>
            <div class="rk-ringkas-row rk-ringkas-total">
              <span>Status</span><b>{{ form.status }}</b>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #right-column>
      <div class="rk-toolbar">
        <v-btn
          v-if="bisaSimpan"
          size="small"
          color="primary"
          @click="tambahBaris"
        >
          <template #prepend><IconPlus :size="14" /></template>
          Tambah Item
        </v-btn>
        <v-btn
          v-if="bisaAjukan"
          size="small"
          color="primary"
          variant="tonal"
          :loading="isSubmitting"
          :disabled="isSaving || isLoading"
          @click="mintaAjukan"
        >
          <template #prepend><IconSend :size="14" /></template>
          {{ isEditMode ? "Ajukan ke Audit" : "Simpan & Ajukan" }}
        </v-btn>
        <v-btn
          v-if="isEditMode && form.permissions.bisaDuplikasi"
          size="small"
          color="primary"
          variant="tonal"
          :loading="isDuplicating"
          @click="handleDuplicate"
        >
          <template #prepend><IconCopy :size="14" /></template>
          Duplikasi ke Draft
        </v-btn>
        <v-spacer />
        <v-btn size="small" variant="text" @click="bukaSemua">Buka Semua</v-btn>
        <v-btn size="small" variant="text" @click="tutupSemua"
          >Tutup Semua</v-btn
        >
      </div>

      <div class="rk-table-wrap">
        <table class="rk-table">
          <thead>
            <tr>
              <th style="width: 34px"></th>
              <th style="width: 38px" class="text-center">#</th>
              <th style="min-width: 240px">Judul Singkat</th>
              <th style="width: 220px">Modul / Menu</th>
              <th style="width: 72px" class="text-center">Gambar</th>
              <th style="width: 122px" class="text-center">Status</th>
              <th style="width: 62px" class="text-center">Aksi</th>
            </tr>
          </thead>

          <tbody v-for="(it, idx) in form.items" :key="it.localKey">
            <tr class="sup-row">
              <td class="td-ctr">
                <button
                  type="button"
                  class="btn-exp"
                  @click="toggleBaris(it.localKey)"
                >
                  <IconChevronDown v-if="isBuka(it.localKey)" :size="14" />
                  <IconChevronRight v-else :size="14" />
                </button>
              </td>
              <td class="td-ctr">
                <b>{{ idx + 1 }}</b>
              </td>
              <td class="td-inp">
                <input
                  v-model="it.judul"
                  class="cell"
                  maxlength="100"
                  :placeholder="
                    isKomplain
                      ? 'Mis: Perbaikan error cetak SPK, salah hitung total...'
                      : 'Mis: Permintaan dashboard stok, tambah filter laporan...'
                  "
                  title="Tulis ringkasan inti dalam 1 kalimat singkat (contoh: Perbaikan error..., Permintaan dashboard...)"
                  :disabled="!it.bisaEdit"
                />
              </td>
              <td class="td-inp">
                <div class="igrp-cell">
                  <input
                    v-model="it.modul"
                    class="cell"
                    maxlength="100"
                    placeholder="Pilih / ketik modul"
                    :disabled="!it.bisaEdit"
                  />
                  <button
                    v-if="it.bisaEdit"
                    type="button"
                    class="blkp-cell"
                    title="Cari dari daftar menu"
                    @click="openMenuModal(idx)"
                  >
                    <IconSearch :size="13" color="#1565c0" />
                  </button>
                </div>
              </td>
              <td class="td-ctr">
                {{
                  lampiranByTipe(it, "PENGAJU").length +
                  it.pendingPengaju.length
                }}
                <span
                  v-if="lampiranByTipe(it, 'BUKTI_EDP').length"
                  class="sub-muted"
                >
                  (+{{ lampiranByTipe(it, "BUKTI_EDP").length }})
                </span>
              </td>
              <td class="td-ctr">
                <span class="badge-st" :class="statusClass(it.statusItem)">
                  {{ it.statusItem }}
                </span>
              </td>
              <td class="td-ctr">
                <button
                  v-if="it.bisaBatal"
                  type="button"
                  class="btn-del"
                  title="Batalkan item"
                  @click="openBatalItem(it)"
                >
                  <IconBan :size="14" />
                </button>
                <button
                  v-if="it.bisaEdit"
                  type="button"
                  class="btn-del"
                  title="Hapus item"
                  @click="hapusBaris(idx)"
                >
                  <IconTrash :size="14" />
                </button>
              </td>
            </tr>

            <tr v-if="isBuka(it.localKey)" class="sub-row">
              <td></td>
              <td
                colspan="6"
                class="detail-td"
                @paste="onPasteBaris($event, it)"
              >
                <div class="judul-tip">
                  <template v-if="isKomplain">
                    <b>Tips Judul Singkat:</b> tulis inti kendala, mis.
                    <i>Perbaikan error simpan invoice</i>,
                    <i>Salah hitung total SPK</i>,
                    <i>Gagal cetak surat jalan</i>.
                  </template>
                  <template v-else>
                    <b>Tips Judul Singkat:</b> tulis inti kebutuhan, mis.
                    <i>Permintaan dashboard omzet</i>,
                    <i>Tambah filter tanggal di laporan</i>,
                    <i>Export Excel rekap piutang</i>.
                  </template>
                </div>

                <div class="det-grid-2">
                  <div class="f-field">
                    <label class="f-lbl">No. Ref Transaksi (Opsional)</label>
                    <input
                      v-model="it.noRefTransaksi"
                      class="f-inp"
                      maxlength="100"
                      placeholder="mis. SPK / SO / INV / SJ"
                      :disabled="!it.bisaEdit"
                    />
                  </div>
                  <div class="f-field">
                    <label class="f-lbl">
                      {{
                        isKomplain
                          ? "Waktu Kejadian (Opsional)"
                          : "Target Tanggal Harapan (Opsional)"
                      }}
                    </label>
                    <input
                      v-if="isKomplain"
                      v-model="it.waktuKejadian"
                      type="datetime-local"
                      class="f-inp"
                      :disabled="!it.bisaEdit"
                    />
                    <input
                      v-else
                      v-model="it.targetTgl"
                      type="date"
                      class="f-inp"
                      :disabled="!it.bisaEdit"
                    />
                  </div>
                </div>

                <div class="det-grid-2">
                  <div class="f-field">
                    <label class="f-lbl">
                      {{
                        isKomplain
                          ? "Isi Pengajuan / Kronologi Masalah"
                          : "Isi Pengajuan / Alur Fitur yang Diinginkan"
                      }}
                      <span class="req">*</span>
                    </label>
                    <textarea
                      v-model="it.isi"
                      class="f-inp f-area"
                      rows="3"
                      :disabled="!it.bisaEdit"
                      placeholder="Jelaskan detail masalah atau kebutuhan fitur..."
                    />
                  </div>
                  <div class="f-field">
                    <label class="f-lbl">
                      {{
                        isKomplain
                          ? "Hasil yang Seharusnya Terjadi (Opsional)"
                          : "Manfaat Bisnis / Masalah Terpecahkan (Opsional)"
                      }}
                    </label>
                    <textarea
                      v-model="it.harapanManfaat"
                      class="f-inp f-area"
                      rows="3"
                      :disabled="!it.bisaEdit"
                    />
                  </div>
                </div>

                <!-- Lampiran Pengaju -->
                <div class="attach-box">
                  <div class="attach-head">
                    <IconPhoto :size="13" />
                    <span>
                      Lampiran Pengaju
                      <span v-if="isKomplain" class="req">*</span>
                      ({{
                        lampiranByTipe(it, "PENGAJU").length +
                        it.pendingPengaju.length
                      }}/{{ MAX_FILES }})
                    </span>
                  </div>

                  <div
                    v-if="it.bisaUploadPengaju"
                    class="drop-zone"
                    :class="{ 'drop-active': it.isDragPengaju }"
                    @dragover.prevent="it.isDragPengaju = true"
                    @dragleave.prevent="it.isDragPengaju = false"
                    @drop.prevent="onDropFiles($event, it, 'PENGAJU')"
                  >
                    <label class="pick-btn">
                      <IconUpload :size="12" />
                      Pilih Gambar
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        hidden
                        @change="onFilePick($event, it, 'PENGAJU')"
                      />
                    </label>
                    <span class="drop-hint">
                      drag &amp; drop atau <b>Ctrl+V</b> di baris ini
                      (JPG/PNG/WEBP, maks 3 MB)
                    </span>
                    <v-progress-circular
                      v-if="it.isUploadingPengaju"
                      indeterminate
                      size="14"
                      width="2"
                      color="primary"
                    />
                  </div>

                  <div
                    v-if="
                      lampiranByTipe(it, 'PENGAJU').length > 0 ||
                      it.pendingPengaju.length > 0
                    "
                    class="thumb-grid"
                  >
                    <div
                      v-for="lamp in lampiranByTipe(it, 'PENGAJU')"
                      :key="lamp.Id"
                      class="thumb-item"
                    >
                      <img
                        :src="getImageUrl(lamp.Path)"
                        :alt="lamp.NamaAsli"
                        @click="
                          openLightbox(getImageUrl(lamp.Path), lamp.NamaAsli)
                        "
                      />
                      <button
                        v-if="it.bisaUploadPengaju"
                        type="button"
                        class="thumb-del"
                        :disabled="actionLoadingKey === `lamp-${lamp.Id}`"
                        @click="hapusLampiranServer(it, lamp)"
                      >
                        <IconX :size="11" />
                      </button>
                      <div class="thumb-name" :title="lamp.NamaAsli">
                        {{ lamp.NamaAsli }}
                      </div>
                    </div>

                    <div
                      v-for="pf in it.pendingPengaju"
                      :key="pf.uid"
                      class="thumb-item thumb-pending"
                    >
                      <img
                        :src="pf.previewUrl"
                        :alt="pf.file.name"
                        @click="openLightbox(pf.previewUrl, pf.file.name)"
                      />
                      <button
                        type="button"
                        class="thumb-del"
                        @click="hapusPending(it, pf.uid)"
                      >
                        <IconX :size="11" />
                      </button>
                      <div class="thumb-name" :title="pf.file.name">
                        (belum simpan) {{ pf.file.name }}
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Info Batal -->
                <div
                  v-if="it.statusItem === 'BATAL'"
                  class="panel-box panel-batal"
                >
                  <div class="panel-title">
                    <IconBan :size="14" /> Dibatalkan oleh
                    {{ it.userBatal || "-" }} ({{ fmtDateTime(it.tglBatal) }})
                  </div>
                  <div>{{ it.alasanBatal }}</div>
                </div>

                <!-- Panel Audit -->
                <div
                  v-if="it.bisaAudit || it.userAudit"
                  class="panel-box panel-audit"
                >
                  <div class="panel-title">
                    <IconShieldCheck :size="14" /> Tindak Lanjut Audit
                    <span v-if="it.userAudit" class="sub-muted">
                      ({{ it.userAudit }} · {{ fmtDateTime(it.tglAudit) }})
                    </span>
                  </div>

                  <template v-if="it.bisaAudit">
                    <div class="f-field">
                      <label class="f-lbl"
                        >Alasan Penolakan (wajib jika Ditolak)</label
                      >
                      <input
                        v-model="it.draftAlasanTolak"
                        class="f-inp"
                        placeholder="Diisi bila item ditolak"
                      />
                    </div>
                    <div class="f-field mt-1">
                      <label class="f-lbl"
                        >Catatan Review Audit (Opsional)</label
                      >
                      <textarea
                        v-model="it.draftCatatanAudit"
                        class="f-inp f-area"
                        rows="2"
                      />
                    </div>
                    <div class="panel-actions">
                      <v-btn
                        size="small"
                        color="error"
                        variant="tonal"
                        :loading="actionLoadingKey === `audit-${it.id}-DITOLAK`"
                        @click="submitAuditItem(it, 'DITOLAK')"
                      >
                        <template #prepend><IconX :size="14" /></template>
                        Tolak
                      </v-btn>
                      <v-btn
                        size="small"
                        color="primary"
                        variant="flat"
                        :loading="
                          actionLoadingKey === `audit-${it.id}-DITINDAKLANJUTI`
                        "
                        @click="submitAuditItem(it, 'DITINDAKLANJUTI')"
                      >
                        <template #prepend><IconCheck :size="14" /></template>
                        Teruskan ke EDP
                      </v-btn>
                    </div>
                  </template>

                  <template v-else>
                    <div v-if="it.alasanTolak" class="rk-txt-err">
                      <b>Alasan Penolakan:</b> {{ it.alasanTolak }}
                    </div>
                    <div v-if="it.catatanAudit">
                      <b>Catatan Audit:</b> {{ it.catatanAudit }}
                    </div>
                    <div
                      v-if="!it.alasanTolak && !it.catatanAudit"
                      class="sub-muted"
                    >
                      Diteruskan tanpa catatan tambahan.
                    </div>
                  </template>
                </div>

                <!-- Panel EDP -->
                <div
                  v-if="
                    it.bisaEdp ||
                    it.picEdp ||
                    it.catatanEdp ||
                    lampiranByTipe(it, 'BUKTI_EDP').length > 0
                  "
                  class="panel-box panel-edp"
                >
                  <div class="panel-title">
                    <IconTool :size="14" /> Pengerjaan EDP
                    <span v-if="it.tglMulai" class="sub-muted">
                      Mulai: {{ fmtDateTime(it.tglMulai) }}
                      <template v-if="it.tglSelesai">
                        · Selesai: {{ fmtDateTime(it.tglSelesai) }}
                      </template>
                    </span>
                  </div>

                  <template v-if="it.bisaEdp">
                    <div class="det-grid-3">
                      <div class="f-field">
                        <label class="f-lbl">PIC EDP</label>
                        <select v-model="it.draftPicEdp" class="f-inp">
                          <option value="">-- Pilih PIC --</option>
                          <option
                            v-for="p in picEdpList"
                            :key="p.kode"
                            :value="p.kode"
                          >
                            {{ p.nama }} ({{ p.kode }})
                          </option>
                        </select>
                      </div>
                      <div class="f-field">
                        <label class="f-lbl">Tahap</label>
                        <select v-model="it.draftTahapEdp" class="f-inp">
                          <option
                            v-for="t in TAHAP_OPTIONS"
                            :key="t"
                            :value="t"
                          >
                            {{ t }}
                          </option>
                        </select>
                      </div>
                      <div class="f-field">
                        <label class="f-lbl">Estimasi Selesai</label>
                        <input
                          v-model="it.draftEstimasiSelesai"
                          type="date"
                          class="f-inp"
                        />
                      </div>
                    </div>

                    <div class="slider-row">
                      <label class="f-lbl mb-0">
                        Progress: <b>{{ it.draftProgressPct }}%</b>
                      </label>
                      <input
                        v-model.number="it.draftProgressPct"
                        type="range"
                        min="0"
                        max="99"
                        step="5"
                        class="range-inp"
                      />
                    </div>

                    <div class="f-field">
                      <label class="f-lbl">
                        Catatan Pengerjaan / Penyelesaian (wajib saat Selesai)
                      </label>
                      <textarea
                        v-model="it.draftCatatanEdp"
                        class="f-inp f-area"
                        rows="2"
                      />
                    </div>

                    <div class="panel-actions">
                      <v-btn
                        size="small"
                        color="primary"
                        variant="tonal"
                        :loading="actionLoadingKey === `edp-${it.id}-PROGRESS`"
                        @click="kirimUpdateEdp(it, 'PROGRESS')"
                      >
                        <template #prepend
                          ><IconDeviceFloppy :size="14"
                        /></template>
                        Simpan Progress
                      </v-btn>
                      <v-btn
                        size="small"
                        color="success"
                        variant="flat"
                        :loading="actionLoadingKey === `edp-${it.id}-SELESAI`"
                        @click="openSelesaiConfirm(it)"
                      >
                        <template #prepend><IconCheck :size="14" /></template>
                        Tandai Selesai
                      </v-btn>
                    </div>
                  </template>

                  <template v-else>
                    <div class="edp-ro">
                      <span
                        ><b>PIC:</b>
                        {{ it.picEdpNama || it.picEdp || "-" }}</span
                      >
                      <span>
                        <b>Progress:</b> {{ it.progressPct }}%
                        {{ it.tahapEdp ? `(${it.tahapEdp})` : "" }}
                      </span>
                      <span v-if="it.estimasiSelesai">
                        <b>Estimasi:</b> {{ fmtTgl(it.estimasiSelesai) }}
                      </span>
                    </div>
                    <div v-if="it.catatanEdp" class="mt-1">
                      <b>Catatan EDP:</b> {{ it.catatanEdp }}
                    </div>
                  </template>

                  <div
                    v-if="
                      it.bisaUploadEdp ||
                      lampiranByTipe(it, 'BUKTI_EDP').length > 0
                    "
                    class="attach-box mt-2"
                  >
                    <div class="attach-head">
                      <IconPhoto :size="13" />
                      <span>
                        Bukti Penyelesaian EDP ({{
                          lampiranByTipe(it, "BUKTI_EDP").length
                        }}/{{ MAX_FILES }})
                      </span>
                    </div>

                    <div
                      v-if="it.bisaUploadEdp"
                      class="drop-zone"
                      :class="{ 'drop-active': it.isDragEdp }"
                      @dragover.prevent="it.isDragEdp = true"
                      @dragleave.prevent="it.isDragEdp = false"
                      @drop.prevent="onDropFiles($event, it, 'BUKTI_EDP')"
                    >
                      <label class="pick-btn">
                        <IconUpload :size="12" />
                        Upload Bukti EDP
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          hidden
                          @change="onFilePick($event, it, 'BUKTI_EDP')"
                        />
                      </label>
                      <span class="drop-hint">drag &amp; drop / Ctrl+V</span>
                      <v-progress-circular
                        v-if="it.isUploadingEdp"
                        indeterminate
                        size="14"
                        width="2"
                        color="primary"
                      />
                    </div>

                    <div
                      v-if="lampiranByTipe(it, 'BUKTI_EDP').length > 0"
                      class="thumb-grid"
                    >
                      <div
                        v-for="lamp in lampiranByTipe(it, 'BUKTI_EDP')"
                        :key="lamp.Id"
                        class="thumb-item"
                      >
                        <img
                          :src="getImageUrl(lamp.Path)"
                          :alt="lamp.NamaAsli"
                          @click="
                            openLightbox(getImageUrl(lamp.Path), lamp.NamaAsli)
                          "
                        />
                        <button
                          v-if="it.bisaUploadEdp"
                          type="button"
                          class="thumb-del"
                          :disabled="actionLoadingKey === `lamp-${lamp.Id}`"
                          @click="hapusLampiranServer(it, lamp)"
                        >
                          <IconX :size="11" />
                        </button>
                        <div class="thumb-name" :title="lamp.NamaAsli">
                          {{ lamp.NamaAsli }}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>

          <tbody v-if="!form.items.length">
            <tr>
              <td colspan="7" class="text-center text-grey py-4 font-italic">
                Belum ada poin pengajuan. Klik "Tambah Item" untuk menambahkan.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Riwayat Log -->
      <div v-if="form.logs.length > 0" class="rk-log-box">
        <div class="rk-log-head" @click="showLog = !showLog">
          <IconHistory :size="14" />
          <span>Riwayat Status &amp; Aktivitas ({{ form.logs.length }})</span>
          <v-spacer />
          <IconChevronDown v-if="showLog" :size="14" />
          <IconChevronRight v-else :size="14" />
        </div>
        <div v-if="showLog" class="rk-log-scroll">
          <table class="mini-table">
            <thead>
              <tr>
                <th style="width: 125px">Waktu</th>
                <th style="width: 140px">User</th>
                <th style="width: 110px">Bagian</th>
                <th style="width: 125px">Aksi</th>
                <th style="width: 145px">Transisi</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="lg in form.logs" :key="lg.Id">
                <td>{{ fmtDateTime(lg.CreatedAt) }}</td>
                <td>{{ lg.UserNama }}</td>
                <td>{{ judulItemByLog(lg.DtlId) }}</td>
                <td>
                  <b>{{ lg.Aksi }}</b>
                </td>
                <td>
                  <template v-if="lg.StatusKe">
                    {{ lg.StatusDari || "-" }} → <b>{{ lg.StatusKe }}</b>
                  </template>
                  <template v-else>-</template>
                </td>
                <td class="log-wrap">{{ lg.Catatan || "-" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </BaseForm>

  <!-- Modal Search Menu (tmenu) -->
  <MenuSearchModal v-model="showMenuModal" @selected="selectMenu" />

  <!-- Dialog Konfirmasi Ajukan ke Audit -->
  <v-dialog v-model="showAjukanDialog" max-width="420px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="pa-3 text-subtitle-1 text-white bg-primary">
        Konfirmasi Ajukan ke Audit
      </v-card-title>
      <v-card-text class="pa-4">
        Simpan dan ajukan poin <b>DRAFT</b> pada pengajuan ini ke bagian Audit?
        Setelah diajukan, isi &amp; lampiran pengaju tidak bisa diubah.
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="showAjukanDialog = false">Batal</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :loading="isSubmitting"
          @click="confirmAjukan"
        >
          Ya, Ajukan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Dialog Batalkan Item -->
  <v-dialog v-model="showBatalItem" max-width="440px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="pa-3 text-subtitle-1 text-white bg-error">
        Batalkan Item #{{ batalTarget?.urut }}
      </v-card-title>
      <v-card-text class="pa-4">
        <div class="mb-2" style="font-size: 12px">
          <b>{{ batalTarget?.judul }}</b>
        </div>
        <div class="f-field">
          <label class="f-lbl"
            >Alasan Pembatalan <span class="req">*</span></label
          >
          <textarea
            v-model="batalAlasan"
            class="f-inp f-area"
            rows="3"
            placeholder="Wajib diisi..."
          />
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="showBatalItem = false">Tutup</v-btn>
        <v-btn
          color="error"
          variant="elevated"
          :loading="actionLoadingKey === `batal-${batalTarget?.id}`"
          @click="confirmBatalItem"
        >
          Ya, Batalkan
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Dialog Konfirmasi Selesai EDP -->
  <v-dialog v-model="showSelesaiDialog" max-width="420px" persistent>
    <v-card class="rounded-lg">
      <v-card-title class="pa-3 text-subtitle-1 text-white bg-success">
        Konfirmasi Selesai — Item #{{ selesaiTarget?.urut }}
      </v-card-title>
      <v-card-text class="pa-4" style="font-size: 12px">
        Tandai item <b>{{ selesaiTarget?.judul }}</b> sebagai
        <b>SELESAI</b> (100%)?
        <div class="mt-2 sub-muted">
          <b>Catatan:</b> {{ selesaiTarget?.draftCatatanEdp }}
        </div>
      </v-card-text>
      <v-card-actions class="pa-3 border-t bg-grey-lighten-4">
        <v-spacer />
        <v-btn variant="text" @click="showSelesaiDialog = false">Batal</v-btn>
        <v-btn
          color="success"
          variant="elevated"
          :loading="actionLoadingKey === `edp-${selesaiTarget?.id}-SELESAI`"
          @click="selesaiTarget && kirimUpdateEdp(selesaiTarget, 'SELESAI')"
        >
          Ya, Selesai
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <!-- Dialog Lightbox Preview -->
  <v-dialog v-model="showLightbox" max-width="960px">
    <v-card class="rounded-lg">
      <v-card-title class="pa-2 px-3 d-flex align-center text-white bg-primary">
        <span class="text-caption font-weight-bold text-truncate">{{
          lightboxTitle
        }}</span>
        <v-spacer />
        <button class="lb-close" @click="showLightbox = false">✕</button>
      </v-card-title>
      <v-card-text class="pa-2 bg-grey-darken-4 text-center">
        <img :src="lightboxSrc" :alt="lightboxTitle" class="lightbox-img" />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.rk-banner {
  background: #c62828;
  color: white;
  font-weight: 700;
  font-size: 11px;
  text-align: center;
  border-radius: 6px;
  padding: 6px 10px;
  margin-bottom: 10px;
}
.rk-left {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.f-field {
  min-width: 0;
}
.f-lbl {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #424242;
  margin-bottom: 3px;
}
.req {
  color: #e53935;
}
.f-inp {
  width: 100%;
  height: 30px;
  border: 1px solid #bdbdbd;
  border-radius: 3px;
  padding: 0 8px;
  font-size: 12px;
  outline: none;
  background: white;
  box-sizing: border-box;
  font-family: inherit;
}
.f-inp:focus {
  border-color: #1565c0;
}
.f-inp:disabled,
.f-inp:read-only {
  background: #f5f5f5;
  color: #616161;
}
.f-area {
  height: auto;
  padding: 5px 8px;
  resize: vertical;
  font-family: inherit;
  line-height: 1.35;
}

.jenis-note {
  font-size: 10.5px;
  line-height: 1.35;
  padding: 6px 8px;
  border-radius: 4px;
}
.jenis-komplain {
  background: #ffebee;
  color: #b71c1c;
  border: 1px solid #ffcdd2;
}
.jenis-update {
  background: #e3f2fd;
  color: #0d47a1;
  border: 1px solid #bbdefb;
}

.rk-ringkas {
  border-top: 1px solid #e0e0e0;
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.rk-ringkas-row {
  display: flex;
  justify-content: space-between;
  color: #424242;
}
.rk-ringkas-total {
  margin-top: 4px;
  padding: 6px 8px;
  background: #1565c0;
  color: white;
  border-radius: 4px;
  font-size: 12px;
}
.rk-ringkas-total b {
  color: #90caf9;
}

.rk-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex: none;
}

.rk-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  background: white;
}
.rk-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
}
.rk-table thead th {
  background: #1565c0;
  color: white;
  font-weight: 600;
  padding: 5px;
  position: sticky;
  top: 0;
  font-size: 11px;
  border: 1px solid #0d47a1;
  white-space: nowrap;
  z-index: 2;
}
.rk-table td {
  border: 1px solid #eeeeee;
}
.rk-table .sup-row td {
  background: #f5f9ff;
  border-bottom: 1px solid #cfd8dc;
}
.rk-table .sub-row > td {
  padding: 0;
  background: white;
}
.detail-td {
  padding: 10px 12px !important;
  display: table-cell;
}

.btn-exp {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px;
  color: #455a64;
  display: inline-flex;
}
.td-ctr {
  text-align: center;
  padding: 3px 5px;
  font-size: 11px;
  white-space: nowrap;
}
.td-inp {
  padding: 0;
}
.cell {
  width: 100%;
  height: 28px;
  border: none;
  background: transparent;
  outline: none;
  font-size: 11.5px;
  padding: 0 6px;
  font-family: inherit;
  color: #212121;
}
.cell:focus {
  background: #e3f2fd;
}
.cell:disabled {
  color: #616161;
}
.igrp-cell {
  display: flex;
  align-items: center;
  height: 28px;
}
.blkp-cell {
  width: 28px;
  min-width: 28px;
  height: 28px;
  background: #e3f2fd;
  border: none;
  border-left: 1px solid #cfd8dc;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.blkp-cell:hover {
  background: #bbdefb;
}

.btn-del {
  background: transparent;
  color: #d32f2f;
  border: none;
  cursor: pointer;
  padding: 2px 3px;
}
.btn-del:hover {
  background: #ffebee;
  border-radius: 3px;
}

.badge-st {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}
.st-draft {
  background: #eceff1;
  color: #455a64;
}
.st-diajukan {
  background: #e8eaf6;
  color: #283593;
}
.st-ditindaklanjuti {
  background: #ede7f6;
  color: #4527a0;
}
.st-progress {
  background: #e3f2fd;
  color: #1565c0;
}
.st-selesai {
  background: #e8f5e9;
  color: #2e7d32;
}
.st-ditolak {
  background: #ffebee;
  color: #c62828;
}
.st-batal {
  background: #f5f5f5;
  color: #757575;
}
.det-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.det-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 6px;
}
.judul-tip {
  font-size: 10.5px;
  color: #1565c0;
  background: #f5f9ff;
  border: 1px solid #bbdefb;
  border-radius: 3px;
  padding: 4px 8px;
  margin-bottom: 6px;
}
@media (max-width: 900px) {
  .det-grid-3,
  .det-grid-2 {
    grid-template-columns: 1fr;
  }
}

/* Lampiran */
.attach-box {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #cfd8dc;
}
.attach-head {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  color: #37474f;
  margin-bottom: 5px;
}
.drop-zone {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  border: 1px dashed #90a4ae;
  border-radius: 3px;
  padding: 5px 8px;
  background: #fafafa;
  margin-bottom: 6px;
}
.drop-active {
  background: #e3f2fd;
  border-color: #1565c0;
}
.pick-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #1565c0;
  color: white;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 3px;
  cursor: pointer;
}
.drop-hint {
  font-size: 10.5px;
  color: #607d8b;
}
.thumb-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.thumb-item {
  position: relative;
  width: 104px;
  border: 1px solid #cfd8dc;
  border-radius: 3px;
  overflow: hidden;
  background: white;
}
.thumb-pending {
  border-color: #e65100;
  border-style: dashed;
}
.thumb-item img {
  display: block;
  width: 104px;
  height: 76px;
  object-fit: cover;
  cursor: zoom-in;
}
.thumb-del {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: rgba(198, 40, 40, 0.9);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.thumb-name {
  font-size: 9.5px;
  padding: 2px 4px;
  color: #455a64;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Panels Audit / EDP / Batal */
.panel-box {
  margin-top: 8px;
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 11.5px;
}
.panel-title {
  display: flex;
  align-items: center;
  gap: 5px;
  font-weight: 700;
  font-size: 11px;
  margin-bottom: 6px;
}
.panel-batal {
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  color: #424242;
}
.panel-audit {
  background: #f5f9ff;
  border: 1px solid #90caf9;
}
.panel-edp {
  background: #eceff1;
  border: 1px solid #b0bec5;
}
.panel-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.slider-row {
  display: grid;
  grid-template-columns: 110px 1fr;
  align-items: center;
  gap: 8px;
  margin: 6px 0;
}
.range-inp {
  accent-color: #1565c0;
  width: 100%;
}
.edp-ro {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.rk-txt-err {
  color: #c62828;
}
.sub-muted {
  font-size: 10px;
  color: #607d8b;
  font-weight: 400;
}

/* Log Riwayat */
.rk-log-box {
  flex: none;
  margin-top: 8px;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  background: white;
}
.rk-log-head {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #cfd8dc;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 700;
  color: #37474f;
  cursor: pointer;
}
.rk-log-scroll {
  max-height: 150px;
  overflow: auto;
}
.mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.mini-table th {
  background: #f5f5f5;
  padding: 4px 8px;
  text-align: left;
  border-bottom: 1px solid #e0e0e0;
  font-size: 10px;
  font-weight: 700;
  position: sticky;
  top: 0;
  white-space: nowrap;
}
.mini-table td {
  padding: 4px 8px;
  border-bottom: 1px solid #f0f0f0;
  white-space: nowrap;
}
.log-wrap {
  white-space: normal !important;
}

.lb-close {
  background: transparent;
  border: none;
  color: white;
  font-size: 15px;
  cursor: pointer;
}
.lightbox-img {
  max-width: 100%;
  max-height: 78vh;
  object-fit: contain;
}
</style>
