import argon2 from "argon2";

import type { PrismaClient } from "../../generated/prisma/client.js";

import { AppError } from "../../shared/errors/app-error.js";

import type { LoginInput, RegistrasiInput } from "./autentikasi.schema.js";

import { AutentikasiRepository } from "./autentikasi.repository.js";

// Tipe data pengguna yang aman dikembalikan ke frontend.
export type PenggunaPublik = Awaited<
  ReturnType<AutentikasiRepository["buatPengguna"]>
>;

// Tipe record autentikasi dari repository.
type PenggunaAutentikasi = NonNullable<
  Awaited<ReturnType<AutentikasiRepository["cariUntukLogin"]>>
>;

// Konfigurasi hashing password Argon2id.
const OPSI_ARGON2ID = {
  type: argon2.argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
} as const;

// Memeriksa konflik unique constraint Prisma.
function merupakanKonflikUnik(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// Service utama autentikasi pengguna.
export class AutentikasiService {
  private readonly repository: AutentikasiRepository;

  constructor(prisma: PrismaClient) {
    this.repository = new AutentikasiRepository(prisma);
  }

  // Membuat hash password menggunakan Argon2id.
  private async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, OPSI_ARGON2ID);
  }

  // Memverifikasi password terhadap hash database.
  private async verifikasiPassword(
    hash: string,
    password: string,
  ): Promise<boolean> {
    try {
      // Algoritma dan parameter dibaca dari encoded hash.
      return await argon2.verify(hash, password);
    } catch {
      // Hash rusak atau tidak valid tidak boleh meloloskan login.
      return false;
    }
  }

  // Membentuk respons pengguna tanpa informasi sensitif.
  private serialisasiPengguna(pengguna: PenggunaAutentikasi): PenggunaPublik {
    return {
      id: pengguna.id,
      name: pengguna.name,
      email: pengguna.email,
      phone: pengguna.phone,
      role: pengguna.role,
      createdAt: pengguna.createdAt,
    };
  }

  // Mendaftarkan akun pelanggan baru.
  async registrasi(input: RegistrasiInput): Promise<PenggunaPublik> {
    const email = input.email.trim().toLowerCase();

    // Memastikan email belum digunakan.
    const penggunaTerdaftar = await this.repository.cariUntukLogin(email);

    if (penggunaTerdaftar) {
      throw new AppError(
        "Email sudah terdaftar.",
        409,
        "EMAIL_ALREADY_REGISTERED",
      );
    }

    // Password tidak pernah disimpan dalam bentuk teks asli.
    const passwordHash = await this.hashPassword(input.password);

    try {
      // Role pengguna baru ditentukan oleh repository sebagai CUSTOMER.
      return await this.repository.buatPengguna({
        name: input.name,
        email,
        passwordHash,
        phone: input.phone ?? null,
      });
    } catch (error: unknown) {
      // Menangani kemungkinan dua registrasi dengan email sama
      // yang terjadi hampir bersamaan.
      if (merupakanKonflikUnik(error)) {
        throw new AppError(
          "Email sudah terdaftar.",
          409,
          "EMAIL_ALREADY_REGISTERED",
        );
      }

      throw error;
    }
  }

  // Memverifikasi kredensial dan melakukan login.
  async login(input: LoginInput): Promise<PenggunaPublik> {
    const email = input.email.trim().toLowerCase();

    const pengguna = await this.repository.cariUntukLogin(email);

    // Menggunakan pesan yang sama untuk akun tidak tersedia,
    // akun nonaktif, dan password yang salah.
    if (!pengguna?.isActive) {
      throw new AppError(
        "Email atau password tidak valid.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    const passwordValid = await this.verifikasiPassword(
      pengguna.passwordHash,
      input.password,
    );

    if (!passwordValid) {
      throw new AppError(
        "Email atau password tidak valid.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    return this.serialisasiPengguna(pengguna);
  }

  // Mengambil profil pengguna yang sedang login.
  async ambilProfil(userId: string): Promise<PenggunaPublik> {
    const pengguna = await this.repository.cariPenggunaAktif(userId);

    if (!pengguna?.isActive) {
      throw new AppError("Sesi pengguna tidak valid.", 401, "INVALID_SESSION");
    }

    return this.serialisasiPengguna(pengguna);
  }
}

export default AutentikasiService;
