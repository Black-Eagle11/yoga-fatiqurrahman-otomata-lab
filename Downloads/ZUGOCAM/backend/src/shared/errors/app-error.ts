export interface AppErrorOptions {
  statusCode?: number;
  code?: string;
  details?: unknown;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: unknown;

  constructor(
    message: string,
    statusCode?: number,
    code?: string,
    details?: unknown,
  );

  constructor(message: string, options?: AppErrorOptions);

  constructor(
    message: string,
    statusOrOptions: number | AppErrorOptions = 500,
    code = "INTERNAL_SERVER_ERROR",
    details?: unknown,
  ) {
    super(message);

    const statusCode =
      typeof statusOrOptions === "number"
        ? statusOrOptions
        : (statusOrOptions.statusCode ?? 500);

    const errorCode =
      typeof statusOrOptions === "number"
        ? code
        : (statusOrOptions.code ?? "INTERNAL_SERVER_ERROR");

    const errorDetails =
      typeof statusOrOptions === "number" ? details : statusOrOptions.details;

    if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
      throw new RangeError(
        "AppError membutuhkan HTTP status code antara 400 sampai 599.",
      );
    }

    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = errorCode;
    this.details = errorDetails;

    Object.setPrototypeOf(this, new.target.prototype);

    Error.captureStackTrace?.(this, AppError);
  }
}
