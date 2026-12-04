import type { FastifyReply, FastifyRequest } from "fastify";

import type { Prisma } from "../../generated/prisma/client.js";

import type { StorageProvider } from "../../integrations/storage/storage-provider.js";

import { AppError } from "../../shared/errors/app-error.js";

import {
  buatProdukSchema,
  daftarProdukAdminSchema,
  idProdukSchema,
  ubahProdukSchema,
} from "./produk.schema.js";

import type {
  DataBuatProduk,
  DataUbahProduk,
  FilterProdukAdmin,
  ProdukRepository,
} from "./produk.repository.js";

// ==========================================================
// KONSTANTA PRODUK
// ==========================================================

const BATAS_NAMA = 191;
const BATAS_SLUG = 191;

// Tipe MIME gambar yang diperbolehkan.
const MIME_GAMBAR_DIDUKUNG: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

// Tipe produk yang sudah tersimpan.
type ProdukTersimpan = NonNullable<
  Awaited<ReturnType<ProdukRepository["findById"]>>
>;

type UbahProdukInput = ReturnType<typeof ubahProdukSchema.parse>;

// Tipe bagian multipart yang disediakan Fastify.
type BagianMultipart = ReturnType<
  FastifyRequest["parts"]
> extends AsyncIterable<infer T>
  ? T
  : never;

// Tipe bagian file multipart.
type BagianFileMultipart = Extract<
  BagianMultipart,
  { type: "file" }
>;

// Data file gambar yang sudah dibaca dari multipart.
interface BerkasGambarProduk {
  buffer: Buffer;
  originalName: string;
  mimetype: string;
}

// ==========================================================
// VALIDASI DAN PEMROSESAN MULTIPART
// ==========================================================

// Mengambil kode error dari objek error.
function ambilKodeKesalahan(error: unknown): string | undefined {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error)
  ) {
    return undefined;
  }

  return typeof error.code === "string" ? error.code : undefined;
}

// Mengubah error multipart menjadi error aplikasi.
function tanganiKesalahanMultipart(error_: unknown): never {
  if (error_ instanceof AppError) {
    throw error_;
  }

  const kodeKesalahan = ambilKodeKesalahan(error_);

  switch (kodeKesalahan) {
    case "FST_FILES_LIMIT":
    case "FST_FIELDS_LIMIT":
    case "FST_PARTS_LIMIT":
      throw new AppError(
        "Jumlah bagian multipart yang dikirim melebihi batas.",
        400,
        "MULTIPART_LIMIT_EXCEEDED",
      );

    case "FST_REQ_FILE_TOO_LARGE":
      throw new AppError(
        "Ukuran gambar melebihi batas maksimum.",
        413,
        "PRODUCT_IMAGE_TOO_LARGE",
      );

    default:
      throw error_;
  }
}

// Memastikan bagian multipart merupakan file dengan nama field yang benar.
function validasiBagianFile(
  part: BagianMultipart,
): asserts part is BagianFileMultipart {
  if (part.type !== "file") {
    throw new AppError(
      "Endpoint upload hanya menerima satu file gambar.",
      400,
      "UNEXPECTED_MULTIPART_FIELD",
    );
  }

  if (part.fieldname !== "file") {
    throw new AppError(
      "Nama field file harus menggunakan nama file.",
      400,
      "PRODUCT_IMAGE_FIELD_INVALID",
    );
  }
}

// Memastikan MIME type gambar diperbolehkan.
function validasiMimeGambar(mimetype: string): void {
  if (!MIME_GAMBAR_DIDUKUNG.has(mimetype)) {
    throw new AppError(
      "Format gambar tidak didukung. Gunakan JPEG, PNG, WebP, atau AVIF.",
      415,
      "PRODUCT_IMAGE_TYPE_UNSUPPORTED",
    );
  }
}

// Membaca buffer gambar dan menangani batas ukuran.
async function bacaBufferGambar(
  part: BagianFileMultipart,
): Promise<Buffer> {
  let buffer: Buffer;

  try {
    buffer = await part.toBuffer();
  } catch (error_: unknown) {
    tanganiKesalahanMultipart(error_);
  }

  if (part.file.truncated) {
    throw new AppError(
      "File gambar terpotong karena melebihi batas ukuran.",
      413,
      "PRODUCT_IMAGE_TOO_LARGE",
    );
  }

  if (buffer.length === 0) {
    throw new AppError(
      "File gambar tidak boleh kosong.",
      400,
      "PRODUCT_IMAGE_EMPTY",
    );
  }

  return buffer;
}

