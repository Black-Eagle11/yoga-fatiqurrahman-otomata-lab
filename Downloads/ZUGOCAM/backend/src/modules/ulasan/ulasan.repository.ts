import type {
  Prisma,
  PrismaClient,
} from "../../generated/prisma/client.js";

// ==========================================================
// TIPE FILTER ADMINISTRATOR
// ==========================================================

export interface FilterUlasanAdmin {
  search?: string;
  productId?: string;
  rating?: number;
  isPublished?: boolean;
  skip: number;
  take: number;
}

// ==========================================================
// SELECT ULASAN PUBLIK
// ==========================================================

// Field ulasan yang boleh ditampilkan kepada pengunjung.
const ULASAN_PUBLIK_SELECT = {
  id: true,
  rating: true,
  title: true,
  comment: true,
  createdAt: true,
  updatedAt: true,

  user: {
    select: {
      name: true,
    },
  },
} satisfies Prisma.ProductReviewSelect;

// ==========================================================
// SELECT ULASAN PELANGGAN
// ==========================================================

// Field ulasan milik pelanggan yang sedang login.
const ULASAN_PELANGGAN_SELECT = {
  id: true,
  rating: true,
  title: true,
  comment: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,

  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      isActive: true,
    },
  },

  orderItem: {
    select: {
      id: true,

      order: {
        select: {
          orderNumber: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.ProductReviewSelect;

// ==========================================================
// SELECT ULASAN ADMINISTRATOR
// ==========================================================

// Field ulasan untuk daftar administrator.
const ULASAN_ADMIN_SELECT = {
  id: true,
  rating: true,
  title: true,
  comment: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,

  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },

  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      sku: true,
      imageUrl: true,
    },
  },

  orderItem: {
    select: {
      id: true,

      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.ProductReviewSelect;

// ==========================================================
// REPOSITORY ULASAN
// ==========================================================

export class UlasanRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. PRODUK PUBLIK
  // ========================================================

  // Memastikan produk masih aktif dan kategorinya aktif.
  findProdukAktif(productId: string) {
    return this.prisma.product.findFirst({
      where: {
        id: productId,
        isActive: true,

        category: {
          is: {
            isActive: true,
          },
        },
      },

      select: {
        id: true,
        name: true,
        slug: true,
      },
    });
  }

  // ========================================================
  // 2. DAFTAR ULASAN PUBLIK
  // ========================================================

  // Mengambil ulasan yang sudah dipublikasikan.
  findManyPublik(
    productId: string,
    skip: number,
    take: number,
  ) {
    return this.prisma.productReview.findMany({
      where: {
        productId,
        isPublished: true,
      },

      select: ULASAN_PUBLIK_SELECT,

      orderBy: [
        {
          createdAt: "desc",
        },
        {
          id: "desc",
        },
      ],

      skip,
      take,
    });
  }

  // Menghitung seluruh ulasan publik suatu produk.
  countPublik(productId: string): Promise<number> {
    return this.prisma.productReview.count({
      where: {
        productId,
        isPublished: true,
      },
    });
  }

  // Mengambil distribusi rating ulasan publik.
  groupRatingPublik(productId: string) {
    return this.prisma.productReview.groupBy({
      by: ["rating"],

      where: {
        productId,
        isPublished: true,
      },

      _count: {
        _all: true,
      },
    });
  }

  // ========================================================
  // 3. VERIFIKASI ITEM PESANAN
  // ========================================================

  // Mengambil item pesanan untuk memverifikasi pembelian.
  findOrderItemForReview(orderItemId: string) {
    return this.prisma.orderItem.findUnique({
      where: {
        id: orderItemId,
      },

      select: {
        id: true,
        productId: true,
        productName: true,

        order: {
          select: {
            userId: true,
            status: true,
          },
        },
      },
    });
  }

  // Memeriksa apakah item pesanan sudah pernah diulas.
  findByOrderItemId(orderItemId: string) {
    return this.prisma.productReview.findUnique({
      where: {
        orderItemId,
      },

      select: {
        id: true,
      },
    });
  }

  // ========================================================
  // 4. PEMBUATAN ULASAN
  // ========================================================

  // Menyimpan ulasan baru.
  create(
    data: Prisma.ProductReviewUncheckedCreateInput,
  ) {
    return this.prisma.productReview.create({
      data,
      select: ULASAN_PELANGGAN_SELECT,
    });
  }

  // ========================================================
  // 5. ULASAN MILIK PELANGGAN
  // ========================================================

  // Mengambil satu ulasan berdasarkan pemiliknya.
  findOwnById(
    reviewId: string,
    userId: string,
  ) {
    return this.prisma.productReview.findFirst({
      where: {
        id: reviewId,
        userId,
      },

      select: ULASAN_PELANGGAN_SELECT,
    });
  }

  // Mengambil seluruh ulasan milik pelanggan.
  findManyByUser(
    userId: string,
    skip: number,
    take: number,
  ) {
    return this.prisma.productReview.findMany({
      where: {
        userId,
      },

      select: ULASAN_PELANGGAN_SELECT,

      orderBy: [
        {
          createdAt: "desc",
        },
        {
          id: "desc",
        },
      ],

      skip,
      take,
    });
  }

  // Menghitung ulasan milik pelanggan.
  countByUser(userId: string): Promise<number> {
    return this.prisma.productReview.count({
      where: {
        userId,
      },
    });
  }

  // Memperbarui ulasan pelanggan.
  update(
    reviewId: string,
    data: Prisma.ProductReviewUncheckedUpdateInput,
  ) {
    return this.prisma.productReview.update({
      where: {
        id: reviewId,
      },

      data,

      select: ULASAN_PELANGGAN_SELECT,
    });
  }

  // Menghapus ulasan berdasarkan ID.
  deleteById(reviewId: string) {
    return this.prisma.productReview.delete({
      where: {
        id: reviewId,
      },

      select: {
        id: true,
      },
    });
  }

  // ========================================================
  // 6. DAFTAR ULASAN ADMINISTRATOR
  // ========================================================

  // Membentuk filter pencarian administrator.
  private buatFilterAdmin(
    filter: FilterUlasanAdmin,
  ): Prisma.ProductReviewWhereInput {
    const where: Prisma.ProductReviewWhereInput = {};

    if (filter.productId !== undefined) {
      where.productId = filter.productId;
    }

    if (filter.rating !== undefined) {
      where.rating = filter.rating;
    }

    if (filter.isPublished !== undefined) {
      where.isPublished = filter.isPublished;
    }

    if (filter.search) {
      where.OR = [
        {
          title: {
            contains: filter.search,
          },
        },

        {
          comment: {
            contains: filter.search,
          },
        },

        {
          product: {
            is: {
              name: {
                contains: filter.search,
              },
            },
          },
        },

        {
          product: {
            is: {
              sku: {
                contains: filter.search,
              },
            },
          },
        },

        {
          user: {
            is: {
              name: {
                contains: filter.search,
              },
            },
          },
        },

        {
          user: {
            is: {
              email: {
                contains: filter.search,
              },
            },
          },
        },

        {
          orderItem: {
            is: {
              order: {
                is: {
                  orderNumber: {
                    contains: filter.search,
                  },
                },
              },
            },
          },
        },
      ];
    }

    return where;
  }

  // Mengambil daftar ulasan untuk administrator.
  findManyAdmin(filter: FilterUlasanAdmin) {
    const where = this.buatFilterAdmin(filter);

    return this.prisma.productReview.findMany({
      where,

      select: ULASAN_ADMIN_SELECT,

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
    });
  }

  // Menghitung jumlah ulasan sesuai filter administrator.
  countAdmin(filter: FilterUlasanAdmin): Promise<number> {
    const where = this.buatFilterAdmin(filter);

    return this.prisma.productReview.count({
      where,
    });
  }

  // ========================================================
  // 7. DETAIL DAN MODERASI ADMINISTRATOR
  // ========================================================

  // Mengambil detail ulasan administrator.
  findByIdAdmin(reviewId: string) {
    return this.prisma.productReview.findUnique({
      where: {
        id: reviewId,
      },

      select: ULASAN_ADMIN_SELECT,
    });
  }

  // Mengubah status publikasi ulasan.
  updatePublication(
    reviewId: string,
    isPublished: boolean,
  ) {
    return this.prisma.productReview.update({
      where: {
        id: reviewId,
      },

      data: {
        isPublished,
      },

      select: ULASAN_ADMIN_SELECT,
    });
  }
}

export default UlasanRepository;
