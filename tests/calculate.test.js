import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/calculate.js';
import { RULES } from '../src/rules.js';
import { sanitize, lockValue } from '../src/inputs.js';
import { acceptRate, fetchRate } from '../src/rates.js';

const base = { currency: 'ILS', period: 'annual', sector: 'private' };
const calc = (o) => calculate({ ...base, ...o }, RULES);
const taxFor = (taxableTarget) => calc({ salary: taxableTarget + 36000 }).tax / 100;

test('salary 0 gives zero tax and no errors', () => {
  const r = calc({ salary: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.tax, 0);
  assert.equal(r.takeHomeAnnual, 0);
  assert.equal(r.effectiveRateBp, 0);
  assert.equal(calculate({}, RULES).ok, true);
  assert.equal(calculate(undefined, RULES).ok, true);
});

test('bracket boundaries 75,000 / 150,000 / 150,001', () => {
  assert.equal(taxFor(75000), 3750);
  assert.equal(taxFor(150000), 3750 + 7500);
  assert.equal(taxFor(150001), 3750 + 7500 + 0.15);
});

test('worked example: 10,000 per month, private, no deductions', () => {
  const r = calc({ salary: 10000, period: 'monthly' });
  assert.equal(r.gross, 12000000);
  assert.equal(r.taxable, 8400000);
  assert.equal(r.tax, 465000);
  assert.equal(r.takeHomeAnnual, 11535000);
  assert.equal(r.takeHomeMonthly, 961250);
});

test('taxable income never goes below zero', () => {
  const r = calc({ salary: 20000 });
  assert.equal(r.taxable, 0);
  assert.equal(r.tax, 0);
});

test('transportation capped at 10% for private, zero for public', () => {
  const p = calc({ salary: 100000, transport: 50000 });
  assert.equal(p.deductions.transport, 1000000);
  assert.ok(p.notes.includes('transportCapped'));
  const low = calc({ salary: 100000, transport: 3000 });
  assert.equal(low.deductions.transport, 300000);
  const pub = calc({ salary: 100000, transport: 5000, sector: 'public' });
  assert.equal(pub.deductions.transport, 0);
});

test('students: two gives 12,000, a third is capped', () => {
  assert.equal(calc({ salary: 100000, students: 2 }).deductions.education, 1200000);
  const three = calc({ salary: 100000, students: 3 });
  assert.equal(three.students, 2);
  assert.ok(three.notes.includes('studentsCapped'));
});

test('housing interest capped at 4,000, one-time 30,000 only when ticked', () => {
  assert.equal(calc({ salary: 100000, housingInterest: 9000 }).deductions.housing, 400000);
  assert.equal(calc({ salary: 100000, housingInterest: 1000, houseBuilding: true }).deductions.housing, 100000 + 3000000);
});

test('funds are deducted in full and reduce take-home', () => {
  const r = calc({ salary: 100000, funds: 5000 });
  assert.equal(r.deductions.funds, 500000);
  assert.equal(r.takeHomeAnnual, r.gross - r.tax - 500000);
});

test('hostile values are cleaned or treated as zero', () => {
  const r = calc({ salary: 'abc', transport: -5, funds: NaN, housingInterest: Infinity, students: -2 });
  assert.equal(r.ok, true);
  assert.equal(r.gross, 0);
  assert.equal(calc({ salary: 1e12 }).gross, 10000000 * 100);
});

test('foreign currency: converted, fixed legal amounts not converted', () => {
  const usd = calculate({ ...base, currency: 'USD', rate: 4, salary: 50000, students: 1 }, RULES);
  assert.equal(usd.gross, 20000000);
  assert.equal(usd.deductions.education, 600000); // 6,000 ILS regardless of rate
  assert.equal(usd.deductions.resident, 3600000);
  const other = calculate({ ...base, currency: 'USD', rate: 2, salary: 100000, students: 1 }, RULES);
  assert.equal(other.deductions.education, 600000);
  const housing = calculate({ ...base, currency: 'USD', rate: 4, salary: 50000, housingInterest: 5000 }, RULES);
  assert.equal(housing.deductions.housingInterest, 400000); // cap is ILS
});

test('missing or invalid rate for a foreign currency is rejected', () => {
  for (const rate of [undefined, 0, -1, NaN, 5000, '3.3x']) {
    const r = calculate({ ...base, currency: 'USD', rate, salary: 1000 }, RULES);
    assert.equal(r.ok, false);
  }
});

test('JOD sanity: pegged near 0.709 USD', () => {
  const usdIls = 3.31;
  const jodIls = usdIls / 0.709;
  const r = calculate({ ...base, currency: 'JOD', rate: jodIls, salary: 1000 }, RULES);
  assert.ok(Math.abs(r.gross / 100 - 1000 * jodIls) < 0.1); // the rate is rounded to 4 decimals
});

test('input locking: letters, symbols, negatives, scientific notation', () => {
  assert.equal(sanitize('12abc3', 2), '123');
  assert.equal(sanitize('-5', 2), '5');
  assert.equal(sanitize('1e9', 2), '19');
  assert.equal(sanitize('Infinity', 2), '');
  assert.equal(sanitize('NaN', 2), '');
  assert.equal(sanitize('1.2.3', 2), '1.23');
  assert.equal(sanitize('1.23456', 2), '1.23');
  assert.equal(sanitize('1.23456', 4), '1.2345');
  assert.equal(sanitize('<script>', 2), '');
});

test('Arabic-Indic digits are converted', () => {
  assert.equal(sanitize('١٢٣٤٫٥٠', 2), '1234.50');
  assert.equal(sanitize('۱۲۳', 2), '123');
});

test('maximum is enforced', () => {
  const lim = { max: 10000000, decimals: 2 };
  assert.equal(lockValue('10000000', lim), '10000000');
  assert.equal(lockValue('10000001', lim), null);
  assert.equal(lockValue('1000000000', lim), null);
});

test('rate responses: zero, negative, text, absurd are rejected', () => {
  for (const v of [0, -1, '3.3', NaN, Infinity, 1e9, null, undefined, 0.00001]) assert.equal(acceptRate(v), null);
  assert.equal(acceptRate(3.31), 3.31);
});

test('fetchRate falls through failing sources and sends only a currency code', async () => {
  const urls = [];
  const fetchFn = async (url, opts) => {
    urls.push(url);
    assert.equal(opts.method, 'GET');
    assert.equal(opts.credentials, 'omit');
    if (url.includes('bad')) throw new Error('down');
    return { ok: true, json: async () => ({ r: 3.5 }) };
  };
  const sources = [
    { name: 'bad', url: (f) => `https://bad.example/${f}`, parse: () => 1 },
    { name: 'zero', url: (f) => `https://zero.example/${f}`, parse: () => 0 },
    { name: 'good', url: (f) => `https://good.example/${f}`, parse: (j) => j.r },
  ];
  const got = await fetchRate('USD', 'ILS', fetchFn, sources);
  assert.deepEqual(got, { rate: 3.5, source: 'good' });
  assert.equal(urls.length, 3);
  assert.equal(await fetchRate('ILS', 'ILS', fetchFn, sources), null);
  const none = await fetchRate('USD', 'ILS', async () => { throw new Error('offline'); }, sources);
  assert.equal(none, null);
});

test('transportation as a percent of salary', () => {
  const r = calc({ salary: 100000, transport: 4, transportMode: 'percent' });
  assert.equal(r.transportEntered, 400000);
  assert.equal(r.deductions.transport, 400000);
  const over = calc({ salary: 100000, transport: 25, transportMode: 'percent' });
  assert.equal(over.deductions.transport, 1000000);
  assert.ok(over.notes.includes('transportCapped'));
  assert.equal(calc({ salary: 100000, transport: 500, transportMode: 'percent' }).transportEntered, 10000000);
  assert.equal(calc({ salary: 100000, transport: 5, transportMode: 'percent', sector: 'public' }).deductions.transport, 0);
  // percent of salary does not depend on the currency rate
  const usd = calculate({ ...base, currency: 'USD', rate: 4, salary: 25000, transport: 4, transportMode: 'percent' }, RULES);
  assert.equal(usd.deductions.transport, 400000);
});
