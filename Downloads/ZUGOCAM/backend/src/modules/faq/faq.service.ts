import { randomUUID } from "node:crypto";

import type { Prisma } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import { FaqRepository } from "./faq.repository.js";

import type {
  DaftarFaqAdminQuery,
  DaftarFaqPublikQuery,
  BuatFaqInput,
  StatusFaq,
  UbahFaqInput,
} from "./faq.schema.js";

// ==========================================================
// KONSTANTA FAQ
// ==========================================================

const MAKSIMAL_ID_FAQ = 30;
const MAKSIMAL_KATEGORI_FAQ = 100;
const MAKSIMAL_PERTANYAAN_FAQ = 500;
const MAKSIMAL_JAWABAN_FAQ = 20_000;
const MAKSIMAL_URUTAN_FAQ = 2_147_483_647;
const MAKSIMAL_SLUG_DASAR = 160;

// ==========================================================
// MEMBUAT SLUG FAQ
// ==========================================================

// Membuat slug unik berdasarkan pertanyaan FAQ.
function buatSlugFaq(question: string): string {
  let slugDasar = question
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  // Menghapus tanda hubung di awal.
  if (slugDasar.startsWith("-")) {
    slugDasar = slugDasar.slice(1);
  }

  // Menghapus tanda hubung di akhir.
  if (slugDasar.endsWith("-")) {
    slugDasar = slugDasar.slice(0, -1);
  }

  // Membatasi panjang slug dasar.
  slugDasar = slugDasar.slice(0, MAKSIMAL_SLUG_DASAR);

  // Memastikan slug tidak berakhir dengan tanda hubung
  // setelah panjangnya dibatasi.
  if (slugDasar.endsWith("-")) {
    slugDasar = slugDasar.slice(0, -1);
  }

  const kodeUnik = randomUUID()
    .replaceAll("-", "")
    .slice(0, 12);

  return `${slugDasar || "faq"}-${kodeUnik}`;
}

// ==========================================================
// SERVICE FAQ
// ==========================================================

export class FaqService {
  constructor(
    private readonly repository: FaqRepository,
  ) {}

  // ========================================================
  // 1. VALIDASI ID FAQ
  // ========================================================

  private validasiId(faqId: string): string {
    const id = faqId.trim();

    if (
      id.length === 0 ||
      id.length > MAKSIMAL_ID_FAQ
    ) {
      throw new AppError(
        "ID FAQ tidak valid.",
        400,
        "FAQ_ID_INVALID",
      );
    }

    return id;
  }

  // ========================================================
  // 2. VALIDASI IDENTITAS ADMINISTRATOR
  // ========================================================

  private validasiIdAdmin(adminId: string): string {
    const id = adminId.trim();

    if (
      id.length === 0 ||
      id.length > MAKSIMAL_ID_FAQ
    ) {
      throw new AppError(
        "Identitas administrator tidak valid.",
        401,
        "ADMIN_AUTHENTICATION_REQUIRED",
      );
    }

    return id;
  }

  // ========================================================
  // 3. NORMALISASI KATEGORI FAQ
  // ========================================================

  private normalisasiKategori(
    category: string | null | undefined,
  ): string | null {
    if (
      category === undefined ||
      category === null
    ) {
      return null;
    }

    const hasil = category
      .normalize("NFC")
      .replace(/\s+/g, " ")
      .trim();

    if (hasil.length === 0) {
      return null;
    }

    if (hasil.length > MAKSIMAL_KATEGORI_FAQ) {
      throw new AppError(
        `Kategori FAQ maksimal ${MAKSIMAL_KATEGORI_FAQ} karakter.`,
        422,
        "FAQ_CATEGORY_TOO_LONG",
      );
    }

    return hasil;
  }

  // ========================================================
  // 4. NORMALISASI PERTANYAAN FAQ
  // ========================================================

  private normalisasiPertanyaan(
    question: string,
  ): string {
    const hasil = question
      .normalize("NFC")
      .replace(/\s+/g, " ")
      .trim();

    if (
      hasil.length < 1 ||
      hasil.length > MAKSIMAL_PERTANYAAN_FAQ ||
      hasil.includes("\u0000")
    ) {
      throw new AppError(
        "Pertanyaan FAQ tidak valid.",
        422,
        "FAQ_QUESTION_INVALID",
      );
    }

    return hasil;
  }

  // ========================================================
  // 5. NORMALISASI JAWABAN FAQ
  // ========================================================

  private normalisasiJawaban(
    answer: string,
  ): string {
    const hasil = answer
      .normalize("NFC")
      .replace(/\r\n?/g, "\n")
      .trim();

    if (
      hasil.length < 1 ||
      hasil.length > MAKSIMAL_JAWABAN_FAQ ||
      hasil.includes("\u0000")
    ) {
      throw new AppError(
        "Jawaban FAQ tidak valid.",
        422,
        "FAQ_ANSWER_INVALID",
      );
    }

    // Jawaban disimpan sebagai teks.
    // Jangan menampilkan HTML mentah tanpa sanitasi di frontend.
    return hasil;
  }

