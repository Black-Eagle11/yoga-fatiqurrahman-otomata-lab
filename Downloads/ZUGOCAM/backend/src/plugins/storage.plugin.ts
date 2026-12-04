import fp from "fastify-plugin";

import type { FastifyPluginAsync } from "fastify";

import { env } from "../config/environment.js";

import { LocalStorageProvider } from "../integrations/storage/local-storage.provider.js";

// Menginisialisasi local storage sebagai decorator Fastify.
const storagePluginImplementation: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // Mencegah registrasi storage provider lebih dari satu kali.
  if (fastify.hasDecorator("storage")) {
    throw new Error("Storage provider sudah terdaftar pada Fastify.");
  }

  // Membuat instance local storage provider.
  const storageProvider = new LocalStorageProvider({
    rootDirectory: env.STORAGE_LOCAL_DIRECTORY,
    publicBaseUrl: env.STORAGE_PUBLIC_BASE_URL,
    maxFileSize: env.STORAGE_MAX_FILE_SIZE,
  });

  // Mendaftarkan storage provider sebagai decorator Fastify.
  fastify.decorate("storage", storageProvider);

  // Mencatat keberhasilan inisialisasi storage.
  fastify.log.info(
    {
      storageDirectory: env.STORAGE_LOCAL_DIRECTORY,
      maximumFileSize: env.STORAGE_MAX_FILE_SIZE,
    },
    "Plugin local storage ZUGOCAM berhasil diinisialisasi.",
  );
};

// Mendaftarkan plugin storage agar decorator tersedia pada aplikasi utama.
export const storagePlugin = fp(storagePluginImplementation, {
  name: "zugocam-storage",
});
