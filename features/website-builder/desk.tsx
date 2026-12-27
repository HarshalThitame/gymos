"use client";
import { useEffect, useState } from "react";
import { DeskShell } from "@/components/ui/desk-shell";
import { Button, Feedback } from "@/components/ui/primitives";
import { Showcase } from "./showcase";
import { slots, type Site } from "./schema";
type Data = {
  draft: Site;
  revision: number;
  published: number | null;
  owner: boolean;
  versions: { revision: number; published_at: string }[] | null;
  enquiries:
    | {
        phone: string;
        message: string;
        submitted_at: string;
        revision: number;
      }[]
    | null;
};
const labels = {
  name: "Gym name",
  headline: "Headline",
  description: "Site description",
  address: "Address",
  phone: "Public phone",
  hours: "Opening hours",
  plans: "Plans and prices",
  offer: "Offer",
  trainers: "Trainer profiles",
  video: "YouTube video ID",
};
async function request(branch: string, command: object): Promise<Data> {
  const r = await fetch("/api/access", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "website", branch, command }),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Draft changed. Reload to review the latest version."
        : r.status === 422
          ? "Check required fields or choose a smaller JPEG or PNG."
          : r.status === 429
            ? "Try again in five minutes."
            : r.status === 400
              ? "Check field lengths, phone and video ID. Angle brackets are unsupported."
              : "Check your access and reload.",
    );
  return r.json();
}
export default function Website() {
  return <DeskShell title="Website" Workspace={Editor} />;
}
function Editor({ branch }: { branch: string }) {
  const [data, set] = useState<Data>();
  const [draft, edit] = useState<Site>();
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [notice, notify] = useState("");
  useEffect(() => {
    let active = true;
    request(branch, { op: "read" })
      .then((d) => {
        if (active) {
          set(d);
          edit(d.draft);
        }
      })
      .catch(() => {
        if (active) fail("Could not load this website.");
      });
    return () => {
      active = false;
    };
  }, [branch]);
  async function send(op: string, args: object = {}, file?: File) {
    lock(true);
    fail("");
    notify("");
    try {
      if (file) {
        if (file.size > 1012500 || !file.size)
          throw Error("Choose a JPEG or PNG up to 1 MB.");
        const bytes = new Uint8Array(await file.arrayBuffer());
        let raw = "";
        for (const byte of bytes) raw += String.fromCharCode(byte);
        args = { ...args, image: btoa(raw) };
      }
      const d = await request(branch, {
        op,
        revision: data?.revision,
        ...args,
      });
      set(d);
      edit(d.draft);
      notify(
        op === "publish"
          ? "Website published."
          : op === "unpublish"
            ? "Website offline."
            : op === "restore"
              ? "Restored to draft. Review before publishing."
              : "Draft saved.",
      );
    } catch (e) {
      fail(
        e instanceof TypeError
          ? "Check your connection and reload."
          : (e as Error).message,
      );
    } finally {
      lock(false);
    }
  }
  const warning = error && (
    <div role="alert">
      {error} <Button onClick={() => location.reload()}>Reload</Button>
    </div>
  );
  if (!data || !draft) return warning || <Feedback state="Loading" />;
  const { logo, cover, gallery, ...fields } = draft;
  const dirty = data.draft !== draft;
  return (
    <>
      <div className="row flex-wrap">
        <h2 className="text-xl font-bold">Website builder</h2>
        Draft {data.revision} ·{" "}
        {data.published ? (
          <a href="/" target="_blank" rel="noreferrer">
            View live version {data.published} ↗
          </a>
        ) : (
          "Offline"
        )}
      </div>
      <p className="panel">{dirty ? "Unsaved changes · Save before publishing." : "Only published versions are public."} Website name and hours are independent of Settings.
        {!data.owner && " Ask an owner to publish."}</p>
      <fieldset disabled={busy} className="panel grid min-w-0 gap-4">
        <h2 className="font-bold">Design &amp; public details</h2>
        <form className="site-fields"
          onSubmit={(e) => {
            e.preventDefault();
            void send("save", { fields });
          }}
        >
          {(["theme", "palette"] as const).map((k) => (
            <label key={k}>
              {k === "theme" ? "Template" : "Palette"}
              <select
                aria-label={k === "theme" ? "Template" : "Palette"}
                value={draft[k]}
                onChange={(e) => edit({ ...draft, [k]: e.target.value })}
              >
                {(k === "theme"
                  ? ["Performance", "Luxury"]
                  : ["Classic", "Ocean"]
                ).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
            <label key={k}>
              {labels[k]}
              <input
                value={draft[k]}
                maxLength={
                  {
                    name: 100,
                    headline: 90,
                    description: 180,
                    address: 300,
                    phone: 16,
                    hours: 150,
                    plans: 500,
                    offer: 150,
                    trainers: 400,
                    video: 11,
                  }[k]
                }
                onChange={(e) => edit({ ...draft, [k]: e.target.value })}
              />
            </label>
          ))}
          <Button className="primary" type="submit" disabled={!dirty}>
            Save draft
          </Button>
        </form>
        <p>
          Fill all fields except offer, trainers and video before publishing.
          Separate plans and trainers with |. Use a 10-digit phone or
          international number. Save text before changing photos.
        </p>
        <h2 className="font-bold">Photos &amp; branding</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {slots.map((slot) => (
            <div key={slot}>
              <label>
                {slot} · JPEG or PNG
                <input
                  type="file"
                  disabled={dirty}
                  accept="image/jpeg,image/png"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void send("media", { slot }, f);
                    e.target.value = "";
                  }}
                />
              </label>
              {{ logo, cover, gallery }[slot] && (
                <Button
                  disabled={dirty}
                  onClick={() => send("media", { slot, image: "" })}
                >
                  Remove {slot}
                </Button>
              )}
            </div>
          ))}
        </div>
        {data.owner && (
          <div className="row flex-wrap">
            <Button className="primary" disabled={dirty} onClick={() => send("publish")}>
              Publish saved draft
            </Button>
            {data.published && (
              <Button disabled={dirty} onClick={() => send("unpublish")}>
                Unpublish
              </Button>
            )}
          </div>
        )}
        {data.versions?.length ? (
          <details>
            <summary>Publication history</summary>
            {data.versions.map((v) => (
              <div key={v.revision}>
                <Button
                  disabled={dirty}
                  onClick={() => send("restore", { version: v.revision })}
                >
                  Restore version {v.revision} to draft
                </Button>{" "}
                {new Date(v.published_at).toLocaleString("en-IN")}
              </div>
            ))}
          </details>
        ) : null}
      </fieldset>
      {warning}
      <div role="status">
        {busy ? "Saving…" : dirty ? "Unsaved changes" : notice}
      </div>
      {data.enquiries && (
        <details>
          <summary>Recent enquiries ({data.enquiries.length})</summary>
          {data.enquiries.length
            ? data.enquiries.map((e, i) => (
                <p key={i}>
                  {e.phone} · {e.message} · v{e.revision} ·{" "}
                  {new Date(e.submitted_at).toLocaleString("en-IN")}
                </p>
              ))
            : "No enquiries yet."}
        </details>
      )}
      <h2>Private preview</h2>
      <Showcase site={draft} />
    </>
  );
}
