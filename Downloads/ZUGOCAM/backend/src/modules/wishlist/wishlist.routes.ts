
import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { WishlistController } from "./wishlist.controller.js";

import { WishlistRepository } from "./wishlist.repository.js";

import { WishlistService } from "./wishlist.service.js";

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

const TAG_WISHLIST: string[] = ["Wishlist"];

// ==========================================================
// KONSTANTA VALIDASI
// ==========================================================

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
// SCHEMA MENGAMBIL WISHLIST
// ==========================================================

const schemaAmbilWishlist: SchemaDokumentasi = {
  tags: TAG_WISHLIST,

  summary: "Mengambil wishlist pengguna",

  description:
    "Mengambil seluruh produk favorit milik pengguna yang sedang login beserta informasi produk, harga terbaru, stok, kategori, dan ringkasan wishlist.",
};

// ==========================================================
// SCHEMA PENAMBAHAN ITEM
// ==========================================================

const schemaTambahItem: SchemaDokumentasi = {
  tags: TAG_WISHLIST,

  summary: "Menambahkan produk ke wishlist",

  description:
    "Menambahkan produk ke wishlist pengguna. Apabila produk sudah tersedia, sistem tidak akan membuat item duplikat.",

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
    },
  },
};

// ==========================================================
// SCHEMA PARAMETER ITEM
// ==========================================================

const schemaParamsItem: SchemaDokumentasi = {
  tags: TAG_WISHLIST,

  summary: "Parameter produk wishlist",

  description:
    "Parameter ID produk yang digunakan untuk mengidentifikasi produk di dalam wishlist pengguna.",

  params: schemaParamsProduk,
};

// ==========================================================
// SCHEMA PENGHAPUSAN ITEM
// ==========================================================

const schemaHapusItem: SchemaDokumentasi = {
  tags: TAG_WISHLIST,

  summary: "Menghapus produk dari wishlist",

  description:
    "Menghapus produk berdasarkan ID produk dari wishlist pengguna yang sedang login.",

  params: schemaParamsItem.params,
};

// ==========================================================
// SCHEMA PENGOSONGAN WISHLIST
// ==========================================================

const schemaKosongkanWishlist: SchemaDokumentasi = {
  tags: TAG_WISHLIST,

  summary: "Mengosongkan wishlist pengguna",

  description:
    "Menghapus seluruh produk dari wishlist pengguna tanpa menghapus data wishlist utamanya.",
};

// ==========================================================
// ROUTE WISHLIST PENGGUNA
// ==========================================================

const wishlistRoutes: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI REPOSITORY
    // ======================================================

    const repository = new WishlistRepository(
      fastify.prisma,
    );

    // ======================================================
    // 2. INISIALISASI SERVICE
    // ======================================================

    const service = new WishlistService(
      repository,
      fastify.prisma,
    );

    // ======================================================
    // 3. INISIALISASI CONTROLLER
    // ======================================================

    const controller = new WishlistController(
      service,
    );

    // ======================================================
    // 4. MENGAMBIL WISHLIST
    // ======================================================

    // GET /wishlist
    fastify.get(
      "/",
      {
        preHandler: authenticate,
        schema: schemaAmbilWishlist,
      },
      controller.ambilWishlist.bind(controller),
    );

    // ======================================================
    // 5. MENAMBAHKAN PRODUK KE WISHLIST
    // ======================================================

    // POST /wishlist/items
    fastify.post(
      "/items",
      {
        preHandler: authenticate,
        schema: schemaTambahItem,
      },
      controller.tambahItem.bind(controller),
    );

    // ======================================================
    // 6. MENGHAPUS PRODUK DARI WISHLIST
    // ======================================================

    // DELETE /wishlist/items/:productId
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
    // 7. MENGOSONGKAN WISHLIST
    // ======================================================

    // DELETE /wishlist
    fastify.delete(
      "/",
      {
        preHandler: authenticate,
        schema: schemaKosongkanWishlist,
      },
      controller.kosongkanWishlist.bind(controller),
    );

    // ======================================================
    // 8. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route wishlist pengguna berhasil didaftarkan.",
    );
  };

export default wishlistRoutes;
