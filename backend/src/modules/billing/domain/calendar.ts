const TEHRAN_TZ = 'Asia/Tehran';

/** Calendar day in Asia/Tehran as YYYY-MM-DD. */
export function tehranDayKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
