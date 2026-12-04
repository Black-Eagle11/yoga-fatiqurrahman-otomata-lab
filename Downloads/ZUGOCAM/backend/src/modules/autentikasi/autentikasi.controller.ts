import type { FastifyReply, FastifyRequest } from "fastify";

import { env } from "../../config/environment.js";
import { AppError } from "../../shared/errors/app-error.js";

import { loginSchema, registrasiSchema } from "./autentikasi.schema.js";

import { AutentikasiService } from "./autentikasi.service.js";

const NAMA_COOKIE = "zugocam_token";

// Mengonversi durasi JWT menjadi detik untuk masa berlaku cookie.
function hitungUmurCookie(): number {
  const match = /^(\d+)\s*([smhd])$/i.exec(env.JWT_EXPIRES_IN);

  if (!match) {
    return 86_400;
  }

  const jumlah = Number(match[1]);
  const satuan = (match[2] ?? "d").toLowerCase();

  const pengali: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86_400,
  };

  const hasil = jumlah * (pengali[satuan] ?? 86_400);

  return Number.isSafeInteger(hasil) && hasil > 0 ? hasil : 86_400;
}

// Controller autentikasi pengguna.
export class AutentikasiController {
  constructor(private readonly service: AutentikasiService) {}

  // Memasang cookie autentikasi yang aman.
  private pasangCookie(reply: FastifyReply, token: string): void {
    reply.setCookie(NAMA_COOKIE, token, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: env.COOKIE_SAME_SITE,
      path: "/",
      maxAge: hitungUmurCookie(),
    });
  }

  // Menghapus cookie autentikasi.
  private hapusCookie(reply: FastifyReply): void {
    reply.clearCookie(NAMA_COOKIE, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: env.COOKIE_SAME_SITE,
      path: "/",
    });
  }

  // Menangani registrasi pengguna baru.
  async registrasi(request: FastifyRequest, reply: FastifyReply) {
    const validasi = registrasiSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data registrasi tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const pengguna = await this.service.registrasi(validasi.data);

    const token = await reply.jwtSign({
      sub: pengguna.id,
      role: pengguna.role,
    });

    this.pasangCookie(reply, token);

    return reply.code(201).send({
      success: true,
      message: "Registrasi berhasil.",
      data: {
        user: pengguna,
      },
      requestId: request.id,
    });
  }

  // Menangani login pengguna.
  async login(request: FastifyRequest, reply: FastifyReply) {
    const validasi = loginSchema.safeParse(request.body);

    if (!validasi.success) {
      return reply.code(400).send({
        success: false,
        message: "Data login tidak valid.",
        errors: validasi.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }

    const pengguna = await this.service.login(validasi.data);

    const token = await reply.jwtSign({
      sub: pengguna.id,
      role: pengguna.role,
    });

    this.pasangCookie(reply, token);

    return reply.code(200).send({
      success: true,
      message: "Login berhasil.",
      data: {
        user: pengguna,
      },
      requestId: request.id,
    });
  }

  // Menangani logout pengguna.
  async logout(request: FastifyRequest, reply: FastifyReply) {
    this.hapusCookie(reply);

    return reply.code(200).send({
      success: true,
      message: "Logout berhasil.",
      requestId: request.id,
    });
  }

  // Mengambil profil pengguna yang sedang login.
  async ambilProfil(request: FastifyRequest, reply: FastifyReply) {
    const userId = request.user.sub;

    if (!userId) {
      throw new AppError("Sesi pengguna tidak valid.", 401, "INVALID_SESSION");
    }

    const pengguna = await this.service.ambilProfil(userId);

    return reply.code(200).send({
      success: true,
      data: {
        user: pengguna,
      },
      requestId: request.id,
    });
  }
}
