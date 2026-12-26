import { Transform } from 'class-transformer';

/** "Ana@Example.com " and "ana@example.com" are the same mailbox. */
export const NormalizeEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
