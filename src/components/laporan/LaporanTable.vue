<script setup lang="ts" generic="T extends object, F extends object">
import { ref, computed, watch, onMounted, type Component } from "vue";
import { useRoute } from "vue-router";
import { useToast } from "vue-toastification";
import PageLayout from "@/components/PageLayout.vue";
import { useTabsStore } from "@/stores/tabsStore";
import {
  IconTable,
  IconFileSpreadsheet,
  IconX,
  IconRefresh,
  IconSearch,
  IconFilterOff,
  IconAdjustmentsHorizontal,
  IconFilter,
  IconChevronUp,
  IconChevronDown,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronLeft,
  IconChevronsRight,
  IconDatabaseOff,
} from "@tabler/icons-vue";
import { exportExcel, type ExcelColumn } from "@/utils/excelExport";
import { buatKopPreLines } from "@/utils/kopLaporan";
import type {
  LaporanKolom,
  LaporanExportOpsi,
  LaporanFooterTambahan,
} from "@/components/laporan/laporanTypes";
import {
  formatTanggal,
  formatTanggalSingkat,
  toExcelDate,
} from "@/utils/dateFormat";

const props = withDefaults(
  defineProps<{
    title: string;
    menuId: string;
    // Wajib unik per laporan: menuId dipakai bersama oleh banyak laporan
    storageId: string;
    icon?: Component;
    columns: LaporanKolom[];
    items: T[];
    // Nama field unik per baris, mis. "Nomor"
    rowKey: string;
    isLoading?: boolean;
    canExport?: boolean;
    searchPlaceholder?: string;
    // Satuan di label total, mis. "SPK" -> "TOTAL (77 SPK)"
    satuan?: string;
    showNo?: boolean;
    selectedKey?: string | null;
    // Warna latar satu baris penuh (hex "#RRGGBB"), layar dan Excel
    latarBaris?: (row: T) => string | undefined;
    // Filter milik view (periode, perusahaan, dll). Disimpan dan dipulihkan
    // lewat sessionStorage, sama seperti BaseBrowse.
    filterState?: F;
    // Baris footer tambahan di bawah TOTAL; menerima total per kolom
    // (sudah mengikuti pencarian dan filter kolom)
    footerTambahan?: (total: Record<string, number>) => LaporanFooterTambahan[];
    // Master-detail: tiap baris punya array baris detail di field `detailKey`.
    // Detail tampil saat baris di-expand; header detail mendukung band (group).
    // Excel: satu baris per baris detail; kolom induk ber-total tidak ikut.
    detailColumns?: LaporanKolom[];
    detailKey?: string;
    // Pagination (seperti template BaseBrowse)
    pagination?: boolean;
    itemsPerPage?: number;
  }>(),
  {
    items: () => [],
    isLoading: false,
    canExport: false,
    searchPlaceholder: "Cari data...",
    satuan: "baris",
    showNo: true,
    selectedKey: null,
    pagination: true,
    itemsPerPage: 50,
  },
);

const emit = defineEmits<{
  refresh: [];
  export: [];
  "row-dblclick": [row: T];
  "cell-click": [row: T, key: string];
  "update:selectedKey": [value: string | null];
  "update:filterState": [value: F];
}>();

const toast = useToast();
const route = useRoute();
const tabsStore = useTabsStore();
const tutup = () => tabsStore.closeTab(route.path);

const LEBAR_NO = 46;
const LEBAR_EXPAND = 30;
const adaDetail = computed(
  () => !!props.detailKey && (props.detailColumns?.length ?? 0) > 0,
);

// ── Helper ──
const dua = (v: number) => Math.round(v * 100) / 100;
// Intl.NumberFormat mahal dibuat; dipakai ulang agar render ribuan sel tidak lambat
const formatterAngka = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});
const fmtAngka = (v: number) => formatterAngka.format(v);
const kosong = (v: unknown) => v === null || v === undefined || v === "";
const baca = (row: object, key: string): unknown => Reflect.get(row, key);

// Teks yang tampil di sel (juga dipakai pencarian, filter kolom, dan Excel)
const teks = (row: object, k: LaporanKolom): string => {
  const v = baca(row, k.key);
  if (kosong(v)) return "";
  if (k.tipe === "date") return formatTanggal(String(v));
  if (k.tipe === "dateSingkat") return formatTanggalSingkat(String(v));
  if (k.tipe === "datetime") {
    // Potong string, tanpa konversi zona waktu
    const s = String(v);
    return `${formatTanggal(s.slice(0, 10))} ${s.slice(11, 16)}`.trim();
  }
  if (k.tipe === "number" || k.tipe === "currency") {
    return v === "-" ? "-" : fmtAngka(dua(Number(v) || 0));
  }
  return String(v);
};

const kunciBaris = (row: T): string => String(baca(row, props.rowKey));

// Warna teks per nilai sel (kolom.warna), mis. status Open merah
const warnaSel = (r: any, k: LaporanKolom) => {
  const latar = props.latarBaris?.(r);
  return { ...(latar ? { background: latar } : {}), ...warnaTeks(r, k) };
};
const warnaTeks = (r: any, k: LaporanKolom) => {
  const p = k.warnaPositif;
  if (p && Number(baca(r, k.key)) > 0)
    return { background: p.latar, color: p.teks, fontWeight: "700" };
  if (k.warnaTetap) return { color: k.warnaTetap, fontWeight: "700" };
  if (!k.warna) return {};
  const c = k.warna[String(baca(r, k.key) ?? "").toUpperCase()];
  return c ? { color: c, fontWeight: "700" } : {};
};

const kelasSel = (k: LaporanKolom): string => {
  const a =
    k.align ??
    (k.tipe === "number" || k.tipe === "currency" ? "right" : "left");
  return `a-${a}`;
};

// ── Blok kolom: kolom tunggal atau satu band utuh ──
interface Blok {
  id: string;
  group: string | null;
  cols: LaporanKolom[];
}

const kelompokBlok = (cols: LaporanKolom[]): Blok[] => {
  const hasil: Blok[] = [];
  for (const k of cols) {
    const akhir = hasil[hasil.length - 1];
    if (k.group) {
      // Hanya kolom berurutan dengan group sama yang digabung jadi satu band
      if (akhir && akhir.group === k.group) akhir.cols.push(k);
      else
        hasil.push({ id: `g:${k.group}:${k.key}`, group: k.group, cols: [k] });
    } else {
      hasil.push({ id: `c:${k.key}`, group: null, cols: [k] });
    }
  }
  return hasil;
};

const bloksDefault = computed<Blok[]>(() => kelompokBlok(props.columns));

