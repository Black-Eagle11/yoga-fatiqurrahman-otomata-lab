import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

import { prisma } from "../../lib/prisma.js";

import { AppError } from "../../shared/errors/app-error.js";

import type { ProdukKonteksAi } from "./ai.types.js";

// Field produk yang boleh digunakan sebagai sumber jawaban Eza.
const PILIHAN_KONTEKS_PRODUK = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  brand: true,
  description: true,
  price: true,
  stock: true,
  imageUrl: true,
  specifications: true,
  category: {
    select: {
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.ProductSelect;

type BarisProduk = Prisma.ProductGetPayload<{
  select: typeof PILIHAN_KONTEKS_PRODUK;
}>;

const KATA_YANG_DIABAIKAN: ReadonlySet<string> = new Set([
  "yang",
  "dan",
  "atau",
  "untuk",
  "dengan",
  "dari",
  "pada",
  "dalam",
  "ini",
  "itu",
  "saya",
  "aku",
  "kamu",
  "anda",
  "mau",
  "ingin",
  "tolong",
  "dong",
  "apa",
  "apakah",
  "bagaimana",
  "kenapa",
  "mengapa",
  "carikan",
  "cari",
  "rekomendasi",
  "rekomendasikan",
  "pilihkan",
  "pilih",
  "kasih",
  "beri",
  "buat",
  "ada",
  "bisa",
  "cocok",
  "bagus",
]);

// Mengubah hasil Prisma menjadi data konteks yang aman.
function ubahKeKonteks(produk: BarisProduk): ProdukKonteksAi {
  return {
    id: produk.id,
    name: produk.name,
    slug: produk.slug,
    sku: produk.sku,
    brand: produk.brand,
    description: produk.description,
    price: produk.price.toString(),
    stock: produk.stock,
    imageUrl: produk.imageUrl,
    specifications: produk.specifications,
    category: {
      name: produk.category.name,
      slug: produk.category.slug,
    },
  };
}

// Membersihkan pesan dan mengambil kata kunci pencarian.
function ambilKataKunci(pesan: string): string[] {
  const kataKunci = pesan
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/[\s-]+/)
    .map((kata) => kata.trim())
    .filter((kata) => kata.length >= 2 && !KATA_YANG_DIABAIKAN.has(kata));

  return [...new Set(kataKunci)].slice(0, 8);
}

// Menyediakan data katalog produk kepada Eza.
export class KonteksProdukService {
  constructor(private readonly database: PrismaClient = prisma) {}

  // Mengambil kandidat produk relevan berdasarkan pertanyaan.
  async cariProdukRelevan(pesan: string): Promise<ProdukKonteksAi[]> {
    const kataKunci = ambilKataKunci(pesan);

    if (kataKunci.length === 0) {
      return [];
    }

    // Satu kata kunci cukup cocok dengan salah satu field produk.
    const kondisiKataKunci: Prisma.ProductWhereInput[] = kataKunci.map(
      (kata) => ({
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
        ],
      }),
    );

    const products = await this.database.product.findMany({
      where: {
        isActive: true,
        category: {
          is: {
            isActive: true,
          },
        },
        OR: kondisiKataKunci,
      },
      select: PILIHAN_KONTEKS_PRODUK,
      orderBy: [
        {
          isFeatured: "desc",
        },
        {
          createdAt: "desc",
        },
      ],
      take: 6,
    });

    return products.map(ubahKeKonteks);
  }

  // Mengambil spesifikasi produk berdasarkan slug.
  async ambilDetailProduk(slug: string): Promise<ProdukKonteksAi> {
    const slugBersih = slug.trim();

    if (!slugBersih) {
      throw new AppError(
        "Slug produk wajib diisi.",
        400,
        "AI_PRODUCT_REQUIRED",
      );
    }

    const produk = await this.database.product.findFirst({
      where: {
        slug: slugBersih,
        isActive: true,
        category: {
          is: {
            isActive: true,
          },
        },
      },
      select: PILIHAN_KONTEKS_PRODUK,
    });

    if (!produk) {
      throw new AppError(
        "Produk tidak ditemukan atau sudah tidak tersedia.",
        404,
        "AI_PRODUCT_NOT_FOUND",
      );
    }

    return ubahKeKonteks(produk);
  }
}

export default KonteksProdukService;
