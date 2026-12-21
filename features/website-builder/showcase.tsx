"use client";
import { useState } from "react";
import Image from "next/image";
import type { Site } from "./schema";
import "./site.css";

function Enquire({ revision }: { revision: number }) {
  const [status, set] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        set("Sending…");
        try {
          const r = await fetch("/api/access", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "enquiry",
              revision,
              phone: data.get("phone"),
              message: data.get("message"),
              consent: data.has("consent"),
            }),
          });
          if (r.ok) {
            form.reset();
            set("Enquiry sent. The gym can now contact you.");
          } else
            set(
              r.status === 429
                ? "Too many requests. Try again in five minutes."
                : r.status === 409
                  ? "This page changed. Refresh before sending."
                  : "Check the details and try again.",
            );
        } catch {
          set("Connection lost. Check your network before retrying.");
        }
      }}
    >
      <label>
        Mobile number (+91)
        <input
          required
          type="tel"
          name="phone"
          pattern="[6-9][0-9]{9}"
          maxLength={10}
        />
      </label>
      <label>
        Which plan interests you?
        <input
          required
          minLength={2}
          maxLength={300}
          name="message"
          placeholder="Ask about a membership"
        />
      </label>
      <label>
        <input required type="checkbox" name="consent" /> I am 18 or older and
        agree to this gym storing my details and contacting me about this
        enquiry.
      </label>
      <button disabled={status === "Sending…"}>Send enquiry</button>
      <div role="status">{status}</div>
    </form>
  );
}
export function Showcase({
  site: s,
  section = "",
  revision,
}: {
  site: Site;
  section?: string;
  revision?: number;
}) {
  const [play, setPlay] = useState(false);
  const photo = (src: string, alt: string) =>
    src && (
      <Image
        unoptimized
        width={1200}
        height={800}
        src={"data:image/webp;base64," + src}
        alt={alt}
      />
    );
  const sections = [
    "Plans",
    ...(s.trainers ? ["Trainers"] : []),
    ...(s.gallery || s.cover || s.video ? ["Gallery"] : []),
    "Contact",
  ];
  const Title = revision ? "h1" : "h2";
  const show = (key: string) => !section || section === key;
  return (
    <div className={"gym-site " + s.theme + " " + s.palette}>
      <div className="mast">
        <div>
          {photo(s.logo, "")}
          {s.name}
        </div>
        {revision && (
          <nav aria-label="Gym">
            {["Home", ...sections].map((k) => (
              <a key={k} href={k === "Home" ? "/" : "/" + k.toLowerCase()}>
                {k}
              </a>
            ))}
          </nav>
        )}
      </div>
      {!section ? (
        <div className="pitch">
          <div>
            <Title>{s.headline}</Title>
            <div>{s.description}</div>
            {revision && (
              <a className="cta" href="#contact">
                Enquire about plans ↗
              </a>
            )}
          </div>
          {s.cover && photo(s.cover, "Gym facilities")}
        </div>
      ) : (
        <Title>{section}</Title>
      )}
      {show("plans") && (
        <section>
          <h2>Membership plans</h2>
          {s.offer && <div className="promo">{s.offer}</div>}
          <div className="tiles">
            {s.plans
              .split("|")
              .filter(Boolean)
              .map((p, i) => (
                <div key={i}>{p}</div>
              ))}
          </div>
        </section>
      )}
      {show("trainers") && (s.trainers || section) && (
        <section>
          <h2>Meet the trainers</h2>
          <div className="tiles">
            {s.trainers
              ? s.trainers.split("|").map((t, i) => <div key={i}>{t}</div>)
              : "Trainer profiles coming soon."}
          </div>
        </section>
      )}
      {show("gallery") && (section || s.gallery || s.video) && (
        <section>
          <h2>Inside {s.name}</h2>
          {photo(s.gallery || (section ? s.cover : ""), "Training space")}
          {!s.gallery && !s.cover && !s.video && "Photos coming soon."}
          {/^[a-zA-Z0-9_-]{11}$/.test(s.video) &&
            (play ? (
              <iframe
                title="Gym tour"
                src={"https://www.youtube-nocookie.com/embed/" + s.video}
                allowFullScreen
              />
            ) : (
              <button type="button" onClick={() => setPlay(true)}>
                Watch tour on YouTube
              </button>
            ))}
        </section>
      )}
      {show("contact") && (
        <section id="contact">
          <h2>Visit us</h2>
          <div>{s.hours}</div>
          <div>{s.address}</div>
          <div>{s.phone}</div>
          {revision && <Enquire revision={revision} />}
        </section>
      )}
      {section && section !== "contact" && (
        <a className="cta" href="/contact">
          Enquire about plans ↗
        </a>
      )}
    </div>
  );
}
