# Dakhli (دخلي)

**English** | [العربية](README.ar.md)

[![CI](https://github.com/ahmad-thabet/Dakhli-PS/actions/workflows/test.yml/badge.svg)](https://github.com/ahmad-thabet/Dakhli-PS/actions/workflows/test.yml)
[![Release](https://img.shields.io/github/v/release/ahmad-thabet/Dakhli-PS)](https://github.com/ahmad-thabet/Dakhli-PS/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A simple take-home pay calculator for employees in Palestine. Enter a salary and eligible deductions, see estimated income tax and net pay. Arabic (default, RTL) and English. Live at https://dakhli-ps.vercel.app

**Unofficial tool.** Not affiliated with any government body. It gives an estimate for information only, not tax or legal advice.

## Screenshots

| Arabic, light | English, dark |
| --- | --- |
| ![Arabic, light theme](docs/screenshots/ar-light.png) | ![English, dark theme](docs/screenshots/en-dark.png) |

| Mobile, Arabic | Mobile, English |
| --- | --- |
| <img src="docs/screenshots/ar-mobile.png" width="300" alt="Arabic on mobile"> | <img src="docs/screenshots/en-mobile.png" width="300" alt="English on mobile"> |

## Features

- Monthly or yearly salary, in ILS, USD, EUR or JOD with an editable exchange rate.
- Public or private sector. Transportation as an amount or a percent of salary.
- Fund contributions, university students, housing loan interest and the one-time house-building exemption.
- Arabic (right to left) and English, light and dark themes.

## Privacy promise

- Everything is calculated in your browser. There is no backend and no database.
- Nothing is stored: no localStorage, sessionStorage, cookies, IndexedDB, URL parameters or hash. Refreshing clears everything, including the language and exchange rate.
- No analytics, trackers, CDN scripts or web fonts.
- The only request the page makes is a read-only GET for a public exchange rate when you pick USD, EUR or JOD. It sends only a currency code, never your salary or deductions. A Content Security Policy (`vercel.json`) blocks everything else.

## Run locally

ES modules need a web server (opening `index.html` directly from disk will not load them):

```
npm start        # python3 -m http.server 8080, then open http://localhost:8080
npm test         # Node built-in test runner, no dependencies (also runs in CI on every push to main and every pull request)
```

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/ahmad-thabet/Dakhli-PS)

No setup needed: it is a static site with no environment variables or database, so it deploys as-is.

## Layout

| File | Purpose |
| --- | --- |
| `src/rules.js` | Every legal number, with its source. One source of truth. |
| `src/calculate.js` | Pure `calculate(inputs, rules)`. No page, network or storage. |
| `src/rates.js` | Exchange-rate GET with a source fallback chain. |
| `src/inputs.js` | Input locking (digits, one dot, Arabic digits, limits). |
| `src/i18n.js` | Arabic and English text. |
| `src/app.js` | Connects the page to the above. |
| `tests/` | Tests for the calculation, input locking and rate handling. |

## Rules

Income Tax Law No. 8 of 2011 and amendments, as summarised in [PwC Worldwide Tax Summaries, West Bank and Gaza](https://taxsummaries.pwc.com/west-bank-and-gaza) (reviewed August 2026). Annual brackets 5% / 10% / 15% (at 75,000 and 150,000 ILS), a 36,000 ILS resident exemption, transportation (private sector, lower of paid or 10%), fund contributions, tuition (6,000 ILS, two students), and housing interest (4,000 ILS) plus an optional one-time 30,000 ILS exemption.

The app does not add a social security charge automatically, because sources disagree. Enter what you pay in the contributions field.

## Exchange rates

Primary: [Frankfurter](https://frankfurter.dev/). Fallback: [ExchangeRate-API open access](https://www.exchangerate-api.com/docs/free). Both need no key and allow browser calls. The rate is editable and can be refreshed. If every source fails, type a rate yourself.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Found a wrong number? Open an issue with the inputs, the expected result and the legal reference.

## License

MIT
