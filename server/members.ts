import "server-only";
import type postgres from "postgres";
import { createHash } from "node:crypto";
import type { MemberAction, Member, Report } from "@/features/members/schema";
import { readMembers, writeMembers } from "@/features/members/spreadsheet";

const headers = { "Cache-Control": "private, no-store" };
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers });

export async function directory(
  tx: postgres.TransactionSql,
  { branch, command: c }: MemberAction,
) {
  const [access] = await tx`select gymos.directory_info(${branch}) as info`;
  const info = access?.info;
  if (!info) return json({}, 403);
  if (["preview", "import", "export"].includes(c.op) && !info.transfer)
    return json({}, 403);
  async function change(items: postgres.JSONValue, reviewed = false) {
    const [row] =
      await tx`select gymos.directory_change(${branch},${c.op},${tx.json(items)},${reviewed}) as report`;
    return row!.report as Report;
  }
  if (c.op === "list" || c.op === "export") {
    if (c.op === "export") await change([]);
    const after = c.op === "list" ? (c.after ?? "") : "";
    let summary:
      | { today: string; zone: string; total: number; rows: Member[] }
      | undefined;
    if (c.owner) {
      const [result] = await tx`select gymos.owner_directory(
        ${branch},${c.query},${c.status},${c.owner.filter},${c.owner.sort},
        ${after || null},${c.op === "export"}) as page`;
      summary = result!.page;
    }
    const rows =
      summary?.rows ??
      (await tx<
        Member[]
      >`select id,member_no,name,normalized_phone as phone,status,revision from gymos.members
   where tenant_id=gymos.scope() and branch_id=${branch} and member_no>${after}
   and (${c.status}='all' or status=${c.status})
   and (strpos(lower(name),lower(${c.query}))>0 or strpos(member_no,upper(${c.query}))>0
   or strpos(normalized_phone,${c.query.replace(/[ ()-]/g, "") || c.query})>0)
   order by member_no limit ${c.op === "list" ? 26 : 1001}`);
    if (c.op === "list")
      return json({
        ...info,
        ...summary,
        rows: rows.slice(0, 25),
        next: rows.length > 25 ? rows[24]!.member_no : null,
      });
    if (rows.length > 1000)
      return json(
        { error: "Narrow your filters to 1,000 rows or fewer." },
        422,
      );
    const bytes = writeMembers(rows, c.format);
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `attachment; filename="members.${c.format}"`,
        "Content-Type":
          c.format === "csv"
            ? "text/csv; charset=utf-8"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  }
  if (c.op === "preview" || c.op === "import") {
    const bytes = Buffer.from(c.file, "base64");
    const digest = createHash("sha256")
      .update(c.format)
      .update(bytes)
      .digest("hex");
    if (c.op === "import" && c.digest !== digest) return json({}, 409);
    let batch;
    try {
      batch = readMembers(bytes, c.format);
    } catch {
      return json(
        {
          error:
            "Use the exported template with 1–1,000 rows, one sheet and no formulas or macros.",
        },
        422,
      );
    }
    if (batch.issues.length)
      return json({ issues: batch.issues, warnings: [] });
    if (c.op === "import")
      await tx`select gymos.member_preview(${branch},${digest},true)`;
    const report = await change(batch.rows, c.op === "import" && c.reviewed);
    if (c.op === "preview" && !report.issues.length)
      await tx`select gymos.member_preview(${branch},${digest},false)`;
    return json({
      ...report,
      total: batch.rows.length,
      sample: batch.rows.slice(0, 5),
      digest,
    });
  }
  if (c.op === "create")
    return json(
      await change(
        [
          {
            member_no: c.member_no,
            name: c.name,
            phone: c.phone,
            status: "active",
          },
        ],
        c.reviewed,
      ),
    );
  if (c.op === "edit")
    return json(
      await change(
        [{ id: c.id, revision: c.revision, name: c.name, phone: c.phone }],
        c.reviewed,
      ),
    );
  return json(await change([{ id: c.id, revision: c.revision }]));
}
