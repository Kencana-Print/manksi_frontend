<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useDisplay } from "vuetify";
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconInfoCircle,
  IconRefresh,
  IconX,
} from "@tabler/icons-vue";
import {
  dashboardDireksiService,
  isKartuGagal,
  type DaftarDireksi,
  type KartuDireksi,
  type KartuItem,
  type KolomDaftar,
  type NilaiSel,
  type SebaranLevel,
  type StatusKartu,
} from "@/services/dashboard/dashboardDireksiService";
import DashState from "@/components/dashboard/DashState.vue";
import { formatTanggal } from "@/utils/dateFormat";

type Level = "kritis" | "perhatian" | "baik";
type FilterLevel = "semua" | "kritis" | "perhatian";

interface TabLain {
  value: string;
  label: string;
}

const props = withDefaults(defineProps<{ tabLain?: TabLain[] }>(), {
  tabLain: () => [],
});
const emit = defineEmits<{ (e: "pindah", value: string): void }>();

const { smAndDown } = useDisplay();

const STATUS_LABEL: Record<StatusKartu, string> = {
  baik: "Baik",
  perhatian: "Perlu perhatian",
  kritis: "Kritis",
  tanpaData: "Belum ada data",
};
const LEVEL_LABEL: Record<Level, string> = {
  kritis: "Kritis",
  perhatian: "Perlu perhatian",
  baik: "Baik",
};
const URUTAN_LEVEL: Level[] = ["kritis", "perhatian", "baik"];
const OPSI_PER_HALAMAN = [10, 25, 50, 100];
const JUMLAH_SEL = 20;
const JUMLAH_KARTU_SKELETON = 6;

