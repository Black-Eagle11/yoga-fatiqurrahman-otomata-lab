import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

import { authorize } from "../../shared/hooks/authorize.js";

import { KlaimGaransiRepository } from "./klaim-garansi.repository.js";

import { KlaimGaransiService } from "./klaim-garansi.service.js";

import { KlaimGaransiController } from "./klaim-garansi.controller.js";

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
// KONSTANTA MODUL ADMINISTRATOR
// ==========================================================

// Tag dokumentasi Swagger.
const TAG_KLAIM_GARANSI_ADMIN = ["Admin - Klaim Garansi"];

// Status klaim yang tersedia.
const STATUS_KLAIM_GARANSI = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WAITING_FOR_PRODUCT",
  "PRODUCT_RECEIVED",
  "IN_REPAIR",
  "COMPLETED",
  "CANCELLED",
] as const;

// Status yang dapat ditetapkan administrator.
const STATUS_KLAIM_GARANSI_ADMIN = [
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "WAITING_FOR_PRODUCT",
  "PRODUCT_RECEIVED",
  "IN_REPAIR",
  "COMPLETED",
] as const;

// Hasil penyelesaian klaim.
const HASIL_KLAIM_GARANSI = [
  "REPAIRED",
  "REPLACED",
  "NO_DEFECT_FOUND",
  "OTHER",
] as const;

// ==========================================================
// SCHEMA PARAMETER KLAIM
// ==========================================================

// Parameter ID klaim yang digunakan bersama.
const schemaParamsKlaimGaransi = {
  type: "object",
  additionalProperties: false,

  required: ["claimId"],

  properties: {
    claimId: {
      type: "string",
      minLength: 1,
      maxLength: 30,
      description: "ID unik klaim garansi.",
    },
  },
} as const;

// ==========================================================
// SCHEMA DAFTAR KLAIM ADMIN
// ==========================================================

// GET /admin/warranty-claims
const schemaDaftarKlaimGaransiAdmin: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI_ADMIN,
  summary: "Mengambil daftar klaim garansi administrator",
  description:
    "Mengambil seluruh klaim garansi pelanggan dengan dukungan pagination, pencarian, filter status, dan filter berdasarkan ID pengguna.",

  querystring: {
    type: "object",
    additionalProperties: false,

    properties: {
      page: {
        type: "integer",
        minimum: 1,
        maximum: 1_000_000,
        default: 1,
        description: "Nomor halaman daftar klaim.",
      },

      limit: {
        type: "integer",
        minimum: 1,
        maximum: 50,
        default: 10,
        description: "Jumlah klaim dalam satu halaman.",
      },

      search: {
        type: "string",
        maxLength: 100,
        description:
          "Pencarian nomor klaim, subjek, kategori, nomor pesanan, serial unit, nama, atau email pelanggan.",
      },

      status: {
        type: "string",
        enum: [...STATUS_KLAIM_GARANSI],
        description: "Filter berdasarkan status klaim.",
      },

      userId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
        description: "Filter berdasarkan ID pelanggan.",
      },
    },
  },
};

// ==========================================================
// SCHEMA DETAIL KLAIM ADMIN
// ==========================================================

// GET /admin/warranty-claims/:claimId
const schemaDetailKlaimGaransiAdmin: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI_ADMIN,
  summary: "Mengambil detail klaim garansi administrator",
  description:
    "Mengambil informasi lengkap klaim garansi, pelanggan, pesanan, unit produk, lampiran, dan administrator yang melakukan pemeriksaan.",

  params: schemaParamsKlaimGaransi,
};

// ==========================================================
// SCHEMA PEMBARUAN STATUS KLAIM
// ==========================================================

// PATCH /admin/warranty-claims/:claimId/status
const schemaUbahStatusKlaimGaransi: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI_ADMIN,
  summary: "Memperbarui status klaim garansi",
  description:
    "Memproses pengajuan klaim garansi melalui transisi status yang diizinkan. Penolakan wajib disertai alasan, sedangkan penyelesaian wajib menyertakan hasil pemeriksaan.",

  params: schemaParamsKlaimGaransi,

  body: {
    type: "object",
    additionalProperties: false,

    required: ["status"],

    properties: {
      status: {
        type: "string",
        enum: [...STATUS_KLAIM_GARANSI_ADMIN],
        description: "Status klaim berikutnya.",
      },

      adminNote: {
        type: ["string", "null"],
        maxLength: 5_000,
        description: "Catatan pemeriksaan administrator.",
      },

      rejectionReason: {
        type: ["string", "null"],
        minLength: 3,
        maxLength: 5_000,
        description:
          "Alasan penolakan yang wajib diisi ketika status REJECTED.",
      },

      resolution: {
        type: "string",
        enum: [...HASIL_KLAIM_GARANSI],
        description:
          "Hasil penyelesaian yang wajib diisi ketika status COMPLETED.",
      },
    },
  },
};

// ==========================================================
// FACTORY ROUTE ADMINISTRATOR
// ==========================================================

// Mendaftarkan seluruh REST API klaim garansi administrator.
export const klaimGaransiAdminRoutesPlugin: FastifyPluginAsync =
  async (fastify): Promise<void> => {
    // ======================================================
    // 1. INISIALISASI DEPENDENCY
    // ======================================================

    // Menginisialisasi repository klaim garansi.
    const repository = new KlaimGaransiRepository(
      fastify.prisma,
    );

    // Menginisialisasi service klaim garansi.
    const service = new KlaimGaransiService(
      repository,
    );

    // Menginisialisasi controller administrator.
    const controller = new KlaimGaransiController(
      service,
    );

    // Memastikan pengguna sudah login dan memiliki role ADMIN.
    const preHandler: preHandlerHookHandler[] = [
      authenticate,
      authorize("ADMIN"),
    ];

    // ======================================================
    // 2. DAFTAR KLAIM GARANSI
    // ======================================================

    // GET /admin/warranty-claims
    fastify.get(
      "/",
      {
        preHandler,
        schema: schemaDaftarKlaimGaransiAdmin,
      },
      controller.daftarAdmin.bind(controller),
    );

    // ======================================================
    // 3. DETAIL KLAIM GARANSI
    // ======================================================

    // GET /admin/warranty-claims/:claimId
    fastify.get<{
      Params: {
        claimId: string;
      };
    }>(
      "/:claimId",
      {
        preHandler,
        schema: schemaDetailKlaimGaransiAdmin,
      },
      controller.detailAdmin.bind(controller),
    );

    // ======================================================
    // 4. MEMPERBARUI STATUS KLAIM
    // ======================================================

    // PATCH /admin/warranty-claims/:claimId/status
    fastify.patch<{
      Params: {
        claimId: string;
      };
    }>(
      "/:claimId/status",
      {
        preHandler,
        schema: schemaUbahStatusKlaimGaransi,
      },
      controller.perbaruiStatusAdmin.bind(controller),
    );

    // ======================================================
    // 5. LOG REGISTRASI ROUTE
    // ======================================================

    fastify.log.info(
      "Route klaim garansi administrator berhasil didaftarkan.",
    );
  };

export default klaimGaransiAdminRoutesPlugin;
