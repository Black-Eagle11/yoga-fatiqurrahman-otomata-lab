import type {
  FastifyPluginCallback,
  FastifySchema,
} from "fastify";

import { AppError } from "../../shared/errors/app-error.js";

import { PenggunaRepository } from "./pengguna.repository.js";
import { PenggunaService } from "./pengguna.service.js";
import { PenggunaController } from "./pengguna.controller.js";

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

const TAG_PENGGUNA = ["Pengguna"];

// ==========================================================
// SCHEMA PROFIL PENGGUNA
// ==========================================================

// GET /users/me
const schemaAmbilProfil: SchemaDokumentasi = {
  tags: TAG_PENGGUNA,
  summary: "Mengambil profil pengguna",
  description:
    "Mengambil informasi profil akun pengguna yang sedang login.",
};

// PATCH /users/me
const schemaUbahProfil: SchemaDokumentasi = {
  tags: TAG_PENGGUNA,
  summary: "Memperbarui profil pengguna",
  description:
    "Memperbarui informasi profil akun pengguna yang sedang login.",
};

// ==========================================================
// SCHEMA ALAMAT PENGGUNA
// ==========================================================

// GET /users/me/addresses
const schemaDaftarAlamat: SchemaDokumentasi = {
  tags: TAG_PENGGUNA,
  summary: "Mengambil daftar alamat pengguna",
  description:
    "Mengambil seluruh alamat yang dimiliki oleh pengguna yang sedang login.",
};

// POST /users/me/addresses
const schemaBuatAlamat: SchemaDokumentasi = {
  tags: TAG_PENGGUNA,
  summary: "Menambahkan alamat pengguna",
  description:
    "Menambahkan alamat baru ke akun pengguna yang sedang login.",
};

// Schema parameter ID alamat.
const schemaParameterAlamat = {
  type: "object",
  additionalProperties: false,
  required: ["addressId"],
  properties: {
    addressId: {
      type: "string",
      minLength: 1,
      description: "ID alamat yang akan diakses.",
    },
  },
} as const;

// PATCH /users/me/addresses/:addressId
const schemaUbahAlamat: SchemaDokumentasi = {
  tags: TAG_PENGGUNA,
  summary: "Memperbarui alamat pengguna",
  description:
    "Memperbarui informasi alamat berdasarkan ID alamat milik pengguna yang sedang login.",
  params: schemaParameterAlamat,
};

// DELETE /users/me/addresses/:addressId
const schemaHapusAlamat: SchemaDokumentasi = {
  tags: TAG_PENGGUNA,
  summary: "Menghapus alamat pengguna",
  description:
    "Menghapus alamat berdasarkan ID alamat milik pengguna yang sedang login.",
  params: schemaParameterAlamat,
};

// ==========================================================
// AUTENTIKASI PENGGUNA
// ==========================================================

// Memastikan pengguna telah login menggunakan Cookie JWT.
async function verifikasiSesiPengguna(
  request: Parameters<
    NonNullable<FastifyPluginCallback>
  >[0] extends never
    ? never
    : import("fastify").FastifyRequest,
): Promise<void> {
  try {
    await request.jwtVerify({
      onlyCookie: true,
    });
  } catch {
    throw new AppError(
      "Silakan login untuk mengakses akun.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }
}

// ==========================================================
// ROUTE PENGGUNA
// ==========================================================

// Mendaftarkan seluruh route pengguna.
const penggunaRoutes: FastifyPluginCallback = (
  fastify,
  _options,
  done,
) => {
  // ========================================================
  // 1. INISIALISASI DEPENDENCY
  // ========================================================

  // Menginisialisasi repository pengguna.
  const repository = new PenggunaRepository(fastify.prisma);

  // Menginisialisasi service pengguna.
  const service = new PenggunaService(repository);

  // Menginisialisasi controller pengguna.
  const controller = new PenggunaController(service);

  // ========================================================
  // 2. MIDDLEWARE AUTENTIKASI
  // ========================================================

  // Seluruh endpoint di dalam plugin wajib memiliki sesi valid.
  fastify.addHook(
    "preHandler",
    verifikasiSesiPengguna,
  );

  // ========================================================
  // 3. PROFIL PENGGUNA
  // ========================================================

  // GET /users/me
  fastify.get(
    "/me",
    {
      schema: schemaAmbilProfil,
    },
    controller.ambilProfil.bind(controller),
  );

  // PATCH /users/me
  fastify.patch(
    "/me",
    {
      schema: schemaUbahProfil,
    },
    controller.ubahProfil.bind(controller),
  );

  // ========================================================
  // 4. DAFTAR ALAMAT PENGGUNA
  // ========================================================

  // GET /users/me/addresses
  fastify.get(
    "/me/addresses",
    {
      schema: schemaDaftarAlamat,
    },
    controller.daftarAlamat.bind(controller),
  );

  // ========================================================
  // 5. MENAMBAHKAN ALAMAT PENGGUNA
  // ========================================================

  // POST /users/me/addresses
  fastify.post(
    "/me/addresses",
    {
      schema: schemaBuatAlamat,
    },
    controller.buatAlamat.bind(controller),
  );

  // ========================================================
  // 6. MEMPERBARUI ALAMAT PENGGUNA
  // ========================================================

  // PATCH /users/me/addresses/:addressId
  fastify.patch<{ Params: { addressId: string } }>(
    "/me/addresses/:addressId",
    {
      schema: schemaUbahAlamat,
    },
    controller.ubahAlamat.bind(controller),
  );

  // ========================================================
  // 7. MENGHAPUS ALAMAT PENGGUNA
  // ========================================================

  // DELETE /users/me/addresses/:addressId
  fastify.delete<{ Params: { addressId: string } }>(
    "/me/addresses/:addressId",
    {
      schema: schemaHapusAlamat,
    },
    controller.hapusAlamat.bind(controller),
  );

  // ========================================================
  // 8. LOG REGISTRASI ROUTE
  // ========================================================

  fastify.log.info(
    "Route pengguna berhasil didaftarkan.",
  );

  done();
};

export default penggunaRoutes;
