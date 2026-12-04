import { AppError } from "../../shared/errors/app-error.js";

import type {
  BuatAlamatInput,
  UbahAlamatInput,
  UbahProfilInput,
} from "./pengguna.schema.js";

import { PenggunaRepository } from "./pengguna.repository.js";

export class PenggunaService {
  constructor(private readonly repository: PenggunaRepository) {}

  async ambilProfil(userId: string) {
    const pengguna = await this.repository.ambilProfil(userId);

    if (!pengguna) {
      throw new AppError("Pengguna tidak ditemukan.", 404, "USER_NOT_FOUND");
    }

    return pengguna;
  }

  async ubahProfil(userId: string, input: UbahProfilInput) {
    const phone = input.phone?.trim();

    if (phone) {
      const pemilikNomor = await this.repository.cariPemilikNomorTelepon(
        phone,
        userId,
      );

      if (pemilikNomor) {
        throw new AppError(
          "Nomor telepon sudah digunakan akun lain.",
          409,
          "USER_PHONE_ALREADY_USED",
        );
      }
    }

    return this.repository.ubahProfil(userId, input);
  }

  async daftarAlamat(userId: string) {
    return this.repository.daftarAlamat(userId);
  }

  async buatAlamat(userId: string, input: BuatAlamatInput) {
    return this.repository.buatAlamat(userId, input);
  }

  async ubahAlamat(userId: string, addressId: string, input: UbahAlamatInput) {
    const alamat = await this.repository.ubahAlamat(userId, addressId, input);

    if (!alamat) {
      throw new AppError("Alamat tidak ditemukan.", 404, "ADDRESS_NOT_FOUND");
    }

    return alamat;
  }

  async hapusAlamat(userId: string, addressId: string) {
    const hasil = await this.repository.hapusAlamat(userId, addressId);

    if (!hasil) {
      throw new AppError("Alamat tidak ditemukan.", 404, "ADDRESS_NOT_FOUND");
    }

    return hasil;
  }
}