const keyUrutan = computed(() => `laporan_order_${props.storageId}`);
const muatUrutan = (): string[] => {
  try {
    const raw = localStorage.getItem(keyUrutan.value);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
};
const urutan = ref<string[]>(muatUrutan());

const bloks = computed<Blok[]>(() => {
  if (urutan.value.length === 0) return bloksDefault.value;
  const peta = new Map(bloksDefault.value.map((b) => [b.id, b]));
  const hasil: Blok[] = [];
  for (const id of urutan.value) {
    const b = peta.get(id);
    if (b) {
      hasil.push(b);
      peta.delete(id);
    }
  }
  for (const b of peta.values()) hasil.push(b);
  return hasil;
});

const kolomDaun = computed(() => bloks.value.flatMap((b) => b.cols));
const adaGroup = computed(() => props.columns.some((k) => !!k.group));

const resetUrutan = () => {
  urutan.value = [];
  try {
    localStorage.removeItem(keyUrutan.value);
  } catch {
    /* abaikan */
  }
};

// ── Header: satu atau dua baris ──
interface SelHeader {
  id: string;
  blokId: string | null;
  kolom: LaporanKolom | null;
  band: string | null;
  rowspan: number;
  colspan: number;
  drag: boolean;
}

const barisHeader = computed<SelHeader[][]>(() => {
  const r1: SelHeader[] = [];
  const r2: SelHeader[] = [];
  const rs = adaGroup.value ? 2 : 1;
  if (adaDetail.value) {
    r1.push({
      id: "__exp",
      blokId: null,
      kolom: null,
      band: null,
      rowspan: rs,
      colspan: 1,
      drag: false,
    });
  }
  if (props.showNo) {
    r1.push({
      id: "__no",
      blokId: null,
      kolom: null,
      band: null,
      rowspan: rs,
      colspan: 1,
      drag: false,
    });
  }
  for (const b of bloks.value) {
    if (b.group) {
      r1.push({
        id: b.id,
        blokId: b.id,
        kolom: null,
        band: b.group,
        rowspan: 1,
        colspan: b.cols.length,
        drag: true,
      });
      for (const k of b.cols) {
        r2.push({
          id: `${b.id}:${k.key}`,
          blokId: b.id,
          kolom: k,
          band: null,
          rowspan: 1,
          colspan: 1,
          drag: false,
        });
      }
    } else {
      r1.push({
        id: b.id,
        blokId: b.id,
        kolom: b.cols[0],
        band: null,
        rowspan: rs,
        colspan: 1,
        drag: true,
      });
    }
  }
  return adaGroup.value ? [r1, r2] : [r1];
});

const rataHeader = (s: SelHeader): string => {
  if (s.kolom)
    return s.kolom.tipe === "number" || s.kolom.tipe === "currency"
      ? "a-center"
      : "a-left";
  return "a-center";
};

// ── Lebar kolom (resize) ──
const lebar = ref<Record<string, number>>({});
// Judul header (huruf kapital, tebal) + ikon urut/filter tidak boleh melebihi kolom,
// kalau tidak teksnya menimpa kolom di sebelahnya. Lebar kolom minimal mengikuti judulnya.
const LEBAR_HURUF_JUDUL = 7.8;
const LEBAR_IKON_JUDUL = 44;
const lebarMinJudul = (k: LaporanKolom) =>
  Math.ceil(String(k.title ?? "").length * LEBAR_HURUF_JUDUL + LEBAR_IKON_JUDUL);
const lebarKolom = (k: LaporanKolom) =>
  lebar.value[k.key] ?? Math.max(k.width, lebarMinJudul(k));
const lebarTabel = computed(
  () =>
    (adaDetail.value ? LEBAR_EXPAND : 0) +
    (props.showNo ? LEBAR_NO : 0) +
    kolomDaun.value.reduce((s, k) => s + lebarKolom(k), 0),
);

// ── Kolom sticky (beku di kiri) ──
const stickyLeftMap = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {};
  const hasSticky = props.columns.some(
    (c) => c.sticky === "left" || c.sticky === true,
  );
  if (!hasSticky) return map;

  let cur = 0;
  if (adaDetail.value) {
    map["__exp"] = cur;
    cur += LEBAR_EXPAND;
  }
  if (props.showNo) {
    map["__no"] = cur;
    cur += LEBAR_NO;
  }
  for (const k of kolomDaun.value) {
    if (k.sticky === "left" || k.sticky === true) {
      map[k.key] = cur;
      cur += lebarKolom(k);
    }
  }
  return map;
});

const lastStickyKey = computed<string | null>(() => {
  let last: string | null = null;
  for (const k of kolomDaun.value) {
    if (k.sticky === "left" || k.sticky === true) {
      last = k.key;
    }
  }
  return last;
});

const getStickyLeft = (s: SelHeader): number | undefined => {
  if (s.id === "__exp") return stickyLeftMap.value["__exp"];
  if (s.id === "__no") return stickyLeftMap.value["__no"];
  if (s.kolom) return stickyLeftMap.value[s.kolom.key];
  return undefined;
};

const isLastStickyHeader = (s: SelHeader): boolean => {
  if (s.kolom) return s.kolom.key === lastStickyKey.value;
  if (!lastStickyKey.value) {
    if (props.showNo) return s.id === "__no";
    if (adaDetail.value) return s.id === "__exp";
  }
  return false;
};

let resizing: { key: string; startX: number; startW: number } | null = null;
const mulaiResize = (key: string, e: MouseEvent) => {
  e.preventDefault();
  const th = (e.currentTarget as HTMLElement).closest("th");
  const awal = th ? th.getBoundingClientRect().width : (lebar.value[key] ?? 80);
  resizing = { key, startX: e.clientX, startW: awal };

  const gerak = (ev: MouseEvent) => {
    if (!resizing) return;
    const baru = Math.max(40, resizing.startW + ev.clientX - resizing.startX);
    lebar.value = { ...lebar.value, [resizing.key]: baru };
  };
  const lepas = () => {
    resizing = null;
    window.removeEventListener("mousemove", gerak);
    window.removeEventListener("mouseup", lepas);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  };
  document.body.style.cursor = "col-resize";
  document.body.style.userSelect = "none";
  window.addEventListener("mousemove", gerak);
  window.addEventListener("mouseup", lepas);
};

// ── Drag blok kolom (pointer) ──
const dragSrc = ref<string | null>(null);
const dragOver = ref<string | null>(null);

const onHeaderPointerDown = (s: SelHeader, e: PointerEvent) => {
  if (!s.drag || !s.blokId) return;
  if (!(e.target as HTMLElement).classList.contains("lp-drag")) return;
  dragSrc.value = s.blokId;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
};
const onHeaderPointerMove = (e: PointerEvent) => {
  if (!dragSrc.value) return;
  const th = document
    .elementsFromPoint(e.clientX, e.clientY)
    .find((el) => el.tagName === "TH" && el.hasAttribute("data-blok-id"));
  const id = th?.getAttribute("data-blok-id");
  dragOver.value = id && id !== dragSrc.value ? id : null;
};
const onHeaderPointerUp = () => {
  if (dragSrc.value && dragOver.value) {
    const ids = bloks.value.map((b) => b.id);
    const s = ids.indexOf(dragSrc.value);
    const t = ids.indexOf(dragOver.value);
    if (s !== -1 && t !== -1) {
      const baru = [...ids];
      baru.splice(s, 1);
      baru.splice(t, 0, dragSrc.value);
      urutan.value = baru;
      try {
        localStorage.setItem(keyUrutan.value, JSON.stringify(baru));
      } catch {
        /* abaikan */
      }
    }
  }
  dragSrc.value = null;
  dragOver.value = null;
};

// ── State tersimpan (sessionStorage) ──
interface StateTersimpan {
  search: string;
  filterState: unknown;
  sembunyi: Record<string, string[]>;
  currentPage?: number;
  perPage?: number;
}
const keyState = computed(() => `laporan_state_${props.storageId}`);
const muatState = (): StateTersimpan | null => {
  try {
    const raw = sessionStorage.getItem(keyState.value);
    return raw ? (JSON.parse(raw) as StateTersimpan) : null;
  } catch {
    return null;
  }
};
const tersimpan = muatState();

const cari = ref<string>(tersimpan?.search ?? "");
const currentPage = ref<number>(tersimpan?.currentPage ?? 1);
const perPage = ref<number>(tersimpan?.perPage ?? props.itemsPerPage);

// Nilai yang DISEMBUNYIKAN per kolom (nilai baru setelah refresh tampil otomatis)
const sembunyiKolom = ref<Record<string, Set<string>>>(
  Object.fromEntries(
    Object.entries(tersimpan?.sembunyi ?? {}).map(([k, v]) => [k, new Set(v)]),
  ),
);

