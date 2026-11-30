// Input locking. Only digits and one decimal point survive, up to a maximum.
const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function sanitize(text, maxDecimals) {
  let out = '';
  for (const ch of String(text ?? '')) {
    let c = ch;
    const a = ARABIC_INDIC.indexOf(c);
    const b = EXT_ARABIC_INDIC.indexOf(c);
    if (a >= 0) c = String(a);
    else if (b >= 0) c = String(b);
    else if (c === '٫' || c === ',') c = '.'; // Arabic decimal separator, comma
    if ((c >= '0' && c <= '9') || c === '.') out += c;
  }
  const dot = out.indexOf('.');
  if (dot >= 0) {
    const head = out.slice(0, dot);
    const tail = out.slice(dot + 1).replace(/\./g, '').slice(0, maxDecimals);
    out = maxDecimals > 0 ? head + '.' + tail : head;
  }
  return out;
}

// Returns the cleaned string, or null if the value is above the maximum.
export function lockValue(text, { max, decimals }) {
  const s = sanitize(text, decimals);
  if (s === '' || s === '.') return s;
  const n = Number(s);
  if (!Number.isFinite(n) || n > max) return null;
  return s;
}

export function toNumber(text) {
  const n = parseFloat(text);
  return Number.isFinite(n) ? n : 0;
}

// Attach locking to a text input. onChange runs after every accepted edit.
export function lockInput(el, limits, onChange) {
  let last = '';
  el.addEventListener('input', () => {
    const next = lockValue(el.value, limits);
    if (next === null) {
      el.value = last; // reject: keep the previous valid value
    } else {
      el.value = next;
      last = next;
    }
    onChange();
  });
  el.addEventListener('blur', () => {
    if (el.value === '.') el.value = last = '';
  });
}
