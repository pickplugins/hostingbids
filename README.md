# HostingBids

Compare web hosting plans on intro price, renewal price and real multi-year cost.

```bash
npm install
npm run collect   # fetch prices → data/hosting.json + data/history.json
npm run dev       # http://localhost:3000
```

## Pages

| Route | What it shows |
|---|---|
| `/` | Lowest 3-year cost per hosting type, providers |
| `/hosting` | The archive: every plan, with filters (type, company country, server location, provider, price, storage, RAM, websites, features), sorting, a 1–5 year cost period, table or card view. `?type=bdix&country=BD` preselects a type and a company country. Results are paged (25, 50 or 100 per page); `?page=2&per=50` opens a page directly, and the URL follows as you page. |
| `/compare?plans=a,b` | Up to 4 plans side by side: cost bars and every spec, with the best value in each row marked. The pick is kept in localStorage. |
| `/plans/[id]` | One plan: specs, cost over time, price history, similar plans |
| `/providers/[id]` | One provider's plans and collection status |
| `/about` | How prices are collected and costs worked out |

## Data

- `data/providers.json`: providers you maintain. `collector` names a file in `scripts/collectors/`, or `null` for manual-only.
- `data/manual-plans.json`: plans entered by hand. They're used for manual providers, and for automatic ones only while their collector fails.
- `data/hosting.json`: **generated** by `npm run collect`. The app reads this.
- `data/history.json`: **generated**. A point is added only when a plan's intro or renewal price changes.

Prices are stored per month in the provider's own currency (`currency`: USD, BDT, EUR or GBP; any code works as long as open.er-api.com has a rate). The collector saves the day's exchange rates (`rates`, from open.er-api.com) and the app converts everything to USD for comparing; the header switch shows prices in USD or BDT. Hosting types: shared, BDIX, WordPress, reseller, VPS, cloud, managed cloud, dedicated. `providers.json` gives each provider's `country` (where the company is based) and `locations` (server countries, if known); a plan's `locations` overrides it, and `[]` means the page doesn't say. `price.termMonths` is the term the intro price needs; the cost over a period is the intro price for the whole term (paid upfront), then the renewal price for each month after.

## Collectors

Each collector exports an async function that returns plans (see `scripts/collectors/hostinger.mjs`). They read the page's JSON-LD offers where it has them (`ldOffers`), otherwise the plan cards' text (`toText` + regex).

