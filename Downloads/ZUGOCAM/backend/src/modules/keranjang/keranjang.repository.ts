import type {
  Prisma,
  PrismaClient,
} from "../../generated/prisma/client.js";

// ==========================================================
// TIPE TRANSAKSI DATABASE
// ==========================================================

type TransaksiKeranjang = Prisma.TransactionClient;

// ==========================================================
// PILIHAN DATA PRODUK
// ==========================================================

const PILIHAN_PRODUK_KERANJANG = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  price: true,
  stock: true,
  imageUrl: true,
  isActive: true,

  category: {
    select: {
      name: true,
      isActive: true,
    },
  },
} satisfies Prisma.ProductSelect;

// ==========================================================
// PILIHAN DATA ITEM KERANJANG
// ==========================================================

const PILIHAN_ITEM_KERANJANG = {
  id: true,
  cartId: true,
  productId: true,
  quantity: true,
  createdAt: true,
  updatedAt: true,

  product: {
    select: PILIHAN_PRODUK_KERANJANG,
  },
} satisfies Prisma.CartItemSelect;

// ==========================================================
// PILIHAN DATA KERANJANG
// ==========================================================

const PILIHAN_KERANJANG = {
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

    select: PILIHAN_ITEM_KERANJANG,
  },
} satisfies Prisma.CartSelect;

// ==========================================================
// REPOSITORY KERANJANG
// ==========================================================

export class KeranjangRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. MENGAMBIL KERANJANG PENGGUNA
  // ========================================================

  cariKeranjang(userId: string) {
    return this.prisma.cart.findUnique({
      where: {
        userId,
      },

      select: PILIHAN_KERANJANG,
    });
  }

  // ========================================================
  // 2. MENGAMBIL KERANJANG DALAM TRANSAKSI
  // ========================================================

  cariKeranjangDalamTransaksi(
    transaction: TransaksiKeranjang,
    userId: string,
  ) {
    return transaction.cart.findUnique({
      where: {
        userId,
      },

      select: PILIHAN_KERANJANG,
    });
  }

  // ========================================================
  // 3. MEMBUAT ATAU MENGAMBIL KERANJANG
  // ========================================================

  cariAtauBuatKeranjang(
    transaction: TransaksiKeranjang,
    userId: string,
  ) {
    return transaction.cart.upsert({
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
    transaction: TransaksiKeranjang,
    productId: string,
  ) {
    return transaction.product.findUnique({
      where: {
        id: productId,
      },

      select: PILIHAN_PRODUK_KERANJANG,
    });
  }

  // ========================================================
  // 5. MENGAMBIL ITEM BERDASARKAN KERANJANG DAN PRODUK
  // ========================================================

  cariItem(
    transaction: TransaksiKeranjang,
    cartId: string,
    productId: string,
  ) {
    return transaction.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId,
          productId,
        },
      },

      select: {
        id: true,
        cartId: true,
        productId: true,
        quantity: true,
      },
    });
  }

  // ========================================================
  // 6. MEMBUAT ITEM KERANJANG
  // ========================================================

  buatItem(
    transaction: TransaksiKeranjang,
    cartId: string,
    productId: string,
    quantity: number,
  ) {
    return transaction.cartItem.create({
      data: {
        cartId,
        productId,
        quantity,
      },

      select: {
        id: true,
        cartId: true,
        productId: true,
        quantity: true,
      },
    });
  }

  // ========================================================
  // 7. MEMPERBARUI KUANTITAS ITEM
  // ========================================================

  ubahKuantitasItem(
    transaction: TransaksiKeranjang,
    itemId: string,
    quantity: number,
  ) {
    return transaction.cartItem.updateMany({
      where: {
        id: itemId,
      },

      data: {
        quantity,
      },
    });
  }

  // ========================================================
  // 8. MENGHAPUS SATU ITEM
  // ========================================================

  hapusItem(
    transaction: TransaksiKeranjang,
    cartId: string,
    productId: string,
  ) {
    return transaction.cartItem.deleteMany({
      where: {
        cartId,
        productId,
      },
    });
  }

  // ========================================================
  // 9. MENGOSONGKAN SELURUH ITEM KERANJANG
  // ========================================================

  kosongkanItem(
    transaction: TransaksiKeranjang,
    cartId: string,
  ) {
    return transaction.cartItem.deleteMany({
      where: {
        cartId,
      },
    });
  }
}

export default KeranjangRepository;
