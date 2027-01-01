// Cabang PO External ditentukan divisi MPPB: Spanduk=P02, MMT=P05,
// Garmen (3,4,6)=P01/P04 (cabang aktif dipertahankan bila sudah salah satunya).
export const cabUntukMppb = (
  kodeDivisi: number,
  cabAktif: string,
  cabDiizinkan: string[],
): string => {
  if (kodeDivisi === 1) return "P02";
  if (kodeDivisi === 5) return "P05";
  if (cabAktif === "P01" || cabAktif === "P04") return cabAktif;
  return !cabDiizinkan.includes("P04") && cabDiizinkan.includes("P01")
    ? "P01"
    : "P04";
};
