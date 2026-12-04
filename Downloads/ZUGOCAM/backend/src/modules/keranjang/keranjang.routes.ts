import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { KeranjangController } from "./keranjang.controller.js";

import { KeranjangRepository } from "./keranjang.repository.js";

import { KeranjangService } from "./keranjang.service.js";

// ==========================================================
// TIPE DOKUMENTASI SWAGGER
// ==========================================================

type SchemaDokumentasi = FastifySchema & {
  tags?: string[];
  summary?: string;
  description?: string;
};

// ==========================================================
// KONSTANTA DOKUMENTASI
// ==========================================================

const TAG_KERANJANG: string[] = ["Keranjang"];

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

const BATAS_KUANTITAS_MINIMUM = 1;
const BATAS_KUANTITAS_MAKSIMUM = 99;
const PANJANG_MAKSIMUM_ID_PRODUK = 30;

// ==========================================================
// SCHEMA PARAMETER PRODUK
// ==========================================================

const schemaParamsProduk = {
  type: "object",
  additionalProperties: false,

  required: ["productId"],

  properties: {
    productId: {
      type: "string",
      minLength: 1,
      maxLength: PANJANG_MAKSIMUM_ID_PRODUK,
    },
  },
} as const;

// ==========================================================
// SCHEMA MENGAMBIL KERANJANG
// ==========================================================

const schemaAmbilKeranjang: SchemaDokumentasi = {
  tags: TAG_KERANJANG,

  summary: "Mengambil keranjang pengguna",

  description:
    "Mengambil seluruh item keranjang milik pengguna yang sedang login beserta harga terbaru, informasi stok, dan ringkasan subtotal.",
};

// ==========================================================
// SCHEMA PENAMBAHAN ITEM
// ==========================================================

const schemaTambahItem: SchemaDokumentasi = {
  tags: TAG_KERANJANG,

  summary: "Menambahkan produk ke keranjang",

  description:
    "Menambahkan produk ke keranjang pengguna. Jika produk sudah ada, kuantitas akan ditambahkan ke jumlah sebelumnya.",

  body: {
    type: "object",
    additionalProperties: false,

    required: ["productId"],

    properties: {
      productId: {
        type: "string",
        minLength: 1,
        maxLength: PANJANG_MAKSIMUM_ID_PRODUK,
      },

      quantity: {
        type: "integer",
        minimum: BATAS_KUANTITAS_MINIMUM,
        maximum: BATAS_KUANTITAS_MAKSIMUM,
        default: BATAS_KUANTITAS_MINIMUM,
      },
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER ITEM
// ==========================================================

const schemaParamsItem: SchemaDokumentasi = {
  tags: TAG_KERANJANG,

  summary: "Parameter produk keranjang",

  description:
    "Parameter ID produk yang digunakan untuk mengidentifikasi item di dalam keranjang pengguna.",

  params: schemaParamsProduk,
};

// ==========================================================
// SCHEMA PERUBAHAN KUANTITAS
// ==========================================================

const schemaUbahKuantitas: SchemaDokumentasi = {
  tags: TAG_KERANJANG,

  summary: "Mengubah kuantitas produk di keranjang",

  description:
    "Mengatur kuantitas baru produk di dalam keranjang pengguna sesuai ketersediaan stok.",

  params: schemaParamsProduk,

  body: {
    type: "object",
    additionalProperties: false,

    required: ["quantity"],

    properties: {
      quantity: {
        type: "integer",
        minimum: BATAS_KUANTITAS_MINIMUM,
        maximum: BATAS_KUANTITAS_MAKSIMUM,
      },
    },
  },
};

// ==========================================================
// SCHEMA PENGHAPUSAN ITEM
// ==========================================================

const schemaHapusItem: SchemaDokumentasi = {
  tags: TAG_KERANJANG,

  summary: "Menghapus produk dari keranjang",

  description:
    "Menghapus produk berdasarkan ID produk dari keranjang pengguna yang sedang login.",

  params: schemaParamsItem.params,
};

// ==========================================================
// SCHEMA PENGOSONGAN KERANJANG
// ==========================================================

const schemaKosongkanKeranjang: SchemaDokumentasi = {
  tags: TAG_KERANJANG,

  summary: "Mengosongkan keranjang pengguna",

  description:
    "Menghapus seluruh item dari keranjang pengguna yang sedang login tanpa menghapus data keranjang utamanya.",
};

// ==========================================================
// ROUTE KERANJANG PENGGUNA
// ==========================================================

const keranjangRoutes: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI REPOSITORY
    // ======================================================

    const repository = new KeranjangRepository(
      fastify.prisma,
    );

    // ======================================================
    // 2. INISIALISASI SERVICE
    // ======================================================

    const service = new KeranjangService(
      repository,
      fastify.prisma,
    );

    // ======================================================
    // 3. INISIALISASI CONTROLLER
    // ======================================================

    const controller = new KeranjangController(
      service,
    );

    // ======================================================
    // 4. MENGAMBIL KERANJANG
    // ======================================================

    // GET /cart
    fastify.get(
      "/",
      {
        preHandler: authenticate,
        schema: schemaAmbilKeranjang,
      },
      controller.ambilKeranjang.bind(controller),
    );

    // ======================================================
    // 5. MENAMBAHKAN ITEM
    // ======================================================

    // POST /cart/items
    fastify.post(
      "/items",
      {
        preHandler: authenticate,
        schema: schemaTambahItem,
      },
      controller.tambahItem.bind(controller),
    );

    // ======================================================
    // 6. MENGUBAH KUANTITAS
    // ======================================================

    // PATCH /cart/items/:productId
    fastify.patch<{
      Params: {
        productId: string;
      };
    }>(
      "/items/:productId",
      {
        preHandler: authenticate,
        schema: schemaUbahKuantitas,
      },
      controller.ubahKuantitas.bind(controller),
    );

    // ======================================================
    // 7. MENGHAPUS SATU ITEM
    // ======================================================

    // DELETE /cart/items/:productId
    fastify.delete<{
      Params: {
        productId: string;
      };
    }>(
      "/items/:productId",
      {
        preHandler: authenticate,
        schema: schemaHapusItem,
      },
      controller.hapusItem.bind(controller),
    );

    // ======================================================
    // 8. MENGOSONGKAN KERANJANG
    // ======================================================

    // DELETE /cart
    fastify.delete(
      "/",
      {
        preHandler: authenticate,
        schema: schemaKosongkanKeranjang,
      },
      controller.kosongkanKeranjang.bind(controller),
    );

    // ======================================================
    // 9. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route keranjang pengguna berhasil didaftarkan.",
    );
  };

export default keranjangRoutes;
