import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

const KATEGORI_ADMIN_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  imageUrl: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      products: true,
    },
  },
} satisfies Prisma.CategorySelect;

export interface FilterKategoriAdmin {
  search?: string;
  isActive?: boolean;
  skip: number;
  take: number;
}

export interface DataBuatKategori {
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
}

export type DataUbahKategori = Partial<DataBuatKategori>;

export class KategoriRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // Mengambil daftar kategori untuk panel administrator.
  async findManyAdmin(filter: FilterKategoriAdmin) {
    const where: Prisma.CategoryWhereInput = {};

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
      ];
    }

    if (filter.isActive !== undefined) {
      where.isActive = filter.isActive;
    }

    const [items, total] = await Promise.all([
      this.prisma.category.findMany({
        where,
        select: KATEGORI_ADMIN_SELECT,
        orderBy: [
          {
            name: "asc",
          },
          {
            createdAt: "desc",
          },
        ],
        skip: filter.skip,
        take: filter.take,
      }),

      this.prisma.category.count({
        where,
      }),
    ]);

    return {
      items,
      total,
    };
  }

  // Mengambil detail kategori berdasarkan ID.
  async findById(id: string) {
    return this.prisma.category.findUnique({
      where: {
        id,
      },
      select: KATEGORI_ADMIN_SELECT,
    });
  }

  // Mencari slug kategori dan mengecualikan ID tertentu.
  async findBySlug(slug: string, excludeId?: string) {
    const where: Prisma.CategoryWhereInput = {
      slug,
    };

    if (excludeId) {
      where.id = {
        not: excludeId,
      };
    }

    return this.prisma.category.findFirst({
      where,
      select: {
        id: true,
        slug: true,
      },
    });
  }

  // Membuat kategori baru.
  async create(data: DataBuatKategori) {
    return this.prisma.category.create({
      data,
      select: KATEGORI_ADMIN_SELECT,
    });
  }

  // Memperbarui informasi kategori.
  async update(id: string, data: DataUbahKategori) {
    return this.prisma.category.update({
      where: {
        id,
      },
      data,
      select: KATEGORI_ADMIN_SELECT,
    });
  }

  // Menghitung produk yang menggunakan kategori.
  async countProducts(categoryId: string): Promise<number> {
    return this.prisma.product.count({
      where: {
        categoryId,
      },
    });
  }

  // Menonaktifkan kategori tanpa memutus histori produk.
  async softDelete(id: string) {
    return this.prisma.category.update({
      where: {
        id,
      },
      data: {
        isActive: false,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
      },
    });
  }
}

export default KategoriRepository;
