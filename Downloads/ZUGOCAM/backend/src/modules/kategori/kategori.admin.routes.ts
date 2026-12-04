import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { KategoriRepository } from "./kategori.repository.js";
import { createKategoriController } from "./kategori.controller.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

// Metadata tambahan untuk dokumentasi Swagger.
type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_KATEGORI_ADMIN = ["Admin - Kategori"];

// ==========================================================
// SCHEMA DAFTAR KATEGORI
// ==========================================================

// GET /admin/categories
const schemaDaftarKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI_ADMIN,
  summary: "Mengambil daftar kategori administrator",
  description:
    "Mengambil daftar kategori untuk keperluan pengelolaan administrator, termasuk pencarian, pagination, dan filter status aktif.",

  querystring: {
    type: "object",
    additionalProperties: false,

    properties: {
      page: {
        type: "integer",
        minimum: 1,
        maximum: 1_000_000,
        default: 1,
        description: "Nomor halaman yang ingin diambil.",
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 100,
        default: 10,
        description: "Jumlah kategori dalam satu halaman.",
      },

      search: {
        type: "string",
        maxLength: 100,
        description: "Kata kunci pencarian kategori.",
      },

      isActive: {
        type: "boolean",
        description: "Filter berdasarkan status aktif kategori.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PEMBUATAN KATEGORI
// ==========================================================

// POST /admin/categories
const schemaBuatKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI_ADMIN,
  summary: "Membuat kategori baru",
  description:
    "Membuat kategori produk baru untuk digunakan dalam pengelompokan katalog produk.",

  body: {
    type: "object",
    additionalProperties: false,

    required: ["name"],

    properties: {
      name: {
        type: "string",
        minLength: 1,
        maxLength: 100,
        description: "Nama kategori.",
      },

      slug: {
        type: "string",
        minLength: 1,
        maxLength: 120,
        description: "Slug kategori. Dapat digunakan sebagai identitas URL.",
      },

      description: {
        type: ["string", "null"],
        description: "Deskripsi kategori.",
      },

      imageUrl: {
        type: ["string", "null"],
        maxLength: 500,
        description: "URL gambar kategori.",
      },

      isActive: {
        type: "boolean",
        description: "Status aktif kategori.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER KATEGORI
// ==========================================================

// Schema parameter ID kategori yang digunakan bersama.
const schemaParamsKategori = {
  type: "object",
  additionalProperties: false,

  required: ["id"],

  properties: {
    id: {
      type: "string",
      minLength: 1,
      maxLength: 30,
      description: "ID unik kategori.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DETAIL KATEGORI
// ==========================================================

// GET /admin/categories/:id
const schemaDetailKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI_ADMIN,
  summary: "Mengambil detail kategori administrator",
  description:
    "Mengambil informasi detail kategori berdasarkan ID kategori.",

  params: schemaParamsKategori,
};

// ==========================================================
// SCHEMA PEMBARUAN KATEGORI
// ==========================================================

// PATCH /admin/categories/:id
const schemaUbahKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI_ADMIN,
  summary: "Memperbarui kategori",
  description:
    "Memperbarui informasi kategori berdasarkan ID kategori. Hanya properti yang dikirimkan yang akan diperbarui.",

  params: schemaParamsKategori,

  body: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,

    properties: {
      name: {
        type: "string",
        minLength: 1,
        maxLength: 100,
        description: "Nama baru kategori.",
      },

      slug: {
        type: "string",
        minLength: 1,
        maxLength: 120,
        description: "Slug baru kategori.",
      },

      description: {
        type: ["string", "null"],
        description: "Deskripsi baru kategori.",
      },

      imageUrl: {
        type: ["string", "null"],
        maxLength: 500,
        description: "URL gambar baru kategori.",
      },

      isActive: {
        type: "boolean",
        description: "Status aktif kategori.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PENONAKTIFAN KATEGORI
// ==========================================================

// DELETE /admin/categories/:id
const schemaHapusKategori: SchemaDokumentasi = {
  tags: TAG_KATEGORI_ADMIN,
  summary: "Menonaktifkan kategori",
  description:
    "Menonaktifkan kategori berdasarkan ID kategori melalui mekanisme penghapusan sesuai implementasi controller.",

  params: schemaParamsKategori,
};

// ==========================================================
// PLUGIN ROUTE KATEGORI ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh route kategori administrator.
export const kategoriAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    // Menginisialisasi repository kategori.
    const repository = new KategoriRepository(fastify.prisma);

    // Menginisialisasi controller kategori.
    const controller = createKategoriController(repository);

    // ======================================================
    // 2. MIDDLEWARE AUTENTIKASI DAN OTORISASI
    // ======================================================

    // Memastikan pengguna sudah login dan memiliki role ADMIN.
    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 3. DAFTAR KATEGORI ADMINISTRATOR
    // ======================================================

    // GET /admin/categories
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarKategori,
      },
      controller.listAdmin,
    );

    // ======================================================
    // 4. MEMBUAT KATEGORI
    // ======================================================

    // POST /admin/categories
    fastify.post(
      "/",
      {
        preHandler,
        schema: schemaBuatKategori,
      },
      controller.create,
    );

    // ======================================================
    // 5. DETAIL KATEGORI
    // ======================================================

    // GET /admin/categories/:id
    fastify.get<{ Params: { id: string } }>(
      "/:id",
      {
        preHandler,
        schema: schemaDetailKategori,
      },
      controller.getAdminById,
    );

    // ======================================================
    // 6. MEMPERBARUI KATEGORI
    // ======================================================

    // PATCH /admin/categories/:id
    fastify.patch<{ Params: { id: string } }>(
      "/:id",
      {
        preHandler,
        schema: schemaUbahKategori,
      },
      controller.update,
    );

    // ======================================================
    // 7. MENONAKTIFKAN KATEGORI
    // ======================================================

    // DELETE /admin/categories/:id
    fastify.delete<{ Params: { id: string } }>(
      "/:id",
      {
        preHandler,
        schema: schemaHapusKategori,
      },
      controller.delete,
    );

    // ======================================================
    // 8. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route kategori administrator berhasil didaftarkan.",
    );
  };
