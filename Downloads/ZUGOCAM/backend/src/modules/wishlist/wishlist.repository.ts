
import type {
  Prisma,
  PrismaClient,
} from "../../generated/prisma/client.js";

// ==========================================================
// TIPE TRANSAKSI DATABASE
// ==========================================================

type TransaksiWishlist = Prisma.TransactionClient;

// ==========================================================
// PILIHAN DATA PRODUK WISHLIST
// ==========================================================

const PILIHAN_PRODUK_WISHLIST = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  brand: true,
  description: true,
  price: true,
  stock: true,
  imageUrl: true,
  gallery: true,
  specifications: true,
  isActive: true,
  isFeatured: true,

  category: {
    select: {
      name: true,
      slug: true,
      isActive: true,
    },
  },
} satisfies Prisma.ProductSelect;

// ==========================================================
// PILIHAN DATA ITEM WISHLIST
// ==========================================================

const PILIHAN_ITEM_WISHLIST = {
  id: true,
  wishlistId: true,
  productId: true,
  createdAt: true,

  product: {
    select: PILIHAN_PRODUK_WISHLIST,
  },
} satisfies Prisma.WishlistItemSelect;

// ==========================================================
// PILIHAN DATA WISHLIST
// ==========================================================

const PILIHAN_WISHLIST = {
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,

  items: {
    orderBy: [
      {
        createdAt: "asc",
      },
      {
        id: "asc",
      },
    ],

    select: PILIHAN_ITEM_WISHLIST,
  },
} satisfies Prisma.WishlistSelect;

// ==========================================================
// REPOSITORY WISHLIST
// ==========================================================

export class WishlistRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. MENGAMBIL WISHLIST PENGGUNA
  // ========================================================

  cariWishlist(userId: string) {
    return this.prisma.wishlist.findUnique({
      where: {
        userId,
      },

      select: PILIHAN_WISHLIST,
    });
  }

  // ========================================================
  // 2. MENGAMBIL WISHLIST DALAM TRANSAKSI
  // ========================================================

  cariWishlistDalamTransaksi(
    transaction: TransaksiWishlist,
    userId: string,
  ) {
    return transaction.wishlist.findUnique({
      where: {
        userId,
      },

      select: PILIHAN_WISHLIST,
    });
  }

  // ========================================================
  // 3. MEMBUAT ATAU MENGAMBIL WISHLIST
  // ========================================================

  cariAtauBuatWishlist(
    transaction: TransaksiWishlist,
    userId: string,
  ) {
    return transaction.wishlist.upsert({
      where: {
        userId,
      },

      update: {},

      create: {
        userId,
      },

      select: {
        id: true,
        userId: true,
      },
    });
  }

  // ========================================================
  // 4. MENGAMBIL PRODUK BERDASARKAN ID
  // ========================================================

  cariProduk(
    transaction: TransaksiWishlist,
    productId: string,
  ) {
    return transaction.product.findUnique({
      where: {
        id: productId,
      },

      select: PILIHAN_PRODUK_WISHLIST,
    });
  }

  // ========================================================
  // 5. MENAMBAHKAN ATAU MENGAMBIL ITEM WISHLIST
  // ========================================================

  simpanItem(
    transaction: TransaksiWishlist,
    wishlistId: string,
    productId: string,
  ) {
    return transaction.wishlistItem.upsert({
      where: {
        wishlistId_productId: {
          wishlistId,
          productId,
        },
      },

      // Tidak mengubah item jika sudah tersedia.
      update: {},

      create: {
        wishlistId,
        productId,
      },

      select: {
        id: true,
        wishlistId: true,
        productId: true,
        createdAt: true,
      },
    });
  }

  // ========================================================
  // 6. MENGHAPUS SATU ITEM WISHLIST
  // ========================================================

  hapusItem(
    transaction: TransaksiWishlist,
    wishlistId: string,
    productId: string,
  ) {
    return transaction.wishlistItem.deleteMany({
      where: {
        wishlistId,
        productId,
      },
    });
  }

  // ========================================================
  // 7. MENGOSONGKAN SELURUH ITEM WISHLIST
  // ========================================================

  kosongkanItem(
    transaction: TransaksiWishlist,
    wishlistId: string,
  ) {
    return transaction.wishlistItem.deleteMany({
      where: {
        wishlistId,
      },
    });
  }
}

export default WishlistRepository;
