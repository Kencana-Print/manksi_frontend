<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { invTakNormalFormService as svc } from "@/services/penjualan/invoiceTakNormalFormService";
import qz from "qz-tray";

import logoKP from "@/assets/kp.jpg";
import logoJA from "@/assets/ja.jpg";
import logoMD from "@/assets/md.jpg";

const route = useRoute();
const nomor = route.query.nomor as string;
const mode = route.query.mode as string; // "dotmatrix" | "inkjet"

const header = ref<any>({});
const detail = ref<any[]>([]);
const totals = ref<any>({});
const isReady = ref(false);
const isLoading = ref(true);
const printerName = ref("EPSON LQ-310 ESC/P2");
const isPrinting = ref(false);

const doPrint = () => window.print();
const doClose = () => window.close();

const companyLogo = computed(() => {
  const kode = (header.value.inv_perush_kode || "").toUpperCase();
  const nama = (header.value.perush_nama || "").toUpperCase();
  if (kode === "KP" || nama.includes("KENCANA")) return logoKP;
  if (kode === "JA" || nama.includes("JAYA ABADI")) return logoJA;
  if (kode === "MD" || nama.includes("MADANI")) return logoMD;
  return null;
});

const rowsPerPage = 6;
const paginatedDetails = computed(() => {
  const arr = detail.value || [];
  const chunks = [];
  for (let i = 0; i < arr.length; i += rowsPerPage) {
    chunks.push(arr.slice(i, i + rowsPerPage));
  }
  return chunks.length > 0 ? chunks : [[]];
});

const num = (v: any) => Number(v || 0).toLocaleString("id-ID");
const numRound = (v: any) => Math.round(Number(v) || 0).toLocaleString("id-ID");

const padR = (s: string, n: number) =>
  (s || "").toString().padEnd(n, " ").substring(0, n);
const padL = (s: string, n: number) =>
  (s || "").toString().padStart(n, " ").substring(0, n);
const padC = (s: string, n: number) => {
  const str = (s || "").toString();
  if (str.length >= n) return str.substring(0, n);
  const p = Math.floor((n - str.length) / 2) + str.length;
  return str.padStart(p, " ").padEnd(n, " ");
};

