// Country codes used in the data, with display names. "EU" is a region: some
// hosts only say "EU data center".
const NAMES: Record<string, string> = {
  AU: "Australia",
  BD: "Bangladesh",
  BR: "Brazil",
  CA: "Canada",
  DE: "Germany",
  EU: "Europe (EU)",
  FI: "Finland",
  FR: "France",
  GB: "United Kingdom",
  ID: "Indonesia",
  IN: "India",
  JP: "Japan",
  LT: "Lithuania",
  MT: "Malta",
  NL: "Netherlands",
  PH: "Philippines",
  PK: "Pakistan",
  SG: "Singapore",
  US: "United States",
};

export const countryName = (code: string) => NAMES[code] ?? code;

export const countryLabel = (code: string) => countryName(code);
