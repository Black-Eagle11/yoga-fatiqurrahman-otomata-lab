import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { AutentikasiService } from "./autentikasi.service.js";
import { AutentikasiController } from "./autentikasi.controller.js";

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
// SCHEMA REGISTRASI
// ==========================================================

// Dokumentasi endpoint registrasi pengguna.
const schemaRegistrasi: SchemaDokumentasi = {
  tags: ["Autentikasi"],
  summary: "Mendaftarkan akun pengguna baru",
  description:
    "Membuat akun pengguna baru melalui proses registrasi.",
};

// ==========================================================
// SCHEMA LOGIN
// ==========================================================

// Dokumentasi endpoint login pengguna.
const schemaLogin: SchemaDokumentasi = {
  tags: ["Autentikasi"],
  summary: "Melakukan autentikasi pengguna",
  description:
    "Memverifikasi kredensial pengguna dan membuat sesi autentikasi.",
};

// ==========================================================
// SCHEMA LOGOUT
// ==========================================================

// Dokumentasi endpoint logout pengguna.
const schemaLogout: SchemaDokumentasi = {
  tags: ["Autentikasi"],
  summary: "Mengakhiri sesi autentikasi pengguna",
  description:
    "Mengakhiri sesi autentikasi pengguna yang sedang aktif.",
};

// ==========================================================
// SCHEMA PROFIL PENGGUNA
// ==========================================================

// Dokumentasi endpoint profil pengguna.
const schemaProfil: SchemaDokumentasi = {
  tags: ["Autentikasi"],
  summary: "Mengambil profil pengguna yang sedang login",
  description:
    "Mengambil informasi profil berdasarkan sesi autentikasi yang valid.",
};

// ==========================================================
// ROUTE AUTENTIKASI
// ==========================================================

// Mendaftarkan seluruh route autentikasi.
const autentikasiRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi service autentikasi.
  const service = new AutentikasiService(fastify.prisma);

  // Menginisialisasi controller autentikasi.
  const controller = new AutentikasiController(service);

  // ========================================================
  // 2. REGISTRASI PENGGUNA
  // ========================================================

  // POST /auth/register
  fastify.post(
    "/register",
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
        },
      },

      schema: schemaRegistrasi,
    },
    controller.registrasi.bind(controller),
  );

  // ========================================================
  // 3. LOGIN PENGGUNA
  // ========================================================

  // POST /auth/login
  fastify.post(
    "/login",
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
        },
      },

      schema: schemaLogin,
    },
    controller.login.bind(controller),
  );

  // ========================================================
  // 4. LOGOUT PENGGUNA
  // ========================================================

  // POST /auth/logout
  fastify.post(
    "/logout",
    {
      schema: schemaLogout,
    },
    controller.logout.bind(controller),
  );

  // ========================================================
  // 5. PROFIL PENGGUNA
  // ========================================================

  // GET /auth/me
  fastify.get(
    "/me",
    {
      schema: schemaProfil,

      preHandler: async (request): Promise<void> => {
        try {
          await request.jwtVerify({
            onlyCookie: true,
          });
        } catch {
          throw new AppError(
            "Sesi pengguna tidak valid.",
            401,
            "INVALID_SESSION",
          );
        }
      },
    },
    controller.ambilProfil.bind(controller),
  );

  // ========================================================
  // 6. LOG REGISTRASI
  // ========================================================

  fastify.log.info(
    "Route autentikasi berhasil didaftarkan.",
  );

  done();
};

export default autentikasiRoutes;