const simpanState = () => {
  try {
    sessionStorage.setItem(
      keyState.value,
      JSON.stringify({
        search: cari.value,
        filterState: props.filterState ?? {},
        sembunyi: Object.fromEntries(
          Object.entries(sembunyiKolom.value).map(([k, v]) => [k, [...v]]),
        ),
        currentPage: currentPage.value,
        perPage: perPage.value,
      }),
    );
  } catch {
    /* abaikan */
  }
};
watch(
  [cari, () => props.filterState, sembunyiKolom, currentPage, perPage],
  simpanState,
  {
    deep: true,
    flush: "post",
  },
);

// Pulihkan filter milik view sebelum view melakukan fetch pertamanya
onMounted(() => {
  const fs = tersimpan?.filterState;
  if (fs && typeof fs === "object" && Object.keys(fs).length > 0) {
    emit("update:filterState", fs as F);
  }
});

// ── Pengurutan ──
const sortKey = ref<string | null>(null);
const sortAsc = ref(true);
const urutKolom = (key: string) => {
  if (sortKey.value !== key) {
    sortKey.value = key;
    sortAsc.value = true;
  } else if (sortAsc.value) {
    sortAsc.value = false;
  } else {
    sortKey.value = null;
  }
};

// localeCompare(locale, opsi) membuat Collator baru tiap panggilan (~9x lebih lambat); pakai satu
const kolatorId = new Intl.Collator("id", { numeric: true });
const bandingkan = (a: unknown, b: unknown, k: LaporanKolom): number => {
  if (kosong(a) || kosong(b))
    return kosong(a) === kosong(b) ? 0 : kosong(a) ? 1 : -1;
  if (k.tipe === "number") return (Number(a) || 0) - (Number(b) || 0);
  return kolatorId.compare(String(a), String(b));
};

// ── Filter kolom ──
// Nilai unik dihitung per kolom saat dropdown filternya dibuka, bukan semua kolom sekaligus.
// Cache dibuang tiap data atau definisi kolom berubah.
const cacheUnik = computed<Record<string, string[]>>(() => {
  void props.items;
  void props.columns;
  return {};
});
const nilaiUnikKolom = (key: string): string[] => {
  const cache = cacheUnik.value;
  if (cache[key]) return cache[key];
  const k = props.columns.find((c) => c.key === key);
  if (!k) return [];
  const peta = new Map<string, unknown>();
  for (const r of props.items) {
    const t = teks(r, k);
    if (!peta.has(t)) peta.set(t, baca(r, k.key));
  }
  return (cache[key] = [...peta.entries()]
    .sort((x, y) => bandingkan(x[1], y[1], k))
    .map((e) => e[0]));
};

const adaFilter = (key: string) => (sembunyiKolom.value[key]?.size ?? 0) > 0;
const jumlahFilterAktif = computed(
  () => Object.keys(sembunyiKolom.value).filter((k) => adaFilter(k)).length,
);

const kolomAktif = ref<string | null>(null);
const gayaDropdown = ref<Record<string, string>>({});
const cariDropdown = ref<Record<string, string>>({});

const nilaiDropdown = (key: string): string[] => {
  const q = (cariDropdown.value[key] ?? "").toLowerCase();
  const semua = nilaiUnikKolom(key);
  return q ? semua.filter((v) => v.toLowerCase().includes(q)) : semua;
};
const setSembunyi = (key: string, s: Set<string>) => {
  sembunyiKolom.value = { ...sembunyiKolom.value, [key]: s };
};
const toggleNilai = (key: string, val: string) => {
  const s = new Set(sembunyiKolom.value[key] ?? []);
  if (s.has(val)) s.delete(val);
  else s.add(val);
  setSembunyi(key, s);
};
// Mengetik di dropdown langsung menerapkan filter (ikon filter ikut menyala)
const onCariDropdown = (key: string, q: string) => {
  cariDropdown.value = { ...cariDropdown.value, [key]: q };
  const kecil = q.toLowerCase();
  const semua = nilaiUnikKolom(key);
  setSembunyi(
    key,
    kecil
      ? new Set(semua.filter((v) => !v.toLowerCase().includes(kecil)))
      : new Set(),
  );
};
const tampilkanSemua = (key: string) => {
  cariDropdown.value = { ...cariDropdown.value, [key]: "" };
  setSembunyi(key, new Set());
};
const sembunyikanSemua = (key: string) => {
  setSembunyi(key, new Set(nilaiUnikKolom(key)));
};
const bukaFilter = (key: string, e: MouseEvent) => {
  if (kolomAktif.value === key) {
    kolomAktif.value = null;
    return;
  }
  const th = (e.currentTarget as HTMLElement).closest("th");
  if (th) {
    const rect = th.getBoundingClientRect();
    gayaDropdown.value = {
      position: "fixed",
      top: `${rect.bottom + 2}px`,
      left: `${Math.min(rect.left, window.innerWidth - 240)}px`,
      zIndex: "9999",
    };
  }
  kolomAktif.value = key;
};
const tutupFilter = () => {
  kolomAktif.value = null;
};
const resetFilterKolom = () => {
  sembunyiKolom.value = {};
  cariDropdown.value = {};
};

// ── Data tampil: pencarian -> filter kolom -> urut ──
const kolomDetail = computed<LaporanKolom[]>(() => props.detailColumns ?? []);

const detailDari = (r: T): object[] => {
  if (!props.detailKey) return [];
  const v = baca(r, props.detailKey);
  return Array.isArray(v) ? v : [];
};
const cocokBaris = (r: T, q: string): boolean =>
  props.columns.some((k) => teks(r, k).toLowerCase().includes(q));
const cocokDetail = (d: object, q: string): boolean =>
  kolomDetail.value.some((k) => teks(d, k).toLowerCase().includes(q));

const terfilter = computed<T[]>(() => {
  let hasil = props.items;
  const q = cari.value.trim().toLowerCase();
  if (q) {
    hasil = hasil.filter(
      (r) => cocokBaris(r, q) || detailDari(r).some((d) => cocokDetail(d, q)),
    );
  }
  for (const [key, sembunyi] of Object.entries(sembunyiKolom.value)) {
    if (sembunyi.size === 0) continue;
    const k = props.columns.find((c) => c.key === key);
    if (!k) continue;
    hasil = hasil.filter((r) => !sembunyi.has(teks(r, k)));
  }
  return hasil;
});

const tampil = computed<T[]>(() => {
  const k = props.columns.find((c) => c.key === sortKey.value);
  if (!k) return terfilter.value;
  const arah = sortAsc.value ? 1 : -1;
  return [...terfilter.value].sort((x, y) => {
    const a = baca(x, k.key);
    const b = baca(y, k.key);
    // Nilai kosong selalu di bawah, apa pun arah urutnya
    if (kosong(a) || kosong(b)) return bandingkan(a, b, k);
    return arah * bandingkan(a, b, k);
  });
});

// ── Pagination (Identik dengan BaseBrowse) ──
const totalItems = computed(() => tampil.value.length);
const totalPages = computed(() => {
  if (!props.pagination || perPage.value === -1) return 1;
  return Math.max(1, Math.ceil(totalItems.value / perPage.value));
});
const pageStart = computed(() => {
  if (totalItems.value === 0) return 0;
  if (!props.pagination || perPage.value === -1) return 1;
  return (currentPage.value - 1) * perPage.value + 1;
});
const pageEnd = computed(() => {
  if (!props.pagination || perPage.value === -1) return totalItems.value;
  return Math.min(currentPage.value * perPage.value, totalItems.value);
});