// Memproses satu bagian multipart menjadi data gambar.
async function prosesBagianMultipart(
  part: BagianMultipart,
): Promise<BerkasGambarProduk> {
  validasiBagianFile(part);

  const mimetype = part.mimetype.trim().toLowerCase();

  validasiMimeGambar(mimetype);

  const buffer = await bacaBufferGambar(part);

  return {
    buffer,
    originalName: part.filename || "gambar-produk",
    mimetype,
  };
}

// Memastikan request menggunakan multipart/form-data.
function validasiContentTypeMultipart(request: FastifyRequest): void {
  if (!request.isMultipart()) {
    throw new AppError(
      "Request harus menggunakan multipart/form-data.",
      415,
      "MULTIPART_CONTENT_TYPE_REQUIRED",
    );
  }
}

// Membaca satu file gambar dari multipart/form-data.
async function bacaBerkasGambar(
  request: FastifyRequest,
): Promise<BerkasGambarProduk> {
  validasiContentTypeMultipart(request);

  let berkasGambar: BerkasGambarProduk | null = null;

  try {
    for await (const part of request.parts()) {
      if (berkasGambar !== null) {
        throw new AppError(
          "Hanya satu gambar yang boleh diunggah dalam satu request.",
          400,
          "PRODUCT_IMAGE_LIMIT_EXCEEDED",
        );
      }

      berkasGambar = await prosesBagianMultipart(part);
    }
  } catch (error_: unknown) {
    tanganiKesalahanMultipart(error_);
  }

  if (berkasGambar === null) {
    throw new AppError(
      "File gambar wajib diunggah.",
      400,
      "PRODUCT_IMAGE_REQUIRED",
    );
  }

  return berkasGambar;
}

// ==========================================================
// PEMBUATAN SLUG
// ==========================================================

// Membuat slug berdasarkan nama produk.
function buatSlug(nilai: string): string {
  const teks = nilai.normalize("NFKD").toLowerCase().trim();

  const hasil: string[] = [];
  let pemisahMenunggu = false;

  for (const karakter of teks) {
    const kode = karakter.codePointAt(0);

    if (kode === undefined) {
      continue;
    }

    // Menghapus tanda diakritik hasil normalisasi Unicode.
    if (kode >= 0x0300 && kode <= 0x036f) {
      continue;
    }

    const karakterValid =
      (kode >= 0x61 && kode <= 0x7a) ||
      (kode >= 0x30 && kode <= 0x39);

    if (!karakterValid) {
      if (hasil.length > 0) {
        pemisahMenunggu = true;
      }

      continue;
    }

    if (pemisahMenunggu) {
      hasil.push("-");
      pemisahMenunggu = false;
    }

    hasil.push(karakter);
  }

  return hasil.join("");
}

// ==========================================================
// SERIALISASI PRODUK
// ==========================================================

// Menyiapkan harga agar konsisten dengan respons API publik.
function serialisasiHarga<T extends { price: Prisma.Decimal }>(
  produk: T,
) {
  return {
    ...produk,
    price: produk.price.toString(),
  };
}

// ==========================================================
// VALIDASI SLUG
// ==========================================================

// Memvalidasi slug hasil pembentukan.
function validasiSlug(nilai: string): string {
  const slug = buatSlug(nilai);

  if (!slug || slug.length > BATAS_SLUG) {
    throw new AppError(
      "Slug produk tidak valid.",
      400,
      "PRODUCT_SLUG_INVALID",
    );
  }

  return slug;
}

// ==========================================================
// PENGAMBILAN PRODUK
// ==========================================================

// Mengambil produk yang akan diperbarui.
async function ambilProdukUntukDiubah(
  repository: ProdukRepository,
  productId: string,
): Promise<ProdukTersimpan> {
  const existing = await repository.findById(productId);

  if (!existing) {
    throw new AppError(
      "Produk tidak ditemukan.",
      404,
      "PRODUCT_NOT_FOUND",
    );
  }

  return existing;
}

// ==========================================================
// VALIDASI KATEGORI
// ==========================================================

