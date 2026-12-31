<script setup lang="ts">
import { ref, onMounted, computed, nextTick } from "vue";
import { useRoute } from "vue-router";
import { salesOrderFormService } from "@/services/penjualan/salesOrderFormService";
import api from "@/services/api";
import QrcodeVue from "qrcode.vue";

const route = useRoute();
const isLoaded = ref(false);
const isError = ref(false);
const isBlocked = ref(false);
const blockMessage = ref("");
const data = ref<any>({});

const printNomor = String(route.params.nomor);
const layoutMode = computed(() =>
  route.query.layout === "horizontal" ? "horizontal" : "vertical",
);
const withAlokasi = computed(() => route.query.alokasi === "true");
// Non-Garmen + cetak dengan alokasi: tampil di separuh kanan halaman 1
const ALOKASI_SIDE_MAX = 30; // divisi lain
const ALOKASI_SIDE_MAX_MMT = 120; // Spanduk/MMT: tetap di halaman 1, kolom dipecah
const alokasiSideMax = computed(() =>
  isSpandukMMT.value ? ALOKASI_SIDE_MAX_MMT : ALOKASI_SIDE_MAX,
);
const isAlokasiSide = computed(
  () =>
    !isGarmen.value &&
    withAlokasi.value &&
    hasAlokasi.value &&
    (data.value.alokasiList?.length || 0) <= alokasiSideMax.value,
);
const kodeDivisi = computed(() => String(data.value.spk_divisi).charAt(0));
const isKaosan = computed(() => kodeDivisi.value === "3");
const isGarmen = computed(
  () => kodeDivisi.value === "4" || kodeDivisi.value === "6",
);
const isSpandukMMT = computed(
  () => kodeDivisi.value === "1" || kodeDivisi.value === "5",
);
const isComplexTtd = computed(() => isKaosan.value);
const isPending = computed(() => {
  const status = String(data.value.spk_pending || "")
    .trim()
    .toUpperCase();
  return !!status && status !== "NORMAL";
});

const pendingLabel = computed(() => {
  const status = String(data.value.spk_pending || "").trim();
  const ket = String(data.value.spk_ketpending || "").trim();
  if (!status) return "";
  return ket ? `${status} — ${ket}` : status;
});

const numCopies = computed(() => {
  if (withAlokasi.value) return 1;
  if (isGarmen.value) return 1; // Garmen: 1 lembar, tidak digandakan
  return 2;
});

const totalAlokasi = computed(() => {
  if (!data.value.alokasiList) return 0;
  return data.value.alokasiList.reduce(
    (sum: number, a: any) => sum + (Number(a.jumlah) || 0),
    0,
  );
});

const KET_CHARS_PER_LINE = 75; // perkiraan karakter per baris di font 8pt
const KET_MAX_LINES_1COL = 38; // perkiraan baris yang muat di 1 kolom

const ketLines = computed(() => keteranganProduksiLengkap.value.split("\n"));

const ketDuaKolom = computed(() => {
  const visual = ketLines.value.reduce(
    (sum, l) => sum + Math.max(1, Math.ceil(l.length / KET_CHARS_PER_LINE)),
    0,
  );
  return visual > KET_MAX_LINES_1COL;
});

const namaToko = (a: any) =>
  a.toko || a.nama_toko || a.namaToko || a.nama || "-";

const hasAlokasi = computed(() => (data.value.alokasiList || []).length > 0);

// Garmen + cetak dengan alokasi: selalu inline di bawah Ket. Produksi
const ALOKASI_INLINE_MAX = 16; // di atas ini, wrap ke halaman berikutnya

const isAlokasiInline = computed(
  () =>
    isGarmen.value &&
    withAlokasi.value &&
    hasAlokasi.value &&
    (data.value.alokasiList?.length || 0) <= ALOKASI_INLINE_MAX,
);

// Alokasi banyak (> 20 baris) dipecah jadi 2 kolom supaya muat 1 halaman
const alokasiInlineChunks = computed(() => {
  const list = data.value.alokasiList || [];
  const cols = list.length > 20 ? 2 : 1;
  const size = Math.ceil(list.length / cols) || 1;
  const chunks: any[][] = [];
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size));
  }
  return chunks;
});

// Ukuran font mengecil otomatis sesuai jumlah baris
const alokasiInlineSize = computed(() => {
  const n = data.value.alokasiList?.length || 0;
  if (n <= 14) return "md";
  if (n <= 20) return "sm";
  return "xs";
});

// Alokasi di separuh kanan halaman 1: >30 baris dipecah 2-3 kolom
const alokasiSideChunks = computed(() => {
  const list = data.value.alokasiList || [];
  const cols = list.length <= 24 ? 1 : list.length <= 50 ? 2 : 3;
  const size = Math.ceil(list.length / cols) || 1;
  const chunks: any[][] = [];
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size));
  }
  return chunks;
});

// Kolom sempit → nama sering wrap, jadi font dikecilkan sesuai jumlah kolom
const alokasiSideSize = computed(() => {
  const cols = alokasiSideChunks.value.length;
  const n = data.value.alokasiList?.length || 0;
  if (cols <= 1) return "";
  if (cols === 2) return n <= 40 ? "sz-md" : "sz-sm";
  return n <= 90 ? "sz-sm" : "sz-xs";
});

// Cek apakah butuh merender alokasi di halaman ke-2
const needsAlokasiPage2 = computed(() => {
  if (!withAlokasi.value || !hasAlokasi.value) return false;
  if (isAlokasiInline.value) return false;
  if (isAlokasiSide.value) return false; // ← BARU
  return true;
});
// -------------------------------------

const ALOKASI_COLS_PER_PAGE = 4;
const ALOKASI_COL_MAX_MM = 160; // tinggi maksimal isi satu kolom
const ALOKASI_LINE_MM = 3.1; // tinggi satu baris teks (7.5pt)
const ALOKASI_ROW_PAD_MM = 1.8; // padding + border per baris
const ALOKASI_CHARS_NAMA = 17; // perkiraan karakter per baris kolom Nama Toko
const ALOKASI_CHARS_ALOK = 10; // perkiraan karakter per baris kolom Alokasi

const wrapLines = (text: string, chars: number) => {
  const words = String(text || "")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 1;
  let lines = 1;
  let cur = 0;
  for (const w of words) {
    const len = Math.max(w.length, 1);
    if (cur === 0) {
      cur = len;
    } else if (cur + 1 + len <= chars) {
      cur += 1 + len;
    } else {
      lines++;
      cur = len;
    }
    // kata lebih panjang dari kolom dipecah paksa
    if (len > chars) {
      lines += Math.ceil(len / chars) - 1;
      cur = len % chars;
    }
  }
  return lines;
};

const alokasiRowMm = (a: any) => {
  const lines = Math.max(
    wrapLines(namaToko(a), ALOKASI_CHARS_NAMA),
    wrapLines(a.kota || a.alamat, ALOKASI_CHARS_ALOK),
  );
  return lines * ALOKASI_LINE_MM + ALOKASI_ROW_PAD_MM;
};

