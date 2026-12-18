import { collectNamesco } from "../lib/namesco.mjs";

// GBP, ex VAT. names.co.uk (Namesco, UK). Same platform as LCN; see lib/namesco.mjs for the page formats.
export default function collect() {
  return collectNamesco({ base: "https://www.names.co.uk/", webPath: "web-hosting", vpsPath: "servers/self-managed-vps-hosting", resellerPath: "web-hosting/reseller-hosting", sharedNames: ["Beginner", "Enthusiast", "Pro", "Pro-XL"] });
}
