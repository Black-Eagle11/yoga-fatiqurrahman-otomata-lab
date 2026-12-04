import type { PrismaClient } from "../../generated/prisma/client.js";

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
} as const;

const AUTH_USER_SELECT = {
  ...PUBLIC_USER_SELECT,
  passwordHash: true,
  isActive: true,
} as const;

export class AutentikasiRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async cariUntukLogin(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: AUTH_USER_SELECT,
    });
  }

  async buatPengguna(input: {
    name: string;
    email: string;
    passwordHash: string;
    phone: string | null;
  }) {
    return this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        phone: input.phone,
        role: "CUSTOMER",
      },
      select: PUBLIC_USER_SELECT,
    });
  }

  async cariPenggunaAktif(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: AUTH_USER_SELECT,
    });
  }
}