const visiblePages = computed(() => {
  const total = totalPages.value;
  const cur = currentPage.value;
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  let start = Math.max(1, cur - 2);
  let end = Math.min(total, start + 4);
  if (end - start < 4) start = Math.max(1, end - 4);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
});

const goToPage = (p: number) => {
  currentPage.value = Math.max(1, Math.min(p, totalPages.value));
};

const jumpPageInput = ref<number | null>(null);
const onJumpPage = () => {
  if (jumpPageInput.value) {
    goToPage(jumpPageInput.value);
    jumpPageInput.value = null;
  }
};

const pagedItems = computed(() => {
  if (!props.pagination || perPage.value === -1) return tampil.value;
  const start = (currentPage.value - 1) * perPage.value;
  return tampil.value.slice(start, start + perPage.value);
});

const getNoUrut = (index: number) => {
  if (!props.pagination || perPage.value === -1) return index + 1;
  return (currentPage.value - 1) * perPage.value + index + 1;
};

watch(cari, () => {
  currentPage.value = 1;
});
watch(
  sembunyiKolom,
  () => {
    currentPage.value = 1;
  },
  { deep: true },
);
watch(
  () => props.items,
  () => {
    currentPage.value = 1;
  },
);
watch(totalPages, (tp) => {
  if (currentPage.value > tp) {
    currentPage.value = Math.max(1, tp);
  }
});

// ── Master-detail ──
const jumlahKolomTabel = computed(
  () =>
    kolomDaun.value.length + (props.showNo ? 1 : 0) + (adaDetail.value ? 1 : 0),
);

const barisHeaderDetail = computed(() => {
  const adaBand = kolomDetail.value.some((k) => !!k.group);
  const rs = adaBand ? 2 : 1;
  const r1: { id: string; judul: string; rowspan: number; colspan: number }[] =
    [];
  const r2: { id: string; judul: string; rowspan: number; colspan: number }[] =
    [];
  for (const b of kelompokBlok(kolomDetail.value)) {
    if (b.group) {
      r1.push({ id: b.id, judul: b.group, rowspan: 1, colspan: b.cols.length });
      for (const k of b.cols) {
        r2.push({
          id: `${b.id}:${k.key}`,
          judul: k.title,
          rowspan: 1,
          colspan: 1,
        });
      }
    } else {
      r1.push({ id: b.id, judul: b.cols[0].title, rowspan: rs, colspan: 1 });
    }
  }
  return adaBand ? [r1, r2] : [r1];
});
const lebarDetail = computed(() =>
  kolomDetail.value.reduce((s, k) => s + k.width, 0),
);

// Saat pencarian aktif dan baris induk tidak cocok, hanya detail yang cocok tampil
const detailTampil = (r: T): object[] => {
  const semua = detailDari(r);
  const q = cari.value.trim().toLowerCase();
  if (!q || cocokBaris(r, q)) return semua;
  return semua.filter((d) => cocokDetail(d, q));
};

const terbuka = ref<Set<string>>(new Set());
const toggleDetail = (r: T) => {
  const k = kunciBaris(r);
  const s = new Set(terbuka.value);
  if (s.has(k)) s.delete(k);
  else s.add(k);
  terbuka.value = s;
};
const semuaTerbuka = computed(
  () =>
    tampil.value.length > 0 &&
    tampil.value.every((r) => terbuka.value.has(kunciBaris(r))),
);
const toggleSemua = () => {
  terbuka.value = semuaTerbuka.value
    ? new Set()
    : new Set(tampil.value.map((r) => kunciBaris(r)));
};

// ── Footer total (mengikuti pencarian dan filter kolom) ──
const totalKolom = computed<Record<string, number>>(() => {
  const hasil: Record<string, number> = {};
  for (const k of props.columns) {
    if (!k.total) continue;
    hasil[k.key] = dua(
      terfilter.value.reduce((s, r) => s + (Number(baca(r, k.key)) || 0), 0),
    );
  }
  return hasil;
});
const awalTotal = computed(() => kolomDaun.value.findIndex((k) => k.total));
const spanLabel = computed(
  () =>
    (adaDetail.value ? 1 : 0) +
    (props.showNo ? 1 : 0) +
    (awalTotal.value === -1 ? kolomDaun.value.length : awalTotal.value),
);
const sisaFooter = computed(() =>
  awalTotal.value === -1 ? [] : kolomDaun.value.slice(awalTotal.value),
);
const stickyDataCols = computed(() =>
  kolomDaun.value.filter((k) => k.sticky === "left" || k.sticky === true),
);
const hasStickyDataCols = computed(() => stickyDataCols.value.length > 0);
const sisaFooterSticky = computed(() =>
  kolomDaun.value.slice(stickyDataCols.value.length),
);
const labelTotal = computed(
  () => `TOTAL (${terfilter.value.length} ${props.satuan})`,
);
const footerExtra = computed<LaporanFooterTambahan[]>(
  () => props.footerTambahan?.(totalKolom.value) ?? [],
);
const formatterDesimal = new Map<number, Intl.NumberFormat>();
const fmtDesimal = (v: number, d: number) => {
  let f = formatterDesimal.get(d);
  if (!f) {
    f = new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
    formatterDesimal.set(d, f);
  }
  return f.format(v);
};

// ── Pilih baris ──
const onKlikBaris = (r: T) => {
  emit("update:selectedKey", kunciBaris(r));
};
const clearSelection = () => emit("update:selectedKey", null);

// ── Export Excel (diturunkan dari definisi kolom, urutan default) ──
type NilaiExcel = string | number | Date | null;

const nilaiExcel = (row: object, k: LaporanKolom): NilaiExcel => {
  const v = baca(row, k.key);
  if (k.tipe === "number") return v === "-" ? "-" : dua(Number(v) || 0);
  if (k.tipe === "date") return toExcelDate(kosong(v) ? null : String(v));
  return teks(row, k);
};

const kolomExcelDari = (cols: LaporanKolom[]): ExcelColumn[] =>
  cols.map((k) => {
    const kolom: ExcelColumn = {
      header: k.group ?? k.title,
      key: k.key,
      width: k.excelWidth ?? Math.max(6, Math.round(k.width / 7)),
      align: k.align ?? (k.tipe === "number" ? "right" : "left"),
    };
    if (k.group) kolom.subHeader = k.title;
    if (k.tipe === "date") kolom.numFmt = "dd/mm/yyyy";
    if (k.numFmt) kolom.numFmt = k.numFmt;
    return kolom;
  });

