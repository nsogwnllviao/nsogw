/** Global ceiling so ordinary browsing is not blocked. */
export const DEFAULT_RATE_LIMIT = { ttl: 60_000, limit: 120 } as const;

/** Brute-force ceiling for unauthenticated identity routes. */
export const AUTH_RATE_LIMIT = { ttl: 60_000, limit: 10 } as const;

/** Burst ceiling for LLM-costing chat turns. Daily quota is the hard product cap. */
export const CHAT_RATE_LIMIT = { ttl: 60_000, limit: 20 } as const;

/** Exam answer autosave; clients should debounce well below this ceiling. */
export const EXAM_AUTOSAVE_RATE_LIMIT = { ttl: 60_000, limit: 60 } as const;

export const RATE_LIMIT_CODE = 'RATE_LIMIT';

export const RATE_LIMIT_MESSAGE =
  'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.';