const wrapText = (text: string, maxWidth: number): string[] => {
  if (!text) return [""];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxWidth) {
      if (current) lines.push(current.trim());
      current = word;
    } else {
      current = (current + " " + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
};

const fmtDateID = (v: string) => {
  if (!v) return "";
  const raw = String(v).split("T")[0];
  const parts = raw.split("-");
  if (parts.length !== 3) return raw;
  if (parts[0].length === 4) {
    const [y, m, d] = parts;
    return `${d}/${m}/${y}`;
  }
  return parts.join("/");
};

const terbilang = (n: number): string => {
  const satuan = [
    "",
    "Satu",
    "Dua",
    "Tiga",
    "Empat",
    "Lima",
    "Enam",
    "Tujuh",
    "Delapan",
    "Sembilan",
    "Sepuluh",
    "Sebelas",
  ];
  const f = (x: number): string => {
    if (x < 12) return satuan[x];
    if (x < 20) return f(x - 10) + " Belas";
    if (x < 100)
      return f(Math.floor(x / 10)) + " Puluh" + (x % 10 ? " " + f(x % 10) : "");
    if (x < 200) return "Seratus" + (x - 100 ? " " + f(x - 100) : "");
    if (x < 1000)
      return (
        f(Math.floor(x / 100)) + " Ratus" + (x % 100 ? " " + f(x % 100) : "")
      );
    if (x < 2000) return "Seribu" + (x - 1000 ? " " + f(x - 1000) : "");
    if (x < 1000000)
      return (
        f(Math.floor(x / 1000)) + " Ribu" + (x % 1000 ? " " + f(x % 1000) : "")
      );
    if (x < 1000000000)
      return (
        f(Math.floor(x / 1000000)) +
        " Juta" +
        (x % 1000000 ? " " + f(x % 1000000) : "")
      );
    return (
      f(Math.floor(x / 1000000000)) +
      " Milyar" +
      (x % 1000000000 ? " " + f(x % 1000000000) : "")
    );
  };
  const val = Math.floor(Math.abs(n));
  return val === 0 ? "Nol" : f(val).trim();
};

// ── Konstanta kertas dot matrix — 21cm (lebar cetak) x 27,8cm (panjang feed) ──
const PAGE_WIDTH = 125; // contoh: ~81% dari lebar penuh (136)
const BASE_WIDTH = 136; // jangan diubah — acuan kalibrasi original
const SCALE = PAGE_WIDTH / BASE_WIDTH;
const col = (n: number) => Math.max(1, Math.round(n * SCALE));

const PAGE_LINES = 65;
const FOOTER_ANCHOR_LINE = 54;

// ── Generate TXT (Dot Matrix) — sesuai Delphi doslipINV2 ──────────────
// Fixed baris/halaman (tidak ada pilihan Standart/Full seperti Invoice
// biasa), dikalibrasi ulang ke lebar 80 kolom & tinggi ~65 baris agar
// sesuai kertas fisik 21cm x 27,8cm, dan footer tidak pernah kepotong
// di tengah halaman.
const generateTxt = () => {
  const h = header.value;
  const rows = detail.value;
  const t = totals.value;
  const LINE = "_".repeat(PAGE_WIDTH);

  const buildHeaderLines = (): string[] => {
    const halfL = col(67);
    const halfR = PAGE_WIDTH - halfL - 1; // sisa lebar, dikurangi 1 spasi pemisah

    const cAlamat = h.inv_cus_alamat ?? h.cus_alamat ?? "";
    const alamatLines = wrapText(cAlamat, halfR);
    const lines: string[] = [];
    lines.push(padR(h.perush_nama || "", PAGE_WIDTH));
    lines.push(padR(h.perush_alamat || "", PAGE_WIDTH));
    lines.push(padR(h.perush_telp || "", PAGE_WIDTH));
    lines.push("");
    lines.push(padC("I N V O I C E", PAGE_WIDTH));
    lines.push("");
    lines.push(
      `${padR("Nomor      : " + (h.inv_nomor || ""), halfL)} ${padR("Customer : " + (h.cus_nama || ""), halfR)}`,
    );
    lines.push(
      `${padR("Tanggal    : " + fmtDateID(h.inv_tanggal_fmt), halfL)} ${padR(alamatLines[0] || "", halfR)}`,
    );
    lines.push(
      `${padR("Keterangan : " + (h.inv_keterangan || ""), halfL)} ${padR(alamatLines[1] || "", halfR)}`,
    );
    for (let i = 2; i < alamatLines.length; i++) {
      lines.push(`${padR("", halfL)} ${padR(alamatLines[i], halfR)}`);
    }

    lines.push(LINE);
    lines.push(
      `${padR("No", col(3))} ${padR("SPK", col(12))} ${padR("Nama", col(55))} ${padR("Ukuran", col(20))} ${padL("Jumlah", col(10))} ${padL("Harga", col(12))} ${padL("Total", col(18))}`,
    );
    lines.push(LINE);
    return lines;
  };

  // Baris Diskon tampil di antara Total dan Total PPN
  const buildFooterLines = (): string[] => {
    const lines: string[] = [];
    lines.push(LINE);
    const wTerbilang = col(95);
    const wLabel = col(14);
    const wAngka = col(17);
    const TERBILANG = (terbilang(t.grandTotal) + " Rupiah").toUpperCase();

    const LABEL_TERBILANG = "Terbilang : ";
    const tb1Width = wTerbilang - LABEL_TERBILANG.length;
    const tb1 = TERBILANG.substring(0, tb1Width);
    const tb2 =
      TERBILANG.length > tb1Width
        ? TERBILANG.substring(tb1Width, tb1Width + wTerbilang)
        : "";

    lines.push(
      `${padR(LABEL_TERBILANG + tb1, wTerbilang)}${padR("Total", wLabel)}: ${padL(num(t.totalBarang), wAngka)}`,
    );
    lines.push(
      `${padR(tb2, wTerbilang)}${padR("Disc", wLabel)}: ${padL(num(t.disc), wAngka)}`,
    );
    lines.push(
      `${padR("", wTerbilang)}${padR("Total PPN", wLabel)}: ${padL(num(t.totalPpn), wAngka)}`,
    );
    lines.push(
      `${padR("", wTerbilang)}${padR("Grand Total", wLabel)}: ${padL(num(t.grandTotal), wAngka)}`,
    );
    if (Number(t.uangMuka) > 0) {
      lines.push(
        `${padR("", wTerbilang)}${padR("Uang Muka", wLabel)}: ${padL(num(t.uangMuka), wAngka)}`,
      );
    }
    lines.push(
      `${padR("", wTerbilang)}${padR("Nilai Piutang", wLabel)}: ${padL(num(t.nilaiPiutang), wAngka)}`,
    );
    lines.push("");
    lines.push(
      `${padR("Di bayarkan ke", col(43))}${padR("Dibuat oleh,", col(48))}${padR("Mengetahui,", col(45))}`,
    );
    lines.push(padR("REKENING : " + (h.inv_rekening || ""), PAGE_WIDTH));
    lines.push(padR("ATAS NAMA: " + (h.perushd_atasnama || ""), PAGE_WIDTH));
    lines.push(padR("BANK     : " + (h.perushd_bank || ""), PAGE_WIDTH));
    lines.push("");
    lines.push("");
    lines.push(
      `${padR("", col(43))}${padR("(               )", col(48))}${padR("(               )", col(45))}`,
    );
    return lines;
  };

  const headerLines = buildHeaderLines();
  const footerLines = buildFooterLines();
  const wrapNamaBarang = (text: string) => wrapText(text || "", col(55));

  const dataLinesOf = (r: any, lineNum: number): string[] => {
    const namaLines = wrapNamaBarang(r.nama_barang);
    const first = `${padR(String(lineNum), col(3))} ${padR(r.invd_spk_nomor || "", col(12))} ${padR(namaLines[0] || "", col(55))} ${padR(r.invd_ukuran || "", col(20))} ${padL(num(r.invd_jumlah), col(10))} ${padL(numRound(r.invd_harga), col(12))} ${padL(num(Math.round(Number(r.invd_jumlah) * Number(r.invd_harga))), col(18))}`;
    const rest = namaLines
      .slice(1)
      .map(
        (ln) =>
          `${padR("", col(3))} ${padR("", col(12))} ${padR(ln, col(55))} ${padR("", col(20))} ${padR("", col(10))} ${padR("", col(12))} ${padR("", col(18))}`,
      );
    return [first, ...rest];
  };

  const maxDataLinesPerPage = Math.max(1, PAGE_LINES - headerLines.length - 1);
  const xRecord = Math.min(30, maxDataLinesPerPage); // sekarang murni budget JUMLAH BARIS, bukan jumlah SPK

  // ⬅ FIX: chunking sekarang berdasarkan TOTAL BARIS CETAK (termasuk
  // baris lanjutan wrap nama), bukan jumlah record — supaya SPK dengan
  // nama panjang (>1 baris) tetap dihitung benar saat menentukan muat/
  // tidaknya di sebuah halaman.
  const chunks: any[][] = [];
  let current: any[] = [];
  let currentLineCount = 0;
  for (const r of rows) {
    const lineCount = wrapNamaBarang(r.nama_barang).length;
    if (currentLineCount + lineCount > xRecord && current.length > 0) {
      chunks.push(current);
      current = [];
      currentLineCount = 0;
    }
    current.push(r);
    currentLineCount += lineCount;
  }
  if (current.length > 0) chunks.push(current);
  if (chunks.length === 0) chunks.push([]);

  const pages: string[][] = [];
  let recordsProcessed = 0;

  chunks.forEach((chunk, ci) => {
    const dataLines: string[] = [];
    chunk.forEach((r) => {
      recordsProcessed++;
      dataLines.push(...dataLinesOf(r, recordsProcessed));
    });

    const isLastChunk = ci === chunks.length - 1;
    const page = [...headerLines, ...dataLines];

    if (isLastChunk) {
      if (page.length + footerLines.length <= FOOTER_ANCHOR_LINE) {
        const extraPad = Math.max(
          0,
          FOOTER_ANCHOR_LINE - page.length - footerLines.length,
        );
        page.push(...Array(extraPad).fill(""), ...footerLines);
        pages.push(page);
      } else {
        const blankPad = Math.max(0, xRecord - dataLines.length);
        page.push(...Array(blankPad).fill(""));
        pages.push(page);
        const footerPad = Math.max(0, FOOTER_ANCHOR_LINE - footerLines.length);
        pages.push([...Array(footerPad).fill(""), ...footerLines]);
      }
    } else {
      const blankPad = Math.max(0, xRecord - dataLines.length);
      page.push(...Array(blankPad).fill(""));
      pages.push(page);
    }
  });

  // Form-feed (\f) antar halaman agar printer fisik pindah lembar bersih.
  return pages.map((p) => p.join("\n")).join("\n\f\n");
};

const printQZ = async () => {
  isPrinting.value = true;
  try {
    // 1. Konek ke QZ Tray jika belum konek
    if (!qz.websocket.isActive()) {
      try {
        // Biarkan QZ mencoba berbagai port bawaannya dengan 5x percobaan
        await qz.websocket.connect({ retries: 5, delay: 1 });
      } catch (err: any) {
        console.error("Detail Error Koneksi QZ:", err);
        alert(
          "Gagal terhubung ke aplikasi QZ Tray di komputer ini. Buka Inspect Element -> tab Console untuk melihat detail error.",
        );
        isPrinting.value = false;
        return; // Hentikan proses cetak
      }
    }

    // 2. Buat konfigurasi printer
    const config = qz.configs.create(printerName.value);

    // 3. Siapkan data teks. Tambahkan ESC/POS Init (\x1B\x40) agar settingan printer kereset tiap ngeprint
    const content = generateTxt();
    const data = [
      "\x1B\x40", // ESC @: Inisialisasi/Reset printer
      "\x1B\x43" + String.fromCharCode(66), // ESC C 66: panjang kertas 66 baris (11 inci)
      "\x0F", // SI: aktifkan condensed print (~17 cpi), sama seperti Invoice normal
      "\x1B\x6C\x00", // ESC l 0: left margin = kolom 0
      { type: "raw", format: "plain", data: content },
      "\x12", // DC2: batalkan condensed
      "\x0C", // Form Feed
    ];

    // 4. Kirim ke printer
    await qz.print(config, data);
    alert("Berhasil dikirim ke printer!");
  } catch (error: any) {
    console.error("QZ Error:", error);
    alert(
      "Gagal cetak: Pastikan aplikasi QZ Tray berjalan dan nama printer benar. Detail: " +
        error.message,
    );
  } finally {
    isPrinting.value = false;
  }
};

const downloadTxt = () => {
  const content = generateTxt();
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `InvoiceTakNormal_${nomor.replace(/\//g, "_")}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const fetchData = async () => {
  try {
    const res = await svc.getDataCetak(nomor);
    const d = res.data.data;
    header.value = d.header;
    detail.value = d.detail;
    totals.value = {
      totalBarang: d.totalBarang,
      disc: d.disc,
      totalPpn: d.totalPpn,
      grandTotal: d.grandTotal,
      uangMuka: d.uangMuka,
      nilaiPiutang: d.nilaiPiutang,
    };
    isReady.value = true;

    if (mode === "dotmatrix") {
      // HAPUS atau KOMENTARI downloadTxt();
      // Biarkan user klik tombol cetak QZ nanti
    } else {
      setTimeout(() => window.print(), 600);
    }
  } catch {
    alert("Gagal memuat data cetak.");
  } finally {
    isLoading.value = false;
  }
};

onMounted(() => {
  document.title = `Invoice Tak Normal - ${nomor}`;
  fetchData();
});
</script>

<template>
  <!-- ── DOT MATRIX: langsung download, tanpa pilihan mode ── -->
  <div v-if="mode === 'dotmatrix'" class="dm-wrapper">
    <div v-if="isLoading" class="dm-card">
      <div class="spinner"></div>
      <p>Menyiapkan data cetak...</p>
    </div>

    <div v-else-if="isReady" class="dm-card">
      <div class="dm-icon">🖨️</div>
      <h2>Cetak Dot Matrix (QZ Tray)</h2>
      <p>Pastikan aplikasi QZ Tray sudah terbuka di background.</p>

      <div class="dm-steps">
        <div style="margin-bottom: 8px">
          <label style="font-weight: bold; display: block; margin-bottom: 4px"
            >Nama Printer di OS:</label
          >
          <input
            v-model="printerName"
            type="text"
            style="
              width: 100%;
              padding: 6px;
              border: 1px solid #ccc;
              border-radius: 4px;
            "
            placeholder="Contoh: EPSON LQ-310"
          />
        </div>
      </div>

      <div style="display: flex; gap: 8px">
        <button class="dm-btn" @click="printQZ" :disabled="isPrinting">
          {{ isPrinting ? "Mengirim..." : "🚀 Cetak Langsung" }}
        </button>
        <!-- Tombol unduh manual tetap disediakan sebagai fallback/cadangan -->
        <button class="dm-btn" style="background: #757575" @click="downloadTxt">
          📥 Unduh TXT
        </button>
      </div>
    </div>
  </div>

  <!-- ── INKJET: layout sama pola Invoice normal ── -->
  <div v-else class="print-root">
    <div v-if="isLoading" class="loading-screen">Menyiapkan cetak...</div>
    <template v-else-if="isReady">
      <div class="no-print toolbar">
        <span style="font-weight: 700; color: #1565c0"
          >Invoice Tak Normal — {{ nomor }}</span
        >
        <div style="display: flex; gap: 8px">
          <button class="tbtn" @click="doPrint">🖨️ Cetak</button>
          <button class="tbtn tbtn-grey" @click="doClose">✕ Tutup</button>
        </div>
      </div>

      <div
        v-for="(pageRows, pi) in paginatedDetails"
        :key="'page-' + pi"
        class="page flex-col"
      >
        <div class="page-content">
          <div class="header-section">
            <div class="kop-left">
              <div class="kop-nama">{{ header.perush_nama }}</div>
              <div class="kop-sub">{{ header.perush_alamat }}</div>
              <div class="kop-sub" v-if="header.perush_telp">
                {{ header.perush_telp }}
              </div>
              <div class="doc-title">INVOICE</div>
            </div>
            <div class="kop-right" v-if="companyLogo">
              <img :src="companyLogo" class="logo-img" />
            </div>
          </div>

          <div class="title-row">
            <div>
              <table class="info-tbl">
                <tr>
                  <td class="lbl">Nomor</td>
                  <td>: {{ header.inv_nomor }}</td>
                </tr>
                <tr>
                  <td class="lbl">Tanggal</td>
                  <td>: {{ header.inv_tanggal_fmt }}</td>
                </tr>
                <tr>
                  <td class="lbl">Keterangan</td>
                  <td>: {{ header.inv_keterangan }}</td>
                </tr>
              </table>
            </div>
            <div class="cus-box">
              <table class="info-tbl" style="width: 100%">
                <tr>
                  <td class="lbl" style="vertical-align: top">Customer</td>
                  <td style="vertical-align: top; width: 10px">:</td>
                  <td style="font-weight: 700">{{ header.cus_nama }}</td>
                </tr>
                <tr>
                  <td></td>
                  <td></td>
                  <td>{{ header.inv_cus_alamat ?? header.cus_alamat }}</td>
                </tr>
              </table>
            </div>
          </div>

          <table class="dtbl">
            <thead>
              <tr>
                <th style="width: 24px; text-align: center">No</th>
                <th style="width: 110px">SPK</th>
                <th>Nama</th>
                <th style="width: 80px">Ukuran</th>
                <th style="width: 60px; text-align: right">Jumlah</th>
                <th style="width: 80px; text-align: right">Harga</th>
                <th style="width: 95px; text-align: right">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in pageRows" :key="i">
                <td style="text-align: center">
                  {{ pi * rowsPerPage + i + 1 }}
                </td>
                <td>{{ r.invd_spk_nomor }}</td>
                <td>{{ r.nama_barang }}</td>
                <td>{{ r.invd_ukuran }}</td>
                <td style="text-align: right">{{ num(r.invd_jumlah) }}</td>
                <td style="text-align: right">{{ numRound(r.invd_harga) }}</td>
                <td style="text-align: right">
                  {{
                    num(
                      Math.round(Number(r.invd_jumlah) * Number(r.invd_harga)),
                    )
                  }}
                </td>
              </tr>
            </tbody>
          </table>

          <!-- Summary hanya tampil di halaman terakhir -->
          <div v-if="pi === paginatedDetails.length - 1" class="summary-box">
            <div class="summary-row">
              <span>Total</span><span>{{ num(totals.totalBarang) }}</span>
            </div>
            <div class="summary-row">
              <span>Disc</span><span>{{ num(totals.disc) }}</span>
            </div>
            <div class="summary-row">
              <span>Total PPN</span><span>{{ num(totals.totalPpn) }}</span>
            </div>
            <div class="summary-row summary-bold">
              <span>Grand Total</span><span>{{ num(totals.grandTotal) }}</span>
            </div>
            <div v-if="Number(totals.uangMuka) > 0" class="summary-row">
              <span>Uang Muka</span><span>{{ num(totals.uangMuka) }}</span>
            </div>
            <div class="summary-row summary-bold">
              <span>Nilai Piutang</span
              ><span>{{ num(totals.nilaiPiutang) }}</span>
            </div>
          </div>
        </div>

        <div class="page-footer">
          <div class="foot-row">
            <div class="foot-note" v-if="pi === paginatedDetails.length - 1">
              REKENING : {{ header.inv_rekening }}<br />
              ATAS NAMA: {{ header.perushd_atasnama }}<br />
              BANK : {{ header.perushd_bank }}
            </div>
            <div class="foot-note" v-else></div>
            <div class="foot-page">
              Page: {{ pi + 1 }} of {{ paginatedDetails.length }}
            </div>
          </div>

          <div class="ttd-row">
            <span>Dibuat Oleh,</span>
            <span>Mengetahui,</span>
          </div>
          <div class="ttd-space"></div>
          <div class="ttd-row ttd-paren">
            <span>( ....................... )</span>
            <span>( ....................... )</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.dm-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background: #f5f5f5;
  font-family: "Segoe UI", Arial, sans-serif;
  padding: 20px;
  box-sizing: border-box;
}
.dm-card {
  background: white;
  padding: 32px 36px;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  max-width: 480px;
  width: 100%;
  text-align: center;
}
.dm-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
.dm-card h2 {
  color: #1565c0;
  margin: 0 0 10px;
  font-size: 18px;
  font-weight: 700;
}
.dm-card p {
  color: #555;
  font-size: 13px;
  line-height: 1.6;
  margin: 0 0 16px;
}
.dm-steps {
  background: #fff8e1;
  border: 1px solid #ffe082;
  border-radius: 6px;
  padding: 14px 16px;
  text-align: left;
  font-size: 12px;
  color: #5d4037;
  margin-bottom: 20px;
}
.dm-steps ol {
  margin: 8px 0 0 18px;
  padding: 0;
  line-height: 1.8;
}
.dm-btn {
  width: 100%;
  padding: 11px;
  background: #1565c0;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.dm-btn:hover {
  background: #0d47a1;
}
.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e3f2fd;
  border-top-color: #1565c0;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 16px;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  font-size: 14px;
  color: #777;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 20px;
  background: #1565c0;
  color: white;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 99;
}
.tbtn {
  padding: 5px 14px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.15);
  color: white;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.tbtn:hover {
  background: rgba(255, 255, 255, 0.25);
}
.tbtn-grey {
  background: rgba(0, 0, 0, 0.2);
}

.print-root {
  background: #e0e0e0;
  min-height: 100vh;
  padding-top: 50px;
  padding-bottom: 20px;
}

.flex-col {
  display: flex;
  flex-direction: column;
}
.page-content {
  flex: 1;
}
.page-footer {
  flex-shrink: 0;
  margin-top: auto;
}

.page {
  width: 210mm;
  height: 146mm;
  background: white;
  margin: 10px auto;
  padding: 6mm 8mm 5mm 8mm;
  box-sizing: border-box;
  font-size: 8.5pt;
  font-family: "Segoe UI", Arial, sans-serif;
  position: relative;
  overflow: hidden;
  border: 1px solid #ccc;
  color: #000;
  page-break-after: always;
}

.header-section {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2px;
  position: relative;
  z-index: 1;
}
.kop-nama {
  font-size: 10pt;
  font-weight: 700;
}
.kop-sub {
  font-size: 8pt;
}
.logo-img {
  max-height: 38px;
  object-fit: contain;
}
.doc-title {
  text-align: left;
  font-size: 14pt;
  font-weight: 700;
  letter-spacing: 0.05em;
  margin-top: 4px;
}

.title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 8px;
  position: relative;
  z-index: 1;
}
.info-tbl {
  border-collapse: collapse;
  font-size: 8.5pt;
}
.info-tbl td {
  padding: 0 4px 0 0;
  vertical-align: top;
}
.info-tbl .lbl {
  width: 65px;
  white-space: nowrap;
}
.cus-box {
  text-align: left;
  font-size: 8.5pt;
  min-width: 45%;
  max-width: 50%;
}

.dtbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 8pt;
  margin-bottom: 4px;
  position: relative;
  z-index: 1;
}
.dtbl th {
  border: 1px solid #000;
  border-bottom: 2px solid #000;
  padding: 3px 4px;
  font-weight: 700;
  text-align: left;
  background: transparent !important;
  color: #000;
}
.dtbl td {
  border: 1px solid #000;
  padding: 3px 4px;
  background: transparent !important;
}
.dtbl tbody tr td {
  background: transparent !important;
}

.summary-box {
  width: 220px;
  margin-left: auto;
  margin-bottom: 4px;
  border: 1px solid #000;
  border-radius: 2px;
  padding: 4px 8px;
  position: relative;
  z-index: 1;
}
.summary-row {
  display: flex;
  justify-content: space-between;
  font-size: 7.5pt;
  padding: 1px 0;
}
.summary-bold {
  font-weight: 700;
  border-top: 1px solid #999;
  margin-top: 2px;
  padding-top: 2px;
}

.foot-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  font-size: 7.5pt;
  color: #000;
  margin-bottom: 4px;
  position: relative;
  z-index: 1;
}
.foot-note {
  max-width: 60%;
  line-height: 1.4;
}
.foot-page {
  font-size: 8pt;
  text-align: right;
  flex: 1;
}

.ttd-row {
  display: flex;
  justify-content: space-around;
  font-size: 8pt;
  margin-top: 4px;
  position: relative;
  z-index: 1;
}
.ttd-row span {
  flex: 1;
  text-align: center;
}
.ttd-space {
  height: 35px;
}
.ttd-paren {
  font-size: 8pt;
}

@media print {
  .no-print {
    display: none !important;
  }
  .print-root {
    background: white;
    padding: 0;
    margin: 0;
  }
  @page {
    size: 210mm 148mm;
    margin: 0;
  }
  .page {
    width: 210mm;
    height: 148mm;
    border: none;
    margin: 0;
    padding: 6mm 8mm;
    box-shadow: none;
    page-break-after: always;
  }
}
</style>
