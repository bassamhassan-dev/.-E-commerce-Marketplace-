import { ZodError } from 'zod';
import { AppError } from '../errors/app-error.js';

function fromZod(error) {
  return AppError.validation(
    error.issues.map((issue) => ({
      field: issue.path.join('.') || '(root)',
      message: issue.message,
    })),
    'Request validation failed',
  );
}

function normalizeError(error) {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return fromZod(error);

  // Mongoose validation
  if (error?.name === 'ValidationError' && error.errors) {
    return AppError.validation(
      Object.entries(error.errors).map(([field, issue]) => ({ field, message: issue.message })),
      'Request validation failed',
    );
  }

  // Bad ObjectId and friends
  if (error?.name === 'CastError') {
    return AppError.validation([{ field: error.path, message: `Invalid ${error.kind}` }]);
  }

  // Unique index violation
  if (error?.code === 11000) {
    const fields = Object.keys(error.keyValue ?? {});
    return new AppError('DUPLICATE_KEY', undefined, {
      details: fields.map((field) => ({ field, message: 'already taken' })),
    });
  }

  // jsonwebtoken
  if (error?.name === 'TokenExpiredError') return new AppError('TOKEN_EXPIRED');
  if (error?.name === 'JsonWebTokenError') return new AppError('INVALID_TOKEN');

  // Body parser
  if (error instanceof SyntaxError && 'body' in error) {
    return AppError.validation([{ field: 'body', message: 'Body is not valid JSON' }]);
  }

  // Mongoose lost the connection
  if (error?.name === 'MongooseError' || error?.name === 'MongoNetworkError') {
    return new AppError('DATABASE_UNAVAILABLE', undefined, { cause: error });
  }

  return AppError.internal(error);
}

export function notFoundHandler(req, _res, next) {
  next(new AppError('ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const appError = normalizeError(error);
  const log = req.log;
  const context = {
    requestId: req.id,
    code: appError.code,
    status: appError.status,
    method: req.method,
    url: req.originalUrl,
    userId: req.user?.id,
  };

  if (appError.status >= 500) {
    log?.error({ ...context, err: error }, appError.message);
  } else {
    log?.warn(context, appError.message);
  }

  const body = {
    error: {
      code: appError.code,
      message: appError.expose ? appError.message : 'Something went wrong',
      ...(appError.details ? { details: appError.details } : {}),
    },
    requestId: req.id,
  };

  return res.status(appError.status).json(body);
}
