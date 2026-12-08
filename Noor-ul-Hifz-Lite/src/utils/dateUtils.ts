export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function addDaysISO(iso: string, delta: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + delta);
  return formatDateISO(dt);
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getYesterdayISO(): string {
  return addDaysISO(getTodayISO(), -1);
}

export function getStartOfWeekISO(baseISO = getTodayISO()): string {
  const dt = parseISODate(baseISO);
  const day = dt.getDay(); // 0 = Sun
  dt.setDate(dt.getDate() - day);
  return formatDateISO(dt);
}

export function getStartOfMonthISO(baseISO = getTodayISO()): string {
  const dt = parseISODate(baseISO);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`;
}

export function formatReadableDate(iso: string, locale = 'en'): string {
  try {
    const dt = parseISODate(iso);
    const localeTag =
      locale === 'ur'
        ? 'ur-PK'
        : locale === 'ar'
          ? 'ar-SA'
          : locale === 'zh'
            ? 'zh-CN'
            : 'en-US';
    return dt.toLocaleDateString(localeTag, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}
