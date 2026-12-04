import type {
  FastifyPluginAsync,
  FastifySchema,
  preHandlerHookHandler,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";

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
  consumes?: string[];
};

// ==========================================================
// KONSTANTA MODUL
// ==========================================================

// Tag dokumentasi Swagger.
const TAG_KLAIM_GARANSI = ["Klaim Garansi"];

// Daftar status klaim garansi.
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
// SCHEMA DAFTAR KLAIM
// ==========================================================

// GET /warranty-claims
const schemaDaftarKlaimGaransi: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI,
  summary: "Mengambil daftar klaim garansi pelanggan",
  description:
    "Mengambil daftar klaim garansi milik pelanggan yang sedang login dengan dukungan pagination, pencarian, dan filter status.",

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
          "Pencarian berdasarkan nomor klaim, subjek, kategori, nomor pesanan, serial unit, atau identitas pelanggan.",
      },

      status: {
        type: "string",
        enum: [...STATUS_KLAIM_GARANSI],
        description: "Filter berdasarkan status klaim.",
      },
    },
  },
};

// ==========================================================
// SCHEMA PEMBUATAN KLAIM
// ==========================================================

// POST /warranty-claims
const schemaBuatKlaimGaransi: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI,
  summary: "Mengajukan klaim garansi baru",
  description:
    "Membuat pengajuan klaim garansi berdasarkan unit produk yang dimiliki pelanggan. Kepemilikan pesanan, status unit, dan periode garansi diperiksa oleh backend.",

  body: {
    type: "object",
    additionalProperties: false,

    required: [
      "orderId",
      "warrantyUnitId",
      "subject",
      "issueCategory",
      "description",
    ],

    properties: {
      orderId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      warrantyUnitId: {
        type: "string",
        minLength: 1,
        maxLength: 30,
      },

      subject: {
        type: "string",
        minLength: 3,
        maxLength: 191,
      },

      issueCategory: {
        type: "string",
        minLength: 2,
        maxLength: 100,
      },

      description: {
        type: "string",
        minLength: 20,
        maxLength: 20_000,
      },

      customerNote: {
        type: ["string", "null"],
        maxLength: 5_000,
      },
    },
  },
};

// ==========================================================
// SCHEMA DETAIL KLAIM
// ==========================================================

// GET /warranty-claims/:claimId
const schemaDetailKlaimGaransi: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI,
  summary: "Mengambil detail klaim garansi pelanggan",
  description:
    "Mengambil detail klaim garansi berdasarkan ID dan memastikan klaim merupakan milik pengguna yang sedang login.",

  params: schemaParamsKlaimGaransi,
};

// ==========================================================
// SCHEMA PEMBATALAN KLAIM
// ==========================================================

// POST /warranty-claims/:claimId/cancel
const schemaBatalkanKlaimGaransi: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI,
  summary: "Membatalkan pengajuan klaim garansi",
  description:
    "Membatalkan klaim garansi milik pelanggan selama status klaim masih memperbolehkan pembatalan.",

  params: schemaParamsKlaimGaransi,

  body: {
    type: "object",
    additionalProperties: false,

    properties: {
      reason: {
        type: "string",
        minLength: 3,
        maxLength: 1_000,
        description: "Alasan pembatalan klaim.",
      },
    },
  },
};

// ==========================================================
// SCHEMA UPLOAD LAMPIRAN
// ==========================================================

// POST /warranty-claims/:claimId/attachments
const schemaTambahLampiranKlaimGaransi: SchemaDokumentasi = {
  tags: TAG_KLAIM_GARANSI,
  summary: "Mengunggah bukti klaim garansi",
  description:
    "Mengunggah satu file bukti klaim menggunakan multipart/form-data. Format yang didukung adalah JPEG, PNG, WebP, AVIF, dan PDF. Maksimal 50 MB per file.",

  consumes: ["multipart/form-data"],

  params: schemaParamsKlaimGaransi,

  body: {
    type: "object",
    additionalProperties: false,

    required: ["file"],

    properties: {
      file: {
        type: "string",
        format: "binary",
        description: "File bukti kerusakan atau dokumen pendukung.",
      },
    },
  },
};

// ==========================================================
// ROUTE KLAIM GARANSI PELANGGAN
// ==========================================================

// Mendaftarkan seluruh REST API klaim garansi pelanggan.
const klaimGaransiRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository klaim garansi.
  const repository = new KlaimGaransiRepository(fastify.prisma);

  // Menginisialisasi service klaim garansi.
  const service = new KlaimGaransiService(repository);

  // Menginisialisasi controller dan layanan storage.
  const controller = new KlaimGaransiController(
    service,
    fastify.storage,
  );

  // Memastikan seluruh endpoint memerlukan autentikasi.
  const preHandler: preHandlerHookHandler[] = [
    authenticate,
  ];

  // ========================================================
  // 2. DAFTAR KLAIM PELANGGAN
  // ========================================================

  // GET /warranty-claims
  fastify.get(
    "/",
    {
      preHandler,
      schema: schemaDaftarKlaimGaransi,
    },
    controller.daftar.bind(controller),
  );

  // ========================================================
  // 3. MEMBUAT KLAIM GARANSI
  // ========================================================

  // POST /warranty-claims
  fastify.post(
    "/",
    {
      preHandler,
      schema: schemaBuatKlaimGaransi,
    },
    controller.buat.bind(controller),
  );

  // ========================================================
  // 4. MEMBATALKAN KLAIM GARANSI
  // ========================================================

  // POST /warranty-claims/:claimId/cancel
  fastify.post<{
    Params: {
      claimId: string;
    };
  }>(
    "/:claimId/cancel",
    {
      preHandler,
      schema: schemaBatalkanKlaimGaransi,
    },
    controller.batalkan.bind(controller),
  );

  // ========================================================
  // 5. MENAMBAHKAN LAMPIRAN KLAIM
  // ========================================================

  // POST /warranty-claims/:claimId/attachments
  fastify.post<{
    Params: {
      claimId: string;
    };
  }>(
    "/:claimId/attachments",
    {
      preHandler,
      schema: schemaTambahLampiranKlaimGaransi,
    },
    controller.tambahLampiran.bind(controller),
  );

  // ========================================================
  // 6. DETAIL KLAIM GARANSI
  // ========================================================

  // GET /warranty-claims/:claimId
  fastify.get<{
    Params: {
      claimId: string;
    };
  }>(
    "/:claimId",
    {
      preHandler,
      schema: schemaDetailKlaimGaransi,
    },
    controller.detail.bind(controller),
  );

  // ========================================================
  // 7. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route klaim garansi pelanggan berhasil didaftarkan.",
  );
};

export default klaimGaransiRoutes;
