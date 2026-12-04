
import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_ID_PRODUK = 30;

const BATAS_JUMLAH_PRODUK_MINIMUM = 2;

const BATAS_JUMLAH_PRODUK_MAKSIMUM = 4;

const BATAS_PANJANG_QUERY = 123;

// ==========================================================
// VALIDASI DAFTAR ID PRODUK
// ==========================================================

// Menggunakan format:
// ?ids=produk1,produk2,produk3

const daftarIdProdukSchema = z
  .string()
  .trim()
  .min(1, "Daftar ID produk wajib diisi.")
  .max(
    BATAS_PANJANG_QUERY,
    "Daftar ID produk terlalu panjang.",
  )
  .transform((nilai) =>
    nilai.split(",").map((id) => id.trim()),
  )
  .pipe(
    z
      .array(
        z
          .string()
          .min(1, "ID produk tidak boleh kosong.")
          .max(
            BATAS_ID_PRODUK,
            "ID produk terlalu panjang.",
          ),
      )
      .min(
        BATAS_JUMLAH_PRODUK_MINIMUM,
        `Minimal ${BATAS_JUMLAH_PRODUK_MINIMUM} produk untuk dibandingkan.`,
      )
      .max(
        BATAS_JUMLAH_PRODUK_MAKSIMUM,
        `Maksimal ${BATAS_JUMLAH_PRODUK_MAKSIMUM} produk untuk dibandingkan.`,
      ),
  )
  .superRefine((daftarId, context) => {
    // Memastikan ID produk tidak duplikat.
    const daftarUnik = new Set(daftarId);

    if (daftarUnik.size !== daftarId.length) {
      context.addIssue({
        code: "custom",
        message:
          "ID produk tidak boleh dimasukkan lebih dari satu kali.",
      });
    }
  });

// ==========================================================
// VALIDASI QUERY PERBANDINGAN PRODUK
// ==========================================================

// GET /product-comparison?ids=produk1,produk2

export const perbandinganProdukQuerySchema =
  z.strictObject({
    ids: daftarIdProdukSchema,
  });

// ==========================================================
// TIPE INPUT HASIL VALIDASI
// ==========================================================

export type PerbandinganProdukQueryInput = z.infer<
  typeof perbandinganProdukQuerySchema
>;
