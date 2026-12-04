import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import { WishlistRepository } from "./wishlist.repository.js";

import type {
  TambahItemWishlistInput,
} from "./wishlist.schema.js";

// ==========================================================
// TIPE DATA WISHLIST
// ==========================================================

type WishlistTersimpan = NonNullable<
  Awaited<
    ReturnType<WishlistRepository["cariWishlist"]>
  >
>;

type ItemWishlist =
  WishlistTersimpan["items"][number];

type ProdukWishlist = ItemWishlist["product"];

// ==========================================================
// HASIL VALIDASI KETERSEDIAAN
// ==========================================================

interface HasilKetersediaanProduk {
  tersedia: boolean;
  alasan: string | null;
}

// ==========================================================
// SERVICE WISHLIST
// ==========================================================

export class WishlistService {
  constructor(
    private readonly repository: WishlistRepository,
    private readonly database: PrismaClient,
  ) {}

  // ========================================================
  // 1. MEMERIKSA KETERSEDIAAN PRODUK
  // ========================================================

  private periksaKetersediaanProduk(
    produk: ProdukWishlist,
  ): HasilKetersediaanProduk {
    if (!produk.isActive) {
      return {
        tersedia: false,
        alasan: "Produk sudah tidak aktif.",
      };
    }

    if (!produk.category.isActive) {
      return {
        tersedia: false,
        alasan: "Kategori produk sudah tidak aktif.",
      };
    }

    if (produk.stock <= 0) {
      return {
        tersedia: false,
        alasan: "Stok produk sedang habis.",
      };
    }

    return {
      tersedia: true,
      alasan: null,
    };
  }

  // ========================================================
  // 2. SERIALISASI ITEM WISHLIST
  // ========================================================

  private serialisasiItem(
    item: ItemWishlist,
  ) {
    const produk = item.product;

    const ketersediaan =
      this.periksaKetersediaanProduk(produk);

    return {
      id: item.id,

      productId: item.productId,

      product: {
        id: produk.id,

        name: produk.name,

        slug: produk.slug,

        sku: produk.sku,

        brand: produk.brand,

        description: produk.description,

        price: produk.price.toString(),

        stock: produk.stock,

        imageUrl: produk.imageUrl,

        gallery: produk.gallery,

        specifications: produk.specifications,

        isActive: produk.isActive,

        isFeatured: produk.isFeatured,

        category: {
          name: produk.category.name,

          slug: produk.category.slug,

          isActive: produk.category.isActive,
        },
      },

      isAvailable: ketersediaan.tersedia,

      unavailableReason: ketersediaan.alasan,

      createdAt: item.createdAt.toISOString(),
    };
  }

  // ========================================================
  // 3. SERIALISASI WISHLIST
  // ========================================================

  private serialisasiWishlist(
    wishlist: WishlistTersimpan,
  ) {
    let availableItemCount = 0;

    let unavailableItemCount = 0;

    let outOfStockItemCount = 0;

    const items = wishlist.items.map((item) => {
      const hasilItem = this.serialisasiItem(item);

      if (hasilItem.isAvailable) {
        availableItemCount += 1;
      } else {
        unavailableItemCount += 1;
      }

      if (
        item.product.isActive &&
        item.product.category.isActive &&
        item.product.stock <= 0
      ) {
        outOfStockItemCount += 1;
      }

      return hasilItem;
    });

    return {
      id: wishlist.id,

      userId: wishlist.userId,

      items,

      summary: {
        itemCount: items.length,

        availableItemCount,

        unavailableItemCount,

        outOfStockItemCount,

        hasUnavailableItems:
          unavailableItemCount > 0,
      },

      createdAt: wishlist.createdAt.toISOString(),

      updatedAt: wishlist.updatedAt.toISOString(),
    };
  }

  // ========================================================
  // 4. RESPONS WISHLIST KOSONG
  // ========================================================

  private wishlistKosong() {
    return {
      id: null,

      userId: null,

      items: [],

      summary: {
        itemCount: 0,

        availableItemCount: 0,

        unavailableItemCount: 0,

        outOfStockItemCount: 0,

        hasUnavailableItems: false,
      },

      createdAt: null,

      updatedAt: null,
    };
  }

