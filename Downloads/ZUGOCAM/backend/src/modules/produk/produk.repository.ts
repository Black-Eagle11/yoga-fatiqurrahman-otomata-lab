import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

// Field produk untuk daftar administrator.
const PRODUK_ADMIN_SELECT = {
  id: true,
  categoryId: true,
  name: true,
  slug: true,
  sku: true,
  description: true,
  brand: true,
  price: true,
  stock: true,
  imageUrl: true,
  isFeatured: true,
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
} satisfies Prisma.ProductSelect;

// Field lengkap untuk detail administrator.
const PRODUK_DETAIL_ADMIN_SELECT = {
  ...PRODUK_ADMIN_SELECT,
  gallery: true,
  specifications: true,
} satisfies Prisma.ProductSelect;

// Filter daftar produk administrator.
export interface FilterProdukAdmin {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  isFeatured?: boolean;
  skip: number;
  take: number;
}

// Tipe data pembuatan produk sesuai model Prisma.
export type DataBuatProduk = Prisma.ProductUncheckedCreateInput;

// Tipe data pembaruan produk sesuai model Prisma.
export type DataUbahProduk = Prisma.ProductUncheckedUpdateInput;

// Repository produk.
export class ProdukRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // Mengambil daftar produk untuk administrator.
  async findManyAdmin(filter: FilterProdukAdmin) {
    const where: Prisma.ProductWhereInput = {};

    if (filter.search) {
      where.OR = [
        {
          name: {
            contains: filter.search,
          },
        },
        {
          slug: {
            contains: filter.search,
          },
        },
        {
          sku: {
            contains: filter.search,
          },
        },
        {
          brand: {
            contains: filter.search,
          },
        },
      ];
    }

    if (filter.categoryId) {
      where.categoryId = filter.categoryId;
    }

    if (filter.isActive !== undefined) {
      where.isActive = filter.isActive;
    }

    if (filter.isFeatured !== undefined) {
      where.isFeatured = filter.isFeatured;
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        select: PRODUK_ADMIN_SELECT,
        orderBy: [
          {
            createdAt: "desc",
          },
          {
            name: "asc",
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

  // Mengambil detail produk berdasarkan ID.
  async findById(id: string) {
    return this.prisma.product.findUnique({
      where: {
        id,
      },
      select: PRODUK_DETAIL_ADMIN_SELECT,
    });
  }

  // Memeriksa slug yang sudah digunakan produk lain.
  async findBySlug(slug: string, excludeId?: string) {
    const where: Prisma.ProductWhereInput = {
      slug,
    };

    if (excludeId) {
      where.id = {
        not: excludeId,
      };
    }

    return this.prisma.product.findFirst({
      where,
      select: {
        id: true,
        slug: true,
      },
    });
  }

  // Memeriksa SKU yang sudah digunakan produk lain.
  async findBySku(sku: string, excludeId?: string) {
    const where: Prisma.ProductWhereInput = {
      sku,
    };

    if (excludeId) {
      where.id = {
        not: excludeId,
      };
    }

    return this.prisma.product.findFirst({
      where,
      select: {
        id: true,
        sku: true,
      },
    });
  }

  // Memastikan kategori tersedia dan masih aktif.
  async categoryExists(categoryId: string): Promise<boolean> {
    const category = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    return category !== null;
  }

  // Membuat produk baru.
  async create(data: DataBuatProduk) {
    return this.prisma.product.create({
      data,
      select: PRODUK_DETAIL_ADMIN_SELECT,
    });
  }

  // Memperbarui produk.
  async update(id: string, data: DataUbahProduk) {
    return this.prisma.product.update({
      where: {
        id,
      },
      data,
      select: PRODUK_DETAIL_ADMIN_SELECT,
    });
  }

  // Menonaktifkan produk tanpa menghapus histori transaksi.
  async softDelete(id: string) {
    return this.prisma.product.update({
      where: {
        id,
      },
      data: {
        isActive: false,
      },
      select: {
        id: true,
        name: true,
        isActive: true,
      },
    });
  }
}

export default ProdukRepository;
