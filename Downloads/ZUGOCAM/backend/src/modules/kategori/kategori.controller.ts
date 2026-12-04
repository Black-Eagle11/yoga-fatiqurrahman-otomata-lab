import type { FastifyReply, FastifyRequest } from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import type {
  KategoriRepository,
  FilterKategoriAdmin,
  DataBuatKategori,
  DataUbahKategori,
} from "./kategori.repository.js";

interface QueryKategoriAdmin {
  page?: number | string;
  limit?: number | string;
  search?: string;
  isActive?: boolean | string;
}

interface ParameterKategori {
  id: string;
}

interface BodyKategori {
  name?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
}

const BATAS_HALAMAN = 100;
const BATAS_PAGE = 1_000_000;
const BATAS_PENCARIAN = 100;
const BATAS_NAMA = 100;
const BATAS_SLUG = 120;
const BATAS_IMAGE_URL = 500;

// Membuat slug kategori tanpa menggunakan regular expression.
function buatSlug(nilai: string): string {
  const teks = nilai.normalize("NFKD").toLowerCase().trim();

  const hasil: string[] = [];
  let pemisahTertunda = false;

  for (const karakter of teks) {
    const kodeKarakter = karakter.codePointAt(0);

    if (kodeKarakter === undefined) {
      continue;
    }

    // Menghapus tanda diakritik hasil normalisasi Unicode.
    if (kodeKarakter >= 0x0300 && kodeKarakter <= 0x036f) {
      continue;
    }

    // Mempertahankan hanya huruf ASCII dan angka.
    const karakterValid =
      (kodeKarakter >= 0x61 && kodeKarakter <= 0x7a) ||
      (kodeKarakter >= 0x30 && kodeKarakter <= 0x39);

    if (!karakterValid) {
      // Menyiapkan satu pemisah untuk karakter berikutnya.
      if (hasil.length > 0) {
        pemisahTertunda = true;
      }

      continue;
    }

    // Menambahkan satu tanda hubung di antara kelompok karakter.
    if (pemisahTertunda) {
      hasil.push("-");
      pemisahTertunda = false;
    }

    hasil.push(karakter);
  }

  return hasil.join("");
}

// Memvalidasi teks kategori.
function validasiTeks(
  nilai: unknown,
  namaField: string,
  batas: number,
): string {
  const teks = typeof nilai === "string" ? nilai.trim() : "";

  if (teks.length === 0 || teks.length > batas) {
    throw new AppError(
      `${namaField} wajib diisi dan maksimal ${batas} karakter.`,
      400,
      "CATEGORY_FIELD_INVALID",
    );
  }

  return teks;
}

// Memeriksa keberadaan karakter kontrol dan spasi ASCII.
function mengandungKarakterTidakValid(nilai: string): boolean {
  for (const karakter of nilai) {
    const kodeKarakter = karakter.codePointAt(0);

    if (kodeKarakter !== undefined && kodeKarakter <= 0x20) {
      return true;
    }
  }

  return false;
}

// Memvalidasi URL gambar atau path lokal storage.
function validasiImageUrl(nilai: string | null | undefined): string | null {
  if (nilai === undefined || nilai === null) {
    return null;
  }

  const value = nilai.trim();

  if (!value) {
    return null;
  }

  if (value.length > BATAS_IMAGE_URL || mengandungKarakterTidakValid(value)) {
    throw new AppError(
      "URL gambar kategori tidak valid.",
      400,
      "CATEGORY_IMAGE_URL_INVALID",
    );
  }

  // Mendukung path publik dari local storage.
  if (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
  ) {
    const segments = value.split("/").slice(1);

    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new AppError(
        "Path gambar kategori tidak valid.",
        400,
        "CATEGORY_IMAGE_URL_INVALID",
      );
    }

    return value;
  }

  // Memastikan URL eksternal memakai HTTP atau HTTPS.
  try {
    const url = new URL(value);

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      throw new Error("URL gambar tidak valid.");
    }

    return url.toString();
  } catch {
    throw new AppError(
      "URL gambar kategori tidak valid.",
      400,
      "CATEGORY_IMAGE_URL_INVALID",
    );
  }
}

// Mengubah pagination menjadi angka yang aman.
function ambilAngkaPagination(
  nilai: number | string | undefined,
  nilaiDefault: number,
  maksimum: number,
): number {
  if (nilai === undefined || nilai === "") {
    return nilaiDefault;
  }

  const angka = Number(nilai);

  if (!Number.isSafeInteger(angka) || angka < 1) {
    return nilaiDefault;
  }

  return Math.min(angka, maksimum);
}

// Mengubah query isActive menjadi boolean.
function ambilStatusAktif(
  nilai: boolean | string | undefined,
): boolean | undefined {
  if (typeof nilai === "boolean") {
    return nilai;
  }

  if (nilai === "true") {
    return true;
  }

  if (nilai === "false") {
    return false;
  }

  return undefined;
}

