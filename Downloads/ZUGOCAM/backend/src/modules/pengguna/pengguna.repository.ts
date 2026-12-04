import { Prisma, type PrismaClient } from "../../generated/prisma/client.js";

import type {
  BuatAlamatInput,
  UbahAlamatInput,
  UbahProfilInput,
} from "./pengguna.schema.js";

// Field profil yang boleh dikembalikan kepada pelanggan.
const PILIHAN_PROFIL = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

// Field alamat yang boleh dikembalikan kepada pelanggan.
const PILIHAN_ALAMAT = {
  id: true,
  label: true,
  recipientName: true,
  phone: true,
  province: true,
  city: true,
  district: true,
  village: true,
  postalCode: true,
  addressLine: true,
  deliveryNote: true,
  isDefault: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.AddressSelect;

// Konfigurasi transaksi perubahan alamat.
const OPSI_TRANSAKSI = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

// Tipe client transaksi Prisma.
type TransaksiPengguna = Prisma.TransactionClient;

// Menonaktifkan status default alamat milik pengguna.
function nonaktifkanAlamatDefault(
  transaction: TransaksiPengguna,
  userId: string,
) {
  return transaction.address.updateMany({
    where: {
      userId,
      isDefault: true,
    },
    data: {
      isDefault: false,
    },
  });
}

// Menyusun data pembaruan hanya dari field yang dikirim.
function buatDataPerubahanAlamat(
  input: UbahAlamatInput,
): Prisma.AddressUpdateManyMutationInput {
  const data: Prisma.AddressUpdateManyMutationInput = {};

  if (input.label !== undefined) {
    data.label = input.label;
  }

  if (input.recipientName !== undefined) {
    data.recipientName = input.recipientName;
  }

  if (input.phone !== undefined) {
    data.phone = input.phone;
  }

  if (input.province !== undefined) {
    data.province = input.province;
  }

  if (input.city !== undefined) {
    data.city = input.city;
  }

  if (input.district !== undefined) {
    data.district = input.district;
  }

  if (input.village !== undefined) {
    data.village = input.village;
  }

  if (input.postalCode !== undefined) {
    data.postalCode = input.postalCode;
  }

  if (input.addressLine !== undefined) {
    data.addressLine = input.addressLine;
  }

  if (input.deliveryNote !== undefined) {
    data.deliveryNote = input.deliveryNote;
  }

  if (input.isDefault !== undefined) {
    data.isDefault = input.isDefault;
  }

  return data;
}

// Memilih alamat pengganti ketika alamat default dinonaktifkan.
async function aturDefaultSetelahPerubahan(
  transaction: TransaksiPengguna,
  userId: string,
  addressId: string,
): Promise<void> {
  const alamatBerikutnya = await transaction.address.findFirst({
    where: {
      userId,
      id: {
        not: addressId,
      },
    },
    orderBy: [
      {
        createdAt: "desc",
      },
      {
        id: "desc",
      },
    ],
    select: {
      id: true,
    },
  });

  if (!alamatBerikutnya) {
    // Alamat terakhir harus tetap menjadi default.
    await transaction.address.updateMany({
      where: {
        id: addressId,
        userId,
      },
      data: {
        isDefault: true,
      },
    });

    return;
  }

  // Membersihkan status default sebelum memilih pengganti.
  await nonaktifkanAlamatDefault(transaction, userId);

  await transaction.address.updateMany({
    where: {
      id: alamatBerikutnya.id,
      userId,
    },
    data: {
      isDefault: true,
    },
  });
}

// Mengatur ulang alamat default setelah perubahan alamat.
async function pulihkanAlamatDefaultJikaDiperlukan(
  transaction: TransaksiPengguna,
  userId: string,
  addressId: string,
  alamatSaatIni: {
    isDefault: boolean;
  },
  input: UbahAlamatInput,
): Promise<void> {
  if (input.isDefault !== false || !alamatSaatIni.isDefault) {
    return;
  }

  await aturDefaultSetelahPerubahan(transaction, userId, addressId);
}

// Memilih alamat terbaru sebagai default setelah penghapusan.
async function aturDefaultSetelahPenghapusan(
  transaction: TransaksiPengguna,
  userId: string,
): Promise<void> {
  const alamatBerikutnya = await transaction.address.findFirst({
    where: {
      userId,
    },
    orderBy: [
      {
        createdAt: "desc",
      },
      {
        id: "desc",
      },
    ],
    select: {
      id: true,
    },
  });

  if (!alamatBerikutnya) {
    return;
  }

  await nonaktifkanAlamatDefault(transaction, userId);

  await transaction.address.updateMany({
    where: {
      id: alamatBerikutnya.id,
      userId,
    },
    data: {
      isDefault: true,
    },
  });
}

// Repository pengelolaan pengguna.
export class PenggunaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // Mengambil profil berdasarkan ID pengguna.
  ambilProfil(userId: string) {
    return this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: PILIHAN_PROFIL,
    });
  }

  // Memeriksa apakah nomor telepon digunakan pengguna lain.
  cariPemilikNomorTelepon(phone: string, userId: string) {
    return this.prisma.user.findFirst({
      where: {
        phone,
        id: {
          not: userId,
        },
      },
      select: {
        id: true,
      },
    });
  }

  // Memperbarui profil pengguna.
  ubahProfil(userId: string, input: UbahProfilInput) {
    const data: Prisma.UserUpdateInput = {
      name: input.name,

      ...(input.phone !== undefined
        ? {
            phone: input.phone?.trim() || null,
          }
        : {}),
    };

    return this.prisma.user.update({
      where: {
        id: userId,
      },
      data,
      select: PILIHAN_PROFIL,
    });
  }

  // Mengambil seluruh alamat milik pengguna.
  daftarAlamat(userId: string) {
    return this.prisma.address.findMany({
      where: {
        userId,
      },
      select: PILIHAN_ALAMAT,
      orderBy: [
        {
          isDefault: "desc",
        },
        {
          createdAt: "desc",
        },
        {
          id: "desc",
        },
      ],
    });
  }

  // Membuat alamat baru.
  buatAlamat(userId: string, input: BuatAlamatInput) {
    return this.prisma.$transaction(async (transaction) => {
      // Menghitung alamat yang sudah dimiliki pengguna.
      const jumlahAlamat = await transaction.address.count({
        where: {
          userId,
        },
      });

      // Alamat pertama otomatis menjadi alamat default.
      const jadikanDefault = input.isDefault || jumlahAlamat === 0;

      // Menghapus status default alamat sebelumnya.
      if (jadikanDefault) {
        await nonaktifkanAlamatDefault(transaction, userId);
      }

      // Menyusun data sesuai model Prisma.
      const data: Prisma.AddressUncheckedCreateInput = {
        userId,
        label: input.label,
        recipientName: input.recipientName,
        phone: input.phone,
        province: input.province,
        city: input.city,
        district: input.district ?? null,
        village: input.village ?? null,
        postalCode: input.postalCode,
        addressLine: input.addressLine,
        deliveryNote: input.deliveryNote ?? null,
        isDefault: jadikanDefault,
      };

      return transaction.address.create({
        data,
        select: PILIHAN_ALAMAT,
      });
    }, OPSI_TRANSAKSI);
  }

  // Mencari alamat berdasarkan ID dan pemiliknya.
  cariAlamat(userId: string, addressId: string) {
    return this.prisma.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
      select: {
        id: true,
        isDefault: true,
      },
    });
  }

  // Memperbarui alamat milik pengguna.
  ubahAlamat(userId: string, addressId: string, input: UbahAlamatInput) {
    return this.prisma.$transaction(async (transaction) => {
      // Memastikan alamat benar-benar dimiliki pengguna.
      const alamat = await transaction.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
        select: {
          id: true,
          isDefault: true,
        },
      });

      if (!alamat) {
        return null;
      }

      // Jika alamat dijadikan default, nonaktifkan default lain.
      if (input.isDefault === true) {
        await nonaktifkanAlamatDefault(transaction, userId);
      }

      // Menyusun hanya field yang dikirim pengguna.
      const data = buatDataPerubahanAlamat(input);

      // Mengikat pembaruan dengan ID dan pemilik alamat.
      const hasilUpdate = await transaction.address.updateMany({
        where: {
          id: addressId,
          userId,
        },
        data,
      });

      if (hasilUpdate.count !== 1) {
        return null;
      }

      // Memastikan selalu ada alamat default yang valid.
      await pulihkanAlamatDefaultJikaDiperlukan(
        transaction,
        userId,
        addressId,
        alamat,
        input,
      );

      // Mengambil data alamat terbaru.
      return transaction.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
        select: PILIHAN_ALAMAT,
      });
    }, OPSI_TRANSAKSI);
  }

  // Menghapus alamat milik pengguna.
  hapusAlamat(userId: string, addressId: string) {
    return this.prisma.$transaction(async (transaction) => {
      // Memeriksa kepemilikan dan status default.
      const alamat = await transaction.address.findFirst({
        where: {
          id: addressId,
          userId,
        },
        select: {
          id: true,
          isDefault: true,
        },
      });

      if (!alamat) {
        return null;
      }

      // Menghapus alamat dengan pemeriksaan kepemilikan.
      const hasilHapus = await transaction.address.deleteMany({
        where: {
          id: addressId,
          userId,
        },
      });

      if (hasilHapus.count !== 1) {
        return null;
      }

      // Memilih alamat pengganti jika alamat default dihapus.
      if (alamat.isDefault) {
        await aturDefaultSetelahPenghapusan(transaction, userId);
      }

      return {
        id: addressId,
        deleted: true,
      };
    }, OPSI_TRANSAKSI);
  }
}

export default PenggunaRepository;
