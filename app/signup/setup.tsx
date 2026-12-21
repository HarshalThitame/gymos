"use client";
import { useState } from "react";
import { Building2, CheckCircle2, LockKeyhole, ArrowRight } from "lucide-react";
import { Button, Field } from "@/components/ui/primitives";
import { slugSchema, type Setup } from "@/lib/onboarding";
import "./setup.css";

const rupees = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount / 100);
export const headings = {
  details: "Tell us about your gym",
  plan: "Choose a trial plan",
  brand: "Make it yours",
  workspace: "Owner workspace",
  expired: "Trial ended",
};

export function Workspace({
  data,
  accounts = false,
}: {
  data: Setup;
  accounts?: boolean;
}) {
  const expiry = new Date(data.expires).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
  return (
    <div className="owner-card">
      <div
        className="identity"
        style={{ borderTopColor: data.accent || "#5eead4" }}
      >
        <span
          className="logo"
          style={{
            backgroundImage: data.logo
              ? "url(data:image/webp;base64," + data.logo + ")"
              : undefined,
          }}
        >
          {!data.logo && <Building2 />}
        </span>
        <div>
          <h2>{data.name}</h2>
          {data.branch} · {data.address}
        </div>
      </div>
      {data.step === "expired" ? (
        <p>Access is restricted. Your setup has been retained.</p>
      ) : (
        <>
          <p>
            <strong className="capitalize">{data.plan}</strong> · {data.cap}{" "}
            members · 1 branch
            <br />
            {data.paid ? "Paid until" : "Trial until"} {expiry} IST
          </p>
          <h2>Setup checklist</h2>
          <ul>
            {[
              "Gym and first branch",
              data.paid ? "Paid plan" : "Free trial",
              "Branding",
              "Member import",
              "Membership plans",
              "Website publishing",
            ].map((title, i) => {
              const ready = i < 2 || (i === 2 && data.step === "workspace");
              return (
                <li key={title}>
                  {ready ? (
                    <CheckCircle2 />
                  ) : i === 3 ? (
                    <ArrowRight />
                  ) : (
                    <LockKeyhole />
                  )}
                  {title}
                  <small>
                    {ready
                      ? "Complete"
                      : i === 2
                        ? "Pending"
                        : i === 3
                          ? "Available at gym login"
                          : "Coming later"}
                  </small>
                </li>
              );
            })}
          </ul>
          {accounts && (
            <Button
              className="primary"
              onClick={() => {
                const url = new URL("/login", location.origin);
                url.hostname = data.domain;
                location.assign(url.href);
              }}
            >
              Sign in at {data.domain}
              <ArrowRight />
            </Button>
          )}
        </>
      )}
    </div>
  );
}

export default function SetupFlow({
  data,
  base,
  send,
}: {
  data: Setup;
  base: string;
  send: (action: string, fields?: object) => Promise<void>;
}) {
  const [edit, setEdit] = useState(false);
  const [warning, setWarning] = useState("");
  const [accent, setAccent] = useState(data.accent || "#10645d");
  const [logo, setLogo] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const revision = data.revision;
  if (data.step === "workspace" || data.step === "expired")
    return <Workspace data={data} accounts />;
  if (data.step === "details" || edit)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          if (!slugSchema.safeParse(fields.slug).success) {
            setWarning(
              "Choose an available format, starting with a letter. Reserved names are unavailable.",
            );
            return;
          }
          void send("details", { ...fields, revision });
        }}
      >
        <Field
          id="name"
          label="Gym name"
          name="name"
          defaultValue={data.name ?? ""}
          required
          minLength={2}
          maxLength={80}
        />
        <Field
          id="slug"
          label={
            base === "preview.gymos.invalid"
              ? "Gym identifier"
              : "Gym address on ." + base
          }
          name="slug"
          defaultValue={data.slug ?? ""}
          placeholder="iron-fitness"
          minLength={3}
          maxLength={40}
          required
        />
        <small>
          3–40 letters, numbers or hyphens.{" "}
          {base === "preview.gymos.invalid"
            ? "Your gym gets a separate sign-in link after activation."
            : "This becomes your sign-in address."}
        </small>
        <Field
          id="branch"
          label="First branch name"
          name="branch"
          defaultValue={data.branch ?? ""}
          required
          minLength={2}
          maxLength={60}
        />
        <Field
          id="address"
          label="Street address, city and PIN code"
          name="address"
          defaultValue={data.address ?? ""}
          required
          minLength={5}
          maxLength={250}
        />
        {warning && <p role="alert">{warning}</p>}
        <Button className="primary" type="submit">
          Save and continue <ArrowRight />
        </Button>
      </form>
    );
  if (data.step === "plan")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send("activate", {
            plan: new FormData(e.currentTarget).get("plan"),
            revision,
          });
        }}
      >
        <div className="setup-review">
          <strong>{data.name}</strong>
          <br />
          {data.slug}
          {base === "preview.gymos.invalid" ? "" : "." + base} · {data.branch}
          <Button className="link" onClick={() => setEdit(true)}>
            Edit details
          </Button>
        </div>
        <p>
          Try one plan for 14 days. No card required. Prices below are
          indicative. There is no automatic charge.
        </p>
        {data.plans.map((p) => (
          <label className="plan" key={p.id}>
            <input
              type="radio"
              name="plan"
              value={p.id}
              required
              defaultChecked={p.code === "growth"}
            />
            <span>
              <strong className="capitalize">{p.code}</strong>
              <small>{p.cap} members</small>
            </span>
            <span>
              {rupees(p.monthly)}/mo<small>{rupees(p.annual)}/year</small>
            </span>
          </label>
        ))}
        <Button className="primary" type="submit">
          Start 14-day trial <ArrowRight />
        </Button>
      </form>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send("brand", { accent, logo, revision });
      }}
    >
      <div className="identity" style={{ borderTopColor: accent }}>
        <span
          className="logo"
          style={{
            backgroundImage: logo
              ? "url(data:image/png;base64," + logo + ")"
              : undefined,
          }}
        >
          {!logo && <Building2 />}
        </span>
        <div>
          <h2>{data.name}</h2>
          {data.branch}
        </div>
      </div>
      <Field
        id="accent"
        label="Brand colour"
        type="color"
        value={accent}
        onChange={(e) => setAccent(e.target.value)}
      />
      <Field
        id="logo"
        label="Logo (optional)"
        type="file"
        accept="image/jpeg,image/png"
        disabled={uploading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          setWarning("");
          setLogo(undefined);
          if (!file) return;
          if (
            file.size > 262144 ||
            !["image/jpeg", "image/png"].includes(file.type)
          ) {
            setWarning("Choose a PNG or JPEG up to 256 KB.");
            return;
          }
          const reader = new FileReader();
          setUploading(true);
          reader.onload = () => setLogo(String(reader.result).split(",")[1]);
          reader.onerror = () => setWarning("Could not read this file.");
          reader.onloadend = () => setUploading(false);
          reader.readAsDataURL(file);
        }}
      />
      <small>PNG or JPEG · up to 256 KB and 4 megapixels</small>
      {warning && <p role="alert">{warning}</p>}
      <Button
        disabled={uploading || !!warning}
        className="primary mt-5"
        type="submit"
      >
        Save branding <ArrowRight />
      </Button>
      <Button
        className="link"
        onClick={() => send("brand", { accent: "#10645d", revision })}
      >
        Use default branding
      </Button>
    </form>
  );
}