// Factory controller kategori.
export function createKategoriController(repository: KategoriRepository) {
  return {
    // Mengambil daftar kategori administrator.
    // Mengambil daftar kategori administrator.
    listAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const query = request.query as QueryKategoriAdmin;

      const limit = ambilAngkaPagination(query.limit, 10, BATAS_HALAMAN);

      const page = ambilAngkaPagination(
        query.page,
        1,
        Math.min(BATAS_PAGE, Math.floor(2_147_483_647 / limit)),
      );

      const search =
        typeof query.search === "string"
          ? query.search.trim().slice(0, BATAS_PENCARIAN) || undefined
          : undefined;

      const isActive = ambilStatusAktif(query.isActive);

      // Hanya memasukkan filter yang memiliki nilai.
      const filter: FilterKategoriAdmin = {
        ...(search === undefined ? {} : { search }),
        ...(isActive === undefined ? {} : { isActive }),
        skip: (page - 1) * limit,
        take: limit,
      };

      const hasil = await repository.findManyAdmin(filter);

      const categories = hasil.items.map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        description: item.description,
        imageUrl: item.imageUrl,
        isActive: item.isActive,
        productsCount: item._count.products,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      }));

      return reply.code(200).send({
        success: true,
        message: "Daftar kategori berhasil diambil.",
        data: {
          categories,
          pagination: {
            page,
            limit,
            total: hasil.total,
            totalPages: Math.ceil(hasil.total / limit),
          },
        },
      });
    },

    // Mengambil detail kategori.
    getAdminById: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const { id } = request.params as ParameterKategori;

      const category = await repository.findById(id);

      if (!category) {
        throw new AppError(
          "Kategori tidak ditemukan.",
          404,
          "CATEGORY_NOT_FOUND",
        );
      }

      return reply.code(200).send({
        success: true,
        message: "Detail kategori berhasil diambil.",
        data: {
          ...category,
          productsCount: category._count.products,
        },
      });
    },

    // Membuat kategori baru.
    create: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const body = request.body as BodyKategori;

      const name = validasiTeks(body.name, "Nama kategori", BATAS_NAMA);

      const slug = buatSlug(body.slug?.trim() || name);

      if (!slug || slug.length > BATAS_SLUG) {
        throw new AppError(
          "Slug kategori tidak valid.",
          400,
          "CATEGORY_SLUG_INVALID",
        );
      }

      const existing = await repository.findBySlug(slug);

      if (existing) {
        throw new AppError(
          "Slug kategori sudah digunakan.",
          409,
          "CATEGORY_SLUG_CONFLICT",
        );
      }

      const data: DataBuatKategori = {
        name,
        slug,
        description: body.description?.trim() || null,
        imageUrl: validasiImageUrl(body.imageUrl),
        isActive: body.isActive ?? true,
      };

      const category = await repository.create(data);

      return reply.code(201).send({
        success: true,
        message: "Kategori berhasil dibuat.",
        data: {
          ...category,
          productsCount: category._count.products,
        },
      });
    },

    // Memperbarui informasi kategori.
    update: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const { id } = request.params as ParameterKategori;

      const body = request.body as BodyKategori;

      const existing = await repository.findById(id);

      if (!existing) {
        throw new AppError(
          "Kategori tidak ditemukan.",
          404,
          "CATEGORY_NOT_FOUND",
        );
      }

      const name =
        body.name === undefined
          ? existing.name
          : validasiTeks(body.name, "Nama kategori", BATAS_NAMA);

      const slug =
        body.slug === undefined && body.name === undefined
          ? existing.slug
          : buatSlug(body.slug?.trim() || name);

      if (!slug || slug.length > BATAS_SLUG) {
        throw new AppError(
          "Slug kategori tidak valid.",
          400,
          "CATEGORY_SLUG_INVALID",
        );
      }

      const duplicate = await repository.findBySlug(slug, id);

      if (duplicate) {
        throw new AppError(
          "Slug kategori sudah digunakan kategori lain.",
          409,
          "CATEGORY_SLUG_CONFLICT",
        );
      }

      const data: DataUbahKategori = {};

      if (body.name !== undefined) {
        data.name = name;
      }

      if (body.slug !== undefined || body.name !== undefined) {
        data.slug = slug;
      }

      if (body.description !== undefined) {
        data.description = body.description?.trim() || null;
      }

      if (body.imageUrl !== undefined) {
        data.imageUrl = validasiImageUrl(body.imageUrl);
      }

      if (body.isActive !== undefined) {
        data.isActive = body.isActive;
      }

      const category = await repository.update(id, data);

      return reply.code(200).send({
        success: true,
        message: "Kategori berhasil diperbarui.",
        data: {
          ...category,
          productsCount: category._count.products,
        },
      });
    },

    // Menonaktifkan kategori tanpa menghapus histori produk.
    delete: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const { id } = request.params as ParameterKategori;

      const existing = await repository.findById(id);

      if (!existing) {
        throw new AppError(
          "Kategori tidak ditemukan.",
          404,
          "CATEGORY_NOT_FOUND",
        );
      }

      const productsCount = await repository.countProducts(id);

      const category = await repository.softDelete(id);

      return reply.code(200).send({
        success: true,
        message:
          productsCount > 0
            ? "Kategori dinonaktifkan. Produk yang menggunakan kategori ini tetap dipertahankan."
            : "Kategori berhasil dinonaktifkan.",
        data: {
          ...category,
          productsCount,
        },
      });
    },
  };
}

export default createKategoriController;
