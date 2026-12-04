import { randomUUID } from "node:crypto";

import { createReadStream } from "node:fs";

import { lstat, mkdir, unlink, writeFile } from "node:fs/promises";

import {
  dirname,
  extname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "node:path";

import type {
  StorageProvider,
  UploadFileInput,
  StoredFile,
  StoredObject,
  LocalStorageOptions,
} from "./storage-provider.js";

import { AppError } from "../../shared/errors/app-error.js";

// Memetakan MIME type ke ekstensi file.
const MIME_TO_EXTENSION: ReadonlyMap<string, string> = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"],
  ["application/pdf", ".pdf"],
]);

// Memetakan ekstensi file ke MIME type.
const EXTENSION_TO_MIME: ReadonlyMap<string, string> = new Map([
  [".jpg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".avif", "image/avif"],
  [".pdf", "application/pdf"],
]);

// Memeriksa kode kesalahan filesystem.
function hasErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

// Menghapus seluruh tanda garis miring di akhir string.
function hapusGarisMiringAkhir(value: string): string {
  let hasil = value;

  while (hasil.endsWith("/")) {
    hasil = hasil.slice(0, -1);
  }

  return hasil;
}

// Memvalidasi URL dasar storage.
function normalizePublicBaseUrl(value: string): string {
  const normalizedValue = hapusGarisMiringAkhir(value.trim());

  const isLocalPath =
    normalizedValue.startsWith("/") &&
    !normalizedValue.startsWith("//") &&
    normalizedValue.length > 1;

  if (isLocalPath) {
    return normalizedValue;
  }

  try {
    const url = new URL(normalizedValue);

    const validProtocol = url.protocol === "http:" || url.protocol === "https:";

    if (
      !validProtocol ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error("Public base URL storage tidak valid.");
    }

    return normalizedValue;
  } catch {
    throw new Error(
      "Public base URL storage harus berupa path lokal atau URL HTTP(S).",
    );
  }
}

// Memeriksa apakah karakter harus diganti saat sanitasi nama file.
function karakterNamaFileTidakValid(karakter: string): boolean {
  const kode = karakter.codePointAt(0);

  if (kode === undefined) {
    return true;
  }

  const karakterKontrol = kode <= 0x1f || kode === 0x7f;

  const karakterTerlarang = '<>:"|?*'.includes(karakter);

  return karakterKontrol || karakterTerlarang;
}

// Mengganti karakter yang tidak aman pada nama file.
function bersihkanKarakterNamaFile(value: string): string {
  const hasil: string[] = [];

  for (const karakter of value) {
    hasil.push(karakterNamaFileTidakValid(karakter) ? "_" : karakter);
  }

  return hasil.join("");
}

// Merapikan whitespace tanpa regular expression.
function rapikanWhitespaceNamaFile(value: string): string {
  const hasil: string[] = [];
  let spasiMenunggu = false;

  for (const karakter of value) {
    if (karakter.trim().length === 0) {
      if (hasil.length > 0) {
        spasiMenunggu = true;
      }

      continue;
    }

    if (spasiMenunggu) {
      hasil.push(" ");
      spasiMenunggu = false;
    }

    hasil.push(karakter);
  }

  return hasil.join("");
}

// Implementasi local storage provider.
export class LocalStorageProvider implements StorageProvider {
  private readonly rootDirectory: string;

  private readonly publicBaseUrl: string;

  private readonly maxFileSize: number;

  constructor(options: LocalStorageOptions) {
    if (!options.rootDirectory.trim()) {
      throw new Error("Direktori storage wajib diisi.");
    }

    this.rootDirectory = resolve(options.rootDirectory);

    this.publicBaseUrl = normalizePublicBaseUrl(options.publicBaseUrl);

    this.maxFileSize = options.maxFileSize;

    if (!Number.isSafeInteger(this.maxFileSize) || this.maxFileSize <= 0) {
      throw new Error("Batas ukuran file storage tidak valid.");
    }
  }

  // Membersihkan nama asli file tanpa menggunakannya sebagai nama penyimpanan.
  private sanitasiNamaFile(originalName: string): string {
    const namaAsli = originalName.replaceAll("\\", "/").split("/").pop() ?? "";

    const namaBersih = bersihkanKarakterNamaFile(namaAsli);

    const nama = rapikanWhitespaceNamaFile(namaBersih).trim().slice(0, 180);

    return nama || "file";
  }

  // Memeriksa signature file berdasarkan MIME type.
  private validasiSignature(buffer: Buffer, mimeType: string): boolean {
    switch (mimeType) {
      case "image/jpeg":
        return (
          buffer.length >= 3 &&
          buffer[0] === 0xff &&
          buffer[1] === 0xd8 &&
          buffer[2] === 0xff
        );

      case "image/png":
        return (
          buffer.length >= 8 &&
          buffer
            .subarray(0, 8)
            .equals(
              Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            )
        );

      case "image/webp":
        return (
          buffer.length >= 12 &&
          buffer.toString("ascii", 0, 4) === "RIFF" &&
          buffer.toString("ascii", 8, 12) === "WEBP"
        );

      case "image/avif": {
        if (buffer.length < 16 || buffer.toString("ascii", 4, 8) !== "ftyp") {
          return false;
        }

        const majorBrand = buffer.toString("ascii", 8, 12);

        const compatibleBrands = buffer.toString(
          "ascii",
          16,
          Math.min(buffer.length, 128),
        );

        return (
          majorBrand === "avif" ||
          majorBrand === "avis" ||
          compatibleBrands.includes("avif") ||
          compatibleBrands.includes("avis")
        );
      }

      case "application/pdf":
        return (
          buffer.length >= 5 &&
          buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))
        );

      default:
        return false;
    }
  }

  // Menghasilkan lokasi file yang aman di dalam direktori storage.
  private resolveKey(key: string): string {
    if (
      typeof key !== "string" ||
      key.length === 0 ||
      key.includes("\\") ||
      key.includes("\0") ||
      key.startsWith("/")
    ) {
      throw new AppError(
        "Lokasi file tidak valid.",
        400,
        "INVALID_STORAGE_KEY",
      );
    }

    const segments = key.split("/");

    if (
      segments.some(
        (segment) =>
          segment.length === 0 ||
          segment === "." ||
          segment === ".." ||
          !/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(segment),
      )
    ) {
      throw new AppError(
        "Lokasi file tidak valid.",
        400,
        "INVALID_STORAGE_KEY",
      );
    }

    const filePath = resolve(this.rootDirectory, ...segments);

    const relativePath = relative(this.rootDirectory, filePath);

    if (
      !relativePath ||
      relativePath === ".." ||
      relativePath.startsWith(`..${sep}`) ||
      isAbsolute(relativePath)
    ) {
      throw new AppError(
        "Akses lokasi file ditolak.",
        400,
        "STORAGE_PATH_TRAVERSAL_BLOCKED",
      );
    }

    return filePath;
  }

  // Membuat URL publik berdasarkan storage key.
  getPublicUrl(key: string): string {
    this.resolveKey(key);

    const encodedKey = key
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");

    return `${this.publicBaseUrl}/${encodedKey}`;
  }

  // Menyimpan file yang sudah divalidasi.
  async upload(input: UploadFileInput): Promise<StoredFile> {
    if (!Buffer.isBuffer(input.buffer)) {
      throw new AppError(
        "Konten file tidak valid.",
        400,
        "INVALID_FILE_BUFFER",
      );
    }

    if (input.buffer.length === 0) {
      throw new AppError("File tidak boleh kosong.", 400, "EMPTY_FILE");
    }

    if (input.buffer.length > this.maxFileSize) {
      throw new AppError(
        "Ukuran file melebihi batas yang diizinkan.",
        413,
        "FILE_TOO_LARGE",
      );
    }

    const mimeType = input.mimetype.trim().toLowerCase();

    const extension = MIME_TO_EXTENSION.get(mimeType);

    if (!extension) {
      throw new AppError(
        "Jenis file tidak didukung.",
        415,
        "UNSUPPORTED_FILE_TYPE",
      );
    }

    if (!this.validasiSignature(input.buffer, mimeType)) {
      throw new AppError(
        "Isi file tidak sesuai dengan tipe file yang dikirim.",
        400,
        "INVALID_FILE_SIGNATURE",
      );
    }

    const sekarang = new Date();

    const folderTanggal = [
      String(sekarang.getUTCFullYear()),
      String(sekarang.getUTCMonth() + 1).padStart(2, "0"),
    ].join("/");

    const key = `${folderTanggal}/${randomUUID()}${extension}`;

    const destination = this.resolveKey(key);

    try {
      await mkdir(dirname(destination), {
        recursive: true,
        mode: 0o700,
      });

      await writeFile(destination, input.buffer, {
        flag: "wx",
        mode: 0o600,
      });
    } catch {
      throw new AppError(
        "File gagal disimpan ke storage.",
        500,
        "STORAGE_WRITE_FAILED",
      );
    }

    return {
      key,
      originalName: this.sanitasiNamaFile(input.originalName),
      mimeType,
      size: input.buffer.length,
      publicUrl: this.getPublicUrl(key),
    };
  }

  // Membaca file dan mengembalikan stream.
  async read(key: string): Promise<StoredObject | null> {
    const filePath = this.resolveKey(key);

    try {
      const informasi = await lstat(filePath);

      if (!informasi.isFile() || informasi.isSymbolicLink()) {
        return null;
      }

      const extension = extname(filePath).toLowerCase();

      const mimeType = EXTENSION_TO_MIME.get(extension);

      if (!mimeType) {
        return null;
      }

      return {
        stream: createReadStream(filePath),
        mimeType,
        size: informasi.size,
      };
    } catch (error) {
      if (hasErrorCode(error, "ENOENT")) {
        return null;
      }

      throw new AppError(
        "File storage gagal dibaca.",
        500,
        "STORAGE_READ_FAILED",
      );
    }
  }

  // Menghapus file berdasarkan storage key.
  async delete(key: string): Promise<void> {
    const filePath = this.resolveKey(key);

    try {
      await unlink(filePath);
    } catch (error) {
      if (hasErrorCode(error, "ENOENT")) {
        return;
      }

      throw new AppError(
        "File gagal dihapus dari storage.",
        500,
        "STORAGE_DELETE_FAILED",
      );
    }
  }
}