const exportToExcel = async (opsi: LaporanExportOpsi) => {
  const data = tampil.value;
  if (data.length === 0) {
    toast.warning("Tidak ada data untuk diexport.");
    return;
  }
  try {
    // Master-detail: kolom induk non-total (diulang tiap baris) + kolom detail
    const kolomHitung: LaporanKolom[] = adaDetail.value
      ? [...props.columns.filter((k) => !k.total), ...kolomDetail.value]
      : props.columns;

    const kolomExcel: ExcelColumn[] = [];
    if (props.showNo) {
      kolomExcel.push({ header: "No", key: "__no", width: 6, align: "center" });
    }
    kolomExcel.push(...kolomExcelDari(kolomHitung));

    const baris: Record<string, NilaiExcel>[] = adaDetail.value
      ? data.flatMap((r) =>
          detailTampil(r).map((d) => {
            const o: Record<string, NilaiExcel> = {};
            for (const k of props.columns) {
              if (!k.total) o[k.key] = nilaiExcel(r, k);
            }
            for (const k of kolomDetail.value) o[k.key] = nilaiExcel(d, k);
            return o;
          }),
        )
      : data.map((r) => {
          const o: Record<string, NilaiExcel> = {};
          for (const k of props.columns) o[k.key] = nilaiExcel(r, k);
          return o;
        });
    if (baris.length === 0) {
      toast.warning("Tidak ada data untuk diexport.");
      return;
    }
    if (props.showNo) {
      baris.forEach((o, i) => {
        o.__no = i + 1;
      });
    }

    const pertamaBukanTotal = kolomHitung.find((k) => !k.total);
    const barisTotal: Record<string, NilaiExcel> = { _total: 1 };
    if (pertamaBukanTotal) barisTotal[pertamaBukanTotal.key] = "TOTAL";
    for (const k of kolomHitung) {
      if (!k.total) continue;
      barisTotal[k.key] = dua(
        baris.reduce((s, o) => s + (Number(o[k.key]) || 0), 0),
      );
    }
    baris.push(barisTotal);
    for (const f of footerExtra.value) {
      baris.push({ _total: 1, [f.labelKey]: f.label, [f.nilaiKey]: f.nilai });
    }
    const kunciSorot = new Set(
      kolomHitung.filter((k) => k.sorotPositif).map((k) => k.key),
    );

    const warnaKolom = new Map(
      kolomHitung.flatMap((k) =>
        k.warnaPositif ? [[k.key, k.warnaPositif] as const] : [],
      ),
    );

    await exportExcel(`${opsi.fileName}.xlsx`, [
      {
        sheetName: opsi.sheetName,
        columns: kolomExcel,
        rows: baris,
        preLines: buatKopPreLines(opsi.judul, opsi.periode),
        headerColor: "FFB27F",
        headerFontColor: "000000",
        zebra: false,
        autoFilter: false,
        rowStyleFn: (row: Record<string, NilaiExcel>) =>
          row._total ? { bold: true, fillColor: "FFE0B2" } : null,
        cellStyleFn: (row: Record<string, NilaiExcel>, key: string) => {
          if (row._total) return null;
          if (Number(row[key]) > 0) {
            const p = warnaKolom.get(key);
            if (p)
              return { fillColor: p.latar.slice(1), fontColor: p.teks.slice(1) };
            if (kunciSorot.has(key))
              return { fillColor: "FDB5D3", fontColor: "FF0000" };
          }
          const latar = props.latarBaris?.(row as unknown as T);
          return latar ? { fillColor: latar.slice(1) } : null;
        },
      },
    ]);
    toast.success("Berhasil export data.");
  } catch (e) {
    console.error(e);
    toast.error("Terjadi kesalahan saat export.");
  }
};

const updateFilter = (patch: Record<string, any>) => {
  if (props.filterState) {
    emit("update:filterState", { ...props.filterState, ...patch } as F);
  }
};

defineExpose({
  getFilteredItems: () => tampil.value,
  getPagedItems: () => pagedItems.value,
  exportToExcel,
  clearSelection,
});
</script>

