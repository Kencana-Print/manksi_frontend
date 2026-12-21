// Kolom produksi mengikuti sistem MMT lama: tergantung kategori (MT / MX / Paperprint / Sublim / Maklon)
export const kolomPcs = (jenis: string): [string, string][] => {
  if (jenis === "1")
    return [
      ["spk_jumlah", "Order"],
      ["krg_Cetak", "K-Cetak"],
      ["krg_Jahit", "K-Jahit"],
      ["krg_coly", "K-Coly"],
      ["krg_kirim", "K-Kirim"],
      ["spk_jumlah_kirim", "Kirim"],
    ];
  if (jenis === "2" || jenis === "4")
    return [
      ["spk_jumlah", "Order"],
      ["krg_Cetak", "K-Cetak"],
    ];
  if (jenis === "3")
    return [
      ["spk_jumlah", "Order"],
      ["krg_Cetak", "K-Cetak"],
      ["krg_mutasi_p04", "K-Mutasi P04"],
    ];
  return [
    ["spk_jumlah", "Order"],
    ["krg_Cetak", "K-Cetak"],
    ["krg_Seaming", "K-Seam"],
    ["krg_mataayam", "K-M.Ayam"],
    ["krg_coly", "K-Coly"],
    ["krg_kirim", "K-Kirim"],
    ["spk_jumlah_kirim", "Kirim"],
  ];
};

export const kolomMesin = (jenis: string): [string, string][] => {
  if (jenis === "1")
    return ["01", "02", "03", "04", "05"].map((n) => [`mx${n}`, `MX${n}`]);
  if (jenis === "2")
    return ["01", "02", "03"].map((n) => [`sb${n}`, `SB${n}`]);
  if (jenis === "3") return [["rtr", "RTR"]];
  return [];
};

export const KOLOM_METER: [string, string][] = [
  ["krg_kirim_meter", "K-KRM"],
  ["krg_Cetak_meter", "K-CTK"],
  ["krg_coly_meter", "K-CLY"],
];
