import type { Readable } from "node:stream";

export interface UploadFileInput {
  buffer: Buffer;
  originalName: string;
  mimetype: string;
}

export interface StoredFile {
  key: string;
  originalName: string;
  mimeType: string;
  size: number;
  publicUrl: string;
}

export interface StoredObject {
  stream: Readable;
  mimeType: string;
  size: number;
}

export interface StorageProvider {
  upload(input: UploadFileInput): Promise<StoredFile>;

  delete(key: string): Promise<void>;

  getPublicUrl(key: string): string;

  read(key: string): Promise<StoredObject | null>;
}

export interface LocalStorageOptions {
  rootDirectory: string;
  publicBaseUrl: string;
  maxFileSize: number;
}
