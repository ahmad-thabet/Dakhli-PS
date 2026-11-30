// Pure calculation. No page elements, no network, no storage.
// calculate(inputs, rules) -> every intermediate value.
// Money is held as integer agorot (1/100 ILS) to avoid floating point drift.
//
// inputs: {
//   currency: 'ILS'|'USD'|..., rate: ILS per 1 unit of currency (ignored for ILS),
//   salary, period: 'monthly'|'annual', sector: 'private'|'public',
//   transport (amount, or percent of gross when transportMode is 'percent'), funds   (same currency and period as salary),
//   students: 0..2, housingInterest (yearly, same currency), houseBuilding: boolean
// }
import { LIMITS } from './rules.js';

const clean = (v, max) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
};

// Convert an amount in the chosen currency to ILS agorot, half-up, exactly (BigInt).
function toAgorot(amount, rateScaled) {
  const cents = BigInt(Math.round(amount * 100));
  return Number((cents * BigInt(rateScaled) + 5000n) / 10000n);
}

export function validRate(rate) {
  return typeof rate === 'number' && Number.isFinite(rate) && rate >= LIMITS.rateMin && rate <= LIMITS.rateMax;
}

export function calculate(raw, rules) {
  const input = raw || {};
  const currency = typeof input.currency === 'string' ? input.currency : rules.currency;
  const isIls = currency === rules.currency;
  const rate = isIls ? 1 : Number(input.rate);
  if (!isIls && !validRate(rate)) return { ok: false, reason: 'rate' };
  const rateScaled = Math.round(rate * 10000);
  const mult = input.period === 'monthly' ? 12 : 1;
  const money = (v) => toAgorot(clean(v, LIMITS.amountMax), rateScaled) * mult;
  const ils = (v) => Math.round(v * 100);
  const notes = [];

  const gross = money(input.salary);
  // Transportation: private sector only, lower of amount paid or 10% of gross.
  const sector = input.sector === 'public' ? 'public' : 'private';
  // Transportation: a fixed amount, or a percent of gross salary.
  const transportEntered =
    input.transportMode === 'percent'
      ? Math.round((gross * Math.round(clean(input.transport, LIMITS.percentMax) * 100)) / 10000)
      : money(input.transport);
  const transportLimit = Math.round((gross * rules.transportCapShareBp) / 10000);
  let transport = 0;
  if (sector === 'private') {
    transport = Math.min(transportEntered, transportLimit);
    if (transportEntered > transportLimit) notes.push('transportCapped');
  } else if (transportEntered > 0) notes.push('transportPublic');
  // Insurance and funds: deductible in full as entered.
  const funds = money(input.funds);
  // Education: students capped at the legal maximum.
  const requested = Math.floor(clean(input.students, 1000));
  const students = Math.min(requested, rules.maxStudents);
  if (requested > rules.maxStudents) notes.push('studentsCapped');
  const education = students * ils(rules.tuitionPerStudent);
  // Housing: interest capped per year, plus optional one-time exemption.
  const housingEntered = toAgorot(clean(input.housingInterest, LIMITS.amountMax), rateScaled);
  const housingInterest = Math.min(housingEntered, ils(rules.housingInterestCap));
  if (housingEntered > ils(rules.housingInterestCap)) notes.push('housingCapped');
  const housingBuild = input.houseBuilding ? ils(rules.housingBuildExemption) : 0;
  const housing = housingInterest + housingBuild;
  const resident = ils(rules.residentExemption);

  const totalDeductions = transport + funds + education + housing + resident;
  const taxable = Math.max(0, gross - totalDeductions);

  // Progressive brackets.
  let tax = 0;
  let lower = 0;
  const brackets = rules.brackets.map((b) => {
    const upper = b.upTo === null ? Infinity : ils(b.upTo);
    const portion = Math.max(0, Math.min(taxable, upper) - lower);
    const amount = Math.round((portion * b.rateBp) / 10000);
    tax += amount;
    const row = { from: lower, upTo: b.upTo === null ? null : upper, rateBp: b.rateBp, portion, tax: amount };
    lower = upper;
    return row;
  });

  const takeHomeAnnual = gross - tax - funds;
  return {
    ok: true,
    currency,
    rate,
    gross,
    sector,
    deductions: { transport, funds, education, housing, housingInterest, housingBuild, resident },
    transportEntered,
    transportLimit,
    students,
    totalDeductions,
    taxable,
    brackets,
    tax,
    taxMonthly: Math.round(tax / 12),
    takeHomeAnnual,
    takeHomeMonthly: Math.round(takeHomeAnnual / 12),
    effectiveRateBp: gross > 0 ? Math.round((tax * 10000) / gross) : 0,
    notes, // keys of caps that applied, shown to the user
  };
}
