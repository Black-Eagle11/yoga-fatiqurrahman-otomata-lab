import type {
  FastifyPluginAsync,
  FastifySchema,
} from "fastify";

import { authenticate } from "../../shared/hooks/authenticate.js";
import { authorize } from "../../shared/hooks/authorize.js";

import { DashboardRepository } from "./dashboard.repository.js";
import { DashboardService } from "./dashboard.service.js";
import { DashboardController } from "./dashboard.controller.js";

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

const TAG_DASHBOARD_ADMIN = ["Admin - Dashboard"];

// ==========================================================
// SCHEMA RINGKASAN DASHBOARD
// ==========================================================

// GET /dashboard
const schemaRingkasanDashboard: SchemaDokumentasi = {
  tags: TAG_DASHBOARD_ADMIN,
  summary: "Mengambil ringkasan dashboard administrator",
  description:
    "Mengambil data ringkasan dashboard administrator melalui layanan dashboard. Endpoint ini hanya dapat diakses oleh pengguna dengan role ADMIN yang telah terautentikasi.",
};

// ==========================================================
// ROUTE DASHBOARD ADMINISTRATOR
// ==========================================================

// Mendaftarkan route dashboard administrator.
const dashboardRoutes: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository dashboard.
  const repository = new DashboardRepository(fastify.prisma);

  // Menginisialisasi service dashboard.
  const service = new DashboardService(repository);

  // Menginisialisasi controller dashboard.
  const controller = new DashboardController(service);

  // ========================================================
  // 2. RINGKASAN DASHBOARD
  // ========================================================

  // GET /dashboard
  fastify.get(
    "/dashboard",
    {
      preHandler: [
        authenticate,
        authorize("ADMIN"),
      ],

      schema: schemaRingkasanDashboard,
    },
    controller.ambilRingkasan,
  );

  // ========================================================
  // 3. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route dashboard administrator berhasil didaftarkan.",
  );
};

export default dashboardRoutes;
