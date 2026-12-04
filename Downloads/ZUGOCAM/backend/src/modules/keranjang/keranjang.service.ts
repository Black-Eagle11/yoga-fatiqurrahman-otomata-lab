import {
  Prisma,
  type PrismaClient,
} from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import { KeranjangRepository } from "./keranjang.repository.js";

import type {
  TambahItemKeranjangInput,
  UbahKuantitasKeranjangInput,
} from "./keranjang.schema.js";

// ==========================================================
// KONSTANTA KERANJANG
// ==========================================================

const BATAS_KUANTITAS_ITEM = 99;

// ==========================================================
// TIPE DATA KERANJANG
// ==========================================================

type KeranjangTersimpan = NonNullable<
  Awaited<
    ReturnType<KeranjangRepository["cariKeranjang"]>
  >
>;

type ProdukKeranjang = KeranjangTersimpan["items"][number]["product"];

// ==========================================================
// HASIL VALIDASI KETERSEDIAAN
// ==========================================================

interface HasilKetersediaanProduk {
  tersedia: boolean;
  alasan: string | null;
}

// ==========================================================
// SERVICE KERANJANG
// ==========================================================

export class KeranjangService {
  constructor(
    private readonly repository: KeranjangRepository,
    private readonly database: PrismaClient,
  ) {}

  // ========================================================
  // 1. MEMERIKSA KETERSEDIAAN PRODUK
  // ========================================================

  private periksaKetersediaanProduk(
    produk: ProdukKeranjang,
    quantity: number,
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

    if (produk.stock < quantity) {
      return {
        tersedia: false,
        alasan: "Stok produk tidak mencukupi.",
      };
    }

    return {
      tersedia: true,
      alasan: null,
    };
  }

  // ========================================================
  // 2. SERIALISASI ITEM KERANJANG
  // ========================================================

  private serialisasiItem(
    item: KeranjangTersimpan["items"][number],
  ) {
    const produk = item.product;

    const ketersediaan =
      this.periksaKetersediaanProduk(
        produk,
        item.quantity,
      );

    const hargaSatuan = produk.price;

    const subtotalItem = hargaSatuan.mul(
      item.quantity,
    );

    return {
      id: item.id,
      productId: item.productId,

      product: {
        id: produk.id,
        name: produk.name,
        slug: produk.slug,
        sku: produk.sku,
        price: hargaSatuan.toString(),
        imageUrl: produk.imageUrl,

        stock: produk.stock,

        category: {
          name: produk.category.name,
          isActive: produk.category.isActive,
        },
      },

      quantity: item.quantity,

      unitPrice: hargaSatuan.toString(),

      lineTotal: subtotalItem.toString(),

      isAvailable: ketersediaan.tersedia,

      unavailableReason: ketersediaan.alasan,

      availableStock: produk.stock,

      createdAt: item.createdAt.toISOString(),

      updatedAt: item.updatedAt.toISOString(),
    };
  }

  // ========================================================
  // 3. SERIALISASI KERANJANG
  // ========================================================

  private serialisasiKeranjang(
    keranjang: KeranjangTersimpan,
  ) {
    let subtotal = new Prisma.Decimal(0);

    let availableSubtotal = new Prisma.Decimal(0);

    let totalQuantity = 0;

    let unavailableItemCount = 0;

    const items = keranjang.items.map((item) => {
      const hasilItem = this.serialisasiItem(item);

      const nilaiItem = item.product.price.mul(
        item.quantity,
      );

      subtotal = subtotal.add(nilaiItem);

      totalQuantity += item.quantity;

      if (hasilItem.isAvailable) {
        availableSubtotal =
          availableSubtotal.add(nilaiItem);
      } else {
        unavailableItemCount += 1;
      }

      return hasilItem;
    });

    return {
      id: keranjang.id,

      userId: keranjang.userId,

      items,

      summary: {
        itemCount: items.length,

        totalQuantity,

        // Subtotal seluruh barang di keranjang.
        subtotal: subtotal.toString(),

        // Subtotal khusus barang yang masih tersedia.
        availableSubtotal:
          availableSubtotal.toString(),

        unavailableItemCount,

        hasUnavailableItems:
          unavailableItemCount > 0,
      },

      createdAt: keranjang.createdAt.toISOString(),

      updatedAt: keranjang.updatedAt.toISOString(),
    };
  }

  // ========================================================
  // 4. RESPONS KERANJANG KOSONG
  // ========================================================

  private keranjangKosong() {
    return {
      id: null,

      userId: null,

      items: [],

      summary: {
        itemCount: 0,
        totalQuantity: 0,
        subtotal: "0",
        availableSubtotal: "0",
        unavailableItemCount: 0,
        hasUnavailableItems: false,
      },

      createdAt: null,

      updatedAt: null,
    };
  }

  // ========================================================
  // 5. MENGAMBIL KERANJANG TERBARU
  // ========================================================

  private async ambilKeranjangTerbaru(
    userId: string,
  ) {
    const keranjang =
      await this.repository.cariKeranjang(userId);

    if (!keranjang) {
      return this.keranjangKosong();
    }

    return this.serialisasiKeranjang(keranjang);
  }

