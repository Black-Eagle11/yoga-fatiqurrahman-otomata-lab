
import { z } from "zod";

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_ID = 30;

// ==========================================================
// VALIDASI ID PRODUK
// ==========================================================

// POST /wishlist/items
// DELETE /wishlist/items/:productId

export const idProdukWishlistParamsSchema =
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
// VALIDASI PENAMBAHAN ITEM WISHLIST
// ==========================================================

// POST /wishlist/items

export const tambahItemWishlistSchema =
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
// TIPE INPUT HASIL VALIDASI
// ==========================================================

export type IdProdukWishlistParams = z.infer<
  typeof idProdukWishlistParamsSchema
>;

export type TambahItemWishlistInput = z.infer<
  typeof tambahItemWishlistSchema
>;
