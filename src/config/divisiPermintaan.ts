// Satu menu "Permintaan Pembelian Bahan", dua halaman terpisah per divisi.
export const DIVISI_PERMINTAAN = [
  {
    label: "Garmen",
    to: "/garmen/bahan-baku/permintaan-pembelian-bahan",
    menuId: "190",
  },
  {
    label: "MMT",
    to: "/mmt/bahan-baku-produksi/permintaan-pembelian",
    menuId: "5531",
  },
  // Spanduk memakai halaman, tabel, dan nomor MBB Garmen; beda di divisi dan lookup bahan SB.
  {
    label: "Spanduk",
    to: "/spanduk/bahan-baku/permintaan-pembelian-bahan",
    menuId: "190",
  },
];

export const RUTE_PERMINTAAN = "/permintaan-pembelian-bahan";
export const KUNCI_DIVISI = "divisiPermintaan";