// Hasil: pages[halaman][kolom][baris]
const alokasiPages = computed(() => {
  const list = data.value.alokasiList || [];
  const pages: any[][][] = [];
  let cols: any[][] = [];
  let col: any[] = [];
  let used = 0;

  for (const a of list) {
    const h = alokasiRowMm(a);
    if (col.length && used + h > ALOKASI_COL_MAX_MM) {
      cols.push(col);
      col = [];
      used = 0;
      if (cols.length === ALOKASI_COLS_PER_PAGE) {
        pages.push(cols);
        cols = [];
      }
    }
    col.push(a);
    used += h;
  }
  if (col.length) cols.push(col);
  if (cols.length) pages.push(cols);
  return pages;
});

const isNewFormatSO = computed(() =>
  String(data.value.spk_nomor || "").startsWith("SO-"),
); // ← BARU: pembeda format baru vs SPK lama

const KAOSAN_EXTENSIONS = ["png", "jpeg", "jpg"];

const buildKaosanUrl = (cabangKaosan: string, invdc: string, ext: string) => {
  const targetUrl = `https://retail.kaosanofficial.com/images/${cabangKaosan}/${encodeURIComponent(invdc)}.${ext}`;
  return `${api.defaults.baseURL}/proxy-image?url=${encodeURIComponent(targetUrl)}`;
};

const mainImageUrl = computed(() => {
  if (!data.value?.spk_nomor) return "";

  if (isKaosan.value && isNewFormatSO.value && data.value.spk_invdc) {
    const invdc = data.value.spk_invdc;
    const cab = data.value.spk_cab || "HO-";
    const cabangKaosan = invdc.includes(".") ? invdc.split(".")[0] : cab;
    return buildKaosanUrl(cabangKaosan, invdc, "png");
  }

  const rawBase = api.defaults.baseURL || import.meta.env.VITE_API_URL || "";
  const base = rawBase.replace(/\/api\/?$/, "");
  const cab = data.value.spk_cab || "HO-";

  // [FIX] Prioritaskan gambar upload ulang SENDIRI (by nomor SO) —
  // sebelumnya MAP dicek duluan (if memo return map url), jadi gambar
  // upload ulang yang sudah ada di SO itu sendiri tidak pernah muncul
  // selama SO-nya punya referensi MAP. MAP sekarang cuma fallback di
  // handleImageError.
  return `${base}/images/${cab}/${encodeURIComponent(data.value.spk_nomor)}.jpg`;
});

const getSignatureUrl = (kodeUser: string) => {
  if (!kodeUser) return "";
  return `/file-gambar/${encodeURIComponent(kodeUser.trim().toUpperCase())}.jpg`;
};

const handleSignatureError = (e: Event) => {
  (e.target as HTMLImageElement).style.opacity = "0";
};
const handleImageError = (e: Event) => {
  const img = e.target as HTMLImageElement;

  const extIdx = Number(img.dataset.kaosanExtIdx || "0");
  if (
    isKaosan.value &&
    isNewFormatSO.value &&
    data.value.spk_invdc &&
    extIdx < KAOSAN_EXTENSIONS.length
  ) {
    const nextIdx = extIdx + 1;
    img.dataset.kaosanExtIdx = String(nextIdx);
    const invdc = data.value.spk_invdc;
    const cab = data.value.spk_cab || "HO-";
    if (nextIdx < KAOSAN_EXTENSIONS.length) {
      const cabangKaosan = invdc.includes(".") ? invdc.split(".")[0] : cab;
      img.src = buildKaosanUrl(cabangKaosan, invdc, KAOSAN_EXTENSIONS[nextIdx]);
    } else {
      // Gambar retail tidak ada: pakai upload sendiri, lalu rantai di bawah
      const base = (
        api.defaults.baseURL ||
        import.meta.env.VITE_API_URL ||
        ""
      ).replace(/\/api\/?$/, "");
      img.src = `${base}/images/${cab}/${encodeURIComponent(data.value.spk_nomor)}.jpg`;
    }
    return;
  }

  // [FIX] Fallback chain baru: nomor sendiri (sudah gagal, ini yang
  // trigger onerror) -> gambar MAP -> file-gambar/nomor -> file-gambar/map
  const base = (
    api.defaults.baseURL ||
    import.meta.env.VITE_API_URL ||
    ""
  ).replace(/\/api\/?$/, "");
  const cab = data.value.spk_cab || "HO-";
  const memo = data.value.spk_memo;
  const nomor = data.value.spk_nomor;
  const step = Number(img.dataset.fbStep || "0");

  if (step === 0 && memo) {
    img.dataset.fbStep = "1";
    img.src = `${base}/images/${cab}/map/${encodeURIComponent(memo)}.jpg`;
    return;
  }
  if (step <= 1 && nomor) {
    img.dataset.fbStep = "2";
    img.src = `/file-gambar/${encodeURIComponent(nomor)}.jpg`;
    return;
  }
  if (step <= 2 && memo && memo !== nomor) {
    img.dataset.fbStep = "3";
    img.src = `/file-gambar/${encodeURIComponent(memo)}.jpg`;
    return;
  }
  img.style.display = "none";
};

