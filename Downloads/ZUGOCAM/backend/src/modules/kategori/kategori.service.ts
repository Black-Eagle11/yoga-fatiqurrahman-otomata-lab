import type { PrismaClient } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatPagination,
  buatPaginationMeta,
} from "../../shared/utils/pagination.js";

import type {
  DaftarKategoriInput,
  KategoriSlugInput,
} from "./kategori.schema.js";

export class KategoriService {
  constructor(private readonly prisma: PrismaClient) {}

  async daftar(input: DaftarKategoriInput) {
    const pagination = buatPagination({
      page: input.page,
      limit: input.limit,
    });

    const where = {
      isActive: true,

      ...(input.q
        ? {
            OR: [
              {
                name: {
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
    };

    const orderBy =
      input.sort === "newest"
        ? { createdAt: "desc" as const }
        : { name: "asc" as const };

    const [kategori, totalItems] = await Promise.all([
      this.prisma.category.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy,

        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          imageUrl: true,
          createdAt: true,

          _count: {
            select: {
              products: {
                where: {
                  isActive: true,
                },
              },
            },
          },
        },
      }),

      this.prisma.category.count({
        where,
      }),
    ]);

    const items = kategori.map(({ _count, ...data }) => ({
      ...data,
      productsCount: _count.products,
    }));

    return {
      items,
      meta: buatPaginationMeta(totalItems, pagination.page, pagination.limit),
    };
  }

  async detail(input: KategoriSlugInput) {
    const kategori = await this.prisma.category.findFirst({
      where: {
        slug: input.slug,
        isActive: true,
      },

      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageUrl: true,
        createdAt: true,

        _count: {
          select: {
            products: {
              where: {
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (!kategori) {
      throw new AppError(
        "Kategori tidak ditemukan.",
        404,
        "CATEGORY_NOT_FOUND",
      );
    }

    const { _count, ...data } = kategori;

    return {
      ...data,
      productsCount: _count.products,
    };
  }
}