// Memastikan kategori yang dipilih masih tersedia.
async function validasiKategoriProduk(
  repository: ProdukRepository,
  categoryId: string | undefined,
): Promise<void> {
  if (categoryId === undefined) {
    return;
  }

  const categoryExists = await repository.categoryExists(categoryId);

  if (!categoryExists) {
    throw new AppError(
      "Kategori produk tidak ditemukan atau tidak aktif.",
      404,
      "CATEGORY_NOT_FOUND",
    );
  }
}

// ==========================================================
// PENENTUAN DATA PRODUK
// ==========================================================

// Menentukan nama akhir produk.
function tentukanNamaProduk(
  body: UbahProdukInput,
  existing: ProdukTersimpan,
): string {
  if (body.name === undefined) {
    return existing.name;
  }

  return body.name.trim();
}

// Menentukan slug akhir produk.
function tentukanSlugProduk(
  body: UbahProdukInput,
  existing: ProdukTersimpan,
  name: string,
): string {
  if (body.slug === undefined && body.name === undefined) {
    return existing.slug;
  }

  return validasiSlug(body.slug?.trim() || name);
}

// ==========================================================
// VALIDASI KONFLIK PRODUK
// ==========================================================

// Memeriksa konflik slug dan SKU.
async function validasiKonflikProduk(
  repository: ProdukRepository,
  body: UbahProdukInput,
  productId: string,
  slug: string,
): Promise<void> {
  const perluPeriksaSlug =
    body.slug !== undefined || body.name !== undefined;

  const [slugExists, skuExists] = await Promise.all([
    perluPeriksaSlug
      ? repository.findBySlug(slug, productId)
      : Promise.resolve(null),

    body.sku === undefined
      ? Promise.resolve(null)
      : repository.findBySku(body.sku, productId),
  ]);

  if (slugExists) {
    throw new AppError(
      "Slug produk sudah digunakan produk lain.",
      409,
      "PRODUCT_SLUG_CONFLICT",
    );
  }

  if (skuExists) {
    throw new AppError(
      "SKU produk sudah digunakan produk lain.",
      409,
      "PRODUCT_SKU_CONFLICT",
    );
  }
}

// ==========================================================
// PEMBENTUKAN DATA PERUBAHAN
// ==========================================================

// Menyiapkan hanya properti produk yang benar-benar diperbarui.
function buatDataPerubahanProduk(
  body: UbahProdukInput,
  name: string,
  slug: string,
): DataUbahProduk {
  const data: DataUbahProduk = {};

  if (body.categoryId !== undefined) {
    data.categoryId = body.categoryId;
  }

  if (body.name !== undefined) {
    data.name = name;
  }

  if (body.slug !== undefined || body.name !== undefined) {
    data.slug = slug;
  }

  if (body.sku !== undefined) {
    data.sku = body.sku;
  }

  if (body.brand !== undefined) {
    data.brand = body.brand?.trim() || null;
  }

  if (body.description !== undefined) {
    data.description = body.description?.trim() || null;
  }

  if (body.price !== undefined) {
    data.price = body.price;
  }

  if (body.stock !== undefined) {
    data.stock = body.stock;
  }

  if (body.imageUrl !== undefined) {
    data.imageUrl = body.imageUrl || null;
  }

  if (body.gallery !== undefined) {
    data.gallery = body.gallery as Prisma.InputJsonValue;
  }

  if (body.specifications !== undefined) {
    data.specifications = body.specifications as Prisma.InputJsonValue;
  }

  if (body.isFeatured !== undefined) {
    data.isFeatured = body.isFeatured;
  }

  if (body.isActive !== undefined) {
    data.isActive = body.isActive;
  }

  return data;
}

// ==========================================================
// PENYIMPANAN GAMBAR PRODUK
// ==========================================================

// Memastikan storage tersedia.
function pastikanStorageTersedia(
  storage: StorageProvider | undefined,
): asserts storage is StorageProvider {
  if (!storage) {
    throw new AppError(
      "Layanan penyimpanan file tidak tersedia.",
      503,
      "STORAGE_UNAVAILABLE",
    );
  }
}

// Memeriksa keberadaan produk sebelum upload.
async function pastikanProdukTersedia(
  repository: ProdukRepository,
  productId: string,
): Promise<void> {
  const existing = await repository.findById(productId);

  if (!existing) {
    throw new AppError(
      "Produk tidak ditemukan.",
      404,
      "PRODUCT_NOT_FOUND",
    );
  }
}

