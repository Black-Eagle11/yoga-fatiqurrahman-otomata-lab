import { Prisma, type PrismaClient } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatPagination,
  buatPaginationMeta,
} from "../../shared/utils/pagination.js";

import type { DaftarProdukInput } from "./produk.schema.js";

// Relasi kategori yang ditampilkan bersama produk.
const produkInclude = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.ProductInclude;

// Tipe produk beserta kategori.
type ProdukDenganKategori = Prisma.ProductGetPayload<{
  include: typeof produkInclude;
}>;

// Urutan pengurutan katalog produk.
const URUTAN_PRODUK = {
  newest: {
    createdAt: "desc",
  },
  price_asc: {
    price: "asc",
  },
  price_desc: {
    price: "desc",
  },
  name_asc: {
    name: "asc",
  },
} satisfies Record<
  DaftarProdukInput["sort"],
  Prisma.ProductOrderByWithRelationInput
>;

// Menyiapkan data produk untuk respons API.
function serialisasiProduk(produk: ProdukDenganKategori) {
  return {
    ...produk,
    price: produk.price.toString(),
  };
}

// Service katalog produk publik.
export class ProdukService {
  constructor(private readonly prisma: PrismaClient) {}

  // Mengambil daftar produk aktif dengan filter dan pagination.
  async daftar(input: DaftarProdukInput) {
    const pagination = buatPagination(input);

    const where: Prisma.ProductWhereInput = {
      isActive: true,

      category: {
        is: {
          isActive: true,

          ...(input.kategori
            ? {
                slug: input.kategori,
              }
            : {}),
        },
      },

      ...(input.q
        ? {
            OR: [
              {
                name: {
                  contains: input.q,
                },
              },
              {
                sku: {
                  contains: input.q,
                },
              },
              {
                brand: {
                  contains: input.q,
                },
              },
              {
                description: {
                  contains: input.q,
                },
              },
            ],
          }
        : {}),

      ...(input.brand
        ? {
            brand: {
              contains: input.brand,
            },
          }
        : {}),

      ...(input.minPrice !== undefined || input.maxPrice !== undefined
        ? {
            price: {
              ...(input.minPrice !== undefined
                ? {
                    gte: new Prisma.Decimal(input.minPrice),
                  }
                : {}),

              ...(input.maxPrice !== undefined
                ? {
                    lte: new Prisma.Decimal(input.maxPrice),
                  }
                : {}),
            },
          }
        : {}),
    };

    const [produk, totalItems] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: produkInclude,
        orderBy: URUTAN_PRODUK[input.sort],
        skip: pagination.skip,
        take: pagination.limit,
      }),

      this.prisma.product.count({
        where,
      }),
    ]);

    return {
      items: produk.map(serialisasiProduk),

      meta: buatPaginationMeta(totalItems, pagination.page, pagination.limit),
    };
  }

  // Mengambil detail produk aktif berdasarkan slug.
  async detail(slug: string) {
    const slugBersih = slug.trim();

    const produk = await this.prisma.product.findFirst({
      where: {
        slug: slugBersih,
        isActive: true,

        category: {
          is: {
            isActive: true,
          },
        },
      },
      include: produkInclude,
    });

    if (!produk) {
      throw new AppError(
        "Produk tidak ditemukan atau sudah tidak tersedia.",
        404,
        "PRODUCT_NOT_FOUND",
      );
    }

    return serialisasiProduk(produk);
  }
}

export default ProdukService;
