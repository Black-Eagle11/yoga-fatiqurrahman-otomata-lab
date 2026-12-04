import type { FastifyRequest, preHandlerHookHandler } from "fastify";

import { AppError } from "../errors/app-error.js";

// Mengambil tipe role dari deklarasi JWT Fastify.
export type AuthorizedRole = FastifyRequest["user"]["role"];

// Memastikan pengguna memiliki salah satu role yang diizinkan.
export function authorize(
  ...allowedRoles: [AuthorizedRole, ...AuthorizedRole[]]
): preHandlerHookHandler {
  return (request, _reply, done): void => {
    // Memastikan autentikasi sudah dilakukan.
    const pengguna = request.user;

    if (
      !pengguna ||
      typeof pengguna.sub !== "string" ||
      pengguna.sub.trim().length === 0
    ) {
      done(
        new AppError(
          "Autentikasi diperlukan untuk mengakses layanan ini.",
          401,
          "AUTHENTICATION_REQUIRED",
        ),
      );

      return;
    }

    // Memastikan role pengguna diizinkan.
    if (!allowedRoles.includes(pengguna.role)) {
      done(
        new AppError(
          "Kamu tidak memiliki izin untuk mengakses layanan ini.",
          403,
          "FORBIDDEN",
        ),
      );

      return;
    }

    // Melanjutkan request apabila otorisasi berhasil.
    done();
  };
}

export default authorize;