| Provider | Status |
|---|---|
| Hostinger (shared + VPS), DigitalOcean | Automatic |
| ExonHost, XeonBD, Web Host BD, DianaHost, ServerBD, VernalWeb, Alpha Net, Hostever, HostSeba, Limda, Intel Web Host, GreenWeb (Bangladesh: shared, BDIX, VPS (all but ServerBD), dedicated servers (all but Intel Web Host and GreenWeb), ExonHost reseller) | Automatic, prices in BDT |
| DreamHost (shared, DreamPress, VPS), IONOS (shared; prices from the page's `__prices__` JSON), ScalaHosting (shared + managed cloud, 36-month prices), InterServer (shared, 12-month price), ChemiCloud (shared, 36-month prices) | Automatic, USD |
| Dhaka Web Host (BDIX + shared, BDIX VPS), CloudWave BD (BDIX, BDIX VPS), BDIX Host (shared, BDIX business), Hosting Bangladesh (BDIX), DataHost BD (shared, VPS) | Automatic, prices in BDT |
| Cyber Developer BD (BDIX, USA shared, BDIX VPS), SatisfyHost (BDIX on 3-year terms, shared, BDIX VPS) | Automatic: Bangladeshi companies that price in USD |
| HostNin (shared + BDIX 3-year, reseller), IT Nut (shared, BDIX, reseller), BestWebHostBD (shared, BDIX, reseller, VPS), HostMight (shared, BDIX, VPS), AmarHoster (BDIX budget/premium in cPanel and Webuzo, reseller; Bengali page, digits converted), Ummah Host BD (BDIX, reseller, BDIX VPS), HostNil (shared, Singapore budget, BDIX VPS, reseller), HostOmega (BDIX, VPS), TetraHost (BDIX, VPS, reseller), host.bd (BDIX), UnikBD (two homepage plans), We Host Dhaka (shared, VPS), FlexoHost (shared, BDIX, reseller 3-year; BDIX VPS), ServerMart (Virtualmin web hosting) | Automatic, prices in BDT |
| Bindu Host (shared, BDIX, reseller yearly; BDIX VPS), HostServerBD (BDIX, USA and Singapore shared, VPS; BDIX reseller in USD), BDS Web Hosting (BDIX yearly, BDIX VPS, reseller), BDIX Web Host (BDIX yearly), BDwebTech (shared, BDIX, VPS, reseller), BD Web Host (shared, VPS), Cloud Host Cafe (shared, VPS, reseller "from" prices), ARHOST (shared and BDIX yearly, Frankfurt managed VPS), HostBari (US and India shared; Bengali page), HostCMT (DirectAdmin budget, cPanel premium, VPS, reseller), HostPico (shared yearly, VPS), HostLagbe (shared, BDIX VPS, reseller) | Automatic, prices in BDT (added 2026-12-17, second batch) |
| GotMyHost (USA + BDIX shared), Hexazn (BDIX, reseller, BDIX VPS), HostOrient (USA + BDIX shared and reseller), MyLightHost (shared, VPS, German reseller), Natore-IT (shared, VPS, reseller), SiteChai (shared, BDIX, BDIX VPS, reseller), Hostyap (shared + reseller with its first-year code, VPS) | Automatic: Bangladeshi companies that price in USD |
| AGM Web Hosting (yearly startup plans), Cantech (cloud VPS, cPanel/Plesk reseller 36-month), CloudMinister (shared + reseller 3-year, managed cloud VPS in IN/US/SG/DE from the page's JSON), eWebGuru (DirectAdmin yearly, VPS, reseller), Go4hosting (public cloud), HeroXHost (shared yearly, India VPS), Host.co.in (shared, reseller, VPS), Hosting Home (shared, VPS, reseller), HostingRaja (reseller table), Host IT Smart (2-year VPS), HostJinni (shared + reseller yearly, VPS), HostnetIndia (shared + reseller yearly, VPS), HostSoch (managed/unmanaged VPS, 3-year), ZNetLive (VPS), E2E Networks (SDC3 + E1 cloud), Leapswitch (bare metal) | Automatic: Indian companies, prices in INR (added 2026-12-17) |
| BaseZap (shared, managed VPS), DomainRacer (shared + reseller 3-year, USA VPS), GenHost (shared + reseller yearly in FR/US/IN, VPS), HosterDaddy (Linux VPS, yearly), Hosticon (managed VPS), HostMyCode (Plesk India yearly, reseller, managed VPS), HostNamaste (Plesk shared, KVM VPS), Hostripples (shared + reseller 3-year, India VPS), Serverwala (India VPS, first Linux table), Veeble (shared 3-year, VPS 2-year) | Automatic: Indian companies that price in USD |
| HosterPK (shared and reseller yearly, Europe VPS), HostGator Pakistan (Edish; DirectAdmin shared, EdishCP WordPress, reseller, VPS; 12-month column of each price table), WinsHosting (intoPanel shared and reseller, Islamabad VPS and dedicated), creativeON (shared, WordPress, reseller, managed cloud with first-year discount and renewal; Lahore VPS, Pakistan dedicated), SoftHof (shared, reseller, VPS, dedicated; yearly cycle), PK Hosting (shared, WordPress, reseller, VPS from the pricing page, first year + renewal), Easyhost (budget, unlimited/WordPress, business), SkyHost (shared, WordPress, reseller, VPS, dedicated), HostBreak (shared and WordPress yearly, reseller, VPS), Websouls (shared and reseller first term + renewal, cloud VPS, PK VPS, dedicated), XHOST (shared, VPS, reseller), Hostings.pk (shared), Host Pakistan (shared), Hostlink (shared, VPS LV1-LV8 from its store), ServerSea (shared, WordPress, reseller on 36-month discounts; VPS), WebHoster (shared and reseller yearly, VPS, dedicated) | Automatic: Pakistani companies, prices in PKR (added 2026-12-18) |
| eHostPK (shared, WordPress, reseller), Hostings House (shared, VPS, US dedicated servers, identical servers in several cities merged) | Automatic: Pakistani companies that price in USD |
| Krystal (UK, shared, monthly) | Automatic, GBP |
| Contabo (Germany, Cloud VPS, 24-month term price) | Automatic, EUR |
| InMotion Hosting, Cloudways | Collector written; the sites return 403 to Node's fetch (they serve curl), so `manual-plans.json` holds plans parsed from their pages on 2026-12-16 |
| Namecheap (shared + VPS), Bluehost (shared) | Block scripted requests: entered by hand from their pages on 2026-12-16 |
| SiteGround, HostGator, Vultr, Linode | Block scripted requests: add by hand |
| hosting.com, HostTier | Prices load by script (hosting.com's plan grid stayed empty in a browser too): not added |

Checked and left out on 2026-12-17: alphainf.net and hostbn.com don't respond; limdahost.com is down (Cloudflare 523) and serverbd.com is suspended (Limda and ServerBD are collected from limda.net and serverbd.net); zitengine.com and optosoft-it.com show no hosting prices. Where a provider's shared and BDIX pages list identical plans (TetraHost, HostOmega, host.bd, We Host Dhaka's two shared pages) only one page is read. AmarHoster's page lists Premium 12G at ৳12,960/yr, below Premium 10G; that's the page's figure. HostMight's reseller cards show no sale price, so they're skipped.

Second batch, also 2026-12-17. Left out because the site doesn't respond: bd-itcenter.com, domainhostbd.com, hostcloudbd.com, hostnetbd.com, hostit.com.bd, hostprobd.com, hostdeal.com.bd, hostzone.com.bd, hostcity.com.bd, hostbangla.com (403) and hostrivers.com. Also left out: starhostbd.com (empty template), hostbd.com (coming soon), hostaculous.com (domain for sale), hostmela.com (taken over by a spam site), serverwala.com (Indian), domaindokan.com (a ResellerClub storefront whose prices load by script) and securehost.biz (store items with no currency or specs). BDIX Web Host's VPS page loads its prices by script; HostBari's VPS cards have no specs and its reseller page no prices; BD Web Host's "reseller" page sells single-site packages. Those parts aren't collected.

Indian hosts, added 2026-12-17. Left out because Cloudflare's bot check answers instead of the page (also for curl): bigrock.in, milesweb.com, hostgator.in, resellerclub.com, utho.com, bigcloudy.com, cyberin.in, ewallhost.com. The site serves curl but returns 403 to Node's fetch: fastwebhost.in, globehost.com; hostitbro.com sends Node an empty challenge page. No response: dewlance.com, hioxindia.com, hostcastle.in, hostwebindia.com (a server dashboard). Not a host or no public prices: indialinks.com (software company), zordo.net (IT services), yotta.com (enterprise cloud). Prices load by script: domainindia.com, onliveinfotech.com, and the shared/reseller pages of Cantech, HostingRaja, HosterDaddy, Hosticon, Host IT Smart, ZNetLive and HeroXHost's reseller page. Hostbillo's cards mix coupon codes into prices that don't add up, so it isn't collected. Already in the archive: hostinger.in and bluehost.in (Hostinger and Bluehost are collected from their global sites), cloudways.com. INR was added as a display currency.

Pakistani hosts, added 2026-12-18. Left out because the domain doesn't resolve: host24.pk, hostnext.pk, hosterzone.pk, hostnet.com.pk, hostbunch.com, hostnsoft.com, cybernet.pk. No hosting page: hoster.com.pk (empty directory listing, expired certificate), pakistanhost.com and hostcloud.pk (404), iweb.com.pk and hostingsolutions.pk (coming soon), hosterhub.com (domain for sale), hostpro.pk (page needs JavaScript). Not Pakistani: hostkar.com and hostingspell.com (Indian), pakhost.com (PakSys Software LLC in New Jersey; its store shows one product). hoster.pk redirects to hosterpk.com. nexlinx.net.pk is an ISP with no public hosting prices. Not collected: eHostPK's VPS and cloud prices (loaded by script), PK Hosting's and HostGator Pakistan's dedicated servers (quote only), ServerSea's Linux dedicated servers (all out of stock), Host Pakistan's VPS and dedicated tables (128 MB RAM VPS and 2012-era Xeons, long out of date). SkyHost's VPS prices (8 GB RAM for Rs 1,000) are the page's figures. Websouls's Lite card says it renews at Rs 499/mo but also "billed yearly at Rs17,998"; the monthly figure is used. ServerSea's discounted price is taken as a 36-month price because every card's saving equals 36 months of the difference. PKR was added as a display currency.

Notes: ChemiCloud and Contabo don't show what their long terms renew at, so renewal is blank; Contabo also sets prices by visitor region and doesn't say whether VAT is included (both in each plan's note). Refund windows are filled in only where the fetched page states one. Dhaka Web Host and BDIX Host renew at the crossed-out yearly price shown beside the first-year price; Dhaka Web Host's self-managed VPS shows a lower monthly price against a crossed-out one without saying how long it lasts. Hosting Bangladesh and DataHost BD don't state renewal prices. Unlimited storage is left blank (storage is a number). BDIX Host's VPS prices load by script, so they aren't collected.

ExonHost's intro price uses the coupon shown on its page, Limda's the discount its page applies automatically to the first term. VernalWeb, Hostever, Intel Web Host and GreenWeb show one yearly price and no separate renewal price. VPS prices are the regular price: Hostever's coupon discounts are named in each plan's note, not applied. VernalWeb's BDIX VPS plans come in Intel and AMD versions.

International reseller plans: InterServer (DirectAdmin with unlimited accounts, and cPanel, monthly), ScalaHosting (cPanel reseller; its SPanel cloud reseller plans are the managed cloud plans already listed), ChemiCloud (12-month price, renewal not stated) and Krystal (GBP, monthly) are collected automatically. Namecheap and InMotion reseller plans were read in a browser and entered in `manual-plans.json` on 2026-12-16. InMotion's plan cards and comparison table disagree on 3-year prices; the card prices are used and the note gives the table's. No reseller page is linked from the DreamHost, IONOS, Hostinger or Contabo homepages; Bluehost, DigitalOcean and Cloudways weren't checked.

Reseller hosting is collected from every Bangladeshi provider that sells it (all but GreenWeb; 109 plans). Reseller plans store `specs.accounts`, the client accounts (cPanel, DirectAdmin...) you can create, read by `resellerSpecs()` in `scripts/lib/html.mjs`; the app shows it as "Client accounts" and the Sites column reads "20 accounts". RAM and CPU on reseller plans are the per-account limits. Alpha Net's Windows reseller plans are limited by websites, not accounts. Intel Web Host also sells Netherlands reseller plans in USD; its 40% first-month code isn't applied. DataHost BD's cards give two different account counts; the headline one is used and the note says so.

Dedicated servers are recorded at their monthly price (DianaHost: its yearly price, as for its other plans). `specs.cpu` keeps the processor model with cores and threads as the page gives them, and `specs.vcpu` holds threads when known, else cores. XeonBD's page calls each CPU's thread count "cores", so those are stored as threads. HostSeba's "Mysterious CPU" plans (no named CPU, RAM given as a range) are left out. Limda's Phoenix servers have disks chosen at order time, so their storage is blank. ExonHost doesn't say where its dedicated servers are; ServerBD lists the same servers at the same prices as servers in Bangladesh.

Provider favicons: `npm run favicons` reads each provider's homepage, picks its icon (`<link rel="icon">`, else `/favicon.ico`) and saves the URL as `favicon` in `data/providers.json`; the app loads the image from the provider's own site. Icons whose site forbids showing them elsewhere (`Cross-Origin-Resource-Policy: same-site`, e.g. XeonBD) are skipped and a letter is shown. InMotion, Namecheap, Bluehost and Cloudways block scripted requests, so their URLs were read in a browser and are kept when the script can't reach them. Intel Web Host and Web Host BD are set to `"favicon": null` (their declared icons are a banner and a nav image), which always shows the letter; the script skips them.

If a collector fails or finds no plans, the last good plans stay and are marked **Stale**, so a layout change never empties the archive. Pages change: when a collector starts failing, check the page and adjust its regex.

## Running it automatically

- **GitHub Actions**: `.github/workflows/collect-prices.yml` runs the collector daily and commits changed JSON; a host that builds from the repo redeploys with the new prices.
- **Windows Task Scheduler**: run `npm run collect` from this folder on a schedule, then rebuild (`npm run build`).

The JSON is imported at build time, so new prices need a rebuild or redeploy (in dev they're picked up live).

## Sitemap and robots.txt

`/sitemap.xml` (`src/app/sitemap.ts`) lists the home, plans list, compare and about pages, every provider page and every plan page, with each plan's last-checked date. `/robots.txt` allows everything and points to the sitemap. Both are built at build time from the data files.

Absolute URLs use https://hostingbids.com (`src/lib/site.ts`); set `SITE_URL` to build for another address, such as a staging site.

## Promo and explainer videos

Two videos are built from code in `promo/`, which has its own `package.json` (puppeteer-core, using the installed Chrome) and needs ffmpeg. Both are 1920×1080 at 30 fps with an original synthesized soundtrack (no samples or licensed music).

- `promo/hostingbids-promo.mp4`: a 42-second promo (`promo.html`).
- `promo/hostingbids-explainer.mp4`: a 72-second explainer for people choosing hosting (`explainer.html`): the problem (different price terms, renewal jumps), how HostingBids works in three steps, who it is for (small businesses and bloggers, freelancers and agencies, sites in Bangladesh, growing apps) and a call to action.

To rebuild, with the dev server running on :3200:

1. Screenshots: `node promo/shots.mjs` (promo; set `COMPARE_IDS`) and `node promo/explainer-shots.mjs` (explainer; also records the positions of the highlighted elements in `shots/explainer-rects.js`). It hides competitor brands: every provider name on the page becomes "Host A", "Host B", … and logos become plain tiles, and it stops if any provider name is left.
2. Music: `node promo/music.mjs` writes `music.wav` for the promo; `node promo/music.mjs explainer-music.wav explainer-music.json` uses the explainer's section timings.
3. Video: `node promo/render.mjs` (promo) or `node promo/render.mjs explainer.html <out.mp4> explainer-music.wav`. It renders the page frame by frame and mixes in the music at -16 LUFS. Open a page with `?play` to preview it in a browser; `FRAMES=4,20 node promo/render.mjs explainer.html` writes stills instead.

The figures in the videos (plan counts, the $2.99 and $1.99 → $10.99 examples, +99% average renewal rise) are written into the HTML; update them when the data changes.
