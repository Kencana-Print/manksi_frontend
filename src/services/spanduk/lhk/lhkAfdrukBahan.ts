// Sepuluh bahan tetap LHK Afdruk (satu sumber untuk form dan browse).
// kode = tgarmen_brg.brg_kode (kategori SPANDUK); null = belum ada di master.
// key = nama field di form, kolom = nama kolom di hasil browse backend.
export const SLOT_BAHAN = [
  { key: "rinso", kolom: "Rinso", label: "Rinso", kode: "AK260272" },
  { key: "porstek", kolom: "Porstek", label: "Porstek", kode: "S0007" },
  { key: "m46", kolom: "M46", label: "M-46", kode: "S0045" },
  { key: "kaporit", kolom: "Kaporit", label: "Kaporit", kode: "S0003" },
  { key: "caustik", kolom: "Caustik", label: "Caustik", kode: "S0001" },
  { key: "ulano", kolom: "Ulano", label: "Ulano", kode: "S0009" },
  {
    key: "fotoEmulsi",
    kolom: "FotoEmulsi",
    label: "Foto Emulsi",
    kode: "S0010",
  },
  { key: "screen", kolom: "Screen", label: "Screen", kode: "AK260278" },
  { key: "lem", kolom: "Lem", label: "Lem", kode: "S0006" },
  { key: "katalis", kolom: "Katalis", label: "Katalis", kode: "S0004" },
] as const;

// kode dilebarkan jadi string | null: data sekarang semuanya literal,
// padahal slot yang belum ada di master harus tetap bisa bernilai null
export type SlotBahan = Omit<(typeof SLOT_BAHAN)[number], "kode"> & {
  kode: string | null;
};

// Lima bahan yang dicatat dan dipotong stoknya di LHK Hapus Plankan, bukan di
// LHK Afdruk. Diambil dari SLOT_BAHAN supaya kode master tetap satu sumber.
const KEY_BAHAN_HP: readonly SlotBahan["key"][] = [
  "rinso",
  "porstek",
  "m46",
  "kaporit",
  "caustik",
];

export const SLOT_BAHAN_HP: SlotBahan[] = SLOT_BAHAN.filter((s) =>
  KEY_BAHAN_HP.includes(s.key),
);

// Bahan khusus Afdruk (lima sisanya)
export const SLOT_BAHAN_AFDRUK: SlotBahan[] = SLOT_BAHAN.filter(
  (s) => !KEY_BAHAN_HP.includes(s.key),
);