<template>
  <PageLayout :title="title" :menu-id="menuId" :icon="icon ?? IconTable">
    <template #header-actions>
      <v-btn
        v-if="canExport"
        size="small"
        color="green"
        @click="emit('export')"
      >
        <template #prepend
          ><IconFileSpreadsheet :size="15" :stroke-width="1.7"
        /></template>
        Export
      </v-btn>
      <slot name="extra-actions" :selected-key="selectedKey" />
      <slot name="actions-trailing" />
      <v-btn size="small" variant="text" @click="tutup">
        <template #prepend><IconX :size="15" :stroke-width="2" /></template>
        Tutup
      </v-btn>
    </template>

    <div class="lp-content">
      <!-- Filter bar -->
      <div class="lp-filter">
        <slot name="filter-left" />
        <slot
          name="filter"
          :filter="filterState"
          :update-filter="updateFilter"
        />
        <v-text-field
          :model-value="cari"
          :placeholder="searchPlaceholder"
          variant="outlined"
          density="compact"
          hide-details
          clearable
          class="lp-search"
          @update:model-value="cari = $event ?? ''"
        >
          <template #prepend-inner>
            <IconSearch
              :size="15"
              :stroke-width="1.7"
              style="opacity: 0.55; margin-top: 1px"
            />
          </template>
        </v-text-field>
        <v-btn
          color="primary"
          variant="text"
          size="small"
          icon
          :loading="isLoading"
          @click="emit('refresh')"
        >
          <IconRefresh :size="18" :stroke-width="1.7" />
        </v-btn>
        <v-btn
          v-if="jumlahFilterAktif > 0"
          size="small"
          color="warning"
          variant="tonal"
          @click="resetFilterKolom"
        >
          <template #prepend
            ><IconFilterOff :size="15" :stroke-width="1.7"
          /></template>
          Reset Filter ({{ jumlahFilterAktif }})
        </v-btn>
        <v-btn
          v-if="urutan.length > 0"
          size="small"
          color="blue-grey"
          variant="tonal"
          title="Reset urutan kolom ke default"
          @click="resetUrutan"
        >
          <template #prepend><IconAdjustmentsHorizontal :size="15" /></template>
          Reset Kolom
        </v-btn>
        <v-btn
          v-if="adaDetail"
          size="small"
          variant="tonal"
          @click="toggleSemua"
        >
          <template #prepend>
            <IconChevronUp v-if="semuaTerbuka" :size="15" :stroke-width="1.7" />
            <IconChevronDown v-else :size="15" :stroke-width="1.7" />
          </template>
          {{ semuaTerbuka ? "Tutup Semua" : "Buka Semua" }}
        </v-btn>
        <v-spacer />
        <slot name="filter-right" />
      </div>

      <!-- Tabel -->
      <div class="lp-wrap">
        <table class="lp-table" :style="{ width: lebarTabel + 'px' }">
          <colgroup>
            <col v-if="adaDetail" :style="{ width: LEBAR_EXPAND + 'px' }" />
            <col v-if="showNo" :style="{ width: LEBAR_NO + 'px' }" />
            <col
              v-for="k in kolomDaun"
              :key="k.key"
              :style="{ width: lebarKolom(k) + 'px' }"
            />
          </colgroup>

          <thead>
            <tr v-for="(baris, bi) in barisHeader" :key="bi">
              <th
                v-for="s in baris"
                :key="s.id"
                :rowspan="s.rowspan"
                :colspan="s.colspan"
                :data-blok-id="s.blokId ?? undefined"
                class="lp-th"
                :class="[
                  bi === 0 ? 'lp-h1' : 'lp-h2',
                  rataHeader(s),
                  {
                    'lp-drag-over':
                      !!s.blokId &&
                      dragOver === s.blokId &&
                      dragSrc !== s.blokId,
                    'lp-dragging': !!s.blokId && dragSrc === s.blokId,
                    'lp-th-sticky': getStickyLeft(s) !== undefined,
                    'lp-sticky-last': isLastStickyHeader(s),
                  },
                ]"
                :style="
                  getStickyLeft(s) !== undefined
                    ? { left: getStickyLeft(s) + 'px' }
                    : undefined
                "
                @pointerdown="onHeaderPointerDown(s, $event)"
                @pointermove="onHeaderPointerMove"
                @pointerup="onHeaderPointerUp"
                @pointercancel="onHeaderPointerUp"
              >
                <div class="lp-th-inner">
                  <span
                    v-if="s.drag"
                    class="lp-drag"
                    title="Drag untuk memindahkan kolom"
                    >⠿</span
                  >
                  <template v-if="s.kolom">
                    <span
                      class="lp-title lp-sortable"
                      @click="urutKolom(s.kolom.key)"
                    >
                      {{ s.kolom.title }}
                      <IconChevronUp
                        v-if="sortKey === s.kolom.key && sortAsc"
                        :size="11"
                        class="lp-sort"
                      />
                      <IconChevronDown
                        v-else-if="sortKey === s.kolom.key"
                        :size="11"
                        class="lp-sort"
                      />
                    </span>
                    <button
                      type="button"
                      class="lp-fbtn"
                      :class="{ active: adaFilter(s.kolom.key) }"
                      title="Filter kolom"
                      @click.stop="bukaFilter(s.kolom.key, $event)"
                    >
                      <IconFilter
                        v-if="adaFilter(s.kolom.key)"
                        :size="10"
                        :stroke-width="2"
                      />
                      <IconAdjustmentsHorizontal
                        v-else
                        :size="10"
                        :stroke-width="2"
                      />
                    </button>
                  </template>
                  <span v-else-if="s.band" class="lp-title">{{ s.band }}</span>
                  <span v-else class="lp-title">{{
                    s.id === "__no" ? "No" : ""
                  }}</span>
                </div>
                <div
                  v-if="s.kolom"
                  class="lp-resize"
                  @mousedown.stop="mulaiResize(s.kolom.key, $event)"
                />
              </th>
            </tr>
          </thead>

          <tbody>
            <tr v-if="isLoading">
              <td :colspan="jumlahKolomTabel" class="lp-empty">
                Memuat data...
              </td>
            </tr>
            <tr v-else-if="tampil.length === 0">
              <td :colspan="jumlahKolomTabel" class="lp-empty">
                <IconDatabaseOff :size="28" :stroke-width="1.3" />
                <div>Tidak ada data.</div>
              </td>
            </tr>
            <template v-else>
              <template v-for="(r, i) in pagedItems" :key="kunciBaris(r)">
                <tr
                  :class="{ 'lp-sel': selectedKey === kunciBaris(r) }"
                  @click="onKlikBaris(r)"
                  @dblclick="emit('row-dblclick', r)"
                >
                  <td
                    v-if="adaDetail"
                    class="lp-exp"
                    :class="{
                      'lp-td-sticky': stickyLeftMap['__exp'] !== undefined,
                    }"
                    :style="
                      stickyLeftMap['__exp'] !== undefined
                        ? { left: stickyLeftMap['__exp'] + 'px' }
                        : undefined
                    "
                  >
                    <button
                      type="button"
                      class="lp-exp-btn"
                      title="Tampilkan / sembunyikan detail"
                      @click.stop="toggleDetail(r)"
                    >
                      <IconChevronDown
                        v-if="terbuka.has(kunciBaris(r))"
                        :size="14"
                      />
                      <IconChevronRight v-else :size="14" />
                    </button>
                  </td>
                  <td
                    v-if="showNo"
                    class="lp-no"
                    :class="{
                      'lp-td-sticky': stickyLeftMap['__no'] !== undefined,
                      'lp-sticky-last':
                        !lastStickyKey && stickyLeftMap['__no'] !== undefined,
                    }"
                    :style="
                      stickyLeftMap['__no'] !== undefined
                        ? { left: stickyLeftMap['__no'] + 'px' }
                        : undefined
                    "
                  >
                    {{ getNoUrut(i) }}
                  </td>
                  <td
                    v-for="k in kolomDaun"
                    :key="k.key"
                    :class="[
                      kelasSel(k),
                      { 'lp-neg': k.negativeRed && Number(baca(r, k.key)) < 0 },
                      {
                        'lp-kurang':
                          k.sorotPositif && Number(baca(r, k.key)) > 0,
                      },
                      {
                        'lp-td-sticky': stickyLeftMap[k.key] !== undefined,
                        'lp-sticky-last': k.key === lastStickyKey,
                      },
                    ]"
                    :style="[
                      stickyLeftMap[k.key] !== undefined
                        ? { left: stickyLeftMap[k.key] + 'px' }
                        : {},
                      warnaSel(r, k),
                    ]"
                    :title="teks(r, k)"
                  >
                    <span
                      v-if="k.link && teks(r, k) && teks(r, k) !== '-'"
                      class="lp-link"
                      @click.stop="emit('cell-click', r, k.key)"
                      >{{ teks(r, k) }}</span
                    >
                    <template v-else>{{ teks(r, k) }}</template>
                  </td>
                </tr>
                <tr
                  v-if="adaDetail && terbuka.has(kunciBaris(r))"
                  class="lp-dtl-row"
                >
                  <td :colspan="jumlahKolomTabel" class="lp-dtl-cell">
                    <table
                      class="lp-dtl"
                      :style="{ width: lebarDetail + 'px' }"
                    >
                      <colgroup>
                        <col
                          v-for="k in kolomDetail"
                          :key="k.key"
                          :style="{ width: k.width + 'px' }"
                        />
                      </colgroup>
                      <thead>
                        <tr v-for="(hb, hi) in barisHeaderDetail" :key="hi">
                          <th
                            v-for="h in hb"
                            :key="h.id"
                            :rowspan="h.rowspan"
                            :colspan="h.colspan"
                            class="lp-dth"
                          >
                            {{ h.judul }}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-if="detailTampil(r).length === 0">
                          <td :colspan="kolomDetail.length" class="a-center">
                            Tidak ada data detail.
                          </td>
                        </tr>
                        <tr v-for="(d, di) in detailTampil(r)" :key="di">
                          <td
                            v-for="k in kolomDetail"
                            :key="k.key"
                            :class="kelasSel(k)"
                            :title="teks(d, k)"
                          >
                            {{ teks(d, k) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
              </template>
            </template>
          </tbody>

          <tfoot>
            <tr :style="{ '--bt': footerExtra.length * 28 + 'px' }">
              <template v-if="hasStickyDataCols">
                <td
                  v-if="adaDetail"
                  class="lp-exp lp-td-sticky lp-tfoot-sticky"
                  :style="{ left: (stickyLeftMap['__exp'] ?? 0) + 'px' }"
                />
                <td
                  v-if="showNo"
                  class="lp-no lp-td-sticky lp-tfoot-sticky"
                  :style="{ left: (stickyLeftMap['__no'] ?? 0) + 'px' }"
                />
                <td
                  :colspan="stickyDataCols.length"
                  class="lp-td-sticky lp-sticky-last lp-tfoot-sticky a-left"
                  :style="{
                    left: (stickyLeftMap[stickyDataCols[0].key] ?? 0) + 'px',
                  }"
                >
                  {{ labelTotal }}
                </td>
                <td v-for="k in sisaFooterSticky" :key="k.key" class="a-right">
                  <template v-if="k.total">{{
                    fmtAngka(totalKolom[k.key] ?? 0)
                  }}</template>
                </td>
              </template>
              <template v-else>
                <td v-if="spanLabel > 0" :colspan="spanLabel" class="a-right">
                  {{ labelTotal }}
                </td>
                <td v-for="k in sisaFooter" :key="k.key" class="a-right">
                  <template v-if="k.total">{{
                    fmtAngka(totalKolom[k.key] ?? 0)
                  }}</template>
                </td>
              </template>
            </tr>
            <tr
              v-for="(f, fi) in footerExtra"
              :key="fi"
              :style="{ '--bt': (footerExtra.length - 1 - fi) * 28 + 'px' }"
            >
              <td
                v-if="adaDetail"
                class="lp-td-sticky lp-tfoot-sticky"
                :style="
                  stickyLeftMap['__exp'] !== undefined
                    ? { left: stickyLeftMap['__exp'] + 'px' }
                    : undefined
                "
              />
              <td
                v-if="showNo"
                class="lp-td-sticky lp-tfoot-sticky"
                :style="
                  stickyLeftMap['__no'] !== undefined
                    ? { left: stickyLeftMap['__no'] + 'px' }
                    : undefined
                "
              />
              <td
                v-for="k in kolomDaun"
                :key="k.key"
                class="a-right"
                :class="{
                  'lp-td-sticky lp-tfoot-sticky':
                    stickyLeftMap[k.key] !== undefined,
                  'lp-sticky-last': k.key === lastStickyKey,
                }"
                :style="
                  stickyLeftMap[k.key] !== undefined
                    ? { left: stickyLeftMap[k.key] + 'px' }
                    : undefined
                "
              >
                <template v-if="k.key === f.labelKey">{{ f.label }}</template>
                <template v-else-if="k.key === f.nilaiKey">{{
                  fmtDesimal(f.nilai, f.desimal ?? 2)
                }}</template>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- ── Custom Pagination (Identik dengan BaseBrowse) ── -->
      <div v-if="pagination" class="pagination-bar">
        <!-- Kiri: range info -->
        <span class="page-info">
          {{ pageStart }}–{{ pageEnd }} dari {{ totalItems }}
          {{ satuan || "data" }}
        </span>

        <v-spacer />

        <!-- Tengah: navigasi halaman -->
        <div class="page-controls">
          <button
            class="page-btn icon-btn"
            :disabled="currentPage === 1"
            title="Halaman pertama"
            @click="goToPage(1)"
          >
            <IconChevronsLeft :size="15" :stroke-width="2" />
          </button>
          <button
            class="page-btn icon-btn"
            :disabled="currentPage === 1"
            title="Sebelumnya"
            @click="goToPage(currentPage - 1)"
          >
            <IconChevronLeft :size="15" :stroke-width="2" />
          </button>

          <button
            v-for="p in visiblePages"
            :key="p"
            class="page-btn"
            :class="{ active: p === currentPage }"
            @click="goToPage(p)"
          >
            {{ p }}
          </button>

          <button
            class="page-btn icon-btn"
            :disabled="currentPage === totalPages"
            title="Berikutnya"
            @click="goToPage(currentPage + 1)"
          >
            <IconChevronRight :size="15" :stroke-width="2" />
          </button>
          <button
            class="page-btn icon-btn"
            :disabled="currentPage === totalPages"
            title="Halaman terakhir"
            @click="goToPage(totalPages)"
          >
            <IconChevronsRight :size="15" :stroke-width="2" />
          </button>

          <!-- Jump input -->
          <input
            v-model.number="jumpPageInput"
            type="number"
            class="jump-input"
            :placeholder="String(currentPage)"
            :min="1"
            :max="totalPages"
            title="Ketik nomor halaman lalu Enter"
            @keydown.enter="onJumpPage"
            @blur="onJumpPage"
          />
          <span class="page-of">dari {{ totalPages }}</span>
        </div>

        <v-spacer />

        <!-- Kanan: per page -->
        <div class="per-page-wrap">
          <span class="page-info">Per halaman</span>
          <select
            v-model.number="perPage"
            class="per-page-select"
            @change="currentPage = 1"
          >
            <option v-for="n in [25, 50, 100, 200]" :key="n" :value="n">
              {{ n }}
            </option>
            <option :value="-1">Semua</option>
          </select>
        </div>
      </div>

      <!-- Baris tambahan di bawah tabel (mis. ringkasan) -->
      <slot name="footer-extra" />
    </div>
  </PageLayout>

  <!-- Dropdown filter kolom: di-teleport ke body agar tidak terpotong -->
  <Teleport to="body">
    <template v-if="kolomAktif">
      <div class="lp-backdrop" @click="tutupFilter" />
      <div class="lp-dd" :style="gayaDropdown" @click.stop>
        <input
          :value="cariDropdown[kolomAktif] ?? ''"
          type="text"
          placeholder="Cari..."
          class="lp-dd-search"
          @input="
            onCariDropdown(
              kolomAktif,
              ($event.target as HTMLInputElement).value,
            )
          "
        />
        <div class="lp-dd-hint">
          {{ nilaiDropdown(kolomAktif).length }} dari
          {{ nilaiUnikKolom(kolomAktif).length }} nilai ditampilkan
        </div>
        <div class="lp-dd-actions">
          <button type="button" @click="tampilkanSemua(kolomAktif)">
            Tampilkan Semua
          </button>
          <span>|</span>
          <button
            type="button"
            class="lp-dd-danger"
            @click="sembunyikanSemua(kolomAktif)"
          >
            Sembunyikan Semua
          </button>
        </div>
        <div class="lp-dd-list">
          <label
            v-for="v in nilaiDropdown(kolomAktif)"
            :key="v"
            class="lp-dd-item"
          >
            <input
              type="checkbox"
              :checked="!sembunyiKolom[kolomAktif]?.has(v)"
              @change="toggleNilai(kolomAktif, v)"
            />
            <span>{{ v === "" ? "(Kosong)" : v }}</span>
          </label>
          <div
            v-if="nilaiDropdown(kolomAktif).length === 0"
            class="lp-dd-empty"
          >
            Tidak ada hasil
          </div>
        </div>
        <div class="lp-dd-footer">
          <button type="button" class="lp-dd-ok" @click="tutupFilter">
            OK
          </button>
        </div>
      </div>
    </template>
  </Teleport>
