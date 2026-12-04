import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

export const PILIHAN_ARTIKEL_DAFTAR = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  category: true,
  author: true,
  thumbnailUrl: true,
  publishedAt: true,
} satisfies Prisma.ArticleSelect;

export const PILIHAN_ARTIKEL_DETAIL = {
  ...PILIHAN_ARTIKEL_DAFTAR,
  content: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ArticleSelect;

export type ArtikelDaftar = Prisma.ArticleGetPayload<{
  select: typeof PILIHAN_ARTIKEL_DAFTAR;
}>;

export type ArtikelDetail = Prisma.ArticleGetPayload<{
  select: typeof PILIHAN_ARTIKEL_DETAIL;
}>;

export class ArtikelRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async daftarPublik(
    where: Prisma.ArticleWhereInput,
    orderBy: Prisma.ArticleOrderByWithRelationInput[],
    skip: number,
    take: number,
  ): Promise<ArtikelDaftar[]> {
    return this.prisma.article.findMany({
      where,
      select: PILIHAN_ARTIKEL_DAFTAR,
      orderBy,
      skip,
      take,
    });
  }

  async hitungPublik(where: Prisma.ArticleWhereInput): Promise<number> {
    return this.prisma.article.count({
      where,
    });
  }

  async daftarKategoriPublik(
    sekarang: Date,
  ): Promise<Array<{ category: string | null }>> {
    return this.prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        publishedAt: {
          not: null,
          lte: sekarang,
        },
        category: {
          not: null,
        },
      },
      select: {
        category: true,
      },
      distinct: ["category"],
      orderBy: {
        category: "asc",
      },
    });
  }

  async detailPublik(
    slug: string,
    sekarang: Date,
  ): Promise<ArtikelDetail | null> {
    return this.prisma.article.findFirst({
      where: {
        slug,
        status: "PUBLISHED",
        publishedAt: {
          not: null,
          lte: sekarang,
        },
      },
      select: PILIHAN_ARTIKEL_DETAIL,
    });
  }
}

export default ArtikelRepository;
