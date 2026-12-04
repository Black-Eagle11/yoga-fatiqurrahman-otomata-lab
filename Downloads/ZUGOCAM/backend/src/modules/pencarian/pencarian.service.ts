import type { Prisma } from "../../generated/prisma/client.js";

import { prisma } from "../../lib/prisma.js";

import type {
  PencarianQueryInput,
  SaranPencarianQueryInput,
  UrutanPencarian,
} from "./pencarian.schema.js";

// Informasi produk yang ditampilkan dalam hasil pencarian.
const PILIHAN_PRODUK = {
  id: true,
  name: true,
  slug: true,
  brand: true,
  price: true,
  stock: true,
  imageUrl: true,
  isFeatured: true,
  category: {
    select: {
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.ProductSelect;

// Mengubah kata kunci menjadi kumpulan kata yang bersih.
function pecahKataKunci(kataKunci: string): string[] {
  return [
    ...new Set(
      kataKunci
        .trim()
        .split(/\s+/)
        .filter((kata) => kata.length > 0)
        .slice(0, 6),
    ),
  ];
}

// Menyiapkan filter pencarian berdasarkan setiap kata kunci.
function buatFilterKataKunci(kataKunci: string): Prisma.ProductWhereInput[] {
  const daftarKata = pecahKataKunci(kataKunci);

  return daftarKata.map((kata): Prisma.ProductWhereInput => ({
    OR: [
      {
        name: {
          contains: kata,
        },
      },
      {
        brand: {
          contains: kata,
        },
      },
      {
        sku: {
          contains: kata,
        },
      },
      {
        description: {
          contains: kata,
        },
      },
      {
        category: {
          is: {
            name: {
              contains: kata,
            },
            isActive: true,
          },
        },
      },
      {
        category: {
          is: {
            slug: {
              contains: kata,
            },
            isActive: true,
          },
        },
      },
    ],
  }));
}

// Mengatur pengurutan hasil pencarian.
function buatUrutanPencarian(
  sort: UrutanPencarian,
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "newest":
      return [{ createdAt: "desc" }];

    case "price_asc":
      return [{ price: "asc" }, { createdAt: "desc" }];

    case "price_desc":
      return [{ price: "desc" }, { createdAt: "desc" }];

    case "relevance":
    default:
      return [{ isFeatured: "desc" }, { createdAt: "desc" }];
  }
}

// Menyiapkan bentuk data produk untuk frontend.
function serialisasiProduk<
  T extends {
    price: {
      toString(): string;
    };
  },
>(produk: T) {
  return {
    ...produk,
    price: produk.price.toString(),
  };
}

// Service utama pencarian produk.
export class PencarianService {
  // Mencari produk aktif berdasarkan filter dan kata kunci.
  async cari(input: PencarianQueryInput) {
    const filter: Prisma.ProductWhereInput[] = [
      {
        isActive: true,
      },
      {
        category: {
          is: {
            isActive: true,
          },
        },
      },
    ];

    // Menambahkan filter kata kunci.
    filter.push(...buatFilterKataKunci(input.q));

    // Menambahkan filter kategori.
    if (input.category) {
      filter.push({
        category: {
          is: {
            slug: input.category,
            isActive: true,
          },
        },
      });
    }

    // Menambahkan filter merek.
    if (input.brand) {
      filter.push({
        brand: {
          contains: input.brand,
        },
      });
    }

    // Menambahkan filter rentang harga.
    if (input.minPrice !== undefined || input.maxPrice !== undefined) {
      filter.push({
        price: {
          ...(input.minPrice !== undefined ? { gte: input.minPrice } : {}),
          ...(input.maxPrice !== undefined ? { lte: input.maxPrice } : {}),
        },
      });
    }

    const where: Prisma.ProductWhereInput = {
      AND: filter,
    };

    const skip = (input.page - 1) * input.limit;

    const orderBy = buatUrutanPencarian(input.sort);

    // Mengambil jumlah data dan hasil pencarian secara bersamaan.
    const [totalItems, products] = await Promise.all([
      prisma.product.count({
        where,
      }),

      prisma.product.findMany({
        where,
        select: PILIHAN_PRODUK,
        orderBy,
        skip,
        take: input.limit,
      }),
    ]);

    const totalPages = Math.ceil(totalItems / input.limit);

    return {
      query: input.q,
      data: products.map(serialisasiProduk),
      meta: {
        page: input.page,
        limit: input.limit,
        totalItems,
        totalPages,
      },
    };
  }

  // Mengambil saran produk berdasarkan kata kunci.
  async saran(input: SaranPencarianQueryInput) {
    const filter: Prisma.ProductWhereInput[] = [
      {
        isActive: true,
      },
      {
        category: {
          is: {
            isActive: true,
          },
        },
      },
      ...buatFilterKataKunci(input.q),
    ];

    const products = await prisma.product.findMany({
      where: {
        AND: filter,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        brand: true,
        price: true,
        imageUrl: true,
        category: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 8,
    });

    return {
      query: input.q,
      data: products.map(serialisasiProduk),
    };
  }
}
