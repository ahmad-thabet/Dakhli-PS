// Connects the page to the calculator. State lives in memory only.
// No storage, no URL state, no console logging of inputs. Text is set with
// textContent only, never innerHTML.
import { RULES, CURRENCIES, LIMITS } from './rules.js';
import { calculate } from './calculate.js';
import { fetchRate, acceptRate } from './rates.js';
import { lockInput, toNumber, lockValue } from './inputs.js';
import { TEXT } from './i18n.js';

const $ = (id) => document.getElementById(id);
const state = { lang: 'ar', theme: matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark', rate: { source: null, fetchedAt: null, manual: false, failed: false, loading: false } };
let fetchSeq = 0;

const money = (agorot) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(agorot / 100);
const plain = (n) => new Intl.NumberFormat('en-US').format(n);
const pct = (bp) => `${(bp / 100).toFixed(bp % 100 === 0 ? 0 : 2)}%`;
const t = () => TEXT[state.lang];
// Isolate a left-to-right chunk (numbers, codes) inside right-to-left text.
const ltr = (s) => `\u2066${s}\u2069`;

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function setText(id, text) {
  $(id).textContent = text;
}
function fill(container, nodes) {
  container.replaceChildren(...nodes);
}

function readInputs() {
  const currency = $('currency').value;
  return {
    currency,
    rate: currency === RULES.currency ? 1 : toNumber($('rate').value),
    salary: toNumber($('salary').value),
    period: document.querySelector('input[name="period"]:checked').value,
    sector: document.querySelector('input[name="sector"]:checked').value,
    transport: toNumber($('transport').value),
    transportMode: document.querySelector('input[name="tmode"]:checked').value,
    funds: toNumber($('funds').value),
    students: Number($('students').value),
    housingInterest: toNumber($('housing').value),
    houseBuilding: $('houseBuild').checked,
  };
}

function row(label, value, cls) {
  const r = el('div', undefined, 'line' + (cls ? ' ' + cls : ''));
  r.append(el('span', label), el('span', value, 'num'));
  return r;
}

function renderResult() {
  const T = t();
  const inputs = readInputs();
  const out = calculate(inputs, RULES);
  const result = $('result');
  const how = $('how');
  if (!out.ok) {
    fill(result, [el('p', T.rateNeeded, 'muted')]);
    fill(how, []);
    return;
  }
  const foreign = out.currency !== RULES.currency;
  const inCur = (agorot) => `${money(agorot / out.rate)} ${out.currency}`;
  const both = (agorot) => (foreign ? `${money(agorot)} ILS  |  ${inCur(agorot)}` : `${money(agorot)} ILS`);

  if (inputs.salary <= 0) {
    fill(result, [el('p', T.emptyHint, 'muted')]);
  } else {
    const nodes = [];
    const yearly = document.querySelector('input[name="rperiod"]:checked').value === 'yearly';
    const takeHome = yearly ? out.takeHomeAnnual : out.takeHomeMonthly;
    const taxShown = yearly ? out.tax : out.taxMonthly;
    const big = el('div', undefined, 'big');
    big.append(el('div', T.takeHome, 'bigLabel'));
    big.append(el('div', ltr(`${money(takeHome)} ILS`), 'bigNum num'));
    big.append(el('div', yearly ? T.perYear : T.perMonth, 'bigSub'));
    if (foreign) big.append(el('div', ltr(inCur(takeHome)), 'bigYear num'));
    nodes.push(big);
    const stats = el('div', undefined, 'stats');
    nodes.push(stats);
    stats.append(row(T.incomeTax, both(taxShown)));
    stats.append(row(T.effective, pct(out.effectiveRateBp)));
    if (foreign) stats.append(row(T.rate, ltr(`1 ${out.currency} = ${out.rate} ILS`)));
    for (const key of out.notes) nodes.push(el('p', T.notes[key], 'cap'));
    fill(result, nodes);
  }

  // Step by step working, same order as docs: section 7 of the plan.
  const S = T.step;
  const d = out.deductions;
  const steps = [];
  if (foreign) steps.push(row(S.conv, `1 ${out.currency} = ${out.rate} ILS`));
  steps.push(row(S.gross, money(out.gross)));
  steps.push(row(`${S.transport}${out.sector === 'public' ? ` (${T.public})` : ''}`, money(d.transport)));
  steps.push(row(S.funds, money(d.funds)));
  steps.push(row(`${S.education} (${out.students})`, money(d.education)));
  steps.push(row(S.housing, money(d.housing)));
  steps.push(row(S.resident, money(d.resident)));
  steps.push(row(S.totalDed, money(out.totalDeductions), 'strong'));
  steps.push(row(S.taxable, money(out.taxable), 'strong'));
  for (const b of out.brackets) {
    steps.push(row(`${S.bracket(ltr(plain(b.from / 100)), b.upTo === null ? null : ltr(plain(b.upTo / 100)), ltr(pct(b.rateBp)))}: ${ltr(money(b.portion))}`, money(b.tax)));
  }
  steps.push(row(S.tax, money(out.tax), 'strong'));
  steps.push(row(S.net, money(out.takeHomeAnnual), 'strong'));
  steps.push(row(S.netMonth, money(out.takeHomeMonthly), 'strong'));
  steps.push(el('p', 'ILS', 'hint'));
  fill(how, steps);
}

function renderRules() {
  const R = t().rules;
  const nodes = [el('h3', R.brackets)];
  const list = el('ul');
  let from = 0;
  for (const b of RULES.brackets) {
    list.append(el('li', R.bracketRow(ltr(plain(from)), b.upTo === null ? null : ltr(plain(b.upTo)), ltr(pct(b.rateBp)))));
    from = b.upTo;
  }
  nodes.push(list);
  const more = el('ul');
  more.append(
    el('li', R.resident(ltr(plain(RULES.residentExemption)))),
    el('li', R.transport(ltr(pct(RULES.transportCapShareBp)))),
    el('li', R.funds),
    el('li', R.tuition(ltr(plain(RULES.tuitionPerStudent)), RULES.maxStudents)),
    el('li', R.housing(ltr(plain(RULES.housingInterestCap)), RULES.housingInterestMaxYears)),
    el('li', R.build(ltr(plain(RULES.housingBuildExemption)))),
    el('li', R.fixedIls),
  );
  nodes.push(more);
  fill($('rulesPanel'), nodes);
}

function renderRateStatus() {
  const T = t();
  const r = state.rate;
  const cur = $('currency').value;
  let msg = '';
  if (r.loading) msg = T.rateFetching;
  else if (r.manual) msg = T.rateManual;
  else if (r.failed) msg = T.rateFailed;
  else if (r.source) msg = T.rateSource(ltr(`1 ${cur} = ${$('rate').value} ILS`), r.source, r.fetchedAt);
  setText('rateStatus', msg);
}

function renderStatic() {
  const T = t();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = state.theme;
  $('themeBtn').setAttribute('aria-label', state.theme === 'dark' ? T.themeToLight : T.themeToDark);
  $('themeBtn').title = state.theme === 'dark' ? T.themeToLight : T.themeToDark;
  $('iconMoon').hidden = state.theme !== 'dark'; // icon shows the current theme
  $('iconSun').hidden = state.theme !== 'light';
  document.title = T.title;
  const map = {
    appName: T.appName, tagline: T.tagline, langBtn: T.langButton, privacy: T.privacy,
    lblCurrency: T.currency, lblRate: T.rate, refreshBtn: T.refresh, lblSalary: T.salary,
    lblPeriod: `${T.monthly} / ${T.annual}`, optMonthly: T.monthly, optAnnual: T.annual,
    lblSector: T.sector, optPrivate: T.private, optPublic: T.public, lblTransport: T.transport, secIncome: T.secIncome, secDeductions: T.secDeductions, optTAmount: T.tAmount, optRMonthly: T.monthly, optRYearly: T.yearly,
    transportHint: document.querySelector('input[name="tmode"]:checked').value === 'percent' ? T.transportHintPercent : T.transportHintAmount,
    lblFunds: T.funds, fundsHint: T.fundsHint, periodHint: T.periodHint, lblStudents: T.students,
    lblHousing: T.housing, housingHint: T.housingHint, lblHouseBuild: T.houseBuild,
    resultTitle: T.resultTitle, howTitle: T.howTitle, rulesTitle: T.rulesTitle,
    disclaimerTitle: T.disclaimerTitle, ghText: T.github,
  };
  for (const [id, text] of Object.entries(map)) setText(id, text);
  fill($('disclaimers'), T.disclaimers.map((x) => el('li', x)));
  renderRules();
  renderRateStatus();
  renderResult();
}

async function loadRate() {
  const cur = $('currency').value;
  if (cur === RULES.currency) return;
  const seq = ++fetchSeq;
  state.rate = { source: null, fetchedAt: null, manual: false, failed: false, loading: true };
  renderRateStatus();
  const got = await fetchRate(cur, RULES.currency);
  if (seq !== fetchSeq) return; // the user changed currency meanwhile
  const keepManual = state.rate.manual; // user typed while loading
  if (got && !keepManual) {
    const rate = acceptRate(got.rate);
    $('rate').value = String(rate);
    state.rate = {
      source: got.source,
      fetchedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      manual: false, failed: false, loading: false,
    };
  } else {
    state.rate = { ...state.rate, loading: false, failed: !got && !keepManual };
  }
  renderRateStatus();
  renderResult();
}

function onCurrencyChange() {
  const cur = $('currency').value;
  const isIls = cur === RULES.currency;
  $('rateField').hidden = isIls;
  $('rate').value = '';
  fetchSeq++;
  state.rate = { source: null, fetchedAt: null, manual: false, failed: false, loading: false };
  renderRateStatus();
  renderResult();
  if (!isIls) loadRate();
}

function init() {
  const sel = $('currency');
  for (const c of CURRENCIES) sel.append(new Option(c, c));
  sel.value = RULES.currency;
  const amount = { max: LIMITS.amountMax, decimals: LIMITS.amountDecimals };
  for (const id of ['salary', 'funds', 'housing']) lockInput($(id), amount, renderResult);
  // Transportation: an amount, or a percent of salary (0 to 100).
  const transportLimits = { max: LIMITS.amountMax, decimals: LIMITS.amountDecimals };
  lockInput($('transport'), transportLimits, renderResult);
  for (const r of document.querySelectorAll('input[name="tmode"]')) {
    r.addEventListener('change', () => {
      const pctMode = r.value === 'percent' && r.checked;
      transportLimits.max = pctMode ? LIMITS.percentMax : LIMITS.amountMax;
      const v = lockValue($('transport').value, transportLimits);
      if (v === null) $('transport').value = '';
      renderStatic();
    });
  }
  lockInput($('rate'), { max: LIMITS.rateMax, decimals: LIMITS.rateDecimals }, () => {
    state.rate.manual = true;
    state.rate.failed = false;
    renderRateStatus();
    renderResult();
  });
  sel.addEventListener('change', onCurrencyChange);
  $('refreshBtn').addEventListener('click', () => {
    state.rate.manual = false; // Refresh replaces a manual rate and resets the label
    loadRate();
  });
  for (const n of document.querySelectorAll('input[type=radio]:not([name=tmode]), input[type=checkbox], #students')) n.addEventListener('change', renderResult);
  $('themeBtn').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    renderStatic();
  });
  $('langBtn').addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    renderStatic();
  });
  renderStatic();
}

init();
