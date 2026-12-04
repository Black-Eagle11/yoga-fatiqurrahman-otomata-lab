// Jenis kesalahan yang dapat terjadi saat mengakses Biteship.
export type BiteshipErrorKind =
  | "CONFIGURATION"
  | "NETWORK"
  | "TIMEOUT"
  | "HTTP"
  | "API"
  | "PROTOCOL";

// Informasi tambahan kesalahan Biteship.
export interface BiteshipErrorOptions {
  kind: BiteshipErrorKind;
  statusCode?: number;
  providerCode?: string;
  requestId?: string;
  details?: unknown;
  retryable?: boolean;
  cause?: unknown;
}

// Kesalahan khusus integrasi Biteship.
export class BiteshipError extends Error {
  readonly kind: BiteshipErrorKind;
  readonly statusCode: number | undefined;
  readonly providerCode: string | undefined;
  readonly requestId: string | undefined;
  readonly details: unknown;
  readonly retryable: boolean;

  constructor(
    message: string,
    options: BiteshipErrorOptions,
  ) {
    super(
      message,
      options.cause === undefined
        ? undefined
        : {
            cause: options.cause,
          },
    );

    this.name = "BiteshipError";

    this.kind = options.kind;
    this.statusCode = options.statusCode;
    this.providerCode = options.providerCode;
    this.requestId = options.requestId;
    this.details = options.details;
    this.retryable = options.retryable ?? false;

    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// Memastikan sebuah error berasal dari integrasi Biteship.
export function isBiteshipError(
  error: unknown,
): error is BiteshipError {
  return error instanceof BiteshipError;
}

// Membuat error konfigurasi Biteship.
export function buatBiteshipConfigurationError(
  message: string,
): BiteshipError {
  return new BiteshipError(message, {
    kind: "CONFIGURATION",
    retryable: false,
  });
}
