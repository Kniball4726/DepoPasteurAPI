export interface ErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ErrorDetail[];

  constructor(statusCode: number, code: string, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  static badRequest(code: string, message: string, details?: ErrorDetail[]): AppError {
    return new AppError(400, code, message, details);
  }

  static unauthorized(code = 'UNAUTHORIZED', message = 'No autenticado.'): AppError {
    return new AppError(401, code, message);
  }

  static forbidden(
    code = 'FORBIDDEN',
    message = 'No tienes permisos para realizar esta acción.',
  ): AppError {
    return new AppError(403, code, message);
  }

  static notFound(code: string, message: string): AppError {
    return new AppError(404, code, message);
  }

  static conflict(code: string, message: string): AppError {
    return new AppError(409, code, message);
  }

  static payloadTooLarge(code = 'FILE_TOO_LARGE', message = 'El archivo excede el límite.'): AppError {
    return new AppError(413, code, message);
  }

  static unsupportedMediaType(
    code = 'UNSUPPORTED_MEDIA_TYPE',
    message = 'Tipo de archivo no soportado.',
  ): AppError {
    return new AppError(415, code, message);
  }

  static unprocessable(code: string, message: string): AppError {
    return new AppError(422, code, message);
  }
}
