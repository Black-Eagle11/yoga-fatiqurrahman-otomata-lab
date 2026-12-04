
import {
  BITESHIP_BASE_URL,
  type BiteshipAreaSearchQuery,
  type BiteshipAreaSearchResponse,
  type BiteshipCancelOrderResponse,
  type BiteshipCreateOrderRequest,
  type BiteshipOrderResponse,
  type BiteshipRateRequest,
  type BiteshipRateResponse,
  type BiteshipTrackingResponse,
} from "./biteship.types.js";

import { BiteshipError } from "./biteship.errors.js";

// Metode HTTP yang digunakan oleh client Biteship.
type BiteshipHttpMethod = "GET" | "POST";

// Opsi konfigurasi client Biteship.
export interface BiteshipClientOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
}

// Opsi untuk setiap request HTTP.
interface BiteshipRequestOptions {
  body?: object;
  query?: Readonly<Record<string, string | undefined>>;
}

// Memastikan sebuah nilai merupakan object biasa.
function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

// Mengambil string yang tidak kosong dari sebuah nilai.
function ambilString(
  value: unknown,
): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const hasil = value.trim();

  return hasil.length > 0 ? hasil : undefined;
}

// Mengubah kode error penyedia menjadi string.
function ambilKodeError(
  payload: Record<string, unknown>,
): string | undefined {
  const code = payload.code ?? payload.error_code;

  if (typeof code === "string") {
    return ambilString(code);
  }

  if (typeof code === "number" && Number.isFinite(code)) {
    return String(code);
  }

  return undefined;
}

// Mengambil request ID dari header respons.
function ambilRequestId(response: Response): string | undefined {
  return ambilString(response.headers.get("x-request-id"));
}

// Menghapus seluruh garis miring di akhir URL.
function hapusGarisMiringAkhir(value: string): string {
  let hasil = value;

  while (hasil.endsWith("/")) {
    hasil = hasil.slice(0, -1);
  }

  return hasil;
}

// Menghapus garis miring di awal path.
function hapusGarisMiringAwal(value: string): string {
  let hasil = value;

  while (hasil.startsWith("/")) {
    hasil = hasil.slice(1);
  }

  return hasil;
}

// Membuat URL request beserta query parameter.
function buatRequestUrl(
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, string | undefined>>,
): URL {
  const pathBersih = hapusGarisMiringAwal(path);

  if (pathBersih.length === 0) {
    throw new BiteshipError(
      "Path request Biteship tidak boleh kosong.",
      {
        kind: "CONFIGURATION",
        retryable: false,
      },
    );
  }

  const url = new URL(`${baseUrl}/${pathBersih}`);

  if (query !== undefined) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value.length > 0) {
        url.searchParams.set(key, value);
      }
    }
  }

  return url;
}

// Mengambil informasi request ID secara aman untuk error.
function buatRequestIdOption(
  requestId: string | undefined,
): { requestId: string } | Record<string, never> {
  if (requestId === undefined) {
    return {};
  }

  return { requestId };
}

// Mengambil kode error secara aman untuk error.
function buatProviderCodeOption(
  providerCode: string | undefined,
): { providerCode: string } | Record<string, never> {
  if (providerCode === undefined) {
    return {};
  }

  return { providerCode };
}

// Client HTTP untuk komunikasi dengan API Biteship.
export class BiteshipClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(options: BiteshipClientOptions) {
    // Memastikan API key tersedia.
    const apiKey = options.apiKey.trim();