const tanggalHariIni = new Date().toLocaleDateString("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

// ── Batang proporsi: 20 sel, tiap sel = 5% dari seluruh baris ──
const susunSel = (s: SebaranLevel | undefined): Level[] => {
  if (!s) return [];
  const total = s.kritis + s.perhatian + s.baik;
  if (!total) return [];
  const jumlah: Record<Level, number> = { kritis: 0, perhatian: 0, baik: 0 };
  let terpakai = 0;
  for (const l of URUTAN_LEVEL) {
    if (!s[l]) continue;
    jumlah[l] = Math.max(1, Math.round((s[l] / total) * JUMLAH_SEL));
    terpakai += jumlah[l];
  }
  const terbesar = URUTAN_LEVEL.reduce((a, b) => (s[b] > s[a] ? b : a));
  jumlah[terbesar] += JUMLAH_SEL - terpakai;
  return URUTAN_LEVEL.flatMap((l) => Array<Level>(jumlah[l]).fill(l));
};

const legendaSebaran = (s: SebaranLevel | undefined) =>
  s
    ? URUTAN_LEVEL.filter((l) => s[l] > 0).map((l) => ({
        level: l,
        teks: `${new Intl.NumberFormat("id-ID").format(s[l])} ${l === "perhatian" ? "perlu perhatian" : l}`,
      }))
    : [];

// ── Ringkasan kartu ──
const kartu = ref<KartuItem[]>([]);
const diperbarui = ref<string | null>(null);
const isLoading = ref(true);
const loadError = ref(false);

const waktuDiperbarui = computed(() => {
  if (!diperbarui.value) return "";
  const d = new Date(diperbarui.value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
});

const hitungStatus = computed(() => {
  const hasil = { kritis: 0, perhatian: 0, baik: 0 };
  for (const k of kartu.value) {
    if (isKartuGagal(k)) continue;
    if (k.status === "kritis") hasil.kritis++;
    else if (k.status === "perhatian") hasil.perhatian++;
    else if (k.status === "baik") hasil.baik++;
  }
  return hasil;
});

const fmtAngka = (v: number | null): string =>
  v === null ? "—" : new Intl.NumberFormat("id-ID").format(v);

const muat = async () => {
  isLoading.value = true;
  loadError.value = false;
  try {
    const hasil = await dashboardDireksiService.getRingkasan();
    kartu.value = hasil.kartu;
    diperbarui.value = hasil.diperbarui;
  } catch {
    loadError.value = true;
  } finally {
    isLoading.value = false;
  }
};

// ── Dialog daftar ──
const dialogOpen = ref(false);
const dialogKartu = ref<KartuDireksi | null>(null);
const daftar = ref<DaftarDireksi | null>(null);
const isLoadingDaftar = ref(false);
const daftarError = ref(false);

const cari = ref("");
const filterLevel = ref<FilterLevel>("semua");
const sortKey = ref<string | null>(null);
const sortAsc = ref(true);
const halaman = ref(1);
const perHalaman = ref(25);
// Kartu tertentu dibagi per tab berdasarkan nilai satu kolom (kolom itu
// disembunyikan karena sudah menjadi tab).
const KARTU_TAB: Record<string, { key: string; opsi: string[] }> = {
  planningVsActual: { key: "proses", opsi: ["Cutting", "Sewing"] },
};
const tabAktif = ref("");
const konfigTab = computed(() =>
  dialogKartu.value ? (KARTU_TAB[dialogKartu.value.kode] ?? null) : null,
);

const bukaDaftar = async (k: KartuDireksi) => {
  dialogKartu.value = k;
  dialogOpen.value = true;
  daftar.value = null;
  daftarError.value = false;
  cari.value = "";
  filterLevel.value = "semua";
  sortKey.value = null;
  sortAsc.value = true;
  halaman.value = 1;
  tabAktif.value = KARTU_TAB[k.kode]?.opsi[0] ?? "";
  isLoadingDaftar.value = true;
  try {
    daftar.value = await dashboardDireksiService.getDaftar(k.kode);
  } catch {
    daftarError.value = true;
  } finally {
    isLoadingDaftar.value = false;
  }
};

const levelBaris = (b: Record<string, NilaiSel>): Level | null => {
  const v = b.level;
  return v === "kritis" || v === "perhatian" || v === "baik" ? v : null;
};

const barisSumber = computed(() => {
  const d = daftar.value;
  if (!d) return [];
  const t = konfigTab.value;
  if (!t) return d.baris;
  return d.baris.filter((b) => String(b[t.key]) === tabAktif.value);
});

const kolomTampil = computed(() => {
  const d = daftar.value;
  if (!d) return [];
  const t = konfigTab.value;
  return t ? d.kolom.filter((c) => c.key !== t.key) : d.kolom;
});

const ringkasTab = computed(() => {
  const hasil: Record<string, { total: number; kritis: number }> = {};
  const t = konfigTab.value;
  if (!t) return hasil;
  for (const o of t.opsi) hasil[o] = { total: 0, kritis: 0 };
  for (const b of daftar.value?.baris ?? []) {
    const r = hasil[String(b[t.key])];
    if (!r) continue;
    r.total++;
    if (levelBaris(b) === "kritis") r.kritis++;
  }
  return hasil;
});

const adaLevel = computed(() =>
  barisSumber.value.some((b) => levelBaris(b) !== null),
);

const jumlahPerLevel = computed(() => {
  const hasil = { kritis: 0, perhatian: 0 };
  for (const b of barisSumber.value) {
    const l = levelBaris(b);
    if (l === "kritis") hasil.kritis++;
    else if (l === "perhatian") hasil.perhatian++;
  }
  return hasil;
});

const bandingkan = (
  a: NilaiSel | undefined,
  b: NilaiSel | undefined,
  kolom: KolomDaftar,
): number => {
  const kosongA = a === null || a === undefined || a === "";
  const kosongB = b === null || b === undefined || b === "";
  if (kosongA && kosongB) return 0;
  if (kosongA) return 1;
  if (kosongB) return -1;
  if (kolom.tipe === "angka") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "id");
};

const barisTerolah = computed(() => {
  const d = daftar.value;
  if (!d) return [];
  const kata = cari.value.trim().toLowerCase();
  let hasil = barisSumber.value.filter((b) => {
    if (filterLevel.value !== "semua" && levelBaris(b) !== filterLevel.value) {
      return false;
    }
    if (!kata) return true;
    return Object.values(b).some(
      (v) => v !== null && String(v).toLowerCase().includes(kata),
    );
  });
  const kolom = d.kolom.find((c) => c.key === sortKey.value);
  if (kolom) {
    const arah = sortAsc.value ? 1 : -1;
    hasil = [...hasil].sort(
      (x, y) => arah * bandingkan(x[kolom.key], y[kolom.key], kolom),
    );
  }
  return hasil;
});

const totalHalaman = computed(() =>
  Math.max(1, Math.ceil(barisTerolah.value.length / perHalaman.value)),
);
const barisHalaman = computed(() => {
  const mulai = (halaman.value - 1) * perHalaman.value;
  return barisTerolah.value.slice(mulai, mulai + perHalaman.value);
});
const rentangTeks = computed(() => {
  const total = barisTerolah.value.length;
  if (!total) return "0 data";
  const mulai = (halaman.value - 1) * perHalaman.value + 1;
  const akhir = Math.min(halaman.value * perHalaman.value, total);
  return `${mulai}–${akhir} dari ${total}`;
});

watch([cari, filterLevel, sortKey, sortAsc, perHalaman, tabAktif], () => {
  halaman.value = 1;
});

const urutkan = (kolom: KolomDaftar) => {
  if (sortKey.value === kolom.key) {
    if (sortAsc.value) sortAsc.value = false;
    else sortKey.value = null;
  } else {
    sortKey.value = kolom.key;
    sortAsc.value = true;
  }
};

const ariaSort = (kolom: KolomDaftar): "ascending" | "descending" | "none" => {
  if (sortKey.value !== kolom.key) return "none";
  return sortAsc.value ? "ascending" : "descending";
};

const teksSel = (v: NilaiSel | undefined, kolom: KolomDaftar): string => {
  if (v === null || v === undefined || v === "") return "–";
  if (kolom.tipe === "tanggal") return formatTanggal(String(v));
  if (kolom.tipe === "angka") return fmtAngka(Number(v));
  return String(v);
};

onMounted(muat);

defineExpose({ muat });
</script>

<template>
  <div class="dd-root">
    <header class="dd-top">
      <div>
        <h2 class="dd-title">Dashboard Direksi</h2>
        <div class="dd-sub">Garmen P04 · {{ tanggalHariIni }}</div>
      </div>
      <div class="dd-top-actions">
        <span v-if="waktuDiperbarui" class="dd-updated">
          Diperbarui {{ waktuDiperbarui }}
        </span>
        <button
          type="button"
          class="dd-btn"
          :disabled="isLoading"
          @click="muat"
        >
          <IconRefresh :size="13" :stroke-width="1.8" />
          Muat ulang
        </button>
        <v-menu v-if="props.tabLain.length" location="bottom end">
          <template #activator="{ props: menuProps }">
            <button type="button" class="dd-btn" v-bind="menuProps">
              Bagian lain
              <IconChevronDown :size="13" :stroke-width="1.8" />
            </button>
          </template>
          <div class="dd-menu">
            <button
              v-for="t in props.tabLain"
              :key="t.value"
              type="button"
              class="dd-menu-item"
              @click="emit('pindah', t.value)"
            >
              {{ t.label }}
            </button>
          </div>
        </v-menu>
      </div>
    </header>

    <div v-if="!isLoading && kartu.length" class="dd-legend">
      <span class="dd-legend-item">
        <i class="dd-dot dd-dot--kritis" />
        {{ hitungStatus.kritis }} kritis
      </span>
      <span class="dd-legend-item">
        <i class="dd-dot dd-dot--perhatian" />
        {{ hitungStatus.perhatian }} perlu perhatian
      </span>
      <span class="dd-legend-item">
        <i class="dd-dot dd-dot--baik" />
        {{ hitungStatus.baik }} baik
      </span>
    </div>

    <div
      v-if="isLoading && !kartu.length"
      class="dd-grid"
      role="status"
      aria-live="polite"
    >
      <span class="dd-sr">Memuat data</span>
      <div
        v-for="n in JUMLAH_KARTU_SKELETON"
        :key="n"
        class="dd-card dd-card--static"
      >
        <span class="dd-sk dd-sk--title" />
        <span class="dd-sk dd-sk--num" />
        <span class="dd-sk dd-sk--state" />
        <span class="dd-sk dd-sk--bar" />
        <span class="dd-sk dd-sk--row" />
        <span class="dd-sk dd-sk--row" />
        <span class="dd-sk dd-sk--row" />
      </div>
    </div>

    <DashState
      v-else-if="loadError && !kartu.length"
      kind="error"
      message="Dashboard Direksi gagal dimuat."
      @retry="muat"
    />

    <div v-else class="dd-grid">
      <template v-for="k in kartu" :key="k.kode">
        <article v-if="isKartuGagal(k)" class="dd-card dd-card--static">
          <div class="dd-card-title">{{ k.judul }}</div>
          <div class="dd-fail">{{ k.error }}</div>
          <button type="button" class="dd-btn dd-btn--start" @click="muat">
            Coba lagi
          </button>
        </article>

        <article
          v-else
          class="dd-card"
          role="button"
          tabindex="0"
          :aria-label="`${k.judul}, buka daftar`"
          @click="bukaDaftar(k)"
          @keydown.enter.self="bukaDaftar(k)"
          @keydown.space.self.prevent="bukaDaftar(k)"
        >
          <div class="dd-card-head">
            <div class="dd-card-title">{{ k.judul }}</div>
            <v-menu location="bottom end" :close-on-content-click="false">
              <template #activator="{ props: infoProps }">
                <button
                  type="button"
                  class="dd-icon-btn"
                  aria-label="Cara hitung"
                  v-bind="infoProps"
                  @click.stop
                >
                  <IconInfoCircle :size="15" :stroke-width="1.7" />
                </button>
              </template>
              <div class="dd-pop">
                <div class="dd-pop-label">Cara hitung</div>
                <p>{{ k.rumus }}</p>
                <div class="dd-pop-label">Aturan status</div>
                <p>{{ k.aturanStatus }}</p>
              </div>
            </v-menu>
          </div>

          <div class="dd-value">
            <span class="dd-num">{{ fmtAngka(k.jumlah) }}</span>
            <span class="dd-unit">{{ k.satuan }}</span>
          </div>

          <div class="dd-state" :class="`dd-state--${k.status}`">
            <i class="dd-dot" :class="`dd-dot--${k.status}`" />
            {{ STATUS_LABEL[k.status] }}
            <template v-if="k.umurTertua">
              <span class="dd-state-sep">·</span>
              terlama {{ k.umurTertua }} hari
            </template>
          </div>

          <div v-if="susunSel(k.sebaran).length" class="dd-dist">
            <div class="dd-cells" aria-hidden="true">
              <i
                v-for="(l, i) in susunSel(k.sebaran)"
                :key="i"
                class="dd-cell-bar"
                :class="`dd-cell-bar--${l}`"
              />
            </div>
            <div class="dd-dist-legend">
              <span v-for="g in legendaSebaran(k.sebaran)" :key="g.level">
                <i class="dd-dot" :class="`dd-dot--${g.level}`" />
                {{ g.teks }}
              </span>
            </div>
          </div>

          <dl class="dd-facts">
            <div v-for="r in k.ringkas" :key="r.label" class="dd-fact">
              <dt>{{ r.label }}</dt>
              <dd>{{ fmtAngka(r.nilai) }} {{ r.satuan }}</dd>
            </div>
          </dl>

          <div class="dd-link">
            Lihat daftar
            <IconChevronRight :size="12" :stroke-width="1.8" />
          </div>
        </article>
      </template>
    </div>

    <p class="dd-hint">Geser ke kiri atau kanan untuk pindah ke bagian lain.</p>

    <v-dialog
      v-model="dialogOpen"
      width="96vw"
      max-width="1560px"
      :fullscreen="smAndDown"
      scrollable
    >
      <v-card class="dd-sheet" :rounded="smAndDown ? 0 : 'lg'">
        <div class="dd-sheet-head">
          <div>
            <div class="dd-sheet-title">{{ dialogKartu?.judul }}</div>
            <div v-if="daftar" class="dd-sheet-sub">
              {{ daftar.baris.length }} data
            </div>
          </div>
          <div class="dd-sheet-right">
            <div
              v-if="dialogKartu && susunSel(dialogKartu.sebaran).length"
              class="dd-sheet-dist"
            >
              <div class="dd-cells" aria-hidden="true">
                <i
                  v-for="(l, i) in susunSel(dialogKartu.sebaran)"
                  :key="i"
                  class="dd-cell-bar"
                  :class="`dd-cell-bar--${l}`"
                />
              </div>
              <div class="dd-dist-legend">
                <span
                  v-for="g in legendaSebaran(dialogKartu.sebaran)"
                  :key="g.level"
                >
                  <i class="dd-dot" :class="`dd-dot--${g.level}`" />
                  {{ g.teks }}
                </span>
              </div>
            </div>
            <button
              type="button"
              class="dd-icon-btn"
              aria-label="Tutup"
              @click="dialogOpen = false"
            >
              <IconX :size="18" :stroke-width="1.8" />
            </button>
          </div>
        </div>

        <div
          v-if="daftar && konfigTab && daftar.baris.length"
          class="dd-tabs"
          role="tablist"
        >
          <button
            v-for="t in konfigTab.opsi"
            :key="t"
            type="button"
            role="tab"
            class="dd-tab"
            :aria-selected="tabAktif === t"
            @click="tabAktif = t"
          >
            {{ t }}
            <span class="dd-tab-count">{{ ringkasTab[t]?.total ?? 0 }}</span>
            <span v-if="ringkasTab[t]?.kritis" class="dd-tab-warn">
              <i class="dd-dot dd-dot--kritis" />
              {{ ringkasTab[t]?.kritis }}
            </span>
          </button>
        </div>

        <div v-if="daftar && daftar.baris.length" class="dd-tools">
          <input
            v-model="cari"
            type="search"
            class="dd-search"
            placeholder="Cari di daftar ini"
            aria-label="Cari di daftar ini"
          />
          <div v-if="adaLevel" class="dd-seg" role="group">
            <button
              type="button"
              class="dd-seg-btn"
              :aria-pressed="filterLevel === 'semua'"
              @click="filterLevel = 'semua'"
            >
              Semua
            </button>
            <button
              type="button"
              class="dd-seg-btn"
              :aria-pressed="filterLevel === 'kritis'"
              @click="filterLevel = 'kritis'"
            >
              <i class="dd-dot dd-dot--kritis" />
              Kritis {{ jumlahPerLevel.kritis }}
            </button>
            <button
              type="button"
              class="dd-seg-btn"
              :aria-pressed="filterLevel === 'perhatian'"
              @click="filterLevel = 'perhatian'"
            >
              <i class="dd-dot dd-dot--perhatian" />
              Perlu perhatian {{ jumlahPerLevel.perhatian }}
            </button>
          </div>
        </div>

        <div class="dd-sheet-body">
          <DashState v-if="isLoadingDaftar" kind="loading" :rows="8" />
          <DashState
            v-else-if="daftarError"
            kind="error"
            message="Daftar gagal dimuat."
            @retry="dialogKartu && bukaDaftar(dialogKartu)"
          />
          <DashState
            v-else-if="daftar && !daftar.baris.length"
            kind="empty"
            message="Tidak ada data."
          />
          <DashState
            v-else-if="daftar && !barisTerolah.length"
            kind="empty"
            message="Tidak ada yang cocok."
            hint="Ubah kata pencarian atau filter."
          />
          <table v-else-if="daftar" class="dd-tbl">
            <thead>
              <tr>
                <th v-if="adaLevel" class="dd-th-dot" scope="col">
                  <span class="dd-sr">Status</span>
                </th>
                <th
                  v-for="c in kolomTampil"
                  :key="c.key"
                  scope="col"
                  :aria-sort="ariaSort(c)"
                  :class="{ 'dd-num-col': c.tipe === 'angka' }"
                >
                  <button type="button" class="dd-th-btn" @click="urutkan(c)">
                    {{ c.label }}
                    <IconArrowUp
                      v-if="sortKey === c.key && sortAsc"
                      :size="11"
                      :stroke-width="2"
                    />
                    <IconArrowDown
                      v-else-if="sortKey === c.key"
                      :size="11"
                      :stroke-width="2"
                    />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(b, i) in barisHalaman" :key="i">
                <td v-if="adaLevel" class="dd-td-dot">
                  <i
                    v-if="levelBaris(b) && levelBaris(b) !== 'baik'"
                    class="dd-dot"
                    :class="`dd-dot--${levelBaris(b)}`"
                    :title="LEVEL_LABEL[levelBaris(b) as Level]"
                  />
                </td>
                <td
                  v-for="(c, ci) in kolomTampil"
                  :key="c.key"
                  :class="{
                    'dd-num-col': c.tipe === 'angka',
                    'dd-td-main': ci === 0,
                  }"
                >
                  <span
                    class="dd-cell"
                    :title="c.tipe ? undefined : teksSel(b[c.key], c)"
                  >
                    {{ teksSel(b[c.key], c) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="daftar && barisTerolah.length" class="dd-pager">
          <label class="dd-pager-size">
            Baris per halaman
            <select v-model.number="perHalaman" class="dd-select">
              <option v-for="n in OPSI_PER_HALAMAN" :key="n" :value="n">
                {{ n }}
              </option>
            </select>
          </label>
          <div class="dd-pager-nav">
            <span class="dd-pager-range">{{ rentangTeks }}</span>
            <button
              type="button"
              class="dd-icon-btn"
              aria-label="Halaman sebelumnya"
              :disabled="halaman <= 1"
              @click="halaman -= 1"
            >
              <IconChevronLeft :size="16" :stroke-width="1.8" />
            </button>
            <button
              type="button"
              class="dd-icon-btn"
              aria-label="Halaman berikutnya"
              :disabled="halaman >= totalHalaman"
              @click="halaman += 1"
            >
              <IconChevronRight :size="16" :stroke-width="1.8" />
            </button>
          </div>
        </div>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.dd-root {
  max-width: 1480px;
  margin: 0 auto;
  font-size: 11px;
  color: var(--dsh-ink);
}
.dd-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

/* ── Bagian atas ── */
.dd-top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.dd-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.25;
}
.dd-sub {
  margin-top: 2px;
  color: var(--dsh-ink-3);
}
.dd-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.dd-updated {
  margin-right: 4px;
  color: var(--dsh-ink-3);
}
.dd-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 0 12px;
  font-size: 11px;
  font-weight: 500;
  color: var(--dsh-ink-2);
  background: var(--dsh-surface);
  border: 1px solid var(--dsh-line);
  border-radius: 8px;
  cursor: pointer;
}
.dd-btn:hover:not(:disabled) {
  border-color: var(--dsh-ink-3);
}
.dd-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.dd-btn--start {
  align-self: flex-start;
}
.dd-btn:focus-visible,
.dd-icon-btn:focus-visible,
.dd-card:focus-visible,
.dd-seg-btn:focus-visible,
.dd-th-btn:focus-visible,
.dd-menu-item:focus-visible {
  outline: 2px solid var(--dsh-accent);
  outline-offset: 2px;
}
.dd-menu {
  display: flex;
  flex-direction: column;
  min-width: 170px;
  padding: 4px;
  background: var(--dsh-surface);
  border: 1px solid var(--dsh-line);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(16, 24, 40, 0.12);
}
.dd-menu-item {
  padding: 8px 10px;
  font-size: 11px;
  text-align: left;
  color: var(--dsh-ink);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}
