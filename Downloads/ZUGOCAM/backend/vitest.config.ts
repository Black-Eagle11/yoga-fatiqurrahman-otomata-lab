import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Menggunakan lingkungan Node.js.
    environment: "node",

    // Mengambil seluruh file pengujian backend.
    include: ["src/tests/**/*.test.ts"],

    // Menjalankan konfigurasi awal sebelum setiap file pengujian.
    setupFiles: ["./src/tests/setup.ts"],

    // Membersihkan riwayat pemanggilan mock setiap pengujian.
    clearMocks: true,

    // Mengembalikan implementasi asli dari spy.
    restoreMocks: true,

    // Tidak mereset implementasi mock secara otomatis.
    mockReset: false,

    // Batas waktu setiap pengujian.
    testTimeout: 10_000,

    // Batas waktu lifecycle hooks.
    hookTimeout: 10_000,
  },
});