// Menghapus file baru apabila pembaruan database gagal.
async function bersihkanFileGambar(
  storage: StorageProvider,
  storageKey: string,
  productId: string,
  request: FastifyRequest,
): Promise<void> {
  try {
    await storage.delete(storageKey);
  } catch (error_: unknown) {
    request.log.error(
      {
        err: error_,
        storageKey,
        productId,
      },
      "Pembersihan gambar produk setelah kegagalan database tidak berhasil.",
    );
  }
}

// Memperbarui URL gambar utama produk.
async function simpanUrlGambarProduk(
  repository: ProdukRepository,
  storage: StorageProvider,
  productId: string,
  fileTersimpan: Awaited<ReturnType<StorageProvider["upload"]>>,
  request: FastifyRequest,
): Promise<ProdukTersimpan> {
  try {
    return await repository.update(productId, {
      imageUrl: fileTersimpan.publicUrl,
    });
  } catch (error_: unknown) {
    await bersihkanFileGambar(
      storage,
      fileTersimpan.key,
      productId,
      request,
    );

    throw error_;
  }
}

// ==========================================================
// FACTORY CONTROLLER PRODUK
// ==========================================================

export function createProdukController(
  repository: ProdukRepository,
  storage?: StorageProvider,
) {
  return {
    // ======================================================
    // 1. DAFTAR PRODUK ADMIN
    // ======================================================

    listAdmin: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const query = daftarProdukAdminSchema.parse(request.query);

      // Menormalisasi filter pencarian.
      const search = query.search || undefined;

      // Hanya memasukkan filter yang memiliki nilai.
      const filter: FilterProdukAdmin = {
        ...(search === undefined ? {} : { search }),

        ...(query.categoryId === undefined
          ? {}
          : { categoryId: query.categoryId }),

        ...(query.isActive === undefined
          ? {}
          : { isActive: query.isActive }),

        ...(query.isFeatured === undefined
          ? {}
          : { isFeatured: query.isFeatured }),

        skip: (query.page - 1) * query.limit,
        take: query.limit,
      };

      const hasil = await repository.findManyAdmin(filter);

      const products = hasil.items.map(
        ({ category, price, ...product }) => ({
          ...product,
          price: price.toString(),
          categoryName: category.name,
          category: {
            id: category.id,
            name: category.name,
            slug: category.slug,
          },
        }),
      );

      return reply.code(200).send({
        success: true,
        message: "Daftar produk berhasil diambil.",
        data: {
          products,
          pagination: {
            page: query.page,
            limit: query.limit,
            total: hasil.total,
            totalPages: Math.ceil(hasil.total / query.limit),
          },
        },
        requestId: request.id,
      });
    },

    // ======================================================
    // 2. DETAIL PRODUK ADMIN
    // ======================================================

    getAdminById: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = idProdukSchema.parse(request.params);

      const product = await repository.findById(params.id);

      if (!product) {
        throw new AppError(
          "Produk tidak ditemukan.",
          404,
          "PRODUCT_NOT_FOUND",
        );
      }

      return reply.code(200).send({
        success: true,
        message: "Detail produk berhasil diambil.",
        data: serialisasiHarga(product),
        requestId: request.id,
      });
    },

    // ======================================================
    // 3. MEMBUAT PRODUK
    // ======================================================

    create: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const body = buatProdukSchema.parse(request.body);

      const name = body.name.trim();

      if (name.length === 0 || name.length > BATAS_NAMA) {
        throw new AppError(
          "Nama produk tidak valid.",
          400,
          "PRODUCT_NAME_INVALID",
        );
      }

      const categoryExists = await repository.categoryExists(body.categoryId);

      if (!categoryExists) {
        throw new AppError(
          "Kategori produk tidak ditemukan atau tidak aktif.",
          404,
          "CATEGORY_NOT_FOUND",
        );
      }

      const slug = validasiSlug(body.slug?.trim() || name);

      const [slugExists, skuExists] = await Promise.all([
        repository.findBySlug(slug),
        repository.findBySku(body.sku),
      ]);

      if (slugExists) {
        throw new AppError(
          "Slug produk sudah digunakan.",
          409,
          "PRODUCT_SLUG_CONFLICT",
        );
      }

      if (skuExists) {
        throw new AppError(
          "SKU produk sudah digunakan.",
          409,
          "PRODUCT_SKU_CONFLICT",
        );
      }

      const data: DataBuatProduk = {
        categoryId: body.categoryId,
        name,
        slug,
        sku: body.sku,
        brand: body.brand?.trim() || null,
        description: body.description?.trim() || null,
        price: body.price,
        stock: body.stock,
        imageUrl: body.imageUrl || null,
        gallery: body.gallery as Prisma.InputJsonValue,
        specifications: body.specifications as Prisma.InputJsonValue,
        isFeatured: body.isFeatured,
        isActive: body.isActive,
      };

      const product = await repository.create(data);

      return reply.code(201).send({
        success: true,
        message: "Produk berhasil dibuat.",
        data: serialisasiHarga(product),
        requestId: request.id,
      });
    },

    // ======================================================
    // 4. MEMPERBARUI PRODUK
    // ======================================================

    update: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = idProdukSchema.parse(request.params);

      const body = ubahProdukSchema.parse(request.body);

      const existing = await ambilProdukUntukDiubah(
        repository,
        params.id,
      );

      await validasiKategoriProduk(
        repository,
        body.categoryId,
      );

      const name = tentukanNamaProduk(
        body,
        existing,
      );

      const slug = tentukanSlugProduk(
        body,
        existing,
        name,
      );

      await validasiKonflikProduk(
        repository,
        body,
        params.id,
        slug,
      );

      const data = buatDataPerubahanProduk(
        body,
        name,
        slug,
      );

      const product = await repository.update(
        params.id,
        data,
      );

      return reply.code(200).send({
        success: true,
        message: "Produk berhasil diperbarui.",
        data: serialisasiHarga(product),
        requestId: request.id,
      });
    },

    // ======================================================
    // 5. MENGUNGGAH GAMBAR PRODUK
    // ======================================================

    unggahGambar: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = idProdukSchema.parse(request.params);

      // Memastikan layanan storage tersedia.
      pastikanStorageTersedia(storage);

      // Memastikan produk yang akan diperbarui tersedia.
      await pastikanProdukTersedia(
        repository,
        params.id,
      );

      // Membaca dan memvalidasi file multipart.
      const berkas = await bacaBerkasGambar(request);

      // Menyimpan file melalui storage provider.
      // Provider juga memverifikasi signature isi file.
      const fileTersimpan = await storage.upload({
        buffer: berkas.buffer,
        originalName: berkas.originalName,
        mimetype: berkas.mimetype,
      });

      // Menyimpan URL gambar ke produk.
      // File baru dibersihkan jika pembaruan database gagal.
      const product = await simpanUrlGambarProduk(
        repository,
        storage,
        params.id,
        fileTersimpan,
        request,
      );

      request.log.info(
        {
          productId: product.id,
          imageSize: fileTersimpan.size,
          imageMimeType: fileTersimpan.mimeType,
        },
        "Gambar produk berhasil diunggah.",
      );

      return reply.code(200).send({
        success: true,
        message: "Gambar produk berhasil diunggah.",
        data: {
          product: serialisasiHarga(product),
          image: {
            originalName: fileTersimpan.originalName,
            mimeType: fileTersimpan.mimeType,
            size: fileTersimpan.size,
            url: fileTersimpan.publicUrl,
          },
        },
        requestId: request.id,
      });
    },

    // ======================================================
    // 6. MENONAKTIFKAN PRODUK
    // ======================================================

    delete: async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<FastifyReply> => {
      const params = idProdukSchema.parse(request.params);

      const existing = await repository.findById(params.id);

      if (!existing) {
        throw new AppError(
          "Produk tidak ditemukan.",
          404,
          "PRODUCT_NOT_FOUND",
        );
      }

      if (!existing.isActive) {
        throw new AppError(
          "Produk sudah tidak aktif.",
          409,
          "PRODUCT_ALREADY_INACTIVE",
        );
      }

      const product = await repository.softDelete(params.id);

      return reply.code(200).send({
        success: true,
        message: "Produk berhasil dinonaktifkan.",
        data: product,
        requestId: request.id,
      });
    },
  };
}

export default createProdukController;
