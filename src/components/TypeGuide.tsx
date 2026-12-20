import type { ReactNode } from "react";
import { Money } from "@/components/currency";
import { FaqList, GuideLink as A, type Faq } from "@/components/guideUi";
import { effectiveMonthly, featureLabel, median, renewalJump } from "@/lib/pricing";
import type { Category, Plan } from "@/lib/types";

interface Guide {
  /** The type as a search phrase, for headings: "VPS hosting". */
  name: string;
  intro: ReactNode[];
  checks: { title: string; text: string }[];
  faqs: Faq[];
  /** RAM sizes (upper bounds, GB) for the price table, for types sold by server size. */
  ramTiers?: number[];
}

const type = (id: Category) => `/hosting/${id}`;

const GUIDES: Record<Category, Guide> = {
  shared: {
    name: "shared hosting",
    intro: [
      "Shared hosting puts many websites on one server and splits the cost between them. The provider looks after the server, and you manage your site through a control panel. That makes it the simplest way to get a blog, portfolio or company website online.",
      <>The trade-off is limited resources: a busy site can hit its CPU or memory cap. If yours does, the next step is a <A href={type("vps")}>VPS</A>.</>,
    ],
    checks: [
      { title: "Price after the first term", text: "Sort by average monthly cost, not by intro price, to see which cheap plans stay cheap." },
      { title: "Number of websites", text: "Entry plans often allow a single site. Check the limit if you plan to add more." },
      { title: "Email accounts", text: "Many plans include mailboxes on your domain, but the number and size of them differ." },
      { title: "Backups", text: "Look for daily or weekly backups, and find out whether you can restore one yourself." },
    ],
    faqs: [
      { q: "Is shared hosting good enough for a business website?", a: "For most company sites, yes. Pages that mainly show information use few resources. An online store with steady traffic, or an app that works in the background, is better on a VPS." },
      { q: "How many visitors can shared hosting handle?", a: "There is no fixed number. It depends on how heavy your pages are, whether they are cached, and the CPU and memory limits of the plan. Ask the provider for those limits, as they tell you more than a visitor estimate." },
      { q: "Can I run WordPress on shared hosting?", a: <>Yes. WordPress runs on ordinary shared plans, and many control panels install it for you. <A href={type("wordpress")}>WordPress hosting</A> adds tools such as staging or managed updates on some plans.</> },
    ],
  },
  bdix: {
    name: "BDIX hosting",
    intro: [
      "BDIX is the Bangladesh Internet Exchange, where local internet providers swap traffic directly. A website on a BDIX-connected server reaches visitors in Bangladesh without its traffic leaving the country, so pages start loading sooner.",
      <>It suits news sites, shops, schools and businesses with a local audience. If your visitors are spread around the world, look at <A href={type("shared")}>shared hosting</A> with servers elsewhere.</>,
    ],
    checks: [
      { title: "Where the server is", text: "Some hosts sell BDIX, USA and Singapore servers side by side. Make sure you order the BDIX one." },
      { title: "Speed from abroad", text: "Test the site from outside Bangladesh too if you have customers or family readers overseas." },
      { title: "Off-site backups", text: "Ask whether backups are kept in a different data centre from the server itself." },
      { title: "Currency and payment", text: "Local hosts often bill in taka and accept mobile payments. Check which price applies when you renew." },
    ],
    faqs: [
      { q: "What is BDIX hosting?", a: "It is web hosting on a server in Bangladesh connected to the Bangladesh Internet Exchange. Visitors on connected local networks reach it over a short domestic route." },
      { q: "Is BDIX hosting faster than hosting in Singapore or the USA?", a: "For visitors in Bangladesh it usually is, because the distance is shorter. For visitors in other countries it is usually slower. A slow website will still be slow on a nearby server, so optimise your pages as well." },
      { q: "Does BDIX hosting affect Google rankings?", a: "Not directly. Google does look at page experience, which includes loading speed, so a faster site for your local visitors can help a little. Useful content matters far more." },
    ],
  },
  wordpress: {
    name: "WordPress hosting",
    intro: [
      "WordPress hosting is set up for one job: running WordPress. Depending on the plan, that can mean a ready installation, caching tuned for WordPress, automatic updates or a staging copy to test changes on.",
      <>The label is used loosely, and some plans are ordinary <A href={type("shared")}>shared hosting</A> under another name. Compare the features before you pay more for it.</>,
    ],
    checks: [
      { title: "What is managed", text: "Find out who updates WordPress, themes and plugins, and who fixes the site if an update breaks it." },
      { title: "Staging", text: "A staging copy lets you try changes before visitors see them. It is worth having for a store." },
      { title: "Visit limits", text: "Some WordPress plans cap monthly visits. Check what happens when you go over." },
      { title: "Plugin rules", text: "Certain hosts block caching or backup plugins because they provide their own." },
    ],
    faqs: [
      { q: "Do I need WordPress hosting to use WordPress?", a: "No. WordPress runs on almost any plan with PHP and a MySQL or MariaDB database. Pay for WordPress hosting when you want its extra tools or support." },
      { q: "What is the difference between managed and regular WordPress hosting?", a: "With managed WordPress hosting, the provider takes on jobs such as updates, security and backups. With a regular plan, you do them yourself or use plugins." },
      { q: "Which hosting is best for WooCommerce?", a: <>Carts and checkouts cannot be fully cached, so a store needs more CPU and memory than a blog. Start with a plan that states its resources, or choose a <A href={type("vps")}>VPS</A> or <A href={type("managed-cloud")}>managed cloud</A> plan.</> },
    ],
  },
  reseller: {
    name: "reseller hosting",
    intro: [
      "Reseller hosting lets you divide one plan into separate accounts and sell them to your own clients. Each client gets a private login, and you set the prices and limits. The provider keeps the server running in the background.",
      "It works well for web designers, agencies and anyone starting a hosting business without buying servers.",
    ],
    checks: [
      { title: "Client accounts", text: "Compare how many accounts you can create, and what it costs to add more." },
      { title: "Control panel", text: "cPanel with WHM is the most common choice. Check that the licence is included in the price." },
      { title: "White label", text: "Private nameservers and unbranded panels keep the provider's name away from your clients." },
      { title: "Who supports clients", text: "Usually you answer your clients and the provider answers you, so its reply time becomes yours." },
    ],
    faqs: [
      { q: "How do I make money with reseller hosting?", a: "You buy a plan at one price and charge each client a monthly or yearly fee. Divide the renewal price by the number of accounts you expect to sell to find your cost per client, then add your support time." },
      { q: "Do I need technical skills for reseller hosting?", a: "You don't manage the server, but you should be comfortable with domains, DNS, email and moving websites, because those are what clients ask about." },
      { q: "Is reseller hosting better than a VPS?", a: <>Reseller hosting is easier, since the server is maintained for you. A <A href={type("vps")}>VPS</A> gives you more control, but you handle its security and may need to buy a control panel licence.</> },
    ],
  },
  vps: {
    name: "VPS hosting",
    ramTiers: [2, 4, 8, 16, 32],
    intro: [
      "A VPS, or virtual private server, is a slice of a physical server with its own operating system, memory and processor share. You get root access, so you can install the software you want and tune it for your site or app.",
      <>It is the usual step up from <A href={type("shared")}>shared hosting</A>. Choose a managed plan if you don&apos;t want to look after updates, firewalls and monitoring.</>,
    ],
    checks: [
      { title: "Managed or unmanaged", text: "Unmanaged plans cost less, but security and repairs are up to you. Ask exactly what managed covers." },
      { title: "RAM before cores", text: "Websites with a database often run short of memory first. Pick the RAM you need, then compare CPU." },
      { title: "Shared or dedicated vCPU", text: "Shared vCPUs slow down when neighbours are busy. Dedicated ones cost more and stay steady." },
      { title: "Extras", text: "Backups, snapshots, a control panel licence and extra IP addresses are often charged separately." },
    ],
    faqs: [
      { q: "How much RAM do I need on a VPS?", a: "As a rough start, 1 to 2 GB runs a small website, 4 GB suits a store or several sites, and 8 GB or more fits busy databases and apps. A control panel such as cPanel needs memory too. Most hosts let you upgrade later." },
      { q: "What is the difference between a VPS and a cloud server?", a: <>Both are virtual servers. A VPS is usually a fixed plan with a set monthly price, while a <A href={type("cloud")}>cloud server</A> is often billed by the hour and is easier to resize.</> },
      { q: "Can a beginner use a VPS?", a: "Yes, with a managed plan or a control panel. An unmanaged VPS needs some Linux command line knowledge, because nobody else installs updates or closes security holes." },
    ],
  },
  cloud: {
    name: "cloud server hosting",
    ramTiers: [2, 4, 8, 16, 32],
    intro: [
      "Cloud servers are virtual machines you can start in minutes, resize when traffic changes and delete when you are done. Every cloud plan listed here is paid monthly or by usage, without a long prepaid term.",
      <>They are unmanaged, so they suit developers and teams who are happy to run Linux. If you want someone else to do that, see <A href={type("managed-cloud")}>managed cloud hosting</A>.</>,
    ],
    checks: [
      { title: "Traffic allowance", text: "Check how much outgoing traffic is included and what each extra gigabyte costs." },
      { title: "Stopped servers", text: "Many providers keep charging while a server is switched off. Delete it to stop the bill." },
      { title: "Region", text: "Pick a data centre near your users. Prices can differ between regions." },
      { title: "Add-ons", text: "Backups, block storage, load balancers and public IP addresses can add to the base price." },
    ],
    faqs: [
      { q: "Is cloud hosting cheaper than a VPS?", a: "It can be for short projects, since you pay only while the server exists. For a server that runs all year, compare the monthly totals, including backups and traffic." },
      { q: "Is cloud hosting good for a small website?", a: <>It works, but you have to set up and secure the server. For one small site, <A href={type("shared")}>shared hosting</A> is cheaper in time and often in money.</> },
      { q: "How do I avoid a surprise cloud bill?", a: "Set a billing alert, delete servers and disks you no longer use, and check the traffic allowance before you launch anything popular." },
    ],
  },
  "managed-cloud": {
    name: "managed cloud hosting",
    ramTiers: [2, 4, 8, 16, 32],
    intro: [
      "Managed cloud hosting gives you the resources of a cloud server without the server work. The provider handles setup, security patches and monitoring, and you get a dashboard for your websites.",
      <>It suits agencies, stores and growing sites that need more power than <A href={type("shared")}>shared hosting</A> and have no system administrator.</>,
    ],
    checks: [
      { title: "What managed covers", text: "Server care is standard. Help with your application, such as a broken plugin, may not be." },
      { title: "Root access", text: "Many managed platforms restrict it. Check this if you need custom server software." },
      { title: "Email", text: "Mailboxes are not always included, so you may need a separate email service." },
      { title: "Scaling", text: "Ask whether you can move to a smaller server as well as a larger one, and whether it causes downtime." },
    ],
    faqs: [
      { q: "Is managed cloud hosting worth the extra cost?", a: <>It is if your time, or a developer&apos;s, costs more than the price difference. If you can maintain Linux yourself, an unmanaged <A href={type("cloud")}>cloud server</A> gives you more hardware for the money.</> },
      { q: "What is the difference between managed cloud and managed WordPress hosting?", a: "Managed cloud plans give you a server with set resources that can usually run several sites or apps. Managed WordPress plans are built around WordPress, often with a limit on sites or visits." },
      { q: "Can I host several websites on one managed cloud server?", a: "Usually yes, as long as the server has enough memory and CPU for all of them. Check the plan's website limit, since some providers set one." },
    ],
  },
  dedicated: {
    name: "dedicated server hosting",
    ramTiers: [32, 64, 128, 256],
    intro: [
      "With a dedicated server, you rent a whole physical machine. No other customer shares its processor, memory or disks, so performance stays predictable under heavy load.",
      <>Typical uses are large databases, busy stores, game servers, virtualisation and data that must be kept apart. For smaller workloads, a <A href={type("vps")}>VPS</A> costs far less.</>,
    ],
    checks: [
      { title: "Processor generation", text: "A newer CPU with fewer cores can beat an old one with more. Look up the exact model." },
      { title: "Disks and RAID", text: "Two mirrored disks protect you when one fails. RAID is not a backup, so keep copies elsewhere too." },
      { title: "Setup fee and delivery", text: "Some servers have a one-off setup fee, and custom builds can take days to deliver." },
      { title: "Bandwidth and hardware support", text: "Check the port speed, the traffic limit, and how quickly failed parts are replaced." },
    ],
    faqs: [
      { q: "When do I need a dedicated server?", a: "When a large VPS is no longer enough, when you need steady performance around the clock, or when rules require hardware that is not shared. Compare the price with a high-end VPS first." },
      { q: "Are dedicated servers managed?", a: "Many are not. You usually get the hardware, network and root access, and you maintain the operating system. Managed service is sold as an extra or on selected plans." },
      { q: "Is a dedicated server faster than a VPS?", a: "With similar hardware, it gives you steadier speed because nothing is shared. A modern VPS can still outrun an old dedicated server, so compare the processor and disk type." },
    ],
  },
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Median 3-year monthly cost per RAM size; sizes with only a few plans are left out. */
function byRam(plans: Plan[], tiers: number[]) {
  return [...tiers, Infinity].flatMap((max, i) => {
    const min = i ? tiers[i - 1] : 0;
    const inTier = plans.filter((p) => p.specs.ramGB != null && p.specs.ramGB > min && p.specs.ramGB <= max);
    if (inTier.length < 3) return [];
    const label = i === 0 ? `Up to ${max} GB` : max === Infinity ? `More than ${min} GB` : `Over ${min} to ${max} GB`;
    return [{ label, count: inTier.length, typical: median(inTier.map((p) => effectiveMonthly(p, 36))) }];
  });
}

/** The written guide under the plans list when it shows one hosting type. Figures come from the plans. */
export function TypeGuide({ category, plans }: { category: Category; plans: Plan[] }) {
  const guide = GUIDES[category];
  const inCat = plans.filter((p) => p.category === category);
  if (!inCat.length) return null;

  const typical = median(inCat.map((p) => effectiveMonthly(p, 36)));
  const providerCount = new Set(inCat.map((p) => p.providerId)).size;
  const jumps = inCat.map(renewalJump).filter((j): j is number => j != null && j > 0);
  const monthly = inCat.filter((p) => p.price.termMonths <= 1).length;

  const featureCounts = new Map<string, number>();
  for (const p of inCat) for (const f of new Set(p.features)) featureCounts.set(f, (featureCounts.get(f) ?? 0) + 1);
  const common = [...featureCounts].sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, n]) => n / inCat.length >= 0.2);

  const tiers = guide.ramTiers ? byRam(inCat, guide.ramTiers) : [];
  const facts: { label: string; value: ReactNode }[] = [
    { label: "Typical cost", value: <><Money usd={typical} />/mo</> },
    { label: "Plans and providers", value: `${inCat.length} from ${providerCount}` },
    { label: "Can be paid monthly", value: `${monthly} of ${inCat.length} plans` },
    ...(jumps.length ? [{ label: "Plans that cost more at renewal", value: `${jumps.length}, typically +${Math.round(median(jumps))}%` }] : []),
  ];

  const faqs: Faq[] = [
    {
      q: `How much does ${guide.name} cost?`,
      a: (
        <>
          The median across the {inCat.length} plans we track is <Money usd={typical} /> a month, averaged over three years with renewals included.
          Prices depend on the resources and on how long you pay upfront, so use the filters above to narrow the list to what you need.
        </>
      ),
    },
    ...guide.faqs,
  ];

  return (
    <div className="mt-16 border-t border-line pt-12">
      <section aria-labelledby="type-guide">
        <div className="eyebrow">Guide</div>
        <h2 id="type-guide" className="mt-1 text-2xl font-semibold tracking-tight">{cap(guide.name)} explained</h2>
        <div className="mt-3 max-w-3xl space-y-3 text-pretty text-muted">
          {guide.intro.map((text, i) => <p key={i}>{text}</p>)}
        </div>
      </section>

      <section aria-labelledby="type-prices" className="mt-12">
        <h2 id="type-prices" className="text-2xl font-semibold tracking-tight">{cap(guide.name)} prices</h2>
        <p className="mt-2 max-w-3xl text-sm text-pretty text-muted">
          Typical means the median. Costs are monthly averages over three years; where a provider doesn&apos;t state a renewal price, the intro price is used throughout.
        </p>
        <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-sm text-muted">{f.label}</dt>
              <dd className="mt-0.5 font-semibold tabular">{f.value}</dd>
            </div>
          ))}
        </dl>
        {common.length > 0 && (
          <p className="mt-5 text-sm text-muted">
            Most often listed: {common.map(([f, n]) => `${featureLabel(f)} (${Math.round((n / inCat.length) * 100)}% of plans)`).join(", ")}.
          </p>
        )}
        {tiers.length > 1 && (
          <div className="card mt-6 max-w-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{cap(guide.name)} prices by RAM</caption>
              <thead className="border-b border-line text-left text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">RAM</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Plans</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Typical cost per month</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {tiers.map((t) => (
                  <tr key={t.label}>
                    <th scope="row" className="px-4 py-2.5 text-left font-normal">{t.label}</th>
                    <td className="px-4 py-2.5 text-right text-muted tabular">{t.count}</td>
                    <td className="px-4 py-2.5 text-right font-medium tabular"><Money usd={t.typical} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="type-choose" className="mt-12">
        <h2 id="type-choose" className="text-2xl font-semibold tracking-tight">How to choose {guide.name}</h2>
        <dl className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {guide.checks.map((c) => (
            <div key={c.title}>
              <dt className="font-medium">{c.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-pretty text-muted">{c.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="type-faq" className="mt-12">
        <h2 id="type-faq" className="text-2xl font-semibold tracking-tight">{cap(guide.name)} questions</h2>
        <FaqList key={category} faqs={faqs} />
      </section>
    </div>
  );
}
