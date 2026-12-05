import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { TEXT } from '../src/i18n.js';
import { SOURCES } from '../src/rates.js';
import { CURRENCIES } from '../src/rules.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html');
const app = read('src/app.js');

test('Arabic and English have the same keys and the same kinds of values', () => {
  const ar = Object.keys(TEXT.ar).sort();
  const en = Object.keys(TEXT.en).sort();
  assert.deepEqual(ar, en);
  for (const k of ar) assert.equal(typeof TEXT.ar[k], typeof TEXT.en[k], k);
});

test('no text value is empty', () => {
  for (const lang of ['ar', 'en'])
    for (const [k, v] of Object.entries(TEXT[lang]))
      if (typeof v === 'string') assert.ok(v.trim().length > 0, `${lang}.${k}`);
});

test('every element app.js looks up by id exists in index.html', () => {
  const ids = new Set([...app.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size > 10);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
});

test('page loads only local scripts, styles and icons', () => {
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)) {
    const u = m[1];
    assert.ok(!/^(https?:)?\/\//.test(u), `external reference: ${u}`);
    if (!u.startsWith('#')) assert.ok(existsSync(new URL('../' + u, import.meta.url)), `missing file: ${u}`);
  }
});

test('CSP connect-src allows exactly the exchange-rate origins', () => {
  const csp = JSON.parse(read('vercel.json')).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
  const connect = csp.match(/connect-src ([^;]+)/)[1].split(' ').sort();
  const origins = SOURCES.map((s) => new URL(s.url('USD', 'ILS')).origin).sort();
  assert.deepEqual(connect, origins);
  assert.match(csp, /default-src 'none'/);
});

test('source code never touches browser storage or cookies', () => {
  for (const f of readdirSync(new URL('../src', import.meta.url))) {
    const code = read('src/' + f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML|location\.(hash|search)/, f);
  }
});

test('supported currencies include ILS and the foreign ones', () => {
  for (const c of ['ILS', 'USD', 'EUR', 'JOD']) assert.ok(CURRENCIES.includes(c), c);
});

test('README links to existing screenshots and both languages', () => {
  for (const f of ['README.md', 'README.ar.md']) {
    const text = read(f);
    for (const m of text.matchAll(/docs\/screenshots\/[a-z-]+\.png/g)) assert.ok(existsSync(new URL('../' + m[0], import.meta.url)), m[0]);
    assert.match(text, /actions\/workflows\/test\.yml\/badge\.svg/);
  }
});

test('security headers: CSP blocks plugins, framing and cross-origin access', () => {
  const headers = JSON.parse(read('vercel.json')).headers[0].headers;
  const get = (k) => headers.find((h) => h.key === k)?.value;
  assert.match(get('Content-Security-Policy'), /object-src 'none'/);
  assert.match(get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.doesNotMatch(get('Content-Security-Policy'), /unsafe-inline|unsafe-eval|\*/);
  assert.equal(get('X-Content-Type-Options'), 'nosniff');
  assert.equal(get('Cross-Origin-Opener-Policy'), 'same-origin');
  assert.equal(get('Cross-Origin-Resource-Policy'), 'same-origin');
  assert.equal(get('X-Frame-Options'), 'DENY');
});

test('CI workflow uses read-only token permissions', () => {
  assert.match(read('.github/workflows/test.yml'), /permissions:\s*\n\s+contents: read/);
});
