import type {
  Prisma,
  PrismaClient,
  StockMovementType,
} from "../../generated/prisma/client.js";

import type {
  DaftarStokQuery,
} from "./stok.schema.js";

// ==========================================================
// TIPE FILTER STOK
// ==========================================================

export interface FilterDaftarStok {
  search?: string;
  status: DaftarStokQuery["status"];
  batasStokRendah: number;
  skip: number;
  take: number;
}

export interface FilterRiwayatStok {
  type?: StockMovementType;
  skip: number;
  take: number;
}

// ==========================================================
// PILIHAN DATA PRODUK
// ==========================================================

const PILIHAN_STOK_DAFTAR = {
  id: true,
  categoryId: true,
  name: true,
  slug: true,
  sku: true,
  stock: true,
  isActive: true,
  updatedAt: true,

  category: {
    select: {
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.ProductSelect;

// ==========================================================
// PILIHAN RIWAYAT PERGERAKAN STOK
// ==========================================================

const PILIHAN_PERGERAKAN_STOK = {
  id: true,
  productId: true,
  orderId: true,
  createdById: true,
  type: true,
  quantity: true,
  stockBefore: true,
  stockAfter: true,
  reason: true,
  createdAt: true,

  // Administrator atau pengguna yang mencatat perubahan stok.
  // Nilai null apabila pergerakan berasal dari proses sistem.
  createdBy: {
    select: {
      id: true,
      name: true,
      role: true,
    },
  },

  order: {
    select: {
      id: true,
      orderNumber: true,
    },
  },
} satisfies Prisma.StockMovementSelect;

// ==========================================================
// PILIHAN DETAIL STOK
// ==========================================================

const PILIHAN_DETAIL_STOK = {
  id: true,
  categoryId: true,
  name: true,
  slug: true,
  sku: true,
  stock: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,

  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },

  // Sepuluh riwayat pergerakan stok terbaru.
  stockMovements: {
    orderBy: [
      {
        createdAt: "desc",
      },
      {
        id: "desc",
      },
    ],
    take: 10,
    select: PILIHAN_PERGERAKAN_STOK,
  },

  // Reservasi stok yang masih aktif.
  stockReservations: {
    where: {
      status: "RESERVED",
    },
    select: {
      id: true,
      quantity: true,
      expiresAt: true,
      createdAt: true,
    },
  },
} satisfies Prisma.ProductSelect;

// ==========================================================
// TIPE TRANSAKSI
// ==========================================================

type TransaksiStok = Prisma.TransactionClient;

// ==========================================================
// REPOSITORY MANAJEMEN STOK
// ==========================================================

export class StokRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. DAFTAR STOK PRODUK
  // ========================================================

  async daftar(filter: FilterDaftarStok) {
    const where: Prisma.ProductWhereInput = {};

    if (filter.search !== undefined) {
      where.OR = [
        {
          name: {
            contains: filter.search,
          },
        },
        {
          sku: {
            contains: filter.search,
          },
        },
        {
          slug: {
            contains: filter.search,
          },
        },
      ];
    }

    if (filter.status === "OUT_OF_STOCK") {
      where.stock = 0;
    }

    if (filter.status === "LOW_STOCK") {
      where.stock = {
        gt: 0,
        lte: filter.batasStokRendah,
      };
    }

    if (filter.status === "AVAILABLE") {
      where.stock = {
        gt: filter.batasStokRendah,
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        select: PILIHAN_STOK_DAFTAR,

        orderBy: [
          {
            stock: "asc",
          },
          {
            name: "asc",
          },
          {
            id: "asc",
          },
        ],

        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.product.count({
        where,
      }),
    ]);

    return {
      items,
      total,
    };
  }

  // ========================================================
  // 2. DETAIL PRODUK
  // ========================================================

  cariDetailStok(productId: string) {
    return this.prisma.product.findUnique({
      where: {
        id: productId,
      },
      select: PILIHAN_DETAIL_STOK,
    });
  }

  // ========================================================
  // 3. RIWAYAT PERGERAKAN STOK
  // ========================================================

  async daftarPergerakan(
    productId: string,
    filter: FilterRiwayatStok,
  ) {
    const where: Prisma.StockMovementWhereInput = {
      productId,
      ...(filter.type !== undefined
        ? {
            type: filter.type,
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        select: PILIHAN_PERGERAKAN_STOK,

        orderBy: [
          {
            createdAt: "desc",
          },
          {
            id: "desc",
          },
        ],

        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.stockMovement.count({
        where,
      }),
    ]);

    return {
      items,
      total,
    };
  }

  // ========================================================
  // 4. PRODUK DALAM TRANSAKSI
  // ========================================================

  cariProdukDalamTransaksi(
    transaction: TransaksiStok,
    productId: string,
  ) {
    return transaction.product.findUnique({
      where: {
        id: productId,
      },
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        isActive: true,

        category: {
          select: {
            isActive: true,
          },
        },
      },
    });
  }

  // ========================================================
  // 5. MEMPERBARUI STOK SECARA KONDISIONAL
  // ========================================================

  perbaruiStokDalamTransaksi(
    transaction: TransaksiStok,
    productId: string,
    stockBefore: number,
    stockAfter: number,
  ) {
    return transaction.product.updateMany({
      where: {
        id: productId,
        stock: stockBefore,
      },

      data: {
        stock: stockAfter,
      },
    });
  }

  // ========================================================
  // 6. MEMBUAT RIWAYAT PERGERAKAN STOK
  // ========================================================

  buatPergerakanDalamTransaksi(
    transaction: TransaksiStok,
    data: Prisma.StockMovementUncheckedCreateInput,
  ) {
    return transaction.stockMovement.create({
      data,
    });
  }

  // ========================================================
  // 7. MEMBUAT RESERVASI STOK
  // ========================================================

  buatReservasiDalamTransaksi(
    transaction: TransaksiStok,
    data: Prisma.StockReservationUncheckedCreateInput,
  ) {
    return transaction.stockReservation.create({
      data,
    });
  }

  // ========================================================
  // 8. MENCARI RESERVASI AKTIF PESANAN
  // ========================================================

  cariReservasiAktifPesanan(
    transaction: TransaksiStok,
    orderId: string,
  ) {
    return transaction.stockReservation.findMany({
      where: {
        orderId,
        status: "RESERVED",
      },

      select: {
        id: true,
        orderId: true,
        productId: true,
        quantity: true,
        expiresAt: true,

        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            stock: true,
          },
        },

        order: {
          select: {
            userId: true,
          },
        },
      },

      orderBy: {
        productId: "asc",
      },
    });
  }

  // ========================================================
  // 9. MEMPERBARUI STATUS SATU RESERVASI
  // ========================================================

  ubahStatusReservasiDalamTransaksi(
    transaction: TransaksiStok,
    reservationId: string,
    status: "CONSUMED" | "RELEASED",
    waktu: Date,
  ) {
    const data: Prisma.StockReservationUpdateManyMutationInput =
      status === "CONSUMED"
        ? {
            status,
            consumedAt: waktu,
          }
        : {
            status,
            releasedAt: waktu,
          };

    return transaction.stockReservation.updateMany({
      where: {
        id: reservationId,
        status: "RESERVED",
      },

      data,
    });
  }
}

export default StokRepository;
