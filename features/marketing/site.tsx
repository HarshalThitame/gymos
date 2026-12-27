"use client";

import { Crest } from "@/components/crest";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Sun, Moon } from "lucide-react";
import { estimate, type MarketingPlan } from "./model";
import "./site.css";

const notices = {
  privacy: [
    "Privacy notice",
    "The demo and contact forms collect your gym name, city, phone number, request and consent time. GYMCREST operators use them to respond and track follow-up. Please leave out member details. Use Contact to ask for correction, deletion or an end to calls.",
  ],
  terms: [
    "Trial terms",
    "Use the trial only if you are authorised to manage the gym. Verify your email and set up two-factor authentication. The 14-day trial starts at gym activation. Paid billing requires a separate checkout. Review the plan and renewal period before authorising payment.",
  ],
  refunds: [
    "Cancellations and refunds",
    "Owners can request cancellation from Manage subscription. Check the subscription status for confirmation. Cancellation and refund requests are separate. Use Contact for a payment review with the gym name and payment date. Never send card numbers or OTPs.",
  ],
} as const;
export type Section =
  | "home"
  | "tour"
  | "templates"
  | "roi"
  | "pricing"
  | "demo"
  | "contact"
  | "trial"
  | "faq"
  | keyof typeof notices;
const money = (paise: number) =>
  "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const scenes = [
  [
    "Collections",
    "Record a fee once",
    "Replace separate cash notes and balance sheets with a receipt, payment history and the remaining dues.",
    [3100, 5100, 4700, 5800, 4200, 8300, 7200],
  ],
  [
    "Check-ins",
    "Check eligibility at the desk",
    "Find a member by number or scan their pass. See who is already inside and close a visit at checkout.",
    [12, 16, 22, 18, 26, 19, 13],
  ],
  [
    "Renewals",
    "See who expires next",
    "Replace diary reminders with upcoming expiries. Growth and Professional support opt-in renewal emails.",
    [4, 2, 3, 1, 4, 3, 1],
  ],
] as const;
function Desk() {
  const [step, set] = useState(0);
  const [label, title, copy, values] = scenes[step]!;
  const format = (n: number) => (step === 0 ? money(n * 100) : String(n));
  const total = format(values.reduce<number>((sum, n) => sum + n, 0));
  return (
    <div className="mDesk">
      <div className="mLine">
        <strong>Harbour Fitness</strong>
        <small>Sample data</small>
      </div>
      <div className="mSwitch">
        {scenes.map(([k], i) => (
          <button key={k} aria-pressed={step === i} onClick={() => set(i)}>
            {k}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <div className="mLine">
          <b>{total}</b>
          <span>{label} · 7 days</span>
        </div>
        <div
          key={step}
          className="mChart"
          role="img"
          aria-label={"Monday to Sunday: " + values.map(format).join(", ")}
        >
          {values.map((v, i) => (
            <div key={i} title={format(v)}>
              <i style={{ height: (v / Math.max(...values)) * 90 + "%" }} />
              {"MTWTFSS"[i]}
            </div>
          ))}
        </div>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
    </div>
  );
}
function Calculator({ plans }: { plans: MarketingPlan[] }) {
  const [inputs, set] = useState(["5", "200", "1", "1200"]);
  const [tier, choose] = useState(1);
  const plan = plans[tier]!;
  const result = inputs.every((v) => /^\d+$/.test(v))
    ? estimate(+inputs[0]!, +inputs[1]!, +inputs[2]!, +inputs[3]!, plan.monthly)
    : null;
  return (
    <section className="mSplit">
      <div>
        <small>ROI calculator</small>
        <h2>What could a month save you?</h2>
        <p>
          Adjust the example. Time value plus additional renewal fees, less the
          monthly plan price. This estimate excludes taxes and other costs. Time
          saved is not cash income.
        </p>
        <div className="mResult" role="status">
          {result ? (
            <>
              <strong>{money(result.net)}</strong> estimated monthly net value
              <p>
                {money(result.value)} gross − {money(plan.monthly)} plan ·{" "}
                {result.roi}% return on plan cost
              </p>
            </>
          ) : (
            "Enter whole numbers within the limits shown."
          )}
        </div>
      </div>
      <div className="mCard">
        <label>
          Monthly plan
          <select value={tier} onChange={(e) => choose(+e.target.value)}>
            {plans.map((p, i) => (
              <option key={p.name} value={i}>
                {p.name} · {money(p.monthly)}
              </option>
            ))}
          </select>
        </label>
        {[
          "Hours saved per month",
          "Value per hour (₹)",
          "Extra renewals per month",
          "Fee per renewal (₹)",
        ].map((k, i) => {
          const max = [744, 100000, 750, 100000][i];
          return (
            <label key={k}>
              {k} (0–{max})
              <input
                type="number"
                min="0"
                max={max}
                value={inputs[i]}
                onChange={(e) =>
                  set(inputs.map((v, j) => (i === j ? e.target.value : v)))
                }
              />
            </label>
          );
        })}
      </div>
    </section>
  );
}
function Pricing({ signup, plans }: { signup: string; plans: MarketingPlan[] }) {
  const [annual, set] = useState(false);
  return (
    <section>
      <small>Plans for one gym</small>
      <h2>Choose by active members</h2>
      <div className="mSwitch">
        {["Monthly", "Annual"].map((v, i) => (
          <button
            key={v}
            aria-pressed={annual === !!i}
            onClick={() => set(!!i)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="mGrid">
        {plans.map((p) => (
          <article className="mCard" key={p.name}>
            <h3>{p.name}</h3>
            <strong>{money(annual ? p.annual : p.monthly)}</strong> /{" "}
            {annual ? "year" : "month"}
            {annual && p.annual < p.monthly * 12 && (
              <p>Save {money(p.monthly * 12 - p.annual)} vs monthly</p>
            )}
            <p>Up to {p.cap} active members</p>
            <p>{p.detail}</p>
            <a className="mLink" href={signup}>
              Start a 14-day trial ↗
            </a>
          </article>
        ))}
      </div>
      <p>Choose your plan during gym setup. Paid billing is a separate step.</p>
    </section>
  );
}
function Enquiry({ channel }: { channel: "demo" | "contact" }) {
  const [status, set] = useState("idle");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    set("busy");
    try {
      const r = await fetch("/api/demos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          channel,
          consent: new FormData(form).has("consent"),
        }),
      });
      if (r.status === 202) {
        form.reset();
        set("done");
      } else
        set(
          r.status === 429
            ? "Too many requests. Please wait five minutes."
            : r.status === 400
              ? "Check your details and enter a valid Indian mobile number."
              : "Service unavailable. Please try again later.",
        );
    } catch {
      set("Connection failed. Check your network and retry.");
    }
  }
  return (
    <section className="mSplit">
      <div>
        <small>{channel === "demo" ? "Guided demo" : "Contact GYMCREST"}</small>
        <h2>
          {channel === "demo"
            ? "See your gym’s workflow in action."
            : "How can we help?"}
        </h2>
        <p>
          Request a call about your gym. Please omit private member and payment
          details.
        </p>
        <Link className="mLink" href="/legal/privacy">
          How we use your details
        </Link>
      </div>
      <form method="post" className="mCard" onSubmit={submit}>
        {status !== "done" && (
          <fieldset disabled={status === "busy"}>
            <label>
              Gym name
              <input
                required
                name="gym"
                minLength={2}
                maxLength={100}
                autoComplete="organization"
              />
            </label>
            <label>
              City
              <input
                required
                name="city"
                minLength={2}
                maxLength={80}
                autoComplete="address-level2"
              />
            </label>
            <label>
              Indian mobile number
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                pattern="([+]91)?[6-9][0-9]{9}"
                placeholder="10 digits or +91 prefix"
              />
            </label>
            <label>
              What do you need?
              <textarea required name="needs" minLength={5} maxLength={400} />
            </label>
            <input hidden name="companyUrl" tabIndex={-1} autoComplete="off" />
            <label>
              <input name="consent" type="checkbox" required /> I agree to a
              call about this request.
            </label>
            <button className="mCta">
              {status === "busy" ? "Sending…" : "Request a call"}
            </button>
          </fieldset>
        )}
        <p role="status">
          {status === "done"
            ? "Request received. Your gym is in the callback queue."
            : status === "idle" || status === "busy"
              ? ""
              : status}
        </p>
      </form>
    </section>
  );
}
export default function Site({
  section,
  signup,
  plans,
}: {
  section: Section;
  plans: MarketingPlan[];
  signup: string;
}) {
  const [dark, toggle] = useState(false);
  const home = section === "home";
  const notice = Object.hasOwn(notices, section)
    ? notices[section as keyof typeof notices]
    : null;
  return (
    <div className="shell market" data-theme={dark ? "dark" : "light"}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <Link href="/" className="mBrand">
          <Crest />
          GYMCREST
        </Link>
        <nav aria-label="Main">
          <Link href="/tour">Tour</Link>
          <Link href="/templates">Templates</Link>
          <Link href="/roi">ROI</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/demo">Demo</Link>
        </nav>
        <button
          aria-label="Dark mode"
          aria-pressed={dark}
          onClick={() => toggle(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <a href={signup} className="mCta">
          Start trial <ArrowUpRight aria-hidden />
        </a>
      </header>
      <main id="content">
        {home ? (
          <section className="mSplit mHero">
            <div>
              <small>Gym management · India</small>
              <h1>
                Run Your Gym.
                <br />
                <em>Grow Your Business.</em>
              </h1>
              <p>
                The all-in-one operating system built for modern fitness
                businesses.
              </p>
              <div className="mActions">
                <a className="mCta" href={signup}>
                  Start a 14-day trial <ArrowUpRight aria-hidden />
                </a>
                <Link className="mLink" href="/demo">
                  Request a demo
                </Link>
              </div>
            </div>
            <Desk />
          </section>
        ) : (
          <h1>
            {notice?.[0] ??
              (
                {
                  tour: "Product tour",
                  templates: "Website templates",
                  roi: "Monthly savings",
                  pricing: "Pricing",
                  demo: "Request a demo",
                  contact: "Contact",
                  trial: "Start your trial",
                  faq: "Common questions",
                } as Record<string, string>
              )[section]}
          </h1>
        )}
        {(home || section === "tour") && (
          <section>
            <small>Product tour</small>
            <h2>From first enquiry to renewal</h2>
            {!home && <Desk />}
            <div className="mGrid">
              {[
                [
                  "01",
                  "Welcome a member",
                  "Move from a paper register to one searchable directory. Import your existing list or add members at reception.",
                ],
                [
                  "02",
                  "Track each payment",
                  "Turn handwritten balances into invoices, partial payments and receipts. See outstanding dues before collecting the next fee.",
                ],
                [
                  "03",
                  "Review the day",
                  "Compare check-ins, receipts and expenses across dates without combining separate spreadsheets.",
                ],
              ].map(([n, title, copy]) => (
                <article key={n} className="mCard">
                  <small>{n}</small>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              ))}
            </div>
            <p>
              <Check aria-hidden /> Try the sample desk above, then ask to see a
              partial payment and its remaining balance in a{" "}
              <Link className="mLink" href="/demo">
                guided demo
              </Link>
              .
            </p>
          </section>
        )}
        {(home || section === "templates") && (
          <section>
            <small>Included with Growth and Professional</small>
            <h2>Two looks for your gym website</h2>
            <div className="mSplit">
              <article className="mPower">
                <span>Performance / Sample</span>
                <h3>
                  Push past
                  <br />
                  yesterday.
                </h3>
                <span>Strength · Conditioning</span>
              </article>
              <article className="mLuxe">
                <span>Luxury / Sample</span>
                <h3>
                  Room to
                  <br />
                  move.
                </h3>
                <span>Studio · Personal training</span>
              </article>
            </div>
            <p>
              Style examples with fictional copy. Publish your own photos,
              trainers, hours and plans. Enquiries enter your gym’s lead list.
            </p>
          </section>
        )}
        {(home || section === "roi") && (plans.length ? <Calculator plans={plans} /> : <p>Calculator unavailable.</p>)}
        {(home || section === "pricing") && (plans.length ? <Pricing plans={plans} signup={signup} /> : <p>Pricing temporarily unavailable.</p>)}
        {(home || section === "faq") && (
          <section>
            <small>FAQ</small>
            <h2>Before you start</h2>
            {[
              [
                "Can I bring my member list?",
                "Owners can preview CSV or XLSX imports and correct errors before saving.",
              ],
              [
                "Which plan includes QR entry?",
                "Growth and Professional include member passes and QR check-in. Starter supports manual attendance.",
              ],
              [
                "When does the trial begin?",
                "The 14 days begin at gym activation. Verify your email, set up an authenticator and complete your gym profile first.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        )}
        {section === "trial" && (
          <section>
            <p>
              Verify your email, set up an authenticator and choose a plan. Your
              14 days start when you activate your gym.
            </p>
            <a href={signup} className="mCta">
              Create owner account
            </a>
          </section>
        )}
        {(home || section === "demo" || section === "contact") && (
          <Enquiry channel={section === "contact" ? "contact" : "demo"} />
        )}
        {notice && (
          <section>
            <small>Preview policy · Pending approval</small>
            <p>{notice[1]}</p>
            <Link href="/contact" className="mLink">
              Contact GYMCREST
            </Link>
          </section>
        )}
      </main>
      <footer>
        {[
          "trial",
          "faq",
          "contact",
          "legal/privacy",
          "legal/terms",
          "legal/refunds",
        ].map((path) => (
          <Link key={path} href={"/" + path}>
            {path.split("/").pop()}
          </Link>
        ))}
      </footer>
    </div>
  );
}