  // ========================================================
  // 6. VALIDASI URUTAN FAQ
  // ========================================================

  private validasiUrutan(
    sortOrder: number,
  ): number {
    if (
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0 ||
      sortOrder > MAKSIMAL_URUTAN_FAQ
    ) {
      throw new AppError(
        "Urutan FAQ tidak valid.",
        422,
        "FAQ_SORT_ORDER_INVALID",
      );
    }

    return sortOrder;
  }

  // ========================================================
  // 7. NORMALISASI KATA KUNCI PENCARIAN
  // ========================================================

  private normalisasiPencarian(
    q: string | undefined,
  ): string | undefined {
    if (q === undefined) {
      return undefined;
    }

    const hasil = q
      .normalize("NFC")
      .trim()
      .slice(0, 100);

    return hasil.length > 0
      ? hasil
      : undefined;
  }

  // ========================================================
  // 8. MEMBUAT PAGINATION RESPONSE
  // ========================================================

  private buatPagination(
    page: number,
    limit: number,
    total: number,
    jumlahData: number,
  ) {
    const totalPages = Math.ceil(total / limit);
    const posisiAwal = (page - 1) * limit;

    return {
      page,
      limit,
      total,
      totalPages,

      from: total === 0
        ? 0
        : posisiAwal + 1,

      to: total === 0
        ? 0
        : Math.min(
            posisiAwal + jumlahData,
            total,
          ),

      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && total > 0,
    };
  }

  // ========================================================
  // 9. MEMBUAT FILTER FAQ PUBLIK
  // ========================================================

  private buatFilterPublik(
    input: DaftarFaqPublikQuery,
    sekarang: Date,
  ): Prisma.FaqWhereInput {
    const pencarian = this.normalisasiPencarian(
      input.q,
    );

    return {
      status: "PUBLISHED",

      publishedAt: {
        not: null,
        lte: sekarang,
      },

      ...(input.category
        ? {
            category: input.category,
          }
        : {}),

      ...(pencarian
        ? {
            OR: [
              {
                question: {
                  contains: pencarian,
                },
              },
              {
                answer: {
                  contains: pencarian,
                },
              },
            ],
          }
        : {}),
    };
  }

  // ========================================================
  // 10. MENENTUKAN URUTAN FAQ PUBLIK
  // ========================================================

  private buatUrutanPublik(
    sort: DaftarFaqPublikQuery["sort"],
  ): Prisma.FaqOrderByWithRelationInput[] {
    switch (sort) {
      case "terbaru":
        return [
          {
            publishedAt: "desc",
          },
          {
            id: "desc",
          },
        ];

      case "terlama":
        return [
          {
            publishedAt: "asc",
          },
          {
            id: "asc",
          },
        ];

      case "urutan":
      default:
        return [
          {
            sortOrder: "asc",
          },
          {
            publishedAt: "desc",
          },
          {
            id: "asc",
          },
        ];
    }
  }

  // ========================================================
  // 11. MEMBUAT FILTER FAQ ADMIN
  // ========================================================

  private buatFilterAdmin(
    input: DaftarFaqAdminQuery,
  ): Prisma.FaqWhereInput {
    const pencarian = this.normalisasiPencarian(
      input.q,
    );

    return {
      ...(input.status
        ? {
            status: input.status,
          }
        : {}),

      ...(input.category
        ? {
            category: input.category,
          }
        : {}),

      ...(pencarian
        ? {
            OR: [
              {
                question: {
                  contains: pencarian,
                },
              },
              {
                answer: {
                  contains: pencarian,
                },
              },
            ],
          }
        : {}),
    };
  }

  // ========================================================
  // 12. DAFTAR FAQ PUBLIK
  // ========================================================

  async daftarPublik(
    input: DaftarFaqPublikQuery,
  ) {
    const sekarang = new Date();

    const where = this.buatFilterPublik(
      input,
      sekarang,
    );

    const skip = (input.page - 1) * input.limit;

    const orderBy = this.buatUrutanPublik(
      input.sort,
    );

    // Mengambil data dan jumlah FAQ secara paralel.
    const [faqs, total] = await Promise.all([
      this.repository.daftarPublik(
        where,
        orderBy,
        skip,
        input.limit,
      ),

      this.repository.hitung(where),
    ]);

    return {
      faqs,

      pagination: this.buatPagination(
        input.page,
        input.limit,
        total,
        faqs.length,
      ),
    };
  }

  // ========================================================
  // 13. DAFTAR KATEGORI FAQ PUBLIK
  // ========================================================

  async daftarKategori(): Promise<string[]> {
    const kategori =
      await this.repository.daftarKategoriPublik(
        new Date(),
      );

    return kategori
      .map((item) => item.category)
      .filter(
        (nilai): nilai is string =>
          typeof nilai === "string" &&
          nilai.trim().length > 0,
      );
  }

  // ========================================================
  // 14. DETAIL FAQ PUBLIK
  // ========================================================

