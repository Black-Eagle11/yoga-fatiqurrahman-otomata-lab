import multipart from "@fastify/multipart";
import fp from "fastify-plugin";

import type { FastifyPluginAsync } from "fastify";

import { env } from "../config/environment.js";

// Batas penerimaan multipart untuk upload satu file.
const BATAS_MULTIPART = {
  UKURAN_FILE: env.STORAGE_MAX_FILE_SIZE,
  JUMLAH_FILE: 1,
  JUMLAH_FIELD: 0,
  JUMLAH_PART: 1,
  UKURAN_NAMA_FIELD: 100,
  UKURAN_FIELD: 1024,
  JUMLAH_HEADER: 2000,
} as const;

// Mengaktifkan dukungan multipart/form-data secara global.
const multipartPlugin: FastifyPluginAsync = async (
  fastify,
): Promise<void> => {
  await fastify.register(multipart, {
    // File dibaca secara manual melalui request.parts().
    attachFieldsToBody: false,

    // Menghasilkan error apabila file melampaui batas ukuran.
    throwFileSizeLimit: true,

    // Membatasi jumlah dan ukuran data yang diterima.
    limits: {
      fileSize: BATAS_MULTIPART.UKURAN_FILE,
      files: BATAS_MULTIPART.JUMLAH_FILE,
      fields: BATAS_MULTIPART.JUMLAH_FIELD,
      parts: BATAS_MULTIPART.JUMLAH_PART,
      fieldNameSize: BATAS_MULTIPART.UKURAN_NAMA_FIELD,
      fieldSize: BATAS_MULTIPART.UKURAN_FIELD,
      headerPairs: BATAS_MULTIPART.JUMLAH_HEADER,
    },
  });

  // Mencatat konfigurasi penerimaan file.
  fastify.log.info(
    {
      maximumFileSize: BATAS_MULTIPART.UKURAN_FILE,
      maximumFiles: BATAS_MULTIPART.JUMLAH_FILE,
      maximumFields: BATAS_MULTIPART.JUMLAH_FIELD,
      maximumParts: BATAS_MULTIPART.JUMLAH_PART,
    },
    "Plugin multipart ZUGOCAM berhasil diaktifkan.",
  );
};

// Memastikan fasilitas multipart tersedia pada scope aplikasi.
export default fp(multipartPlugin, {
  name: "zugocam-multipart",
});
