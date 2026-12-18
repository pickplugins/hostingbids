import { collectNamesco } from "../lib/namesco.mjs";

// GBP, ex VAT. LCN (Namesco, UK). Same platform as names.co.uk; see lib/namesco.mjs for the page formats.
export default function collect() {
  return collectNamesco({ base: "https://www.lcn.com/", webPath: "web-hosting", vpsPath: "servers/self-managed-vps-hosting", sharedNames: ["Starter", "Business", "Professional", "Expert"] });
}