.dd-menu-item:hover {
  background: var(--dsh-fill);
}

.dd-btn,
.dd-icon-btn,
.dd-menu-item,
.dd-seg-btn,
.dd-th-btn,
.dd-search,
.dd-select {
  font-family: inherit;
}

/* ── Ringkasan status ── */
.dd-legend {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  color: var(--dsh-ink-2);
}
.dd-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.dd-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--dsh-ink-3);
}
.dd-dot--kritis {
  background: var(--dsh-bad);
}
.dd-dot--perhatian {
  background: var(--dsh-warn);
}
.dd-dot--baik {
  background: var(--dsh-good);
}
.dd-dot--tanpaData {
  background: var(--dsh-ink-3);
}

/* ── Kartu ── */
.dd-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 1199px) {
  .dd-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 639px) {
  .dd-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.dd-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 248px;
  padding: 18px 20px 14px;
  background: var(--dsh-surface);
  border: 1px solid var(--dsh-line);
  border-radius: 14px;
  box-shadow:
    0 1px 2px rgba(16, 24, 40, 0.04),
    0 2px 10px rgba(16, 24, 40, 0.04);
  cursor: pointer;
  transition: box-shadow 0.2s var(--dsh-ease);
}
.dd-card:hover {
  box-shadow:
    0 1px 2px rgba(16, 24, 40, 0.05),
    0 8px 24px rgba(16, 24, 40, 0.09);
}
.dd-card--static {
  cursor: default;
}
.dd-card--static:hover {
  box-shadow:
    0 1px 2px rgba(16, 24, 40, 0.04),
    0 2px 10px rgba(16, 24, 40, 0.04);
}
@media (prefers-reduced-motion: no-preference) {
  .dd-card {
    animation: dd-in 0.4s var(--dsh-ease) both;
  }
  .dd-card:nth-child(2) {
    animation-delay: 0.04s;
  }
  .dd-card:nth-child(3) {
    animation-delay: 0.08s;
  }
  .dd-card:nth-child(4) {
    animation-delay: 0.12s;
  }
  .dd-card:nth-child(5) {
    animation-delay: 0.16s;
  }
  .dd-card:nth-child(6) {
    animation-delay: 0.2s;
  }
}
@keyframes dd-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
.dd-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.dd-card-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsh-ink-2);
}
.dd-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px;
  color: var(--dsh-ink-3);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}
