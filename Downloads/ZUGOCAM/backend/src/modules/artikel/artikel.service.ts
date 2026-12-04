import type { Prisma } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type { DaftarArtikelQuery } from "./artikel.schema.js";

import { ArtikelRepository } from "./artikel.repository.js";

import type { ArtikelDaftar, ArtikelDetail } from "./artikel.repository.js";

function buatFilterArtikelPublik(sekarang: Date): Prisma.ArticleWhereInput {
  return {
    status: "PUBLISHED",
    publishedAt: {
      not: null,
      lte: sekarang,
    },
  };
}

function serialisasiArtikelDaftar(artikel: ArtikelDaftar) {
  return {
    id: artikel.id,
    title: artikel.title,
    slug: artikel.slug,
    excerpt: artikel.excerpt,
    category: artikel.category,

    // Alias ini mempertahankan kompatibilitas respons lama.
    coverImageUrl: artikel.thumbnailUrl,
    thumbnailUrl: artikel.thumbnailUrl,

    publishedAt: artikel.publishedAt,

    // Kolom SEO khusus belum tersedia di schema Prisma.
    metaTitle: null,
    metaDescription: null,

    // author pada schema terbaru merupakan String nullable.
    author: artikel.author
      ? {
          name: artikel.author,
        }
      : null,
  };
}

function serialisasiArtikelDetail(artikel: ArtikelDetail) {
  return {
    ...serialisasiArtikelDaftar(artikel),
    content: artikel.content,
    createdAt: artikel.createdAt,
    updatedAt: artikel.updatedAt,
  };
}

export class ArtikelService {
  constructor(private readonly repository: ArtikelRepository) {}

  async daftarPublik(query: DaftarArtikelQuery) {
    const sekarang = new Date();

    const where: Prisma.ArticleWhereInput = {
      ...buatFilterArtikelPublik(sekarang),

      ...(query.category
        ? {
            category: query.category,
          }
        : {}),

      ...(query.q
        ? {
            OR: [
              {
                title: {
                  contains: query.q,
                },
              },
              {
                excerpt: {
                  contains: query.q,
                },
              },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
      query.sort === "terlama"
        ? [
            {
              publishedAt: "asc",
            },
            {
              id: "asc",
            },
          ]
        : [
            {
              publishedAt: "desc",
            },
            {
              id: "desc",
            },
          ];

    const skip = (query.page - 1) * query.limit;

    const [artikel, totalItems] = await Promise.all([
      this.repository.daftarPublik(where, orderBy, skip, query.limit),

      this.repository.hitungPublik(where),
    ]);

    return {
      data: artikel.map(serialisasiArtikelDaftar),

      meta: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / query.limit),
      },
    };
  }

  async daftarKategori() {
    const kategori = await this.repository.daftarKategoriPublik(new Date());

    return kategori
      .map((item) => item.category)
      .filter(
        (nilai): nilai is string =>
          typeof nilai === "string" && nilai.length > 0,
      );
  }

  async detailPublik(slug: string) {
    const artikel = await this.repository.detailPublik(slug, new Date());

    if (!artikel) {
      throw new AppError(
        "Artikel tidak ditemukan atau belum dipublikasikan.",
        404,
        "ARTICLE_NOT_FOUND",
      );
    }

    return serialisasiArtikelDetail(artikel);
  }
}

export default ArtikelService;
