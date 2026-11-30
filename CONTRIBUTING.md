# Contributing

## Report a wrong calculation

Open an issue using the "Wrong calculation" template. Give the inputs, the result you expected and the legal reference.

## Fix a rule

1. Edit `src/rules.js` (the only place legal numbers live).
2. Add or update a test in `tests/`.
3. If the text on the page mentions the number (hints and notes in `src/i18n.js`), update both Arabic and English.
4. Run `npm test`.

**Every pull request that changes a number must cite its legal source** (law article or an official publication) in the description.

## Add a currency

Add one code to `CURRENCIES` in `src/rules.js`. Confirm a rate source returns it (`src/rates.js`), and add any new API origin to `connect-src` in `vercel.json`.

## Rules for changes

- No storage of any kind, no third-party scripts, no extra network calls.
- Set text with `textContent`, never `innerHTML`.
- Keep `calculate.js` pure.
- `main` is protected: changes arrive by pull request with passing tests.
