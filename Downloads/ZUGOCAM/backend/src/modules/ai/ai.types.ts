import type { Prisma } from "../../generated/prisma/client.js";

import type { ModeAi } from "./ai.schema.js";

// Satu pesan dalam percakapan.
export interface PesanPercakapanAi {
  role: "user" | "assistant";
  content: string;
}

// Kategori produk untuk konteks Eza.
export interface KategoriKonteksAi {
  name: string;
  slug: string;
}

// Produk yang boleh digunakan sebagai sumber jawaban Eza.
export interface ProdukKonteksAi {
  id: string;
  name: string;
  slug: string;
  sku: string;
  brand: string | null;
  description: string | null;
  price: string;
  stock: number;
  imageUrl: string | null;
  specifications: Prisma.JsonValue | null;
  category: KategoriKonteksAi;
}

// Hasil konteks yang disediakan untuk mode pencarian.
export interface KonteksPencarianAi {
  products: ProdukKonteksAi[];
}

// Hasil konteks yang disediakan untuk mode spesifikasi.
export interface KonteksSpesifikasiAi {
  product: ProdukKonteksAi;
}

// Data yang dikembalikan service AI.
export interface HasilChatAi {
  mode: ModeAi;
  answer: string;
  products: ProdukKonteksAi[];
}
