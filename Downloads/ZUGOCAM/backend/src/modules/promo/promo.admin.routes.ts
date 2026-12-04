import type {
  FastifyPluginCallback,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { authorize } from "../../shared/hooks/authorize.js";

import { PromoRepository } from "./promo.repository.js";
import { PromoService } from "./promo.service.js";
import { PromoController } from "./promo.controller.js";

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

const TAG_PROMO_ADMIN = ["Admin - Promo"];

// ==========================================================
// SCHEMA PARAMETER PROMO
// ==========================================================

// Schema parameter ID promo yang digunakan bersama.
const schemaParamsPromo = {
  type: "object",
  additionalProperties: false,

  required: ["promoId"],

  properties: {
    promoId: {
      type: "string",
      minLength: 1,
      description: "ID unik promo.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DAFTAR PROMO ADMIN
// ==========================================================

// GET /admin/promos
const schemaDaftarPromoAdmin: SchemaDokumentasi = {
  tags: TAG_PROMO_ADMIN,
  summary: "Mengambil daftar promo administrator",
  description:
    "Mengambil daftar promo untuk keperluan pengelolaan administrator.",
};

// ==========================================================
// SCHEMA DETAIL PROMO ADMIN
// ==========================================================

// GET /admin/promos/:promoId
const schemaDetailPromoAdmin: SchemaDokumentasi = {
  tags: TAG_PROMO_ADMIN,
  summary: "Mengambil detail promo administrator",
  description:
    "Mengambil informasi detail promo berdasarkan ID promo.",
  params: schemaParamsPromo,
};

// ==========================================================
// SCHEMA PEMBUATAN PROMO
// ==========================================================

// POST /admin/promos
const schemaBuatPromo: SchemaDokumentasi = {
  tags: TAG_PROMO_ADMIN,
  summary: "Membuat promo baru",
  description:
    "Membuat promo baru melalui fitur pengelolaan promo administrator.",
};

// ==========================================================
// SCHEMA PEMBARUAN PROMO
// ==========================================================

// PATCH /admin/promos/:promoId
const schemaUbahPromo: SchemaDokumentasi = {
  tags: TAG_PROMO_ADMIN,
  summary: "Memperbarui promo",
  description:
    "Memperbarui informasi promo berdasarkan ID promo.",
  params: schemaParamsPromo,
};

// ==========================================================
// SCHEMA PENONAKTIFAN PROMO
// ==========================================================

// DELETE /admin/promos/:promoId
const schemaNonaktifkanPromo: SchemaDokumentasi = {
  tags: TAG_PROMO_ADMIN,
  summary: "Menonaktifkan promo",
  description:
    "Menonaktifkan promo berdasarkan ID promo melalui mekanisme pengelolaan promo administrator.",
  params: schemaParamsPromo,
};

// ==========================================================
// AUTENTIKASI ADMINISTRATOR
// ==========================================================

// Memastikan pengguna memiliki sesi Cookie JWT yang valid.
const verifikasiSesiAdmin: preHandlerHookHandler = (
  request,
  _reply,
  done,
): void => {
  // Memverifikasi JWT melalui cookie secara asinkron.
  void request
    .jwtVerify({
      onlyCookie: true,
    })
    .then(() => {
      done();
    })
    .catch(() => {
      done(
        new AppError(
          "Silakan login sebagai administrator.",
          401,
          "AUTHENTICATION_REQUIRED",
        ),
      );
    });
};

// ==========================================================
// ROUTE PROMO ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh route promo administrator.
const promoAdminRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository promo.
  const repository = new PromoRepository(fastify.prisma);

  // Menginisialisasi service promo.
  const service = new PromoService(repository);

  // Menginisialisasi controller promo.
  const controller = new PromoController(service);

  // ========================================================
  // 2. MIDDLEWARE AUTENTIKASI DAN OTORISASI
  // ========================================================

  // Memastikan pengguna sudah login dan memiliki role ADMIN.
  const preHandler: preHandlerHookHandler[] = [
    verifikasiSesiAdmin,
    authorize("ADMIN"),
  ];

  // ========================================================
  // 3. DAFTAR PROMO ADMINISTRATOR
  // ========================================================

  // GET /admin/promos
  fastify.get(
    "/",
    {
      preHandler,
      schema: schemaDaftarPromoAdmin,
    },
    controller.daftarAdmin.bind(controller),
  );

  // ========================================================
  // 4. DETAIL PROMO ADMINISTRATOR
  // ========================================================

  // GET /admin/promos/:promoId
  fastify.get<{ Params: { promoId: string } }>(
    "/:promoId",
    {
      preHandler,
      schema: schemaDetailPromoAdmin,
    },
    controller.detailAdmin.bind(controller),
  );

  // ========================================================
  // 5. MEMBUAT PROMO
  // ========================================================

  // POST /admin/promos
  fastify.post(
    "/",
    {
      preHandler,
      schema: schemaBuatPromo,
    },
    controller.buat.bind(controller),
  );

  // ========================================================
  // 6. MEMPERBARUI PROMO
  // ========================================================

  // PATCH /admin/promos/:promoId
  fastify.patch<{ Params: { promoId: string } }>(
    "/:promoId",
    {
      preHandler,
      schema: schemaUbahPromo,
    },
    controller.ubah.bind(controller),
  );

  // ========================================================
  // 7. MENONAKTIFKAN PROMO
  // ========================================================

  // DELETE /admin/promos/:promoId
  fastify.delete<{ Params: { promoId: string } }>(
    "/:promoId",
    {
      preHandler,
      schema: schemaNonaktifkanPromo,
    },
    controller.nonaktifkan.bind(controller),
  );

  // ========================================================
  // 8. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route promo administrator berhasil didaftarkan.",
  );

  done();
};

export default promoAdminRoutes;
