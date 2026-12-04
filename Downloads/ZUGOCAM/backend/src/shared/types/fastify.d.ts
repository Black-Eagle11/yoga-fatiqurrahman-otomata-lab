import type { PrismaClient } from "../../generated/prisma/client.js";

import type { StorageProvider } from "../../integrations/storage/storage-provider.js";

import "@fastify/jwt";

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient;

    storage: StorageProvider;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
      role: "CUSTOMER" | "ADMIN";
    };

    user: {
      sub: string;
      role: "CUSTOMER" | "ADMIN";
    };
  }
}

export {};