  // ========================================================
  // 5. MENGAMBIL WISHLIST TERBARU
  // ========================================================

  private async ambilWishlistTerbaru(
    userId: string,
  ) {
    const wishlist =
      await this.repository.cariWishlist(userId);

    if (!wishlist) {
      return this.wishlistKosong();
    }

    return this.serialisasiWishlist(wishlist);
  }

  // ========================================================
  // 6. MEMVALIDASI PRODUK WISHLIST
  // ========================================================

  private async validasiProduk(
    transaction: Prisma.TransactionClient,
    productId: string,
  ) {
    const produk = await this.repository.cariProduk(
      transaction,
      productId,
    );

    if (!produk) {
      throw new AppError(
        "Produk tidak ditemukan.",
        404,
        "PRODUCT_NOT_FOUND",
      );
    }

    if (!produk.isActive) {
      throw new AppError(
        "Produk sudah tidak tersedia.",
        409,
        "WISHLIST_PRODUCT_UNAVAILABLE",
      );
    }

    if (!produk.category.isActive) {
      throw new AppError(
        "Kategori produk sudah tidak aktif.",
        409,
        "WISHLIST_PRODUCT_CATEGORY_UNAVAILABLE",
      );
    }

    return produk;
  }

  // ========================================================
  // 7. MENGAMBIL WISHLIST
  // ========================================================

  async ambilWishlist(
    userId: string,
  ) {
    return this.ambilWishlistTerbaru(userId);
  }

  // ========================================================
  // 8. MENAMBAHKAN PRODUK KE WISHLIST
  // ========================================================

  async tambahItem(
    userId: string,
    input: TambahItemWishlistInput,
  ) {
    await this.database.$transaction(
      async (transaction) => {
        // Memvalidasi produk berdasarkan database.
        const produk = await this.validasiProduk(
          transaction,
          input.productId,
        );

        // Memastikan wishlist pengguna tersedia.
        const wishlist =
          await this.repository.cariAtauBuatWishlist(
            transaction,
            userId,
          );

        // Menyimpan produk tanpa membuat duplikat.
        await this.repository.simpanItem(
          transaction,
          wishlist.id,
          produk.id,
        );
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return this.ambilWishlistTerbaru(userId);
  }

  // ========================================================
  // 9. MENGHAPUS PRODUK DARI WISHLIST
  // ========================================================

  async hapusItem(
    userId: string,
    productId: string,
  ) {
    const hasil = await this.database.$transaction(
      async (transaction) => {
        // Mengambil wishlist milik pengguna.
        const wishlist =
          await this.repository.cariWishlistDalamTransaksi(
            transaction,
            userId,
          );

        if (!wishlist) {
          throw new AppError(
            "Wishlist belum tersedia.",
            404,
            "WISHLIST_NOT_FOUND",
          );
        }

        // Menghapus produk dari wishlist pengguna.
        const item = await this.repository.hapusItem(
          transaction,
          wishlist.id,
          productId,
        );

        if (item.count !== 1) {
          throw new AppError(
            "Produk tidak ditemukan di wishlist.",
            404,
            "WISHLIST_ITEM_NOT_FOUND",
          );
        }

        return {
          removed: true,
          productId,
        };
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    // Mengambil kondisi wishlist terbaru.
    const wishlist =
      await this.ambilWishlistTerbaru(userId);

    return {
      ...hasil,
      wishlist,
    };
  }

  // ========================================================
  // 10. MENGOSONGKAN WISHLIST
  // ========================================================

  async kosongkanWishlist(
    userId: string,
  ) {
    const removedItems = await this.database.$transaction(
      async (transaction) => {
        // Mengambil wishlist milik pengguna.
        const wishlist =
          await this.repository.cariWishlistDalamTransaksi(
            transaction,
            userId,
          );

        if (!wishlist) {
          return 0;
        }

        // Menghapus seluruh item tanpa menghapus wishlist.
        const hasil =
          await this.repository.kosongkanItem(
            transaction,
            wishlist.id,
          );

        return hasil.count;
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return {
      removedItems,

      wishlist: await this.ambilWishlistTerbaru(userId),
    };
  }
}

export default WishlistService;
