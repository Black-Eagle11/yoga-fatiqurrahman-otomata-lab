import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.js";

import { env } from "../config/environment.js";

const globalForPrisma = globalThis as typeof globalThis & {
  zugocamPrisma?: PrismaClient;
};

function buatAdapterDatabase(): PrismaMariaDb {
  return new PrismaMariaDb({
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    user: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    connectionLimit: 5,
  });
}

function buatPrismaClient(): PrismaClient {
  const adapter = buatAdapterDatabase();

  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = globalForPrisma.zugocamPrisma ?? buatPrismaClient();

if (env.NODE_ENV !== "production") {
  globalForPrisma.zugocamPrisma = prisma;
}
