import Link from "next/link";
import { Money } from "@/components/currency";
import { FaqList, GuideLink as A, type Faq } from "@/components/guideUi";
import { CATEGORIES, effectiveMonthly, median } from "@/lib/pricing";
import type { Category, Plan } from "@/lib/types";

/* Heading and "who it suits" text for each hosting type; the figures come from the plans. */
const GUIDE: Record<Category, { title: string; text: string }> = {
  shared: {
    title: "Shared web hosting",
    text: "Many websites share one server, which makes it the usual starting point for a blog, portfolio or small business site. Check the website limit, the storage and what the plan renews at.",
  },
  wordpress: {
    title: "WordPress hosting",
    text: "Hosting set up for WordPress, often with installs, updates and caching taken care of. WordPress also runs on ordinary shared hosting, so compare both before paying extra.",
  },
  bdix: {
    title: "BDIX hosting",
    text: "Servers connected to the Bangladesh Internet Exchange, so pages load quickly for visitors on local ISPs. If most of your visitors are abroad, pick a server closer to them.",
  },
  vps: {
    title: "VPS hosting",
    text: "A virtual private server gives you reserved CPU and RAM with root access. It suits busy stores, custom apps and sites that have outgrown shared hosting. On an unmanaged VPS, updates and security are your job.",
  },
  cloud: {
    title: "Cloud hosting",
    text: "Cloud servers you can create, resize and delete as you need them, normally without a long contract. A good fit for developers and for workloads that change.",
  },
  "managed-cloud": {
    title: "Managed cloud hosting",
    text: "Cloud servers with setup, patching and backups handled by the provider. You pay more than for the bare server and spend less time running it.",
  },
  dedicated: {
    title: "Dedicated server hosting",
    text: "A whole physical machine with no neighbours. Worth it for heavy databases, high traffic or strict isolation. Compare the processor and RAM, and ask about setup fees.",
  },
  reseller: {
    title: "Reseller hosting",
    text: "Split one plan into separate accounts and sell them to your own clients. Look at the number of accounts allowed and which control panel is included.",
  },
};

const CHECKS: { title: string; text: string }[] = [
  { title: "Renewal price", text: "The advertised price usually covers the first term only. Compare the total over the years you expect to stay." },
  { title: "Billing term", text: "The lowest monthly price often needs two to four years paid upfront. Check what you are charged at checkout." },
  { title: "Server location", text: "A server near your visitors responds faster. A CDN helps with images and scripts, less with pages built on request." },
  { title: "Real limits", text: "“Unlimited” plans still have fair-use rules. Look for CPU, RAM and file count limits in the terms." },
  { title: "Backups and SSL", text: "Free SSL is common, but backups vary. Check how often they run and whether restoring one costs extra." },
  { title: "Support and refunds", text: "See how you can reach support, how long the money-back period is, and what it leaves out, such as domain fees." },
];

/** The written guide at the bottom of the home page: hosting types, how to choose, and common questions. */
export function HomeGuide({ plans, avgJump }: { plans: Plan[]; avgJump: number | null }) {
  const types = CATEGORIES.flatMap((c) => {
    const inCat = plans.filter((p) => p.category === c.id);
    return inCat.length ? [{ ...GUIDE[c.id], id: c.id, count: inCat.length, typical: median(inCat.map((p) => effectiveMonthly(p, 36))) }] : [];
  });
  const typical = (id: Category) => types.find((t) => t.id === id)?.typical;
  const shared = typical("shared");
  const vps = typical("vps");

  const faqs: Faq[] = [
    {
      q: "How much does web hosting cost?",
      a: (
        <>
          {shared != null && <>The middle-priced shared hosting plan we track averages <Money usd={shared} /> a month over three years, renewals included. </>}
          {vps != null && <>For VPS hosting it is <Money usd={vps} /> a month. </>}
          Prices vary a lot by provider, so <A href="/hosting">compare all hosting plans</A> before you decide.
        </>
      ),
    },
    {
      q: "Why is hosting more expensive when it renews?",
      a: (
        <>
          Hosts discount the first term to win new customers, then charge the regular rate.
          {avgJump != null && <> Among the plans we track that go up at renewal, the average rise is {avgJump}%.</>} A longer first term delays the increase, but you pay for it upfront.
        </>
      ),
    },
    {
      q: "What is the best hosting for a small business website?",
      a: (
        <>
          For a simple site, <A href="/hosting/shared">shared hosting</A> with SSL, backups and email is normally enough. Move to a <A href="/hosting/vps">VPS</A> when
          pages slow down under traffic or you need software a shared plan does not allow.
        </>
      ),
    },
    {
      q: "What is the difference between shared hosting and VPS hosting?",
      a: "On shared hosting, your site shares the server's CPU and memory with other customers and the host runs the server. A VPS reserves resources for you and gives you root access, which means more control and more to look after.",
    },
    {
      q: "Is BDIX hosting good for a website in Bangladesh?",
      a: (
        <>
          Yes, when most of your visitors are in Bangladesh, because local traffic stays inside the country. For a worldwide audience, hosting abroad or a CDN is the better choice.
          See <A href="/hosting/bdix">BDIX hosting plans</A> or <A href="/hosting?country=BD">hosting companies in Bangladesh</A>.
        </>
      ),
    },
    {
      q: "Can I move my website to another host later?",
      a: "Yes. You copy the files and database to the new host, then point your domain at it. Some hosts do this for free, so ask before you order, and keep the old plan running until the new one works.",
    },
  ];

  return (
    <div className="mt-16 border-t border-line pt-14">
      <section aria-labelledby="guide-types">
        <div className="eyebrow">Hosting guide</div>
        <h2 id="guide-types" className="mt-1 text-2xl font-semibold tracking-tight">Compare web hosting by type</h2>
        <p className="mt-2 max-w-3xl text-pretty text-muted">
          The right web hosting depends on your traffic, how much server work you want to do, and where your visitors are. Here is what each type is for,
          with the typical price: the median monthly cost over three years, renewals included.
        </p>
        <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {types.map((t) => (
            <div key={t.id}>
              <h3 className="font-semibold">
                <Link href={`/hosting/${t.id}`} className="hover:text-accent-ink">{t.title}</Link>
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted">{t.text}</p>
              <p className="mt-2 text-xs text-muted tabular">
                Typically <span className="font-medium text-text"><Money usd={t.typical} />/mo</span> across {t.count} plans
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="guide-choose" className="mt-14">
        <h2 id="guide-choose" className="text-2xl font-semibold tracking-tight">How to choose a web hosting provider</h2>
        <p className="mt-2 max-w-3xl text-pretty text-muted">
          Cheap web hosting is only cheap if the price holds. Check these six things before you pay, then put your shortlist <A href="/compare">side by side</A>.
        </p>
        <dl className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {CHECKS.map((c) => (
            <div key={c.title}>
              <dt className="font-medium">{c.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-pretty text-muted">{c.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="guide-faq" className="mt-14">
        <h2 id="guide-faq" className="text-2xl font-semibold tracking-tight">Web hosting questions</h2>
        <FaqList faqs={faqs} />
      </section>
    </div>
  );
}
