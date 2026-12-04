
import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { ProdukRepository } from "./produk.repository.js";
import { createProdukController } from "./produk.controller.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

// Metadata tambahan untuk dokumentasi Swagger.
type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  consumes?: string[];
};

// ==========================================================
// SCHEMA DAFTAR PRODUK
// ==========================================================

// Schema daftar produk administrator.
const schemaDaftarProduk: SchemaDokumentasi = {
  tags: ["Admin - Produk"],
  summary: "Mengambil daftar produk administrator",

  querystring: {
    type: "object",
    additionalProperties: false,

    properties: {
      page: {
        type: "integer",
        minimum: 1,
        maximum: 1_000_000,
        default: 1,
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 100,
        default: 10,
      },

      search: {
        type: "string",
        maxLength: 100,
      },

      categoryId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      isActive: {
        type: "boolean",
      },

      isFeatured: {
        type: "boolean",
      },
    },
  },
};

// ==========================================================
// SCHEMA PEMBUATAN PRODUK
// ==========================================================

// Schema pembuatan produk.
const schemaBuatProduk: SchemaDokumentasi = {
  tags: ["Admin - Produk"],
  summary: "Membuat produk baru",

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "categoryId",
      "name",
      "sku",
      "price",
    ],

    properties: {
      categoryId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      name: {
        type: "string",
        minLength: 2,
        maxLength: 191,
      },

      slug: {
        type: "string",
        maxLength: 191,
      },

      sku: {
        type: "string",
        minLength: 2,
        maxLength: 100,
      },

      brand: {
        type: ["string", "null"],
        maxLength: 100,
      },

      description: {
        type: ["string", "null"],
        maxLength: 10_000,
      },

      price: {
        type: "number",
        exclusiveMinimum: 0,
        maximum: 9_999_999_999_999.99,
      },

      stock: {
        type: "integer",
        minimum: 0,
        maximum: 2_147_483_647,
        default: 0,
      },

      imageUrl: {
        type: ["string", "null"],
        maxLength: 500,
      },

      gallery: {
        type: "array",
        maxItems: 10,

        items: {
          type: "string",
          minLength: 1,
          maxLength: 500,
        },
      },

      specifications: {
        type: "object",
        additionalProperties: true,
      },

      isFeatured: {
        type: "boolean",
        default: false,
      },

      isActive: {
        type: "boolean",
        default: true,
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER PRODUK
// ==========================================================

// Schema parameter ID produk.
const schemaParameterProduk: SchemaDokumentasi = {
  tags: ["Admin - Produk"],
  summary: "Mengambil detail produk administrator",

  params: {
    type: "object",
    additionalProperties: false,

    required: ["id"],

    properties: {
      id: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },
};

// ==========================================================
// SCHEMA PEMBARUAN PRODUK
// ==========================================================

// Schema pembaruan produk.
const schemaUbahProduk: SchemaDokumentasi = {
  tags: ["Admin - Produk"],
  summary: "Memperbarui produk",

  params: {
    type: "object",
    additionalProperties: false,

    required: ["id"],

    properties: {
      id: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },

  body: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,

    properties: {
      categoryId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      name: {
        type: "string",
        minLength: 2,
        maxLength: 191,
      },

      slug: {
        type: "string",
        maxLength: 191,
      },

      sku: {
        type: "string",
        minLength: 2,
        maxLength: 100,
      },

      brand: {
        type: ["string", "null"],
        maxLength: 100,
      },

      description: {
        type: ["string", "null"],
        maxLength: 10_000,
      },

      price: {
        type: "number",
        exclusiveMinimum: 0,
        maximum: 9_999_999_999_999.99,
      },

      stock: {
        type: "integer",
        minimum: 0,
        maximum: 2_147_483_647,
      },

      imageUrl: {
        type: ["string", "null"],
        maxLength: 500,
      },

      gallery: {
        type: "array",
        maxItems: 10,

        items: {
          type: "string",
          minLength: 1,
          maxLength: 500,
        },
      },

      specifications: {
        type: "object",
        additionalProperties: true,
      },

      isFeatured: {
        type: "boolean",
      },

      isActive: {
        type: "boolean",
      },
    },
  },
};

// ==========================================================
// SCHEMA PENONAKTIFAN PRODUK
// ==========================================================

// Schema penonaktifan produk.
const schemaHapusProduk: SchemaDokumentasi = {
  tags: ["Admin - Produk"],
  summary: "Menonaktifkan produk",

  params: {
    type: "object",
    additionalProperties: false,

    required: ["id"],

    properties: {
      id: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },
};

// ==========================================================
// SCHEMA UPLOAD GAMBAR PRODUK
// ==========================================================

// Schema dokumentasi upload gambar produk.
const schemaUnggahGambarProduk: SchemaDokumentasi = {
  tags: ["Admin - Produk"],
  summary: "Mengunggah atau mengganti gambar utama produk",

  consumes: ["multipart/form-data"],

  params: {
    type: "object",
    additionalProperties: false,

    required: ["id"],

    properties: {
      id: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },
    },
  },

  body: {
    type: "object",
    additionalProperties: false,

    required: ["file"],

    properties: {
      file: {
        type: "string",
        format: "binary",
        description: "File gambar JPEG, PNG, WebP, atau AVIF.",
      },
    },
  },
};

// ==========================================================
// FACTORY ROUTE PRODUK ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh route produk administrator.
export const produkAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    // Menginisialisasi repository produk.
    const repository = new ProdukRepository(fastify.prisma);

    // Menginisialisasi controller beserta layanan storage.
    const controller = createProdukController(
      repository,
      fastify.storage,
    );

    // Memastikan pengguna sudah login dan memiliki role ADMIN.
    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 2. DAFTAR PRODUK ADMIN
    // ======================================================

    // GET /admin/products
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarProduk,
      },
      controller.listAdmin,
    );

    // ======================================================
    // 3. MEMBUAT PRODUK
    // ======================================================

    // POST /admin/products
    fastify.post(
      "/",
      {
        preHandler,
        schema: schemaBuatProduk,
      },
      controller.create,
    );

    // ======================================================
    // 4. DETAIL PRODUK ADMIN
    // ======================================================

    // GET /admin/products/:id
    fastify.get<{ Params: { id: string } }>(
      "/:id",
      {
        preHandler,
        schema: schemaParameterProduk,
      },
      controller.getAdminById,
    );

    // ======================================================
    // 5. MEMPERBARUI PRODUK
    // ======================================================

    // PATCH /admin/products/:id
    fastify.patch<{ Params: { id: string } }>(
      "/:id",
      {
        preHandler,
        schema: schemaUbahProduk,
      },
      controller.update,
    );

    // ======================================================
    // 6. MENGUNGGAH GAMBAR PRODUK
    // ======================================================

    // POST /admin/products/:id/image
    fastify.post<{ Params: { id: string } }>(
      "/:id/image",
      {
        preHandler,

        // Mempertahankan schema untuk dokumentasi OpenAPI.
        schema: schemaUnggahGambarProduk,

        // Multipart dibaca sebagai stream, bukan JSON object.
        // Validasi file dilakukan oleh controller melalui request.parts().
        // Parameter ID tetap divalidasi ulang oleh idProdukSchema.
        attachValidation: true,
      },
      controller.unggahGambar,
    );

    // ======================================================
    // 7. MENONAKTIFKAN PRODUK
    // ======================================================

    // DELETE /admin/products/:id
    fastify.delete<{ Params: { id: string } }>(
      "/:id",
      {
        preHandler,
        schema: schemaHapusProduk,
      },
      controller.delete,
    );

    // ======================================================
    // 8. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route produk administrator berhasil didaftarkan.",
    );
  };