  // ========================================================
  // 6. MEMVALIDASI PRODUK UNTUK DITAMBAHKAN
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
        "CART_PRODUCT_UNAVAILABLE",
      );
    }

    if (!produk.category.isActive) {
      throw new AppError(
        "Kategori produk sudah tidak aktif.",
        409,
        "CART_PRODUCT_CATEGORY_UNAVAILABLE",
      );
    }

    if (produk.stock <= 0) {
      throw new AppError(
        "Stok produk sedang habis.",
        409,
        "CART_PRODUCT_OUT_OF_STOCK",
        {
          productId: produk.id,
          availableStock: produk.stock,
        },
      );
    }

    return produk;
  }

  // ========================================================
  // 7. MEMERIKSA BATAS KUANTITAS
  // ========================================================

  private validasiKuantitas(
    quantity: number,
    availableStock: number,
  ): void {
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > BATAS_KUANTITAS_ITEM
    ) {
      throw new AppError(
        `Kuantitas produk harus berada antara 1 dan ${BATAS_KUANTITAS_ITEM}.`,
        422,
        "CART_QUANTITY_INVALID",
      );
    }

    if (quantity > availableStock) {
      throw new AppError(
        "Kuantitas melebihi jumlah stok yang tersedia.",
        409,
        "CART_INSUFFICIENT_STOCK",
        {
          availableStock,
          requestedQuantity: quantity,
        },
      );
    }
  }

  // ========================================================
  // 8. MENGAMBIL KERANJANG
  // ========================================================

  async ambilKeranjang(userId: string) {
    return this.ambilKeranjangTerbaru(userId);
  }

  // ========================================================
  // 9. MENAMBAHKAN ITEM KERANJANG
  // ========================================================

  async tambahItem(
    userId: string,
    input: TambahItemKeranjangInput,
  ) {
    await this.database.$transaction(
      async (transaction) => {
        // Memeriksa produk berdasarkan data database.
        const produk = await this.validasiProduk(
          transaction,
          input.productId,
        );

        // Memastikan keranjang pengguna tersedia.
        const keranjang =
          await this.repository.cariAtauBuatKeranjang(
            transaction,
            userId,
          );

        // Mengambil item apabila produk sudah berada di keranjang.
        const item = await this.repository.cariItem(
          transaction,
          keranjang.id,
          produk.id,
        );

        // Penambahan kuantitas bersifat inkremental.
        const quantityBaru =
          (item?.quantity ?? 0) + input.quantity;

        // Memastikan kuantitas masih berada pada batas.
        this.validasiKuantitas(
          quantityBaru,
          produk.stock,
        );

        if (item) {
          // Memperbarui item yang sudah tersedia.
          const hasilUpdate =
            await this.repository.ubahKuantitasItem(
              transaction,
              item.id,
              quantityBaru,
            );

          if (hasilUpdate.count !== 1) {
            throw new AppError(
              "Item keranjang berubah ketika proses berlangsung.",
              409,
              "CART_ITEM_CONCURRENT_UPDATE",
            );
          }
        } else {
          // Membuat item baru.
          await this.repository.buatItem(
            transaction,
            keranjang.id,
            produk.id,
            quantityBaru,
          );
        }
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return this.ambilKeranjangTerbaru(userId);
  }

  // ========================================================
  // 10. MENGUBAH KUANTITAS ITEM
  // ========================================================

  async ubahKuantitas(
    userId: string,
    productId: string,
    input: UbahKuantitasKeranjangInput,
  ) {
    await this.database.$transaction(
      async (transaction) => {
        // Memeriksa produk dan stok terbaru.
        const produk = await this.validasiProduk(
          transaction,
          productId,
        );

        this.validasiKuantitas(
          input.quantity,
          produk.stock,
        );

        // Mengambil keranjang milik pengguna.
        const keranjang =
          await this.repository.cariAtauBuatKeranjang(
            transaction,
            userId,
          );

        // Memastikan produk memang berada di keranjang.
        const item = await this.repository.cariItem(
          transaction,
          keranjang.id,
          productId,
        );

        if (!item) {
          throw new AppError(
            "Produk tidak ditemukan di keranjang.",
            404,
            "CART_ITEM_NOT_FOUND",
          );
        }

        // Mengubah kuantitas ke nilai yang diminta.
        const hasilUpdate =
          await this.repository.ubahKuantitasItem(
            transaction,
            item.id,
            input.quantity,
          );

        if (hasilUpdate.count !== 1) {
          throw new AppError(
            "Kuantitas item berubah ketika proses berlangsung.",
            409,
            "CART_ITEM_CONCURRENT_UPDATE",
          );
        }
      },

      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return this.ambilKeranjangTerbaru(userId);
  }

  // ========================================================
  // 11. MENGHAPUS ITEM KERANJANG
  // ========================================================

  async hapusItem(
    userId: string,
    productId: string,
  ) {
    const hasil = await this.database.$transaction(
      async (transaction) => {
        const keranjang =
          await this.repository.cariKeranjangDalamTransaksi(
            transaction,
            userId,
          );

        if (!keranjang) {
          throw new AppError(
            "Keranjang belum tersedia.",
            404,
            "CART_NOT_FOUND",
          );
        }

        const item = await this.repository.hapusItem(
          transaction,
          keranjang.id,
          productId,
        );

        if (item.count !== 1) {
          throw new AppError(
            "Produk tidak ditemukan di keranjang.",
            404,
            "CART_ITEM_NOT_FOUND",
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

    const keranjang =
      await this.ambilKeranjangTerbaru(userId);

    return {
      ...hasil,
      cart: keranjang,
    };
  }

  // ========================================================
  // 12. MENGOSONGKAN KERANJANG
  // ========================================================

  async kosongkanKeranjang(userId: string) {
    const removedItems = await this.database.$transaction(
      async (transaction) => {
        const keranjang =
          await this.repository.cariKeranjangDalamTransaksi(
            transaction,
            userId,
          );

        if (!keranjang) {
          return 0;
        }

        // Menghapus semua item tanpa menghapus keranjangnya.
        const hasil =
          await this.repository.kosongkanItem(
            transaction,
            keranjang.id,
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

      cart: await this.ambilKeranjangTerbaru(userId),
    };
  }
}

export default KeranjangService;
