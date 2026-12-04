import { z } from "zod";

import type {
  StockMovementType,
} from "../../generated/prisma/client.js";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_ID = 30;

const BATAS_PENCARIAN = 100;

const BATAS_STOK = 2_147_483_647;

const BATAS_LIMIT = 100;

// ==========================================================
// ENUM STATUS STOK
// ==========================================================

const DAFTAR_STATUS_STOK = [
  "ALL",
  "AVAILABLE",
  "LOW_STOCK",
  "OUT_OF_STOCK",
] as const;

// ==========================================================
// ENUM JENIS PERGERAKAN STOK
// ==========================================================

export const DAFTAR_JENIS_PERGERAKAN_STOK = [
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "ORDER_RESERVED",
  "ORDER_RELEASED",
] as const satisfies readonly StockMovementType[];

// ==========================================================
// NORMALISASI ANGKA
// ==========================================================

// Mengubah input angka dari string menjadi number.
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
// VALIDASI PAGINATION
// ==========================================================

const pageSchema = z.preprocess(
  normalisasiAngka,

  z
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .default(1),
);

const limitSchema = z.preprocess(
  normalisasiAngka,

  z
    .number()
    .int()
    .min(1)
    .max(BATAS_LIMIT)
    .default(20),
);

// ==========================================================
// VALIDASI PARAMETER PRODUK
// ==========================================================

export const idProdukParamsSchema = z.strictObject({
  productId: z
    .string()
    .trim()
    .min(1, "ID produk wajib diisi.")
    .max(BATAS_ID, "ID produk terlalu panjang."),
});

// ==========================================================
// VALIDASI QUERY DAFTAR STOK
// ==========================================================

export const daftarStokQuerySchema = z.strictObject({
  page: pageSchema,

  limit: limitSchema,

  search: z
    .string()
    .trim()
    .max(
      BATAS_PENCARIAN,
      "Kata kunci pencarian terlalu panjang.",
    )
    .optional(),

  status: z
    .enum(DAFTAR_STATUS_STOK)
    .default("ALL"),

  batasStokRendah: z.preprocess(
    normalisasiAngka,

    z
      .number()
      .int()
      .min(0)
      .max(BATAS_STOK)
      .default(5),
  ),
});

// ==========================================================
// VALIDASI QUERY RIWAYAT STOK
// ==========================================================

export const daftarRiwayatStokQuerySchema =
  z.strictObject({
    page: pageSchema,

    limit: limitSchema,

    type: z
      .enum(DAFTAR_JENIS_PERGERAKAN_STOK)
      .optional(),
  });

// ==========================================================
// VALIDASI JUMLAH STOK
// ==========================================================

const jumlahStokSchema = z.preprocess(
  normalisasiAngka,

  z
    .number()
    .int("Jumlah stok harus berupa bilangan bulat.")
    .min(0, "Jumlah stok tidak boleh negatif.")
    .max(
      BATAS_STOK,
      "Jumlah stok melebihi batas maksimum.",
    ),
);

// ==========================================================
// VALIDASI PENYESUAIAN STOK
// ==========================================================

export const ubahStokSchema = z
  .strictObject({
    action: z.enum(
      ["IN", "OUT", "SET"],
      {
        error: "Jenis penyesuaian stok tidak valid.",
      },
    ),

    quantity: jumlahStokSchema,

    reason: z
      .string()
      .trim()
      .min(3, "Alasan perubahan stok minimal 3 karakter.")
      .max(500, "Alasan perubahan stok terlalu panjang."),
  })
  .superRefine((input, context) => {
    // Penambahan dan pengurangan stok harus lebih dari nol.
    if (
      (input.action === "IN" || input.action === "OUT") &&
      input.quantity === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["quantity"],
        message:
          "Jumlah penyesuaian stok harus lebih dari nol.",
      });
    }
  });

// ==========================================================
// TIPE INPUT VALIDASI
// ==========================================================

export type DaftarStokQuery = z.infer<
  typeof daftarStokQuerySchema
>;

export type DaftarRiwayatStokQuery = z.infer<
  typeof daftarRiwayatStokQuerySchema
>;

export type IdProdukParams = z.infer<
  typeof idProdukParamsSchema
>;

export type UbahStokInput = z.infer<
  typeof ubahStokSchema
>;

// ==========================================================
// TIPE INPUT RESERVASI STOK
// ==========================================================

// Digunakan oleh Checkout untuk melakukan reservasi produk.
export interface ItemReservasiStok {
  productId: string;
  quantity: number;
}