</template>

<style scoped>
.lp-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  flex: 1 1 0;
  min-height: 0;
  gap: 8px;
  padding: 8px;
  overflow: hidden;
  font-size: 11px;
}

/* ── Filter bar ── */
.lp-filter {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
  min-height: 50px;
  padding: 7px 12px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
}
.lp-search {
  width: 200px;
  min-width: 120px;
  flex-shrink: 0;
}
.lp-search :deep(.v-input__control),
.lp-search :deep(.v-field) {
  height: 34px;
}
.lp-search :deep(.v-field) {
  font-size: 11px;
  background: rgb(var(--v-theme-surface));
}
.lp-search :deep(.v-field__input) {
  padding-top: 0;
  padding-bottom: 0;
  min-height: unset;
  font-size: 11px;
  align-self: center;
}
.lp-search :deep(.v-field__prepend-inner),
.lp-search :deep(.v-field__clearable) {
  padding-top: 0;
  align-items: center;
  align-self: center;
}

/* ── Tabel ── */
.lp-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
}
.lp-table {
  min-width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 11px;
}
.lp-th {
  position: sticky;
  background: #1565c0;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  white-space: nowrap;
  padding: 0 8px;
  border-right: 1px solid rgba(255, 255, 255, 0.25);
  user-select: none;
  z-index: 3;
}
.lp-h1 {
  top: 0;
  height: 28px;
}
.lp-h2 {
  top: 28px;
  height: 28px;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
}
.lp-th.a-center {
  text-align: center;
}
.lp-th.a-left {
  text-align: left;
}
.lp-th-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding-right: 6px;
}
.a-left .lp-th-inner {
  justify-content: flex-start;
}
.lp-title {
  white-space: nowrap;
}
.lp-sortable {
  cursor: pointer;
}
.lp-sort {
  display: inline;
  vertical-align: middle;
}
.lp-drag {
  cursor: grab;
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
  flex-shrink: 0;
  touch-action: none;
}
.lp-drag:active {
  cursor: grabbing;
}
.lp-dragging {
  opacity: 0.5;
}
.lp-drag-over {
  box-shadow: inset 3px 0 0 #ffd54f;
}
.lp-fbtn {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 3px;
  background: transparent;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
}
.lp-fbtn:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}
.lp-fbtn.active {
  background: #ffd54f;
  border-color: #ffd54f;
  color: #1a1a1a;
}
.lp-resize {
  position: absolute;
  right: 0;
  top: 0;
  width: 5px;
  height: 100%;
  cursor: col-resize;
  z-index: 4;
}
.lp-resize:hover {
  background: rgba(255, 255, 255, 0.3);
}

