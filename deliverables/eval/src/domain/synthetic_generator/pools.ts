/**
 * @module
 * Stores fictional entity lists, currency and benchmark maps, and adversarial trap keys for synthetic generation.
 */

/** Fictional MENA / international entity pools and domain option tables. */

export const BORROWERS = [
  "Al-Yamamah Industrial Logistics LLC",
  "Qassim Cold Chain Ventures CJSC",
  "Tabuk Solar Infrastructure Co.",
  "Jeddah Marine Terminals Holdings LLC",
  "Dammam Specialty Polymers Ltd.",
  "Al-Khobar Healthcare Properties CJSC",
  "Riyadh Digital Data Centres LLC",
  "Jubail Petrochemical Transport Co.",
  "Abha Tourism Developments LLC",
  "Yanbu Desalination Services CJSC",
] as const;

export const LENDERS = [
  "Al-Waha Commercial Bank",
  "Gulf Crescent Corporate Bank",
  "Arabian Meridian Bank PJSC",
  "Riyadh Structured Credit Bank",
  "Desert Horizon Islamic Bank",
  "Peninsula Trade & Investment Bank",
] as const;

export const CURRENCIES = ["SAR", "SAR", "USD", "AED"] as const;

export const BENCHMARKS_BY_CURRENCY: Record<string, readonly string[]> = {
  SAR: ["3-month SAIBOR", "6-month SAIBOR"],
  USD: ["3-month Term SOFR", "6-month Term SOFR"],
  AED: ["3-month EIBOR", "6-month EIBOR"],
};

export const GOVERNING_LAWS = [
  "The laws of the Kingdom of Saudi Arabia",
  "English law",
  "The laws of the Dubai International Financial Centre (DIFC)",
] as const;

export const SECURITY_PROPERTIES = [
  "Plot 14, Second Industrial City, Riyadh",
  "Plot 88, King Abdullah Economic City Logistics Park",
  "Parcel 22, Jubail 2 Industrial Zone, Eastern Province",
  "Plot 7, Modon Industrial City, Jeddah",
  "Commercial Tower B, King Abdullah Financial District, Riyadh",
  "Warehouse Complex 3, Dammam Third Industrial City",
] as const;

export const FACILITY_TYPE_LABELS: Record<string, string> = {
  term_loan: "term loan",
  revolving_credit_facility: "revolving credit facility",
  capex_facility: "capex facility",
  murabaha_facility: "commodity murabaha facility",
};

export const REPAYMENT_LABELS: Record<string, string> = {
  quarterly: "quarterly instalments",
  semi_annual: "semi-annual instalments",
};

export const ADVERSARIAL_TRAPS = [
  "words_figures_mismatch",
  "relative_maturity",
  "missing_currency_b",
  "ambiguous_amendment_clause",
  "amendment_precedes_agreement",
] as const;

export type AdversarialTrap = (typeof ADVERSARIAL_TRAPS)[number];
