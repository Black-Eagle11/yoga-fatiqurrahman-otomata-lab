import type { Prisma } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type {
  FilterUlasanAdmin,
  UlasanRepository,
} from "./ulasan.repository.js";

import type {
  BuatUlasanInput,
  DaftarUlasanAdminQuery,
  DaftarUlasanProdukQuery,
  UbahPublikasiUlasanInput,
  UbahUlasanInput,
} from "./ulasan.schema.js";

// ==========================================================
// TIPE ITEM PESANAN TERVERIFIKASI
// ==========================================================

// Memastikan productId sudah tervalidasi bukan null.
type ItemPesananTerverifikasi = Omit<
  NonNullable<
    Awaited<
      ReturnType<UlasanRepository["findOrderItemForReview"]>
    >
  >,
  "productId"
> & {
  productId: string;
};

// ==========================================================
// TIPE DISTRIBUSI RATING
// ==========================================================

// Rating yang diperbolehkan untuk ulasan.
type NilaiRating = 1 | 2 | 3 | 4 | 5;

// Struktur distribusi jumlah rating.
type DistribusiRating = Record<NilaiRating, number>;

// ==========================================================
// SERVICE ULASAN
// ==========================================================

export class UlasanService {
  constructor(
    private readonly repository: UlasanRepository,
  ) {}

  // ========================================================
  // 1. PAGINATION
  // ========================================================

  // Membentuk metadata pagination.
  private buatMetaPagination(
    totalItems: number,
    page: number,
    limit: number,
  ) {
    return {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    };
  }

  // ========================================================
  // 2. DISTRIBUSI RATING
  // ========================================================

  // Membentuk distribusi rating dari hasil pengelompokan database.
  private buatDistribusiRating(
    kelompokRating: Awaited<
      ReturnType<UlasanRepository["groupRatingPublik"]>
    >,
  ): {
    ratingDistribution: DistribusiRating;
    averageRating: number;
    totalReviews: number;
  } {
    const ratingDistribution: DistribusiRating = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    let totalNilaiRating = 0;
    let totalReviews = 0;

    for (const kelompok of kelompokRating) {
      const jumlah = kelompok._count._all;
      const rating = kelompok.rating;

      switch (rating) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
          ratingDistribution[rating] = jumlah;
          totalNilaiRating += rating * jumlah;
          totalReviews += jumlah;
          break;

        default:
          break;
      }
    }

    const averageRating =
      totalReviews === 0
        ? 0
        : Number(
            (totalNilaiRating / totalReviews).toFixed(2),
          );