.lp-table td {
  padding: 3px 8px;
  height: 26px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border-bottom: 1px solid #f0f0f0;
  font-variant-numeric: tabular-nums;
  background: #fff;
}
.lp-table td.a-left {
  text-align: left;
}
.lp-table td.a-center {
  text-align: center;
}
.lp-table td.a-right {
  text-align: right;
}
.lp-no {
  text-align: center;
  color: #757575;
}
.lp-table tbody tr {
  cursor: pointer;
}
.lp-table tbody tr:nth-child(even) td {
  background: #fafafa;
}
.lp-table tbody tr:hover td {
  background: #e3f2fd;
}
.lp-table tbody tr.lp-sel td {
  background: #bbdefb;
}
/* Sticky columns */
.lp-th.lp-th-sticky {
  z-index: 5;
}
.lp-td-sticky {
  position: sticky;
  z-index: 2;
  background: #fff;
}
.lp-table tbody tr:nth-child(even) td.lp-td-sticky {
  background: #fafafa;
}
.lp-table tbody tr:hover td.lp-td-sticky {
  background: #e3f2fd;
}
.lp-table tbody tr.lp-sel td.lp-td-sticky {
  background: #bbdefb;
}
.lp-table tbody tr td.lp-kurang.lp-td-sticky {
  background: #fdb5d3;
}
.lp-sticky-last {
  border-right: 2px solid #b0bec5 !important;
  box-shadow: 2px 0 5px -1px rgba(0, 0, 0, 0.12);
}
.lp-th.lp-sticky-last {
  border-right: 2px solid rgba(255, 255, 255, 0.6) !important;
  box-shadow: 2px 0 5px -1px rgba(0, 0, 0, 0.2);
}
.lp-table tfoot td.lp-tfoot-sticky,
.lp-table tfoot td.lp-td-sticky {
  background: #1565c0 !important;
  color: #fff;
  z-index: 6;
}
.lp-table tfoot td.lp-sticky-last {
  border-right: 2px solid rgba(255, 255, 255, 0.6) !important;
  box-shadow: 2px 0 5px -1px rgba(0, 0, 0, 0.2);
}
/* Sorot nilai > 0 (mis. kekurangan produksi): pink + merah, tetap saat hover/pilih */
.lp-table tbody tr td.lp-kurang {
  background: #fdb5d3;
  color: #ff0000;
}
.lp-link {
  color: #1976d2;
  text-decoration: underline;
  cursor: pointer;
}
.lp-link:hover {
  color: #0d47a1;
}
.lp-neg {
  color: #c62828;
}
.lp-empty {
  text-align: center !important;
  color: #9e9e9e;
  padding: 28px 0 !important;
  height: auto !important;
}
.lp-table tfoot td {
  position: sticky;
  bottom: var(--bt, 0px);
  background: #1565c0;
  color: #fff;
  font-weight: 700;
  font-family: monospace;
  height: 28px;
  z-index: 3;
  border-bottom: none;
}

/* ── Master-detail ── */
.lp-exp {
  padding: 0 !important;
}
.lp-exp-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.lp-table tbody tr.lp-dtl-row td.lp-dtl-cell {
  padding: 4px 0 8px 30px;
  height: auto;
  overflow: visible;
  background: #f4f8fd;
  cursor: default;
}
.lp-dtl {
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  border: 1px solid #e0e0e0;
  background: #fff;
  font-size: 11px;
}
.lp-dth {
  height: 26px;
  padding: 0 8px;
  background: #5b8fd0;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  text-align: center;
  white-space: nowrap;
  border-right: 1px solid rgba(255, 255, 255, 0.25);
  border-bottom: 1px solid rgba(255, 255, 255, 0.25);
}
.lp-table tbody tr.lp-dtl-row .lp-dtl tbody tr {
  cursor: default;
}
.lp-table tbody tr.lp-dtl-row .lp-dtl tbody td {
  background: #fff;
}
.lp-table tbody tr.lp-dtl-row .lp-dtl tbody tr:nth-child(even) td {
  background: #fafafa;
}
.lp-table tbody tr.lp-dtl-row .lp-dtl tbody tr:hover td {
  background: #e3f2fd;
}

/* ── Dropdown filter kolom ── */
.lp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
}
.lp-dd {
  width: 230px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  font-size: 11px;
  color: rgb(var(--v-theme-on-surface));
}
.lp-dd-search {
  margin: 8px 8px 0;
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  outline: none;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}
.lp-dd-search:focus {
  border-color: rgb(var(--v-theme-primary));
}
.lp-dd-hint {
  padding: 2px 8px 4px;
  font-size: 10px;
  color: rgba(var(--v-theme-on-surface), 0.5);
}
.lp-dd-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.lp-dd-actions button {
  background: none;
  border: none;
  padding: 2px 0;
  font-size: 11px;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
}
.lp-dd-actions button:hover {
  text-decoration: underline;
}
.lp-dd-actions .lp-dd-danger {
  color: #c62828;
}
.lp-dd-list {
  max-height: 240px;
  overflow-y: auto;
  padding: 4px 0;
}
.lp-dd-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  cursor: pointer;
}
.lp-dd-item:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.lp-dd-item input {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  accent-color: rgb(var(--v-theme-primary));
}
.lp-dd-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lp-dd-empty {
  padding: 8px 10px;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), 0.4);
}
.lp-dd-footer {
  display: flex;
  justify-content: flex-end;
  padding: 6px 8px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.lp-dd-ok {
  padding: 4px 16px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: rgb(var(--v-theme-primary));
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

/* ── Pagination bar (Identik dengan BaseBrowse) ── */
.pagination-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 2px;
  flex-shrink: 0;
  flex-grow: 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.page-info {
  font-size: 12px;
  color: rgba(var(--v-theme-on-surface), 0.5);
  white-space: nowrap;
}

.page-controls {
  display: flex;
  align-items: center;
  gap: 3px;
}

.page-btn {
  min-width: 30px;
  height: 30px;
  padding: 0 7px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  background: rgb(var(--v-theme-surface));
  font-size: 12px;
  font-weight: 500;
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s,
    color 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.page-btn:hover:not(:disabled) {
  background-color: rgba(var(--v-theme-primary), 0.1);
  border-color: rgba(var(--v-theme-primary), 0.4);
  color: rgb(var(--v-theme-primary));
}
.page-btn.active {
  background-color: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  color: white;
  font-weight: 700;
}
.page-btn:disabled {
  opacity: 0.3;
  cursor: default;
}

.jump-input {
  width: 46px;
  height: 30px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  text-align: center;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  outline: none;
  margin-left: 6px;
  transition: border-color 0.15s;
  -moz-appearance: textfield;
  appearance: textfield;
}
.jump-input::-webkit-inner-spin-button,
.jump-input::-webkit-outer-spin-button {
  -webkit-appearance: none;
}
.jump-input:focus {
  border-color: rgb(var(--v-theme-primary));
}

.page-of {
  font-size: 12px;
  color: rgba(var(--v-theme-on-surface), 0.4);
  white-space: nowrap;
  margin-left: 4px;
}

.per-page-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}
.per-page-select {
  height: 30px;
  padding: 0 4px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
  outline: none;
}
.per-page-select:focus {
  border-color: rgb(var(--v-theme-primary));
}

@media (max-width: 768px) {
  .pagination-bar {
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px 6px;
  }
  .page-info {
    font-size: 11px;
  }
  .per-page-select {
    height: 26px;
    font-size: 11px;
  }
  .page-btn {
    min-width: 26px;
    height: 26px;
    font-size: 11px;
  }
}
</style>
