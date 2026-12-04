import fp from "fastify-plugin";

import type { FastifyPluginAsync } from "fastify";

import { env } from "../config/environment.js";

import { BiteshipClient } from "../integrations/biteship/biteship.client.js";

import { BiteshipProvider } from "../integrations/biteship/biteship.provider.js";

import type { PengirimanProvider } from "../integrations/pengiriman/pengiriman-provider.js";

// ==========================================================
// AUGMENTASI FASTIFY
// ==========================================================

declare module "fastify" {
  interface FastifyInstance {
    pengirimanProvider: PengirimanProvider | null;
  }
}

// ==========================================================
// NAMA PLUGIN
// ==========================================================

const NAMA_PLUGIN = "zugocam-biteship";

// ==========================================================
// IMPLEMENTASI PLUGIN BITESHIP
// ==========================================================

const biteshipPluginImplementation: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  // Mencegah registrasi provider lebih dari satu kali.
  if (fastify.hasDecorator("pengirimanProvider")) {
    throw new Error(
      "Biteship provider sudah terdaftar pada Fastify.",
    );
  }

  // Provider tetap null ketika API key belum tersedia.
  // Kondisi ini tidak boleh menghentikan startup aplikasi.
  let provider: PengirimanProvider | null = null;

  if (env.BITESHIP_API_KEY) {
    // Membuat client HTTP Biteship.
    const client = new BiteshipClient({
      apiKey: env.BITESHIP_API_KEY,
      baseUrl: env.BITESHIP_BASE_URL,
      timeoutMs: env.BITESHIP_TIMEOUT_MS,
    });

    // Membuat implementasi provider pengiriman.
    provider = new BiteshipProvider(client);

    fastify.log.info(
      {
        baseUrl: env.BITESHIP_BASE_URL,
        timeoutMs: env.BITESHIP_TIMEOUT_MS,
      },
      "Integrasi Biteship berhasil diinisialisasi.",
    );
  } else {
    fastify.log.warn(
      "BITESHIP_API_KEY belum diisi. Integrasi pengiriman belum aktif.",
    );
  }

  // Mendaftarkan provider pada instance Fastify.
  fastify.decorate("pengirimanProvider", provider);
};

// ==========================================================
// REGISTRASI PLUGIN
// ==========================================================

export const biteshipPlugin = fp(
  biteshipPluginImplementation,
  {
    name: NAMA_PLUGIN,
  },
);

export default biteshipPlugin;
