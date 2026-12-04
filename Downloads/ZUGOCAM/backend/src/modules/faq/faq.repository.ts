
import type {
  Prisma,
  PrismaClient,
} from "../../generated/prisma/client.js";

// ==========================================================
// PILIHAN FIELD FAQ PUBLIK
// ==========================================================

export const PILIHAN_FAQ_PUBLIK = {
  id: true,
  slug: true,
  category: true,
  question: true,
  answer: true,
  sortOrder: true,
  isFeatured: true,
  status: true,
  publishedAt: true,
  updatedAt: true,
} satisfies Prisma.FaqSelect;

// ==========================================================
// PILIHAN FIELD FAQ ADMIN
// ==========================================================

export const PILIHAN_FAQ_ADMIN = {
  id: true,
  slug: true,
  category: true,
  question: true,
  answer: true,
  sortOrder: true,
  isFeatured: true,
  status: true,
  createdById: true,
  updatedById: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.FaqSelect;

// ==========================================================
// TIPE DATA HASIL QUERY
// ==========================================================

export type FaqPublik = Prisma.FaqGetPayload<{
  select: typeof PILIHAN_FAQ_PUBLIK;
}>;

export type FaqAdmin = Prisma.FaqGetPayload<{
  select: typeof PILIHAN_FAQ_ADMIN;
}>;

// ==========================================================
// REPOSITORY FAQ
// ==========================================================

export class FaqRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  // ========================================================
  // 1. DAFTAR FAQ PUBLIK
  // ========================================================

  daftarPublik(
    where: Prisma.FaqWhereInput,
    orderBy: Prisma.FaqOrderByWithRelationInput[],
    skip: number,
    take: number,
  ): Promise<FaqPublik[]> {
    return this.prisma.faq.findMany({
      where,
      select: PILIHAN_FAQ_PUBLIK,
      orderBy,
      skip,
      take,
    });
  }

  // ========================================================
  // 2. MENGHITUNG JUMLAH FAQ
  // ========================================================

  hitung(
    where: Prisma.FaqWhereInput,
  ): Promise<number> {
    return this.prisma.faq.count({
      where,
    });
  }

  // ========================================================
  // 3. DAFTAR KATEGORI FAQ PUBLIK
  // ========================================================

  daftarKategoriPublik(
    sekarang: Date,
  ): Promise<Array<{ category: string | null }>> {
    return this.prisma.faq.findMany({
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

  // ========================================================
  // 4. DETAIL FAQ PUBLIK
  // ========================================================

  detailPublik(
    faqId: string,
    sekarang: Date,
  ): Promise<FaqPublik | null> {
    return this.prisma.faq.findFirst({
      where: {
        id: faqId,
        status: "PUBLISHED",

        publishedAt: {
          not: null,
          lte: sekarang,
        },
      },

      select: PILIHAN_FAQ_PUBLIK,
    });
  }

  // ========================================================
  // 5. DAFTAR FAQ ADMIN
  // ========================================================

  daftarAdmin(
    where: Prisma.FaqWhereInput,
    skip: number,
    take: number,
  ): Promise<FaqAdmin[]> {
    return this.prisma.faq.findMany({
      where,

      select: PILIHAN_FAQ_ADMIN,

      orderBy: [
        {
          sortOrder: "asc",
        },
        {
          updatedAt: "desc",
        },
        {
          id: "asc",
        },
      ],

      skip,
      take,
    });
  }

  // ========================================================
  // 6. DETAIL FAQ ADMIN
  // ========================================================

  findById(
    faqId: string,
  ): Promise<FaqAdmin | null> {
    return this.prisma.faq.findUnique({
      where: {
        id: faqId,
      },

      select: PILIHAN_FAQ_ADMIN,
    });
  }

  // ========================================================
  // 7. MEMBUAT FAQ
  // ========================================================

  create(
    data: Prisma.FaqUncheckedCreateInput,
  ): Promise<FaqAdmin> {
    return this.prisma.faq.create({
      data,

      select: PILIHAN_FAQ_ADMIN,
    });
  }

  // ========================================================
  // 8. MEMPERBARUI FAQ
  // ========================================================

  updateById(
    faqId: string,
    data: Prisma.FaqUncheckedUpdateInput,
  ): Promise<FaqAdmin> {
    return this.prisma.faq.update({
      where: {
        id: faqId,
      },

      data,

      select: PILIHAN_FAQ_ADMIN,
    });
  }

  // ========================================================
  // 9. MENGHAPUS FAQ
  // ========================================================

  deleteById(
    faqId: string,
  ): Promise<number> {
    return this.prisma.faq.deleteMany({
      where: {
        id: faqId,
      },
    }).then((hasil) => hasil.count);
  }
}

export default FaqRepository;