    return {
      ratingDistribution,
      averageRating,
      totalReviews,
    };
  }

  // ========================================================
  // 3. DAFTAR ULASAN PUBLIK
  // ========================================================

  // Mengambil ulasan publik berdasarkan produk.
  async daftarPublik(
    productId: string,
    input: DaftarUlasanProdukQuery,
  ) {
    const produk = await this.repository.findProdukAktif(
      productId,
    );

    if (!produk) {
      throw new AppError(
        "Produk tidak ditemukan atau sudah tidak tersedia.",
        404,
        "PRODUCT_NOT_FOUND",
      );
    }

    const skip = (input.page - 1) * input.limit;

    const [
      ulasan,
      totalItems,
      kelompokRating,
    ] = await Promise.all([
      this.repository.findManyPublik(
        productId,
        skip,
        input.limit,
      ),

      this.repository.countPublik(productId),

      this.repository.groupRatingPublik(productId),
    ]);

    const ringkasan = this.buatDistribusiRating(
      kelompokRating,
    );

    return {
      product: produk,

      data: ulasan,

      summary: {
        averageRating: ringkasan.averageRating,
        totalReviews: ringkasan.totalReviews,
        ratingDistribution: ringkasan.ratingDistribution,
      },

      meta: this.buatMetaPagination(
        totalItems,
        input.page,
        input.limit,
      ),
    };
  }

  // ========================================================
  // 4. VERIFIKASI PEMBELIAN
  // ========================================================

  // Memastikan item pesanan benar-benar milik pelanggan.
  private async verifikasiPembelian(
    userId: string,
    orderItemId: string,
  ): Promise<ItemPesananTerverifikasi> {
    const orderItem =
      await this.repository.findOrderItemForReview(
        orderItemId,
      );

    if (orderItem?.order.userId !== userId) {
      throw new AppError(
        "Item pesanan tidak ditemukan.",
        404,
        "ORDER_ITEM_NOT_FOUND",
      );
    }

    if (orderItem.order.status !== "COMPLETED") {
      throw new AppError(
        "Ulasan hanya dapat diberikan untuk pesanan yang telah selesai.",
        409,
        "ORDER_NOT_COMPLETED",
        {
          orderStatus: orderItem.order.status,
        },
      );
    }

    if (orderItem.productId === null) {
      throw new AppError(
        "Produk dari item pesanan ini sudah tidak tersedia.",
        409,
        "REVIEW_PRODUCT_UNAVAILABLE",
      );
    }

    return {
      ...orderItem,
      productId: orderItem.productId,
    };
  }

  // ========================================================
  // 5. MEMBUAT ULASAN
  // ========================================================

  // Membuat ulasan berdasarkan item pesanan yang telah selesai.
  async buat(
    userId: string,
    input: BuatUlasanInput,
  ) {
    const orderItem = await this.verifikasiPembelian(
      userId,
      input.orderItemId,
    );

    // Memastikan item pesanan belum pernah diberikan ulasan.
    const ulasanSebelumnya =
      await this.repository.findByOrderItemId(
        orderItem.id,
      );

    if (ulasanSebelumnya) {
      throw new AppError(
        "Item pesanan ini sudah pernah diberikan ulasan.",
        409,
        "REVIEW_ALREADY_EXISTS",
      );
    }

    // Menyimpan ulasan baru.
    const ulasan = await this.repository.create({
      userId,
      productId: orderItem.productId,
      orderItemId: orderItem.id,
      rating: input.rating,
      title: input.title?.trim() || null,
      comment: input.comment.trim(),
      isPublished: true,
    });

    return ulasan;
  }

  // ========================================================
  // 6. DAFTAR ULASAN PELANGGAN
  // ========================================================

  // Mengambil seluruh ulasan yang dimiliki pelanggan.
  async daftarSaya(
    userId: string,
    input: DaftarUlasanProdukQuery,
  ) {
    const skip = (input.page - 1) * input.limit;

    const [
      ulasan,
      totalItems,
    ] = await Promise.all([
      this.repository.findManyByUser(
        userId,
        skip,
        input.limit,
      ),

      this.repository.countByUser(userId),
    ]);

    return {
      data: ulasan,

      meta: this.buatMetaPagination(
        totalItems,
        input.page,
        input.limit,
      ),
    };
  }

  // ========================================================
  // 7. MEMPERBARUI ULASAN PELANGGAN
  // ========================================================

  // Memperbarui ulasan yang dimiliki pelanggan.
  async ubah(
    userId: string,
    reviewId: string,
    input: UbahUlasanInput,
  ) {
    const ulasan = await this.repository.findOwnById(
      reviewId,
      userId,
    );

    if (!ulasan) {
      throw new AppError(
        "Ulasan tidak ditemukan.",
        404,
        "REVIEW_NOT_FOUND",
      );
    }

    // Menyiapkan hanya properti yang benar-benar diperbarui.
    const data: Prisma.ProductReviewUncheckedUpdateInput = {};

    if (input.rating !== undefined) {
      data.rating = input.rating;
    }

    if (input.title !== undefined) {
      data.title = input.title?.trim() || null;
    }

    if (input.comment !== undefined) {
      data.comment = input.comment.trim();
    }

    return this.repository.update(
      reviewId,
      data,
    );
  }

  // ========================================================
  // 8. MENGHAPUS ULASAN PELANGGAN
  // ========================================================

  // Menghapus ulasan milik pelanggan.
  async hapus(
    userId: string,
    reviewId: string,
  ) {
    const ulasan = await this.repository.findOwnById(
      reviewId,
      userId,
    );

    if (!ulasan) {
      throw new AppError(
        "Ulasan tidak ditemukan.",
        404,
        "REVIEW_NOT_FOUND",
      );
    }

    return this.repository.deleteById(reviewId);
  }

  // ========================================================
  // 9. DAFTAR ULASAN ADMINISTRATOR
  // ========================================================

  // Mengambil daftar ulasan untuk administrator.
  async daftarAdmin(
    input: DaftarUlasanAdminQuery,
  ) {
    const filter: FilterUlasanAdmin = {
      ...(input.search === undefined
        ? {}
        : {
            search: input.search,
          }),

      ...(input.productId === undefined
        ? {}
        : {
            productId: input.productId,
          }),

      ...(input.rating === undefined
        ? {}
        : {
            rating: input.rating,
          }),

      ...(input.isPublished === undefined
        ? {}
        : {
            isPublished: input.isPublished,
          }),

      skip: (input.page - 1) * input.limit,
      take: input.limit,
    };

    const [
      ulasan,
      totalItems,
    ] = await Promise.all([
      this.repository.findManyAdmin(filter),

      this.repository.countAdmin(filter),
    ]);

    return {
      data: ulasan,

      meta: this.buatMetaPagination(
        totalItems,
        input.page,
        input.limit,
      ),
    };
  }

  // ========================================================
  // 10. DETAIL ULASAN ADMINISTRATOR
  // ========================================================

  // Mengambil detail ulasan berdasarkan ID.
  async detailAdmin(reviewId: string) {
    const ulasan = await this.repository.findByIdAdmin(
      reviewId,
    );

    if (!ulasan) {
      throw new AppError(
        "Ulasan tidak ditemukan.",
        404,
        "REVIEW_NOT_FOUND",
      );
    }

    return ulasan;
  }

  // ========================================================
  // 11. MODERASI ULASAN
  // ========================================================

  // Mengubah status publikasi ulasan.
  async ubahPublikasiAdmin(
    reviewId: string,
    input: UbahPublikasiUlasanInput,
  ) {
    const ulasan = await this.repository.findByIdAdmin(
      reviewId,
    );

    if (!ulasan) {
      throw new AppError(
        "Ulasan tidak ditemukan.",
        404,
        "REVIEW_NOT_FOUND",
      );
    }

    return this.repository.updatePublication(
      reviewId,
      input.isPublished,
    );
  }

  // ========================================================
  // 12. MENGHAPUS ULASAN ADMINISTRATOR
  // ========================================================

  // Menghapus ulasan yang dianggap tidak sesuai.
  async hapusAdmin(reviewId: string) {
    const ulasan = await this.repository.findByIdAdmin(
      reviewId,
    );

    if (!ulasan) {
      throw new AppError(
        "Ulasan tidak ditemukan.",
        404,
        "REVIEW_NOT_FOUND",
      );
    }

    return this.repository.deleteById(reviewId);
  }
}

export default UlasanService;
