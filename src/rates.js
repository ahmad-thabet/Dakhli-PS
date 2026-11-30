// Exchange rate fetching. The only network calls in the app: read-only GETs
// that send a currency code and nothing else. Keep every origin here and in
// the connect-src of vercel.json.
import { LIMITS, CURRENCIES } from './rules.js';

export const SOURCES = [
  {
    name: 'Frankfurter',
    url: (from, to) => `https://api.frankfurter.dev/v2/rates?base=${from}&quotes=${to}`,
    parse: (json, to) => {
      const row = Array.isArray(json) ? json.find((r) => r && r.quote === to) : null;
      return row ? row.rate : undefined;
    },
  },
  {
    name: 'ExchangeRate-API',
    url: (from) => `https://open.er-api.com/v6/latest/${from}`,
    parse: (json, to) => (json && json.result === 'success' && json.rates ? json.rates[to] : undefined),
  },
];
export const TIMEOUT_MS = 5000;

// Untrusted input: accept only a finite number in the allowed range.
export function acceptRate(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= LIMITS.rateMin && value <= LIMITS.rateMax
    ? value
    : null;
}

// Returns { rate, source } or null if every source failed.
export async function fetchRate(from, to = 'ILS', fetchFn = globalThis.fetch, sources = SOURCES) {
  if (!CURRENCIES.includes(from) || from === to) return null;
  for (const src of sources) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetchFn(src.url(from, to), {
        method: 'GET',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: ctrl.signal,
      });
      if (!res.ok) continue;
      const rate = acceptRate(src.parse(await res.json(), to));
      if (rate !== null) return { rate, source: src.name };
    } catch {
      // try the next source
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
