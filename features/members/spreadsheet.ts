import { parse } from "csv-parse/sync";
import { Unzip, UnzipInflate, zipSync, strToU8 } from "fflate";
import { SaxesParser } from "saxes";
import { recordSchema, type RecordInput } from "./schema";

const headers = ["member_no", "name", "phone", "status"] as const;
const utf8 = new TextDecoder("utf-8", { fatal: true });
function reject(): never {
  throw new Error("Unsupported or unsafe spreadsheet");
}

// Parse only one plain worksheet. Stream inflated bytes into a fixed global budget.
function parts(bytes: Uint8Array) {
  const files = new Map<string, Uint8Array>();
  const seen = new Set<string>();
  let remaining = 4 * 1024 * 1024,
    completed = 0;
  const zip = new Unzip((file) => {
    const key = file.name.toLowerCase();
    if (
      seen.size >= 64 ||
      seen.has(key) ||
      key.includes("..") ||
      key.includes("\\") ||
      /\.bin$|macro|vbaproject|externallinks|embeddings|activex/.test(key) ||
      (file.originalSize ?? 0) > remaining
    )
      reject();
    seen.add(key);
    const chunks: Uint8Array[] = [];
    file.ondata = (err, chunk, final) => {
      remaining -= chunk.length;
      if (err || remaining < 0) reject();
      chunks.push(chunk);
      if (final) {
        completed++;
        const body = Buffer.concat(chunks);
        if (
          key === "[content_types].xml" &&
          /macroenabled|vbaproject/i.test(utf8.decode(body))
        )
          reject();
        files.set(key, body);
      }
    };
    file.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 4096)
    zip.push(bytes.subarray(i, i + 4096), i + 4096 >= bytes.length);
  if (
    completed !== seen.size ||
    !files.has("[content_types].xml") ||
    !files.has("xl/workbook.xml")
  )
    reject();
  return files;
}

function readBook(bytes: Uint8Array) {
  const files = parts(bytes);
  const sheets = [...files.keys()].filter((x) =>
    /^xl\/worksheets\/[^/]+\.xml$/.test(x),
  );
  if (sheets.length !== 1) reject();
  const strings: string[] = [];
  const rows: string[][] = [];
  function read(data: Uint8Array, shared: boolean) {
    const xml = new SaxesParser({ xmlns: true });
    let value = "",
      type = "",
      col = -1,
      collect = false,
      inside = false;
    let row: string[] | undefined;
    xml.on("doctype", reject);
    xml.on("opentag", (tag) => {
      const key = tag.local;
      if (
        key === "f" ||
        key === "formula" ||
        key === "formula1" ||
        key === "formula2"
      )
        reject();
      if (shared) {
        if (key === "si") {
          value = "";
          inside = true;
        }
        if (key === "t") collect = true;
        return;
      }
      if (key === "row") {
        if (row || rows.length >= 1001) reject();
        row = [];
        col = -1;
      }
      if (key === "c") {
        if (!row || inside) reject();
        const ref = tag.attributes.r?.value;
        if (ref && !/^[A-D][1-9]\d*$/.test(ref)) reject();
        const index = ref ? ref.charCodeAt(0) - 65 : col + 1;
        if (index <= col || index > 3) reject();
        col = index;
        type = tag.attributes.t?.value ?? "n";
        if (!["s", "inlineStr", "n", "str"].includes(type)) reject();
        value = "";
        inside = true;
      }
      if (key === "v" || key === "t") collect = true;
    });
    xml.on("text", (text) => {
      if (inside && collect) {
        value += text;
        if (value.length > 256) reject();
      }
    });
    xml.on("cdata", reject);
    xml.on("closetag", (tag) => {
      if (["v", "t"].includes(tag.local)) collect = false;
      if (shared && tag.local === "si") {
        if (strings.length >= 5000) reject();
        strings.push(value);
        inside = false;
      }
      if (!shared && tag.local === "c") {
        if (!row) reject();
        row[col] = type === "s" ? (strings[Number(value)] ?? reject()) : value;
        inside = false;
      }
      if (!shared && tag.local === "row") {
        if (!row) reject();
        rows.push(row);
        row = undefined;
      }
    });
    xml.write(utf8.decode(data)).close();
  }
  const shared = files.get("xl/sharedstrings.xml");
  if (shared) read(shared, true);
  read(files.get(sheets[0]!)!, false);
  return rows;
}

export function readMembers(bytes: Uint8Array, format: "csv" | "xlsx") {
  if (bytes.length > 1048576) reject();
  const raw: string[][] =
    format === "csv"
      ? parse(utf8.decode(bytes), {
          bom: true,
          max_record_size: 1024,
          to: 1002,
          relax_column_count: true,
        })
      : readBook(bytes);
  const first = raw.shift();
  if (
    !first ||
    first.length !== 4 ||
    headers.some((h, i) => first[i]?.trim() !== h) ||
    raw.length < 1 ||
    raw.length > 1000
  )
    reject();
  const rows: RecordInput[] = [];
  const issues: { row: number; message: string }[] = [];
  const numbers = new Set<string>();
  raw.forEach((fields, i) => {
    const [member_no, fullName, phone, status] = fields;
    const clean = (v?: string) => (format === "csv" ? v?.replace(/^'/, "") : v);
    const row = recordSchema.safeParse({
      member_no: clean(member_no),
      name: fullName,
      phone: clean(phone),
      status,
    });
    if (!row.success || fields.length !== 4) {
      const bad = row.success
        ? "column count"
        : row.error.issues.map((e) => e.path.join(".")).join(", ");
      issues.push({ row: i + 1, message: "Invalid " + bad });
    } else if (numbers.has(row.data.member_no)) {
      issues.push({ row: i + 1, message: "Duplicate member number in file" });
    } else {
      numbers.add(row.data.member_no);
      rows.push(row.data);
    }
  });
  return { rows, issues };
}

export function writeMembers(rows: RecordInput[], format: "csv" | "xlsx") {
  const cells = [headers, ...rows.map((row) => headers.map((key) => row[key]))];
  if (format === "csv")
    return Buffer.from(
      "\ufeff" +
        cells
          .map((r, i) =>
            r
              .map((v, j) => {
                const prefix =
                  i > 0 && (j === 0 || j === 2 || /^[\s=+@-]/.test(v))
                    ? "'"
                    : "";
                return '"' + prefix + v.replaceAll('"', '""') + '"';
              })
              .join(","),
          )
          .join("\r\n") +
        "\r\n",
    );
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const links = (type: string, target: string) =>
    strToU8(
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`,
    );
  const xml = cells
    .map(
      (r, i) =>
        `<row r="${i + 1}">` +
        r
          .map(
            (v, j) =>
              `<c r="${"ABCD"[j]}${i + 1}" t="inlineStr"><is><t>${v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</t></is></c>`,
          )
          .join("") +
        "</row>",
    )
    .join("");
  return Buffer.from(
    zipSync({
      "[Content_Types].xml": strToU8(
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      ),
      "_rels/.rels": links("officeDocument", "xl/workbook.xml"),
      "xl/workbook.xml": strToU8(
        `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Members" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ),
      "xl/_rels/workbook.xml.rels": links("worksheet", "worksheets/sheet1.xml"),
      "xl/worksheets/sheet1.xml": strToU8(
        `<worksheet xmlns="${main}"><sheetData>${xml}</sheetData></worksheet>`,
      ),
    }),
  );
}