.dd-icon-btn:hover:not(:disabled) {
  color: var(--dsh-ink);
  background: var(--dsh-fill);
}
.dd-icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.dd-value {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 4px;
}
.dd-num {
  font-size: 36px;
  font-weight: 500;
  line-height: 1.1;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  color: var(--dsh-ink);
}
.dd-unit {
  color: var(--dsh-ink-3);
}
.dd-state {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  color: var(--dsh-ink-2);
}
.dd-state--kritis {
  color: var(--dsh-bad);
}
.dd-state--perhatian {
  color: var(--dsh-warn);
}
.dd-state--baik {
  color: var(--dsh-good);
}
.dd-state-sep {
  color: var(--dsh-ink-3);
}

/* ── Batang proporsi ── */
.dd-dist {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 4px;
}
.dd-cells {
  display: flex;
  gap: 2px;
}
.dd-cell-bar {
  flex: 1;
  height: 6px;
  border-radius: 2px;
  background: var(--dsh-line);
}
.dd-cell-bar--kritis {
  background: var(--dsh-bad);
}
.dd-cell-bar--perhatian {
  background: var(--dsh-warn);
}
.dd-cell-bar--baik {
  background: var(--dsh-good);
}
.dd-dist-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  color: var(--dsh-ink-3);
}
.dd-dist-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.dd-facts {
  display: flex;
  flex-direction: column;
  margin: 8px 0 0;
}
.dd-fact {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-top: 1px solid var(--dsh-fill);
}
.dd-fact dt {
  color: var(--dsh-ink-3);
}
.dd-fact dd {
  margin: 0;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsh-ink);
}
.dd-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: auto;
  padding-top: 8px;
  font-weight: 500;
  color: var(--dsh-accent);
}
.dd-card:hover .dd-link {
  text-decoration: underline;
}
.dd-fail {
  color: var(--dsh-bad);
}
.dd-pop {
  max-width: 300px;
  padding: 12px 14px;
  font-size: 11px;
  line-height: 1.55;
  color: var(--dsh-ink-2);
  background: var(--dsh-surface);
  border: 1px solid var(--dsh-line);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(16, 24, 40, 0.12);
}
.dd-pop p {
  margin: 0 0 8px;
}
.dd-pop p:last-child {
  margin-bottom: 0;
}
.dd-pop-label {
  margin-bottom: 2px;
  font-weight: 600;
  color: var(--dsh-ink);
}
.dd-hint {
  display: none;
  margin: 14px 0 0;
  text-align: center;
  color: var(--dsh-ink-3);
}
@media (hover: none) and (pointer: coarse) {
  .dd-hint {
    display: block;
  }
}

