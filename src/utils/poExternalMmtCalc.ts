/**
 * Utility perhitungan PO External MMT
 * Rumus: Total Nota Utama = (Jumlah PO × Tarif) − Total Item Custom (bahan sendiri)
 * Dijalankan saat: form disimpan, print cetak, atau toggle Bahan Sendiri.
 *
 * @param tipeHitung  "meter" | "pcs"
 * @param joKode      kode jenis order (LM/LN/MT/...)
 * @param divisi      nama divisi
 * @param panjang     panjang (mmt meter)
 * @param lebar       lebar (mmt meter)
 * @param jumlah      jumlah PO (qty)
 * @param tarif       harga per unit
 * @param bahanSendiri boolean cek checklist Bahan Sendiri
 * @param custom      array item custom [{nama, panjang, lebar, jumlah, harga, total}]
 * @returns object dengan totalKotor, potonganBahan, totalNota, potonganDiterapkan, potonganMelebihiNota
 */
export function hitungPoExternal({
  tipeHitung,
  joKode,
  divisi,
  panjang,
  lebar,
  jumlah,
  tarif,
  bahanSendiri,
  custom,
}: {
  tipeHitung: "meter" | "pcs";
  joKode?: string;
  divisi?: string;
  panjang?: number;
  lebar?: number;
  jumlah: number;
  tarif: number;
  bahanSendiri: boolean;
  custom: Array<{
    nama: string;
    panjang?: number;
    lebar?: number;
    jumlah: number;
    harga: number;
    total?: number;
  }>;
}) {
  // 1. Total Kotor (rumus Delphi lama)
  let totalKotor = 0;
  if (tipeHitung === "pcs" || joKode === "LM" || joKode === "LN") {
    totalKotor = jumlah * tarif;
  } else if (
    divisi === "MMT" ||
    divisi === "5" ||
    (Number(divisi) || 0) === 5
  ) {
    totalKotor = (panjang || 0) * (lebar || 0) * jumlah * tarif;
  } else {
    totalKotor = (panjang || 0) * jumlah * tarif;
  }
  totalKotor = Math.round(totalKotor);

  // 2. Potongan Bahan = Σ total Item Custom baris valid (nama terisi & total ≠ 0)
  let potonganBahan = 0;
  let potonganDiterapkan = false;
  let potonganMelebihiNota = false;

  if (bahanSendiri && custom && custom.length > 0) {
    potonganBahan = custom
      .filter(
        (it) =>
          it.nama && it.nama.trim() !== "" && Number(it.total) !== 0
      )
      .reduce((s, it) => s + (Number(it.total) || 0), 0);
    potonganDiterapkan = potonganBahan > 0 && potonganBahan < totalKotor;
    potonganMelebihiNota = potonganBahan >= totalKotor;
  }

  // 3. Total Nota Utama setelah potongan
  let totalNota = totalKotor;
  if (potonganDiterapkan) {
    totalNota = totalKotor - potonganBahan;
  }

  return {
    totalKotor,
    potonganBahan,
    totalNota,
    potonganDiterapkan,
    potonganMelebihiNota,
  };
}