const MAX_LIMIT = 100;

/** Turns raw query values into a safe page/limit and the matching row range. */
export function paginate(page: unknown, limit: unknown, defaultLimit = 10) {
  const toInt = (value: unknown, fallback: number) => {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= 1 ? n : fallback;
  };
  const safePage = toInt(page, 1);
  const safeLimit = Math.min(toInt(limit, defaultLimit), MAX_LIMIT);
  const from = (safePage - 1) * safeLimit;
  return { page: safePage, limit: safeLimit, from, to: from + safeLimit - 1 };
}
