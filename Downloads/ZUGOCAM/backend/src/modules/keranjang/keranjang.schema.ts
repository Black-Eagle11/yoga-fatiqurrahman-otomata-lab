import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_ID = 30;

const BATAS_KUANTITAS = 99;

// ==========================================================
// NORMALISASI ANGKA
// ==========================================================

// Mengubah input angka berbentuk string menjadi number.
function normalisasiAngka(value: unknown): unknown {
  if (typeof value === "string") {
    const nilaiBersih = value.trim();

    if (nilaiBersih.length === 0) {
      return Number.NaN;
    }

    return Number(nilaiBersih);
  }

  return value;
}

// ==========================================================
// VALIDASI ID PRODUK
// ==========================================================

export const idProdukKeranjangParamsSchema =
  z.strictObject({
    productId: z
      .string()
      .trim()
      .min(1, "ID produk wajib diisi.")
      .max(
        BATAS_ID,
        "ID produk terlalu panjang.",
      ),
  });

// ==========================================================
// VALIDASI KUANTITAS PRODUK
// ==========================================================

const kuantitasProdukSchema = z.preprocess(
  normalisasiAngka,

  z
    .number()
    .int("Kuantitas harus berupa bilangan bulat.")
    .min(1, "Kuantitas minimal 1.")
    .max(
      BATAS_KUANTITAS,
      `Kuantitas maksimal ${BATAS_KUANTITAS} unit.`,
    ),
);

// ==========================================================
// VALIDASI PENAMBAHAN ITEM KERANJANG
// ==========================================================

// POST /cart/items
export const tambahItemKeranjangSchema =
  z.strictObject({
    productId: z
      .string()
      .trim()
      .min(1, "ID produk wajib diisi.")
      .max(
        BATAS_ID,
        "ID produk terlalu panjang.",
      ),

    quantity: kuantitasProdukSchema.default(1),
  });

// ==========================================================
// VALIDASI PERUBAHAN KUANTITAS
// ==========================================================

// PATCH /cart/items/:productId
export const ubahKuantitasKeranjangSchema =
  z.strictObject({
    quantity: kuantitasProdukSchema,
  });

// ==========================================================
// TIPE INPUT HASIL VALIDASI
// ==========================================================

export type IdProdukKeranjangParams = z.infer<
  typeof idProdukKeranjangParamsSchema
>;

export type TambahItemKeranjangInput = z.infer<
  typeof tambahItemKeranjangSchema
>;

export type UbahKuantitasKeranjangInput = z.infer<
  typeof ubahKuantitasKeranjangSchema
>;
