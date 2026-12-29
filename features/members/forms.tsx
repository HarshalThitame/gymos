import { useState, type FormEvent } from "react";
import { Button, Field } from "@/components/ui/primitives";
import { change, message } from "./client";
import type { Member, Report } from "./schema";

export type Dialog = "create" | "edit" | "archive" | "restore" | "import";
type Props = {
  branch: string;
  op: Dialog;
  member?: Member;
  done: (note: string) => void;
};
function Adult() {
  return (
    <label className="check">
      <input type="checkbox" required />I confirm all people being added are 18
      or older.
    </label>
  );
}
export function MemberForm({ branch, op, member, done }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report>();
  const [file, setFile] = useState<{ format: string; file: string }>();
  const [reviewed, setReviewed] = useState(false);
  const importing = op === "import";
  const confirm = importing && report?.digest && !report.issues.length;
  const warnings = report?.warnings ?? [];
  function reset() {
    setReviewed(false);
    setReport(undefined);
    setError("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const version = { id: member?.id, revision: member?.revision };
    let command: object;
    if (importing)
      command = confirm
        ? { op, ...file, digest: report?.digest, adult: true, reviewed }
        : { op: "preview", ...file };
    else if (op === "create" || op === "edit")
      command = {
        op,
        ...(member
          ? version
          : { member_no: form.get("member_no"), adult: true }),
        name: form.get("name"),
        phone: form.get("phone"),
        reviewed,
      };
    else command = { op, ...version };
    setBusy(true);
    setError("");
    try {
      const result = await change(branch, command);
      if (result.saved)
        done(
          importing
            ? `Imported ${result.saved} records.`
            : op === "archive"
              ? "Member archived."
              : op === "restore"
                ? "Member restored."
                : "Member saved.",
        );
      else setReport(result);
    } catch (e) {
      setError(message(e));
      if (importing) {
        setReviewed(false);
        setReport(undefined);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={op === "create" || op === "edit" ? "member-entry" : undefined} onSubmit={submit}>
      <fieldset disabled={busy}>
        {importing ? (
          <>
            <p>
              Use an exported CSV or single-sheet XLSX as a template. Add new
              numbers only. Maximum 1 MB and 1,000 records. Confirm within 15
              minutes. A new preview replaces your last one in this branch.
            </p>
            <code>member_no, name, phone, status</code>
            <p>
              Use active or archived for status. Phone numbers may be shared
              after review.
            </p>
            <Field
              id="sheet"
              label="Choose a file"
              type="file"
              required
              accept=".csv,.xlsx"
              onChange={(e) => {
                reset();
                setFile(undefined);
                const input = e.target.files?.[0];
                if (!input) return;
                const format = input.name.split(".").pop()?.toLowerCase();
                if (
                  input.size > 1048576 ||
                  !input.size ||
                  (format !== "csv" && format !== "xlsx")
                ) {
                  setError("Choose a non-empty CSV or XLSX up to 1 MB.");
                  return;
                }
                const reader = new FileReader();
                setBusy(true);
                reader.onload = () =>
                  setFile({
                    format,
                    file: String(reader.result).split(",")[1]!,
                  });
                reader.onerror = () => setError("Cannot read this file.");
                reader.onloadend = () => setBusy(false);
                reader.readAsDataURL(input);
              }}
            />
            {report?.sample && (
              <div className="sample">
                <strong>
                  {report.total} records · first {report.sample.length} shown
                </strong>
                {report.sample.map((r) => (
                  <p key={r.member_no}>
                    {r.member_no} · {r.name} · {r.phone} · {r.status}
                  </p>
                ))}
              </div>
            )}
            {confirm && <Adult />}
          </>
        ) : op === "edit" || op === "create" ? (
          <>
            {member ? (
              <p>Member {member.member_no}</p>
            ) : (
              <Field
                id="member_no"
                name="member_no"
                label="Member number"
                required
                maxLength={32}
                placeholder="M-1001"
                pattern="[A-Za-z0-9][A-Za-z0-9_\-]{0,31}"
                title="Use letters, numbers, hyphens or underscores. Start with a letter or number."
                onChange={reset}
              />
            )}
            <Field
              id="name"
              name="name"
              label="Full name"
              required
              minLength={2}
              maxLength={100}
              defaultValue={member?.name}
              onChange={reset}
            />
            <Field
              id="phone"
              name="phone"
              label="Phone number"
              type="tel"
              required
              maxLength={32}
              defaultValue={member?.phone}
              placeholder="10 digits or +country code"
              onChange={reset}
            />
            {op === "create" && <Adult />}
          </>
        ) : (
          <p>
            {op === "archive" ? "Archive" : "Restore"} {member?.name} (
            {member?.member_no})?{" "}
            {op === "archive"
              ? "Their history will be retained."
              : "This uses one active slot."}
          </p>
        )}
        {report?.issues?.length ? (
          <div role="alert" className="issues">
            {report.issues.map((i, index) => (
              <p key={index}>
                {i.row ? "Record " + i.row + ": " : ""}
                {i.message}
              </p>
            ))}
          </div>
        ) : null}
        {!!warnings.length && (
          <label className="check shared-phone">
            <input
              type="checkbox"
              required
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            I reviewed shared phone numbers for{" "}
            {importing ? "records " + warnings.join(", ") : "this member"}.
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <Button className="primary" type="submit" disabled={importing && !file}>
          {busy
            ? "Please wait…"
            : importing
              ? confirm
                ? "Confirm import"
                : "Preview file"
              : op === "archive"
                ? "Confirm archive"
                : op === "restore"
                  ? "Confirm restore"
                  : "Save member"}
        </Button>
      </fieldset>
    </form>
  );
}
