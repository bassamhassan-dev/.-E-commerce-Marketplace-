import { ERROR_DEFINITIONS } from './error-codes.js';

/**
 * Operational error with a stable machine-readable code.
 * Anything that is not an AppError is a bug and becomes INTERNAL_ERROR.
 */
export class AppError extends Error {
  constructor(code, message, { status, details, cause, expose } = {}) {
    const definition = ERROR_DEFINITIONS[code] ?? ERROR_DEFINITIONS.INTERNAL_ERROR;
    super(message ?? definition.message);

    this.name = 'AppError';
    this.code = ERROR_DEFINITIONS[code] ? code : 'INTERNAL_ERROR';
    this.status = status ?? definition.status;
    this.details = details;
    // A 5xx usually means a bug and its message stays in the log. The few that
    // name a missing setting the caller can fix say so, and opt in here.
    this.expose = expose ?? this.status < 500;

    if (cause) this.cause = cause;
    Error.captureStackTrace?.(this, AppError);
  }

  static validation(details, message) {
    return new AppError('VALIDATION_ERROR', message, { details });
  }

  static unauthenticated(code = 'UNAUTHENTICATED', message) {
    return new AppError(code, message);
  }

  static forbidden(code = 'FORBIDDEN', message) {
    return new AppError(code, message);
  }

  static notFound(code = 'NOT_FOUND', message) {
    return new AppError(code, message);
  }

  static conflict(code = 'DUPLICATE_KEY', message) {
    return new AppError(code, message);
  }

  static internal(cause) {
    return new AppError('INTERNAL_ERROR', undefined, { cause });
  }
}