// ── Date helpers (no timezone shift) ──
const tglIndo = (val: string) => {
  if (!val) return "";
  const s = String(val).substring(0, 10);
  const [y, m, d] = s.split("-");
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${d} ${months[Number(m) - 1]} ${y}`;
};

const formatWaktu = (isoStr: string) => {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

// "1.00" -> "1", "0.90" -> "0.9", "1.25" -> "1.25"
const formatUkuran = (v: any) => {
  const n = Number(v);
  if (isNaN(n)) return v ?? "";
  return n.toFixed(2).replace(/\.?0+$/, "");
};

const isSizeKhusus = computed(() => data.value.spk_sizekhusus === "Y");
const isStandarKlien = computed(
  () => data.value.spk_standar_ukuran === "KLIEN",
);

const labelText = computed(() => {
  const lbl = Number(data.value.spk_label) || 0;
  if (lbl === 0)
    return "[ V ] Umum (Label Luar dan Dalam)   [   ] Non Umum (Label Dalam)   [   ] Tanpa Label";
  if (lbl === 1)
    return "[   ] Umum (Label Luar dan Dalam)   [ V ] Non Umum (Label Dalam)   [   ] Tanpa Label";
  return "[   ] Umum (Label Luar dan Dalam)   [   ] Non Umum (Label Dalam)   [ V ] Tanpa Label";
});

const mitraLuarText = computed(() => {
  const parts = [];
  if (data.value.spk_mpotong === "Y") parts.push("Potong");
  if (data.value.spk_mcetak === "Y") parts.push("Cetak");
  if (data.value.spk_mbordir === "Y") parts.push("Bordir");
  if (data.value.spk_mjahit === "Y") parts.push("Jahit");
  if (data.value.spk_mfinishing === "Y") parts.push("Finishing");
  return parts.length > 0 ? "Mitra Luar: " + parts.join(", ") : "";
});

// Daftar ukuran per baris: "28= L: 76 P: 97"
const sizeDetailList = computed<string[]>(() => {
  if (!data.value.sizeDetails?.length) return [];
  // Pasangan Lebar/Panjang beda per jenis produk (kaos: ld/pb, celana: l_pinggang/p_celana, dst).
  // Pilih pasangan pertama yang datanya terisi di salah satu baris.
  const pairs: [string, string][] = [
    ["ld", "pb"],
    ["l_pinggang", "p_celana"],
    ["pl_pendek", "pb"],
    ["pl_panjang", "pb"],
  ];
  const rows = data.value.sizeDetails;
  const JO_BAWAHAN = ["CL"]; // tambah kode JO bawahan lain kalau ada

  const [lKey, pKey] = JO_BAWAHAN.includes(
    String(data.value.spk_jo_kode || "").toUpperCase(),
  )
    ? ["l_pinggang", "p_celana"]
    : pairs.find(([lK, pK]) =>
        rows.some((r: any) => Number(r[lK]) > 0 || Number(r[pK]) > 0),
      ) || pairs[0];
  return rows.map(
    (sz: any) => `${sz.size}= L: ${sz[lKey] || 0} P: ${sz[pKey] || 0}`,
  );
});

// Maks 6 ukuran per kolom; kalau banyak, lanjut ke kolom di sampingnya.
// Kalau total > 24 (lebih dari 4 kolom), baris per kolom ditambah supaya tetap 4 kolom.
const SIZE_PER_COL = 6;
const SIZE_MAX_COL = 4;
const sizeRows = computed(() => {
  const n = sizeDetailList.value.length;
  if (n <= SIZE_PER_COL) return Math.max(n, 1);
  return Math.max(SIZE_PER_COL, Math.ceil(n / SIZE_MAX_COL));
});
const sizeGridStyle = computed(() => ({
  gridTemplateRows: `repeat(${sizeRows.value}, auto)`,
}));

const keteranganProduksiLengkap = computed(() => {
  const parts = [];

  if (data.value.spk_memo) {
    parts.push(`Acc seperti memo: ${data.value.spk_memo}`);
  }

  if (data.value.spk_repeat) {
    parts.push(`Repeat Order: ${data.value.spk_repeat}`);
  }

  if (data.value.spk_keterangan) {
    parts.push(data.value.spk_keterangan);
  }

  return parts.join("\n");
});

const KET_FONT_MAX = 8;
const KET_FONT_MIN = 5.5;
const KET_FONT_STEP = 0.25;
const ketFontPt = ref(KET_FONT_MAX);
const ketTerpotong = ref(false);

// Kecilkan font Ket. Produksi sampai kolom kanan tidak overflow
const fitKetProduksi = async () => {
  ketFontPt.value = KET_FONT_MAX;
  ketTerpotong.value = false;
  await nextTick();
  const el = document.querySelector<HTMLElement>(".garmen-kanan");
  if (!el) return;
  while (
    el.scrollHeight > el.clientHeight + 1 &&
    ketFontPt.value > KET_FONT_MIN
  ) {
    ketFontPt.value = Math.round((ketFontPt.value - KET_FONT_STEP) * 100) / 100;
    await nextTick();
  }
  ketTerpotong.value = el.scrollHeight > el.clientHeight + 1;
};

const renderKeteranganTambahan = computed(() => {
  const arr = [];
  if (!isGarmen.value && !isKaosan.value && data.value.ketKomponen)
    arr.push(`Keterangan Komponen :\n${data.value.ketKomponen}`);
  return arr.join("\n\n");
});

const isTallImage = ref(false);

const onMainImageLoad = (e: Event) => {
  const img = e.target as HTMLImageElement;
  const box = img.closest(".img-box") as HTMLElement | null;
  if (!box || !img.naturalWidth || !img.naturalHeight) return;

  const boxRect = box.getBoundingClientRect();
  if (!boxRect.width || !boxRect.height) return;

  const imgAspect = img.naturalWidth / img.naturalHeight; // W/H asli gambar
  const boxAspect = boxRect.width / boxRect.height; // W/H ruang tersedia

  // Kalau gambar jauh lebih "kurus" dari kontainer → ada ruang kosong di samping
  // Threshold 0.85 bisa disesuaikan (makin kecil = makin jarang trigger)
  isTallImage.value = imgAspect < boxAspect * 0.85;
};

const updateStatusCetak = async (nomor: string) => {
  try {
    await api.post("/penjualan/sales-order/update-cetak", { nomor });
  } catch {}
};

const handlePrint = () => {
  window.print();
};

onMounted(async () => {
  try {
    const res = await salesOrderFormService.getDetail(printNomor);
    const header = res.data.data.header;

    if (header.spk_aktif === "N") {
      isBlocked.value = true;
      blockMessage.value =
        "SO ini berstatus PASIF (masih menunggu approval) dan tidak dapat dicetak.";
      isLoaded.value = true;
      return;
    }

    data.value = header;
    data.value.sizeDetails = res.data.data.dtlSize || [];
    data.value.alokasiList = res.data.data.alokasi || [];
    data.value.ketKomponen = res.data.data.ketKomponen || "";

    if (
      (isKaosan.value || isGarmen.value) &&
      data.value.sizeDetails.length > 0
    ) {
      data.value.sizeStr = data.value.sizeDetails
        .map((s: any) => `${s.size}=${s.qty}`)
        .join(", ");
    } else {
      const uk = String(data.value.spk_ukuran || "").trim();
      data.value.sizeStr =
        uk ||
        (isSpandukMMT.value && data.value.spk_panjang && data.value.spk_lebar
          ? `${formatUkuran(data.value.spk_panjang)} X ${formatUkuran(data.value.spk_lebar)} M`
          : "");
    }

    isLoaded.value = true;
    updateStatusCetak(printNomor);
    await nextTick();
    fitKetProduksi();
  } catch {
    isError.value = true;
  }
});
</script>

<template>
  <div v-if="isError" class="loading-state">Data SO tidak ditemukan.</div>
  <div v-else-if="isBlocked" class="loading-state blocked-state">
    <div>
      <div
        style="
          font-size: 14pt;
          font-weight: bold;
          color: #c62828;
          margin-bottom: 8px;
        "
      >
        ⚠ Tidak Dapat Dicetak
      </div>
      <div>{{ blockMessage }}</div>
    </div>
  </div>
  <div v-else-if="!isLoaded" class="loading-state">
    Mempersiapkan Dokumen Cetak...
  </div>
  <div v-else class="print-container">
    <div class="no-print print-actions">
      <button @click="handlePrint">🖨️ Cetak SO</button>
    </div>
    <div class="print-wrapper">
      <!-- ══ GARMEN: 2 panel terpisah kiri & kanan ══ -->
      <template v-if="isGarmen">
        <div
          v-for="copy in numCopies"
          :key="'garmen-' + copy"
          class="print-half full-width"
        >
          <div class="header-row">
            <div class="title-main">SALES ORDER</div>
            <div class="title-po">PO : {{ data.spk_nomor_po || "-" }}</div>
          </div>

          <div class="garmen-body">
            <!-- ── Kolom kiri: info table ── -->
            <div class="garmen-kiri">
              <table class="info-table">
                <tbody>
                  <tr>
                    <td class="w-label">Nomor SO</td>
                    <td class="w-colon">:</td>
                    <td>
                      <span class="fw">{{ data.spk_nomor }}</span>
                      <span
                        v-if="
                          data.spk_statuskerja &&
                          data.spk_statuskerja !== 'Normal'
                        "
                        class="status-kerja"
                        >{{ data.spk_statuskerja }}</span
                      >
                      <span
                        v-if="data.spk_revisi === 'Y'"
                        style="
                          color: red;
                          font-weight: bold;
                          margin-left: 8px;
                          font-size: 8pt;
                        "
                      >
                        (REVISI: {{ data.spk_ketrevisi }})
                      </span>
                      <span v-if="data.spk_tipe" class="ml-8 text-xs">
                        Tipe SO : <strong>{{ data.spk_tipe }}</strong>
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td class="w-label">Tanggal SO</td>
                    <td class="w-colon">:</td>
                    <td>
                      {{ tglIndo(data.spk_tanggal) }}
                      <span v-if="isPending" class="pending-badge-row">{{
                        pendingLabel
                      }}</span>
                    </td>
                  </tr>
                  <tr>
                    <td class="w-label">Jenis Order</td>
                    <td class="w-colon">:</td>
                    <td>{{ data.jo_nama }}</td>
                  </tr>
                  <tr>
                    <td class="w-label">Nama Desain</td>
                    <td class="w-colon">:</td>
                    <td class="fw">{{ data.spk_nama }}</td>
                  </tr>
                  <tr>
                    <td class="w-label">Jumlah</td>
                    <td class="w-colon">:</td>
                    <td>
                      {{ Number(data.spk_jumlah).toLocaleString("id-ID") }}
                    </td>
                  </tr>
                  <tr>
                    <td class="w-label">Ukuran</td>
                    <td class="w-colon">:</td>
                    <td>
                      <span :class="{ 'highlight-yellow': isSizeKhusus }">{{
                        data.sizeStr
                      }}</span>
                    </td>
                  </tr>
                  <tr>
                    <td class="w-label">Bahan</td>
                    <td class="w-colon">:</td>
                    <td>{{ data.spk_kain }}</td>
                  </tr>
                  <tr v-if="data.spk_mppb">
                    <td class="w-label">No. MPPB</td>
                    <td class="w-colon">:</td>
                    <td class="fw">{{ data.spk_mppb }}</td>
                  </tr>
                  <tr>
                    <td class="w-label">Gramasi</td>
                    <td class="w-colon">:</td>
                    <td>{{ data.spk_gramasi || "-" }}</td>
                  </tr>
                  <tr>
                    <td class="w-label">Finishing</td>
                    <td class="w-colon">:</td>
                    <td>{{ data.spk_finishing }}</td>
                  </tr>
                  <tr>
                    <td class="w-label">Date Line</td>
                    <td class="w-colon">:</td>
                    <td class="fw">{{ tglIndo(data.spk_dateline) }}</td>
                  </tr>
                  <tr>
                    <td class="w-label">Workshop</td>
                    <td class="w-colon">:</td>
                    <td>{{ data.spk_cab }} ({{ data.spk_workshop }})</td>
                  </tr>
                  <tr>
                    <td class="w-label">Status Client</td>
                    <td class="w-colon">:</td>
                    <td>
                      <span class="highlight-yellow">{{
                        data.cus_perfect === "Y" ? "PERFECT" : ""
                      }}</span>
                    </td>
                  </tr>
                  <tr>
                    <td class="w-label">Alokasi</td>
                    <td class="w-colon">:</td>
                    <td>{{ data.spk_alokasi === "Y" ? "YA" : "TIDAK" }}</td>
                  </tr>
                </tbody>
              </table>

              <div class="fw text-xs mt-1">
                DIKERJAKAN DI {{ data.spk_cab }} {{ data.spk_workshop }}
              </div>

              <div class="garmen-img-center">
                <img
                  :src="mainImageUrl"
                  @error="handleImageError"
                  class="garmen-img-fit"
                />
              </div>

              <div v-if="data.ketKomponen" class="ket-box ket-section mt-2">
                <div class="ket-title">Keterangan Komponen :</div>
                <pre class="ket-produksi">{{ data.ketKomponen }}</pre>
              </div>

              <div class="ket-box ket-section mt-2">
                <div class="ket-title">Size : Lebar &amp; Panjang Badan</div>
                <div
                  v-if="sizeDetailList.length"
                  class="size-grid"
                  :style="sizeGridStyle"
                >
                  <div
                    v-for="(s, i) in sizeDetailList"
                    :key="i"
                    class="size-item"
                    :class="{
                      'highlight-yellow': isSizeKhusus || isStandarKlien,
                    }"
                  >
                    {{ s }}
                  </div>
                </div>
                <pre v-else class="ket-produksi">{{ data.sizeStr || "-" }}</pre>
              </div>
            </div>

            <!-- ── Kolom kanan: Ket. Produksi ── -->
            <div class="garmen-kanan">
              <div class="ket-box ket-section">
                <div class="ket-title">Ket. Produksi :</div>
                <div
                  class="ket-cols"
                  :class="{ 'ket-2col': ketDuaKolom }"
                  :style="{ fontSize: ketFontPt + 'pt' }"
                >
                  <div v-for="(line, i) in ketLines" :key="i" class="ket-line">
                    {{ line }}
                  </div>
                </div>
              </div>

              <!-- ALOKASI INLINE: di bawah Ket. Produksi -->
              <div v-if="isAlokasiInline" class="alokasi-inline mt-2">
                <div class="ket-title">Alokasi Pengiriman :</div>
                <div class="alokasi-inline-cols">
                  <table
                    v-for="(chunk, cidx) in alokasiInlineChunks"
                    :key="cidx"
                    class="alokasi-table alokasi-inline-table"
                    :class="`sz-${alokasiInlineSize}`"
                  >
                    <thead>
                      <tr>
                        <th class="text-left">Nama Toko</th>
                        <th class="text-left">Alokasi</th>
                        <th class="text-center">Jml</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="alo in chunk" :key="alo.urut">
                        <td>{{ namaToko(alo) }}</td>
                        <td>{{ alo.kota || alo.alamat }}</td>
                        <td class="text-center">
                          {{ Number(alo.jumlah).toLocaleString("id-ID") }}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot v-if="cidx === alokasiInlineChunks.length - 1">
                      <tr>
                        <td colspan="2" class="fw text-left">Total</td>
                        <td class="fw text-center">
                          {{ totalAlokasi.toLocaleString("id-ID") }}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
              <!-- ────────────────────────────────────────── -->
            </div>
          </div>

          <div class="bottom-ttd-wrapper mt-auto">
            <table class="ttd-table-simple">
              <tr>
                <td width="50%">MO</td>
                <td width="50%">CMO</td>
              </tr>
              <tr>
                <td class="sign-space-simple">
                  <img
                    :src="getSignatureUrl(data.user_create)"
                    class="ttd-img-simple"
                    @error="handleSignatureError"
                  />
                  <div class="sign-name">{{ data.user_create }}</div>
                </td>
                <td class="sign-space-simple">
                  <img
                    :src="getSignatureUrl(data.spk_cmo)"
                    class="ttd-img-simple"
                    @error="handleSignatureError"
                  />
                  <div class="sign-name">{{ data.spk_cmo || "-" }}</div>
                </td>
              </tr>
            </table>
            <div class="qr-box">
              <qrcode-vue :value="data.spk_nomor" :size="60" level="L" />
            </div>
          </div>

          <div class="footer-note">
            Dibuat Oleh: {{ data.user_create }}
            {{ formatWaktu(data.date_create) }}
          </div>
        </div>
      </template>

      <!-- ══ NON-GARMEN: copy loop (Kaosan 2x, Spanduk/MMT 2x) ══ -->
      <template v-else>
        <div
          v-for="copy in numCopies"
          :key="'spk-' + copy"
          class="print-half"
          :class="{
            'border-right': copy === 1,
          }"
        >
          <div class="header-row">
            <div class="title-main">SALES ORDER</div>
            <div class="title-po">PO : {{ data.spk_nomor_po || "-" }}</div>
          </div>

          <table class="info-table">
            <tbody>
              <tr>
                <td class="w-label">Nomor SO</td>
                <td class="w-colon">:</td>
                <td class="w-val-td" style="white-space: nowrap">
                  <span class="fw">{{ data.spk_nomor }}</span>
                  <span
                    v-if="
                      data.spk_statuskerja && data.spk_statuskerja !== 'Normal'
                    "
                    class="status-kerja"
                    >{{ data.spk_statuskerja }}</span
                  >
                  <span
                    v-if="data.spk_revisi === 'Y'"
                    style="
                      color: red;
                      font-weight: bold;
                      margin-left: 8px;
                      font-size: 8pt;
                    "
                  >
                    (REVISI: {{ data.spk_ketrevisi }})
                  </span>
                </td>
                <td class="text-right pr-1" v-if="data.spk_tipe">Tipe SO :</td>
                <td class="fw" v-if="data.spk_tipe">{{ data.spk_tipe }}</td>
              </tr>
              <tr>
                <td class="w-label">Tanggal SO</td>
                <td class="w-colon">:</td>
                <td colspan="3">
                  {{ tglIndo(data.spk_tanggal) }}
                  <span v-if="isPending" class="pending-badge-row"
                    >PENDING!</span
                  >
                </td>
              </tr>
              <tr>
                <td class="w-label">Jenis Order</td>
                <td class="w-colon">:</td>
                <td colspan="3">{{ data.jo_nama }}</td>
              </tr>
              <tr>
                <td class="w-label">Nama Desain</td>
                <td class="w-colon">:</td>
                <td colspan="3">{{ data.spk_nama }}</td>
              </tr>
              <tr>
                <td class="w-label">Jumlah</td>
                <td class="w-colon">:</td>
                <td colspan="3">
                  {{ Number(data.spk_jumlah).toLocaleString("id-ID") }}
                </td>
              </tr>
              <tr>
                <td class="w-label">Ukuran</td>
                <td class="w-colon">:</td>
                <td>
                  <span>{{ data.sizeStr }}</span>
                </td>
              </tr>
              <tr>
                <td class="w-label">Bahan</td>
                <td class="w-colon">:</td>
                <td colspan="3">{{ data.spk_kain }}</td>
              </tr>
              <tr v-if="data.spk_mppb">
                <td class="w-label">No. MPPB</td>
                <td class="w-colon">:</td>
                <td colspan="3" class="fw">{{ data.spk_mppb }}</td>
              </tr>
              <tr>
                <td class="w-label">Gramasi</td>
                <td class="w-colon">:</td>
                <td colspan="3">{{ data.spk_gramasi || "-" }}</td>
              </tr>
              <tr>
                <td class="w-label">Finishing</td>
                <td class="w-colon">:</td>
                <td colspan="3">{{ data.spk_finishing }}</td>
              </tr>
              <tr>
                <td class="w-label">Date Line</td>
                <td class="w-colon">:</td>
                <td colspan="3">{{ tglIndo(data.spk_dateline) }}</td>
              </tr>
              <tr>
                <td class="w-label">Workshop</td>
                <td class="w-colon">:</td>
                <td colspan="3">
                  {{ data.spk_cab }} ({{ data.spk_workshop }}).
                </td>
              </tr>
              <tr v-if="isSpandukMMT">
                <td class="w-label">Status Client</td>
                <td class="w-colon">:</td>
                <td colspan="3">
                  <span class="highlight-yellow">{{
                    data.cus_perfect === "Y" ? "PERFECT" : ""
                  }}</span>
                </td>
              </tr>
              <tr v-if="isSpandukMMT">
                <td class="w-label">Alokasi</td>
                <td class="w-colon">:</td>
                <td colspan="3">
                  {{ data.spk_alokasi === "Y" ? "YA" : "TIDAK" }}
                </td>
              </tr>
              <tr>
                <td class="w-label align-top">Keterangan</td>
                <td class="w-colon align-top">:</td>
                <td colspan="3" class="val-desc-text">
                  <div
                    v-if="renderKeteranganTambahan"
                    style="margin-bottom: 5px"
                  >
                    <pre class="val-pre">{{ renderKeteranganTambahan }}</pre>
                  </div>
                  <pre class="val-pre">{{ keteranganProduksiLengkap }}</pre>
                </td>
              </tr>
              <tr v-if="isKaosan">
                <td></td>
                <td></td>
                <td colspan="3" class="fw pt-1">
                  DIKERJAKAN DI {{ data.spk_cab }} {{ data.spk_workshop }}
                </td>
              </tr>
            </tbody>
          </table>

          <template v-if="isKaosan">
            <div class="row-flex mb-1 mt-1 text-xs">
              <span class="w-label fw">Label</span><span class="w-colon">:</span
              ><span>{{ labelText }}</span>
            </div>
            <div class="row-flex mb-2 text-xs">
              <span class="w-label fw">Badan :</span
              ><span class="color-val">{{ data.spk_warna_badan }}</span>
              <span class="fw pl-2">Lengan :</span
              ><span class="color-val">{{ data.spk_warna_lengan }}</span>
              <span class="fw pl-2">Lain :</span
              ><span class="color-val">{{ data.spk_warna_lain }}</span>
            </div>
          </template>

          <div v-if="mitraLuarText" class="fw text-red mb-2 text-xs">
            {{ mitraLuarText }}
          </div>

          <div class="layout-box" :class="[layoutMode, `divisi-${kodeDivisi}`]">
            <div
              class="img-box"
              :class="{ 'side-label': isSpandukMMT && isTallImage }"
            >
              <div class="ukuran-header" v-if="isSpandukMMT">
                {{ data.jo_nama }} {{ formatUkuran(data.spk_panjang) }} X
                {{ formatUkuran(data.spk_lebar) }} M
              </div>
              <img
                :src="mainImageUrl"
                @error="handleImageError"
                @load="onMainImageLoad"
              />
            </div>
            <div class="grid-box" v-if="isComplexTtd">
              <table class="ttd-table">
                <thead>
                  <tr>
                    <th width="25%">KAOSAN SC</th>
                    <th width="25%">APPROVAL</th>
                    <th width="25%">Kepala Produksi</th>
                    <th width="25%">Obat</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td class="sign-space-complex valign-bottom pb-1">
                      <img
                        :src="getSignatureUrl(data.user_create)"
                        class="ttd-img-complex"
                        @error="handleSignatureError"
                      />
                      <div class="fw">{{ data.user_create || "ADMIN" }}</div>
                    </td>
                    <td class="sign-space-complex valign-bottom pb-1">
                      <img
                        :src="getSignatureUrl(data.spk_cmo)"
                        class="ttd-img-complex"
                        @error="handleSignatureError"
                      />
                      <div class="fw">{{ data.spk_cmo || "-" }}</div>
                    </td>
                    <td></td>
                    <td></td>
                  </tr>
                  <tr class="bg-grey">
                    <td>Ploter</td>
                    <td>Finishing</td>
                    <td>Afdruk</td>
                    <td>Man. Produksi</td>
                  </tr>
                  <tr>
                    <td class="h-empty"></td>
                    <td></td>
                    <td></td>
                    <td></td>
                  </tr>
                  <tr class="bg-grey">
                    <td>Gudang</td>
                    <td>Kepala Cetak</td>
                    <td>Pengiriman</td>
                    <td></td>
                  </tr>
                  <tr>
                    <td class="h-empty"></td>
                    <td></td>
                    <td></td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
              <div class="urutan-list">
                <div class="col-list">
                  <div>1. Marketing</div>
                  <div>2. Kepala Produksi</div>
                  <div>3. Ploter</div>
                  <div>4. Finishing</div>
                  <div>5. Obat</div>
                </div>
                <div class="col-list">
                  <div>6. Pengiriman</div>
                  <div>7. Afdruk</div>
                  <div>8. Man. Produksi</div>
                  <div>9. Gudang</div>
                  <div>10. Kepala Cetak</div>
                </div>
              </div>
            </div>
          </div>

          <div class="bottom-ttd-wrapper" v-if="!isComplexTtd">
            <table class="ttd-table-simple">
              <tr>
                <td width="50%">MO</td>
                <td width="50%">CMO</td>
              </tr>
              <tr>
                <td class="sign-space-simple">
                  <img
                    :src="getSignatureUrl(data.user_create)"
                    class="ttd-img-simple"
                    @error="handleSignatureError"
                  />
                  <div class="sign-name">{{ data.user_create }}</div>
                </td>
                <td class="sign-space-simple">
                  <img
                    :src="getSignatureUrl(data.spk_cmo)"
                    class="ttd-img-simple"
                    @error="handleSignatureError"
                  />
                  <div class="sign-name">{{ data.spk_cmo || "-" }}</div>
                </td>
              </tr>
            </table>
            <div class="qr-box mt-auto">
              <qrcode-vue :value="data.spk_nomor" :size="65" level="L" />
            </div>
          </div>
          <div class="qr-box float-right mt-auto" v-if="isComplexTtd">
            <qrcode-vue :value="data.spk_nomor" :size="65" level="L" />
          </div>
          <div class="footer-note">
            Dibuat Oleh: {{ data.user_create }}
            {{ formatWaktu(data.date_create) }}
          </div>
        </div>
      </template>

      <div v-if="isAlokasiSide && !isGarmen" class="print-half alokasi-side">
        <div class="alokasi-page-title">
          ALOKASI PENGIRIMAN : {{ data.spk_nomor }}
        </div>
        <div class="alokasi-inline-cols">
          <table
            v-for="(chunk, cidx) in alokasiSideChunks"
            :key="cidx"
            class="alokasi-table alokasi-side-table"
            :class="alokasiSideSize"
          >
            <thead>
              <tr>
                <th class="text-left">Nama Toko</th>
                <th class="text-left">Alokasi</th>
                <th class="text-center">Jml</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="alo in chunk" :key="alo.urut">
                <td>{{ namaToko(alo) }}</td>
                <td>{{ alo.kota || alo.alamat }}</td>
                <td class="text-center">
                  {{ Number(alo.jumlah).toLocaleString("id-ID") }}
                </td>
              </tr>
            </tbody>
            <tfoot v-if="cidx === alokasiSideChunks.length - 1">
              <tr>
                <td colspan="2" class="fw text-left">Total</td>
                <td class="fw text-center">
                  {{ totalAlokasi.toLocaleString("id-ID") }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- ══ ALOKASI PANEL (Halaman 2 / Overflow) ══ -->
      <template v-if="needsAlokasiPage2">
        <div
          v-for="(page, pIdx) in alokasiPages"
          :key="'alo-page-' + pIdx"
          class="print-half full-width alokasi-panel"
        >
          <div class="alokasi-page-title">
            ALOKASI PENGIRIMAN : {{ data.spk_nomor }}
            <span class="alokasi-page-no">
              (Hal {{ pIdx + 1 }}/{{ alokasiPages.length }})
            </span>
          </div>

          <div class="alokasi-page-cols">
            <table
              v-for="(chunk, cIdx) in page"
              :key="cIdx"
              class="alokasi-table alokasi-page-table"
            >
              <thead>
                <tr>
                  <th class="text-left">Nama Toko</th>
                  <th class="text-left">Alokasi</th>
                  <th class="text-center">Jml</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="alo in chunk" :key="alo.urut">
                  <td>{{ namaToko(alo) }}</td>
                  <td>{{ alo.kota || alo.alamat }}</td>
                  <td class="text-center">
                    {{ Number(alo.jumlah).toLocaleString("id-ID") }}
                  </td>
                </tr>
              </tbody>
              <tfoot
                v-if="
                  pIdx === alokasiPages.length - 1 && cIdx === page.length - 1
                "
              >
                <tr>
                  <td colspan="2" class="fw text-left">Total</td>
                  <td class="fw text-center">
                    {{ totalAlokasi.toLocaleString("id-ID") }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Tambahkan di block styling biasa (screen) */
.print-actions {
  text-align: right;
  padding: 10px 15px;
  background-color: #f5f5f5;
  margin-bottom: 10px;
}
.print-actions button {
  padding: 8px 16px;
  font-size: 10pt;
  font-weight: bold;
  cursor: pointer;
  background-color: #1976d2;
  color: white;
  border: none;
  border-radius: 4px;
}
.print-actions button:hover {
  background-color: #1565c0;
}

.loading-state {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  font-family: Arial;
}
.blocked-state {
  text-align: center;
  color: #333;
}
.print-container {
  width: 100%;
  margin: 0 auto;
  background: #fff;
  font-family: "Arial", sans-serif;
  font-size: 8.5pt;
  color: #000;
  box-sizing: border-box;
  padding: 0;
}
.print-wrapper {
  display: flex;
  flex-wrap: wrap;
  width: 287mm; /* sebelumnya 297mm */
  min-height: 190mm;
  margin: 0 auto;
  box-sizing: border-box;
}

.print-wrapper-so {
  display: flex;
  flex-wrap: wrap;
  width: 297mm;
  height: 190mm;
  margin: 0 auto;
  box-sizing: border-box;
}

/* ── Half ── */
.print-half {
  flex: 0 0 50%;
  display: flex;
  flex-direction: column;
  padding: 4mm 8mm;
  box-sizing: border-box;
  min-width: 0;
  height: 190mm;
  overflow: hidden;
}
.print-half.full-width {
  flex: 0 0 100%;
  width: 100%;
}
.border-right {
  border-right: 1px dotted #999;
}
.img-box-so img {
  max-width: 100%;
  max-height: 140px; /* Perkecil maksimal gambar agar TTD tidak kedorong ke bawah */
  object-fit: contain;
}

.print-half > *:not(.layout-box) {
  flex-shrink: 0;
}

/* ══ GARMEN BODY ══ */
.garmen-body {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 0;
  margin-top: 5px;
}
.garmen-kiri {
  flex: 0 0 55%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0; /* BARU */
}
.garmen-kanan {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden; /* jangan sampai menimpa QR/footer */
  font-size: 8pt;
}

/* Keterangan boxes */
.ket-box {
  display: flex;
  flex-direction: column;
}
.ket-section {
  display: flex;
  flex-direction: column;
}
.ket-title {
  font-weight: bold;
  font-size: 8.5pt;
  margin-bottom: 4px;
  border-bottom: 1px solid #000;
  padding-bottom: 2px;
}
.ket-space-gudang {
  height: 45px;
}
.ket-space {
  height: 30px;
}
.ket-produksi {
  font-family: inherit;
  font-size: 8pt;
  white-space: pre-wrap;
  margin: 0;
  line-height: 1.35;
  /* Tidak uppercase — biarkan as-is sesuai input user */
}
.size-grid {
  display: grid;
  grid-auto-flow: column; /* isi ke bawah dulu, lalu pindah ke kolom sebelah */
  grid-auto-columns: max-content;
  column-gap: 14px;
  row-gap: 1px;
  font-size: 8pt;
  line-height: 1.35;
}
.size-item {
  white-space: nowrap;
}

/* Gambar + Size + Komponen dalam satu baris */
.garmen-img-center {
  flex: 1 1 0; /* ambil sisa ruang saja */
  min-height: 30mm; /* sebelumnya 45mm */
  position: relative; /* BARU */
  overflow: hidden;
  margin: 6px 0; /* gantikan padding */
}
.garmen-kiri > *:not(.garmen-img-center) {
  flex-shrink: 0; /* info, komponen, size tidak ikut diperas */
}

.garmen-img-fit {
  position: absolute; /* BARU: tidak ikut menentukan tinggi */
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.garmen-size-box {
  flex: 0 0 200px;
  font-size: 7.5pt;
  min-width: 110px;
}
.garmen-komp-box {
  flex: 1;
  font-size: 7.5pt;
  min-width: 0;
}

/* ── Typography ── */
.header-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  align-items: flex-end;
}
.title-main {
  font-size: 13pt;
  font-weight: bold;
  text-decoration: underline;
  line-height: 1;
}
.title-po {
  font-size: 12pt;
  font-weight: bold;
  text-decoration: underline;
  line-height: 1;
}
.fw {
  font-weight: bold;
}
.text-right {
  text-align: right;
}
.text-center {
  text-align: center;
}
.text-left {
  text-align: left;
}
.text-red {
  color: #d32f2f;
}
.text-xs {
  font-size: 7.5pt;
}
.italic {
  font-style: italic;
}
.align-top {
  vertical-align: top;
}
.valign-bottom {
  vertical-align: bottom;
}
.pr-1 {
  padding-right: 4px;
}
.pl-2 {
  padding-left: 8px;
}
.ml-8 {
  margin-left: 8px;
}
.mt-1 {
  margin-top: 4px;
}
.mt-2 {
  margin-top: 8px;
}
.mt-auto {
  margin-top: auto;
}
.mb-1 {
  margin-bottom: 2px;
}
.mb-2 {
  margin-bottom: 4px;
}
.mb-3 {
  margin-bottom: 12px;
}
.pt-1 {
  padding-bottom: 4px;
}
.pt-2 {
  padding-top: 8px;
}
.pb-1 {
  padding-bottom: 4px;
}

/* ── Mode label di samping saat gambar terlalu "tinggi" ── */
.img-box.side-label {
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.img-box.side-label .ukuran-header {
  writing-mode: vertical-rl; /* teks mengalir menurun, top → bottom */
  text-orientation: mixed;
  margin-bottom: 0;
  letter-spacing: 1px;
  flex-shrink: 0;
  max-height: 100%;
  white-space: nowrap;
}

.img-box.side-label img {
  max-height: 100%;
  max-width: calc(100% - 30px); /* sisakan ruang untuk label vertikal */
}

/* ── Info Table ── */
.info-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 4px;
}
.info-table td {
  padding: 0.5px 0;
  line-height: 1.15;
  vertical-align: top;
}
.w-label {
  width: 80px;
}
.w-colon {
  width: 12px;
  text-align: center;
}
.w-val-td {
  width: 100px;
}
.val-desc-text {
  padding-top: 2px;
}
.val-pre {
  font-family: inherit;
  font-size: 7pt;
  white-space: pre-wrap;
  margin: 0;
  line-height: 1.05;
}
.highlight-yellow {
  background: yellow !important;
  padding: 1px 4px;
  font-weight: bold;
  border: 1px solid #ccc;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
.row-flex {
  display: flex;
  align-items: center;
}
.color-val {
  border-bottom: 1px dotted #000;
  min-width: 50px;
  display: inline-block;
  text-align: center;
  font-size: 8pt;
  padding-bottom: 1px;
}
.spec-title {
  font-weight: bold;
  text-decoration: underline;
  margin-bottom: 2px;
  font-size: 7.5pt;
}

/* ── Layout Box (Non-Garmen) ── */
.layout-box {
  display: flex;
  flex: 1;
  min-height: 0; /* ← tambahan */
  gap: 15px;
  margin-top: 8px;
  overflow: hidden;
}
.img-box {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  max-height: 95mm; /* ← hard cap, cegah gambar dorong konten keluar halaman */
  overflow: hidden;
}
.img-box img {
  max-width: 100%;
  max-height: 100%; /* ← ganti dari cuma max-width */
  object-fit: contain;
}
.ukuran-header {
  text-align: center;
  font-weight: bold;
  font-size: 8pt;
  letter-spacing: 1px;
  margin-bottom: 5px;
}
.layout-box.divisi-3.vertical {
  flex-direction: row;
}
.layout-box.divisi-3.vertical .img-box img {
  max-height: 190px;
}
.layout-box.divisi-3.horizontal {
  flex-direction: column;
  align-items: center;
}
.layout-box.divisi-3.horizontal .img-box img {
  max-height: 140px;
}
.grid-box {
  flex: 1;
  min-height: 0;
  overflow: visible;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  min-width: 0;
}
.layout-box.divisi-3.horizontal .img-box {
  flex: 0 0 55mm; /* ← jatah tetap, tidak ikut diperas */
  max-height: 55mm;
}
.layout-box.divisi-3.horizontal .grid-box {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* ── TTD KOMPLEKS ── */
.ttd-table {
  width: 100%;
  border-collapse: collapse;
  text-align: center;
  font-size: 6.5pt;
  color: #000;
}
.ttd-table th,
.ttd-table td {
  border: 1px solid #000;
  padding: 2px;
  color: #000 !important;
}
.ttd-table th {
  font-weight: bold;
}
.bg-grey td {
  background: #f0f0f0 !important;
  font-weight: bold;
  border-top: 1px solid #000;
  color: #000 !important;
}
.h-empty {
  height: 14px;
}
.sign-space-complex {
  position: relative;
  height: 24px;
}
.ttd-img-complex {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  height: 30px;
  object-fit: contain;
  z-index: 1;
}
.urutan-list {
  font-size: 6.5pt;
  display: flex;
  gap: 15px;
  margin-top: 3px;
  line-height: 1.3;
  flex-shrink: 0;
}
.col-list {
  display: flex;
  flex-direction: column;
}

/* ── TTD SIMPLE ── */
.bottom-ttd-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-top: 12px;
}
.ttd-table-simple {
  width: 180px;
  border-collapse: collapse;
  text-align: center;
  font-size: 7.5pt;
  border: 1px solid #000;
  color: #000;
}
.ttd-table-simple td {
  border: 1px solid #000;
  padding: 2px;
  font-weight: bold;
  color: #000 !important;
}
.sign-space-simple {
  position: relative;
  height: 45px;
  vertical-align: bottom;
  padding-bottom: 2px;
}
.ttd-img-simple {
  position: absolute;
  top: 2px;
  left: 50%;
  transform: translateX(-50%);
  height: 32px;
  object-fit: contain;
  z-index: 1;
}
.sign-name {
  position: absolute;
  bottom: 2px;
  left: 0;
  right: 0;
  z-index: 2;
}

/* ── Alokasi ── */
.alokasi-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 9pt;
  color: #000;
}
.alokasi-table th,
.alokasi-table td {
  border: 1px solid #000;
  padding: 3px 5px;
  color: #000 !important;
  vertical-align: top;
  line-height: 1.15;
  word-break: break-word;
}
.alokasi-table th {
  font-weight: bold;
}
.alokasi-table th:nth-child(1),
.alokasi-table td:nth-child(1) {
  width: 58%;
}
.alokasi-table th:nth-child(2),
.alokasi-table td:nth-child(2) {
  width: 22%;
}
.alokasi-table th:nth-child(3),
.alokasi-table td:nth-child(3) {
  width: 20%;
}
.garmen-kanan {
  min-height: 0;
}
.alokasi-inline {
  min-height: 0;
}
.alokasi-inline-cols {
  display: flex;
  gap: 6px;
  align-items: flex-start;
}
.alokasi-inline-table {
  flex: 1;
  min-width: 0;
  table-layout: fixed;
}
.alokasi-inline-table th,
.alokasi-inline-table td {
  padding: 1.5px 3px;
  line-height: 1.15;
  word-break: break-word;
}
.alokasi-inline-table th:nth-child(2) {
  width: 22%;
}
.alokasi-inline-table th:nth-child(3) {
  width: 32px;
}
.alokasi-inline-table.sz-md th,
.alokasi-inline-table.sz-md td {
  font-size: 7.5pt;
}
.alokasi-inline-table.sz-sm th,
.alokasi-inline-table.sz-sm td {
  font-size: 6.5pt;
}
.alokasi-inline-table.sz-xs th,
.alokasi-inline-table.sz-xs td {
  font-size: 5.5pt;
  padding: 1px 2px;
}

/* ── Footer ── */
.float-right {
  float: right;
}
.footer-note {
  text-align: right;
  font-size: 6.5pt;
  border-top: 1px solid #000;
  padding-top: 3px;
  margin-top: 5px;
}

.garmen-info-col {
  flex: 1;
  display: flex;
  flex-direction: column; /* atas-bawah */
  gap: 6px;
  min-width: 0;
  padding-left: 8px;
}

.status-kerja {
  color: red;
  font-weight: bold;
  margin-left: 10px;
  text-transform: uppercase;
}

.pending-badge-row {
  color: red;
  font-weight: bold;
  font-size: 9pt;
  margin-left: 10px;
}
.alokasi-page-title {
  font-size: 12pt;
  font-weight: bold;
  text-decoration: underline;
  margin-bottom: 6px;
}
.alokasi-page-no {
  font-size: 8pt;
  font-weight: normal;
  text-decoration: none;
}
.alokasi-page-cols {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  width: 100%;
}
.alokasi-page-table {
  /* lebar tetap 1/4, supaya halaman terakhir yang kolomnya sedikit tidak melebar */
  flex: 0 0 calc((100% - 3 * 8px) / 4);
  min-width: 0;
  table-layout: fixed;
}
.alokasi-page-table th,
.alokasi-page-table td {
  font-size: 7.5pt;
  padding: 2px 4px;
  word-break: normal; /* jangan pecah "HIJAU" jadi "HIJA/U" */
  overflow-wrap: break-word; /* hanya pecah kalau satu kata terlalu panjang */
}
.alokasi-page-table th:nth-child(1),
.alokasi-page-table td:nth-child(1) {
  width: 52%;
}
.alokasi-page-table th:nth-child(2),
.alokasi-page-table td:nth-child(2) {
  width: 32%;
}
.alokasi-page-table th:nth-child(3),
.alokasi-page-table td:nth-child(3) {
  width: 16%;
}
.alokasi-side {
  padding-top: 4mm;
}
.alokasi-side-table {
  font-size: 8.5pt;
}
.alokasi-side-table th:nth-child(1),
.alokasi-side-table td:nth-child(1) {
  width: 55%;
}
.alokasi-side-table th:nth-child(2),
.alokasi-side-table td:nth-child(2) {
  width: 30%;
}
.alokasi-side-table th:nth-child(3),
.alokasi-side-table td:nth-child(3) {
  width: 15%;
}
.alokasi-side-table.sz-md th,
.alokasi-side-table.sz-md td {
  font-size: 7pt;
  padding: 1.5px 3px;
}
.alokasi-side-table.sz-sm th,
.alokasi-side-table.sz-sm td {
  font-size: 6pt;
  padding: 1px 2px;
}
.alokasi-side-table.sz-xs th,
.alokasi-side-table.sz-xs td {
  font-size: 5.5pt;
  padding: 1px 2px;
}
.alokasi-inline-cols .alokasi-side-table {
  flex: 1 1 0;
  min-width: 0;
}
.alokasi-side-table.sz-md th:nth-child(3),
.alokasi-side-table.sz-sm th:nth-child(3),
.alokasi-side-table.sz-xs th:nth-child(3),
.alokasi-side-table.sz-md td:nth-child(3),
.alokasi-side-table.sz-sm td:nth-child(3),
.alokasi-side-table.sz-xs td:nth-child(3) {
  width: 12%;
}
.alokasi-side-table.sz-md th:nth-child(1),
.alokasi-side-table.sz-sm th:nth-child(1),
.alokasi-side-table.sz-xs th:nth-child(1),
.alokasi-side-table.sz-md td:nth-child(1),
.alokasi-side-table.sz-sm td:nth-child(1),
.alokasi-side-table.sz-xs td:nth-child(1) {
  width: 46%;
}
.alokasi-side-table.sz-md th:nth-child(2),
.alokasi-side-table.sz-sm th:nth-child(2),
.alokasi-side-table.sz-xs th:nth-child(2),
.alokasi-side-table.sz-md td:nth-child(2),
.alokasi-side-table.sz-sm td:nth-child(2),
.alokasi-side-table.sz-xs td:nth-child(2) {
  width: 42%;
}
.ket-cols {
  font-family: inherit;
  line-height: 1.35;
}
.ket-line {
  white-space: pre-wrap;
  break-inside: avoid; /* satu entri tidak terbelah antar kolom */
}
.ket-2col {
  column-count: 2;
  column-gap: 8px;
  column-rule: 1px dotted #999; /* garis tipis pemisah, opsional */
}

@media screen {
  .print-container {
    background: #555;
    padding: 20px;
  }
  .print-wrapper {
    background: white;
    margin: 0 auto;
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
  }
}
@media print {
  @page {
    size: A4 landscape;
    margin: 5mm;
  }
  body {
    margin: 0;
    padding: 0;
    background: white;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Tambahkan baris di bawah ini */
  .print-wrapper,
  .print-wrapper-so {
    width: 100% !important;
    height: auto !important; /* sebelumnya 196mm */
  }

  .alokasi-panel {
    page-break-before: always;
    break-before: page;
  }
  .print-container {
    padding: 0;
    background: transparent;
  }
  .no-print {
    display: none !important;
  }
}
</style>