    if (apiKey.length === 0) {
      throw new BiteshipError(
        "API key Biteship belum dikonfigurasi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    // Memastikan timeout merupakan bilangan bulat yang valid.
    const timeoutMs = options.timeoutMs ?? 15_000;

    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1_000) {
      throw new BiteshipError(
        "Timeout Biteship harus berupa bilangan bulat minimal 1000 ms.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    // Memvalidasi base URL penyedia.
    const baseUrl = (options.baseUrl ?? BITESHIP_BASE_URL).trim();

    let parsedBaseUrl: URL;

    try {
      parsedBaseUrl = new URL(baseUrl);
    } catch (error) {
      throw new BiteshipError(
        "Base URL Biteship tidak valid.",
        {
          kind: "CONFIGURATION",
          retryable: false,
          cause: error,
        },
      );
    }

    // Hanya mengizinkan protokol HTTP dan HTTPS.
    if (
      parsedBaseUrl.protocol !== "https:" &&
      parsedBaseUrl.protocol !== "http:"
    ) {
      throw new BiteshipError(
        "Base URL Biteship harus menggunakan HTTP atau HTTPS.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    // Mencegah penggunaan kredensial pada base URL.
    if (
      parsedBaseUrl.username.length > 0 ||
      parsedBaseUrl.password.length > 0
    ) {
      throw new BiteshipError(
        "Base URL Biteship tidak boleh memuat kredensial.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    // Query dan fragment tidak diperbolehkan pada base URL.
    if (
      parsedBaseUrl.search.length > 0 ||
      parsedBaseUrl.hash.length > 0
    ) {
      throw new BiteshipError(
        "Base URL Biteship tidak boleh memiliki query atau fragment.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    // Menyimpan konfigurasi client.
    this.apiKey = apiKey;

    this.baseUrl = hapusGarisMiringAkhir(
      parsedBaseUrl.toString(),
    );

    this.timeoutMs = timeoutMs;
    this.fetcher = options.fetcher ?? fetch;
  }

  // Mengirim request HTTP ke API Biteship.
  private async request<T>(
    method: BiteshipHttpMethod,
    path: string,
    options: BiteshipRequestOptions = {},
  ): Promise<T> {
    // Membuat URL request.
    const url = buatRequestUrl(
      this.baseUrl,
      path,
      options.query,
    );

    // Menyiapkan header autentikasi.
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${this.apiKey}`,
    };

    // Menyiapkan konfigurasi request.
    const requestInit: RequestInit = {
      method,
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
    };

    // Menambahkan body hanya untuk request yang membutuhkannya.
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      requestInit.body = JSON.stringify(options.body);
    }

    // Mengirim request ke Biteship.
    let response: Response;

    try {
      response = await this.fetcher(url, requestInit);
    } catch (error) {
      // Mendeteksi request yang dihentikan karena timeout.
      if (
        error instanceof Error &&
        (
          error.name === "AbortError" ||
          error.name === "TimeoutError"
        )
      ) {
        throw new BiteshipError(
          "Request ke Biteship melewati batas waktu.",
          {
            kind: "TIMEOUT",
            retryable: true,
            cause: error,
          },
        );
      }

      // Menangani kegagalan koneksi atau jaringan.
      throw new BiteshipError(
        "Tidak dapat terhubung ke layanan Biteship.",
        {
          kind: "NETWORK",
          retryable: true,
          cause: error,
        },
      );
    }

    // Mengambil isi respons sebagai teks.
    let rawResponse: string;

    try {
      rawResponse = await response.text();
    } catch (error) {
      throw new BiteshipError(
        "Gagal membaca respons dari Biteship.",
        {
          kind: "NETWORK",
          statusCode: response.status,
          retryable: response.status >= 500,
          ...buatRequestIdOption(ambilRequestId(response)),
          cause: error,
        },
      );
    }

    // Mengubah respons JSON menjadi data yang belum dipercaya.
    let payload: unknown;

    try {
      payload =
        rawResponse.trim().length > 0
          ? (JSON.parse(rawResponse) as unknown)
          : {};
    } catch (error) {
      throw new BiteshipError(
        "Biteship mengembalikan respons JSON yang tidak valid.",
        {
          kind: "PROTOCOL",
          statusCode: response.status,
          retryable: response.status >= 500,
          ...buatRequestIdOption(ambilRequestId(response)),
          cause: error,
        },
      );
    }

    // Memastikan respons menggunakan format object.
    if (!isRecord(payload)) {
      throw new BiteshipError(
        "Format respons Biteship tidak sesuai.",
        {
          kind: "PROTOCOL",
          statusCode: response.status,
          retryable: response.status >= 500,
          ...buatRequestIdOption(ambilRequestId(response)),
          details: payload,
        },
      );
    }

    // Mengambil informasi error dari respons penyedia.
    const providerCode = ambilKodeError(payload);

    const requestId =
      ambilString(payload.request_id) ??
      ambilRequestId(response);

    // Menangani HTTP error dan business error dari Biteship.
    if (!response.ok || payload.success === false) {
      const message =
        ambilString(payload.message) ??
        `Request Biteship gagal dengan status HTTP ${response.status}.`;

      throw new BiteshipError(
        message,
        {
          kind: response.ok ? "API" : "HTTP",
          statusCode: response.status,
          ...buatProviderCodeOption(providerCode),
          ...buatRequestIdOption(requestId),
          details: payload.errors ?? payload.error ?? payload,
          retryable:
            response.status === 429 ||
            response.status >= 500,
        },
      );
    }

    // Mengembalikan data untuk diproses oleh mapper.
    return payload as T;
  }

  // Mencari area berdasarkan nama wilayah.
  async cariArea(
    query: BiteshipAreaSearchQuery,
  ): Promise<BiteshipAreaSearchResponse> {
    const kataKunci = query.input.trim();

    if (kataKunci.length === 0) {
      throw new BiteshipError(
        "Kata kunci pencarian area wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    return this.request<BiteshipAreaSearchResponse>(
      "GET",
      "/v1/maps/areas",
      {
        query: {
          input: kataKunci,
          countries: query.countries ?? "ID",
          type: query.type,
        },
      },
    );
  }

  // Mengambil pilihan tarif dari berbagai kurir.
  async cekTarif(
    input: BiteshipRateRequest,
  ): Promise<BiteshipRateResponse> {
    return this.request<BiteshipRateResponse>(
      "POST",
      "/v1/rates/couriers",
      {
        body: input,
      },
    );
  }

  // Membuat order pengiriman baru di Biteship.
  async buatOrder(
    input: BiteshipCreateOrderRequest,
  ): Promise<BiteshipOrderResponse> {
    return this.request<BiteshipOrderResponse>(
      "POST",
      "/v1/orders",
      {
        body: input,
      },
    );
  }

  // Mengambil detail order berdasarkan ID Biteship.
  async ambilOrder(
    idOrder: string,
  ): Promise<BiteshipOrderResponse> {
    const id = idOrder.trim();

    if (id.length === 0) {
      throw new BiteshipError(
        "ID order Biteship wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    return this.request<BiteshipOrderResponse>(
      "GET",
      `/v1/orders/${encodeURIComponent(id)}`,
    );
  }

  // Membatalkan order pengiriman di Biteship.
  async batalkanOrder(
    idOrder: string,
  ): Promise<BiteshipCancelOrderResponse> {
    const id = idOrder.trim();

    if (id.length === 0) {
      throw new BiteshipError(
        "ID order Biteship wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    return this.request<BiteshipCancelOrderResponse>(
      "POST",
      `/v1/orders/${encodeURIComponent(id)}/cancel`,
    );
  }

  // Mengambil informasi tracking berdasarkan tracking ID.
  async lacakPengiriman(
    idTracking: string,
  ): Promise<BiteshipTrackingResponse> {
    const id = idTracking.trim();

    if (id.length === 0) {
      throw new BiteshipError(
        "Tracking ID Biteship wajib diisi.",
        {
          kind: "CONFIGURATION",
          retryable: false,
        },
      );
    }

    return this.request<BiteshipTrackingResponse>(
      "GET",
      `/v1/trackings/${encodeURIComponent(id)}`,
    );
  }
}