/* ── Skeleton kartu ── */
.dd-sk {
  display: block;
  height: 10px;
  border-radius: 5px;
  background: linear-gradient(
    90deg,
    var(--dsh-fill) 25%,
    var(--dsh-line) 37%,
    var(--dsh-fill) 63%
  );
  background-size: 400% 100%;
  animation: dd-shimmer 1.4s ease infinite;
}
.dd-sk--title {
  width: 52%;
}
.dd-sk--num {
  width: 34%;
  height: 32px;
  margin-top: 6px;
  border-radius: 8px;
}
.dd-sk--state {
  width: 40%;
}
.dd-sk--bar {
  height: 6px;
  margin-top: 6px;
}
.dd-sk--row {
  margin-top: 8px;
}
@keyframes dd-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dd-sk {
    animation: none;
  }
}

/* ── Dialog daftar ── */
.dd-sheet {
  display: flex;
  flex-direction: column;
  height: min(82vh, 780px);
  font-size: 11px;
}
@media (max-width: 959px) {
  .dd-sheet {
    height: 100%;
  }
}
.dd-sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px 12px;
}
.dd-sheet-title {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--dsh-ink);
}
.dd-sheet-sub {
  margin-top: 2px;
  color: var(--dsh-ink-3);
}
.dd-sheet-right {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}
.dd-sheet-dist {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 260px;
  max-width: 40vw;
}
.dd-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 0 20px 12px;
}
.dd-search {
  width: 260px;
  max-width: 100%;
  min-height: 32px;
  padding: 0 10px;
  font-size: 11px;
  color: var(--dsh-ink);
  background: var(--dsh-surface);
  border: 1px solid var(--dsh-line);
  border-radius: 8px;
}
.dd-search:focus {
  outline: 2px solid var(--dsh-accent);
  outline-offset: -1px;
}
.dd-seg {
  display: inline-flex;
  border: 1px solid var(--dsh-line);
  border-radius: 8px;
  overflow: hidden;
}
.dd-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 14px;
  font-size: 11px;
  color: var(--dsh-ink-2);
  background: var(--dsh-surface);
  border: 0;
  border-left: 1px solid var(--dsh-line);
  cursor: pointer;
}
.dd-seg-btn:first-child {
  border-left: 0;
}
.dd-seg-btn[aria-pressed="true"] {
  font-weight: 600;
  color: var(--dsh-ink);
  background: var(--dsh-fill);
}
.dd-tabs {
  display: flex;
  gap: 4px;
  padding: 0 20px;
  border-bottom: 1px solid var(--dsh-line);
}
.dd-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 14px;
  margin-bottom: -1px;
  font-size: 11px;
  color: var(--dsh-ink-2);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  cursor: pointer;
}
.dd-tab:focus-visible {
  outline: 2px solid var(--dsh-accent);
  outline-offset: -2px;
}
.dd-tab[aria-selected="true"] {
  font-weight: 600;
  color: var(--dsh-ink);
  border-bottom-color: var(--dsh-accent);
}
.dd-tab-count {
  color: var(--dsh-ink-2);
  font-weight: 400;
}
.dd-tab-warn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--dsh-ink-2);
  font-weight: 400;
}
.dd-sheet-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border-top: 1px solid var(--dsh-line);
}
.dd-tbl {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 11px;
}
.dd-tbl th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0;
  text-align: left;
  white-space: nowrap;
  background: var(--dsh-surface);
  border-bottom: 1px solid var(--dsh-line);
}
.dd-th-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 11px 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--dsh-ink-3);
  text-align: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
}
.dd-th-btn:hover {
  color: var(--dsh-ink);
}
.dd-tbl td {
  padding: 11px 10px;
  vertical-align: middle;
  color: var(--dsh-ink);
  border-bottom: 1px solid var(--dsh-fill);
}
.dd-tbl tbody tr:hover td {
  background: var(--dsh-fill);
}
.dd-th-dot,
.dd-td-dot {
  width: 28px;
  padding-right: 0;
  padding-left: 14px;
}
.dd-td-main {
  font-weight: 600;
  white-space: nowrap;
}
.dd-num-col {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.dd-num-col .dd-th-btn {
  justify-content: flex-end;
}
.dd-cell {
  display: inline-block;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.dd-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 20px;
  color: var(--dsh-ink-2);
  border-top: 1px solid var(--dsh-line);
}
.dd-pager-size {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.dd-select {
  min-height: 28px;
  padding: 0 6px;
  font-size: 11px;
  color: var(--dsh-ink);
  background: var(--dsh-surface);
  border: 1px solid var(--dsh-line);
  border-radius: 6px;
}
.dd-pager-nav {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.dd-pager-range {
  margin-right: 8px;
  font-variant-numeric: tabular-nums;
}
</style>