  async detailPublik(faqId: string) {
    const id = this.validasiId(faqId);

    const faq = await this.repository.detailPublik(
      id,
      new Date(),
    );

    if (!faq) {
      throw new AppError(
        "FAQ tidak ditemukan atau belum diterbitkan.",
        404,
        "FAQ_NOT_FOUND",
      );
    }

    return faq;
  }

  // ========================================================
  // 15. DAFTAR FAQ ADMIN
  // ========================================================

  async daftarAdmin(
    input: DaftarFaqAdminQuery,
  ) {
    const where = this.buatFilterAdmin(input);

    const skip = (input.page - 1) * input.limit;

    // Mengambil daftar FAQ dan jumlah data secara paralel.
    const [faqs, total] = await Promise.all([
      this.repository.daftarAdmin(
        where,
        skip,
        input.limit,
      ),

      this.repository.hitung(where),
    ]);

    return {
      faqs,

      pagination: this.buatPagination(
        input.page,
        input.limit,
        total,
        faqs.length,
      ),
    };
  }

  // ========================================================
  // 16. DETAIL FAQ ADMIN
  // ========================================================

  async detailAdmin(faqId: string) {
    const id = this.validasiId(faqId);

    const faq = await this.repository.findById(id);

    if (!faq) {
      throw new AppError(
        "FAQ tidak ditemukan.",
        404,
        "FAQ_NOT_FOUND",
      );
    }

    return faq;
  }

  // ========================================================
  // 17. MEMBUAT FAQ
  // ========================================================

  async buat(
    input: BuatFaqInput,
    adminId: string,
  ) {
    const idAdmin = this.validasiIdAdmin(adminId);

    const sekarang = new Date();

    const status: StatusFaq = input.status;

    const pertanyaan = this.normalisasiPertanyaan(
      input.question,
    );

    const data: Prisma.FaqUncheckedCreateInput = {
      slug: buatSlugFaq(pertanyaan),

      category: this.normalisasiKategori(
        input.category,
      ),

      question: pertanyaan,

      answer: this.normalisasiJawaban(
        input.answer,
      ),

      sortOrder: this.validasiUrutan(
        input.sortOrder,
      ),

      status,

      publishedAt: status === "PUBLISHED"
        ? sekarang
        : null,

      createdById: idAdmin,
      updatedById: idAdmin,
    };

    return this.repository.create(data);
  }

  // ========================================================
  // 18. MENYIAPKAN DATA PERUBAHAN FAQ
  // ========================================================

  private buatDataPerubahan(
    input: UbahFaqInput,
    adminId: string,
    statusSebelumnya: StatusFaq,
  ): Prisma.FaqUncheckedUpdateInput {
    const data: Prisma.FaqUncheckedUpdateInput = {
      updatedById: adminId,
    };

    if (input.category !== undefined) {
      data.category = this.normalisasiKategori(
        input.category,
      );
    }

    if (input.question !== undefined) {
      data.question = this.normalisasiPertanyaan(
        input.question,
      );
    }

    if (input.answer !== undefined) {
      data.answer = this.normalisasiJawaban(
        input.answer,
      );
    }

    if (input.sortOrder !== undefined) {
      data.sortOrder = this.validasiUrutan(
        input.sortOrder,
      );
    }

    if (input.status !== undefined) {
      data.status = input.status;

      // Mencatat waktu ketika FAQ pertama kali diterbitkan
      // atau ketika FAQ diterbitkan kembali.
      if (
        input.status === "PUBLISHED" &&
        statusSebelumnya !== "PUBLISHED"
      ) {
        data.publishedAt = new Date();
      }

      // Mengosongkan waktu publikasi apabila kembali menjadi draft.
      if (input.status === "DRAFT") {
        data.publishedAt = null;
      }
    }

    return data;
  }

  // ========================================================
  // 19. MEMPERBARUI FAQ
  // ========================================================

  async ubah(
    faqId: string,
    input: UbahFaqInput,
    adminId: string,
  ) {
    const id = this.validasiId(faqId);

    const idAdmin = this.validasiIdAdmin(adminId);

    const faqSaatIni = await this.repository.findById(
      id,
    );

    if (!faqSaatIni) {
      throw new AppError(
        "FAQ tidak ditemukan.",
        404,
        "FAQ_NOT_FOUND",
      );
    }

    const data = this.buatDataPerubahan(
      input,
      idAdmin,
      faqSaatIni.status,
    );

    return this.repository.updateById(
      id,
      data,
    );
  }

  // ========================================================
  // 20. MENGHAPUS FAQ
  // ========================================================

  async hapus(
    faqId: string,
  ): Promise<{ id: string }> {
    const id = this.validasiId(faqId);

    const jumlahTerhapus =
      await this.repository.deleteById(id);

    if (jumlahTerhapus === 0) {
      throw new AppError(
        "FAQ tidak ditemukan.",
        404,
        "FAQ_NOT_FOUND",
      );
    }

    return {
      id,
    };
  }
}

export default FaqService;
