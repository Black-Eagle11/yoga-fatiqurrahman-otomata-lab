import type { preHandlerHookHandler, FastifyRequest } from "fastify";

import { AppError } from "../errors/app-error.js";

// Menjalankan seluruh proses autentikasi.
async function prosesAutentikasi(request: FastifyRequest): Promise<void> {
  // Memverifikasi JWT hanya melalui HttpOnly cookie.
  try {
    await request.jwtVerify({
      onlyCookie: true,
    });
  } catch {
    throw new AppError(
      "Silakan login untuk mengakses layanan ini.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  // Memastikan identitas pengguna tersedia.
  const penggunaToken = request.user;

  if (
    !penggunaToken ||
    typeof penggunaToken.sub !== "string" ||
    penggunaToken.sub.trim().length === 0
  ) {
    throw new AppError("Sesi pengguna tidak valid.", 401, "INVALID_SESSION");
  }

  // Memastikan akun masih terdaftar dan aktif.
  const pengguna = await request.server.prisma.user.findUnique({
    where: {
      id: penggunaToken.sub,
    },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!pengguna?.isActive) {
    throw new AppError(
      "Akun tidak ditemukan atau sudah dinonaktifkan.",
      401,
      "INVALID_SESSION",
    );
  }

  // Menggunakan role terbaru dari database.
  penggunaToken.role = pengguna.role;
}

// Memverifikasi autentikasi menggunakan callback Fastify.
export const authenticate: preHandlerHookHandler = (
  request,
  _reply,
  done,
): void => {
  void prosesAutentikasi(request).then(
    () => {
      done();
    },
    (error: unknown) => {
      done(
        error instanceof Error
          ? error
          : new Error(
              "Terjadi kesalahan yang tidak diketahui saat autentikasi.",
            ),
      );
    },
  );
};

export default authenticate;
