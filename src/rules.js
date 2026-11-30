// All legal numbers live here and nowhere else. The calculator and the
// "Rules" panel on the page both read this object.
// Source: Palestinian Income Tax Law No. 8 of 2011 and amendments, as
// summarised by PwC Worldwide Tax Summaries (reviewed August 2026):
// https://taxsummaries.pwc.com/west-bank-and-gaza
// Law article numbers are not yet filled in. If you know one, add it (see CONTRIBUTING.md).
// Money amounts are in ILS (Israeli shekel). Rates are in basis points (500 = 5%).

export const RULES = Object.freeze({
  currency: 'ILS',
  // Progressive annual brackets on employment income. upTo: null means no limit.
  brackets: Object.freeze([
    Object.freeze({ upTo: 75000, rateBp: 500 }), // first 75,000 ILS: 5%
    Object.freeze({ upTo: 150000, rateBp: 1000 }), // 75,001 to 150,000: 10%
    Object.freeze({ upTo: null, rateBp: 1500 }), // above 150,000: 15%
  ]),
  residentExemption: 36000, // per year, always applied to residents
  transportCapShareBp: 1000, // private sector: lower of amount paid or 10% of gross
  tuitionPerStudent: 6000, // per student per year (employee, spouse, children)
  maxStudents: 2,
  housingInterestCap: 4000, // per year, bank housing loan, up to ten years
  housingInterestMaxYears: 10,
  housingBuildExemption: 30000, // one-time, optional
});

// Currencies the user can be paid in. Add one line to add a currency.
export const CURRENCIES = Object.freeze(['ILS', 'USD', 'EUR', 'JOD']);

// Input limits (in the selected currency unless noted).
export const LIMITS = Object.freeze({
  amountMax: 10000000,
  amountDecimals: 2,
  percentMax: 100, // transportation entered as a percent of salary
  rateMin: 0.0001,
  rateMax: 1000,
  rateDecimals: 4,
});
