import {
  HttpException,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

export interface DbError {
  message: string;
  code?: string;
}

const logger = new Logger('Database');

/** True when the request never reached Postgres (DNS failure, paused project, timeout). */
export function isDbUnreachable(error: DbError): boolean {
  return (
    !error.code &&
    /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|network|abort/i.test(
      error.message,
    )
  );
}

/**
 * Logs the real database error and returns a client-safe exception: 503 when
 * the database cannot be reached, 500 otherwise.
 */
export function dbException(error: DbError, message: string): HttpException {
  logger.error(`${message}: ${error.message}`);
  return isDbUnreachable(error)
    ? new ServiceUnavailableException('Service temporarily unavailable')
    : new InternalServerErrorException(message);
}
