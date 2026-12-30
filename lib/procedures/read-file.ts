// Fil: lib/procedures/read-file.ts
// Status: OPDATERET (læser også ældre Word-filer)
// Læser teksten ud af en PDF- eller Word-fil (.docx og .doc) som linjer, i original rækkefølge.

export type Line = { text: string; heading: boolean };

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const clean = (text: string) => text.replace(/[\s\u00a0]+/g, " ").trim();

const plain = (html: string) =>
  clean(
    html
      .replace(/<br\s*\/?>/g, " ")
      .replace(/<[^>]*>/g, "")
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replace(/&(\w+);/g, (all, name) => entities[name] ?? all),
  );

async function readWord(data: Buffer): Promise<Line[]> {
  const { default: mammoth } = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml(
    { buffer: data },
    { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
  );

  // Gennemgår dokumentet fra start til slut. En linje afsluttes ved hver blok,
  // og cellerne i en tabelrække samles på én linje.
  const lines: Line[] = [];
  const lists: { ordered: boolean; count: number }[] = [];
  let buffer = "";
  let prefix = "";
  let cells: string[] | null = null;
  let cellStart = 0;

  const flush = (heading = false) => {
    const text = plain(buffer);
    // En linje, hvor alt er fed, er som regel en overskrift.
    const bold =
      /^\s*(<a [^>]*><\/a>)*<strong>[^]*<\/strong>\s*$/.test(buffer) &&
      plain(buffer.replace(/<strong>[^]*?<\/strong>/g, "")) === "";
    buffer = "";
    if (!text) return;
    if (cells) {
      cells.push(prefix + text);
      prefix = "";
      return;
    }
    lines.push({
      text: prefix + text,
      heading: heading || (!prefix && bold && text.length <= 80),
    });
    prefix = "";
  };

  for (const part of html.split(/(<[^>]*>)/)) {
    const tag = /^<(\/?)(h[1-6]|p|ul|ol|li|tr|td|th|table)\b/.exec(part);
    if (!tag) {
      buffer += part;
      continue;
    }
    const [, end, name] = tag;
    if (name[0] === "h" && end) flush(true);
    else flush();

    if (name === "ul" || name === "ol") {
      if (end) lists.pop();
      else lists.push({ ordered: name === "ol", count: 0 });
    } else if (name === "li" && !end) {
      const list = lists.at(-1);
      if (list) list.count += 1;
      prefix = list?.ordered ? `${list.count}. ` : "- ";
    } else if (name === "li") {
      prefix = "";
    } else if ((name === "td" || name === "th") && !end) {
      cellStart = cells?.length ?? 0;
    } else if (name === "td" || name === "th") {
      // Et tomt felt skal med, ellers rykker resten af rækken en kolonne.
      if (cells) cells.push(cells.splice(cellStart).join(" ") || "(tomt)");
    } else if (name === "tr" && !end) {
      cells = [];
    } else if (name === "tr") {
      if (cells?.length)
        lines.push({ text: cells.join(" | "), heading: false });
      cells = null;
    }
  }
  flush();
  return lines;
}

type PdfLine = { text: string; size: number };

async function readPdf(data: Buffer): Promise<Line[]> {
  const { extractTextItems, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const { items } = await extractTextItems(pdf);

  // Samler stumperne til linjer. Et stort mellemrum er en ny kolonne i en tabel.
  const pages = items.map((page) => {
    const lines: PdfLine[] = [];
    let text = "";
    let size = 0;
    let y = 0;
    let right = 0;
    const flush = () => {
      const line = clean(text).replace(/^[\uf0b7\uf0a7•▪●◦]\s*/, "- ");
      if (line) lines.push({ text: line, size });
      text = "";
      size = 0;
    };
    for (const item of page) {
      if (item.str.trim()) {
        if (text && Math.abs(item.y - y) > item.fontSize * 0.5) flush();
        const gap = item.x - right;
        const marker = /^\s*(\S|\d{1,2}[.)]|[a-z][.)])\s*$/i.test(text);
        if (text && gap > item.fontSize * 2 && !marker) text += " | ";
        else if (text && gap > item.fontSize * 0.15) text += " ";
        if (!text) y = item.y;
        text += item.str;
        size = Math.max(size, item.fontSize);
        right = item.x + item.width;
      }
      if (item.hasEOL) flush();
    }
    flush();
    return lines;
  });

  // Den skriftstørrelse, der er mest tekst i, er brødteksten.
  const sizes = new Map<number, number>();
  for (const line of pages.flat()) {
    const size = Math.round(line.size * 2) / 2;
    sizes.set(size, (sizes.get(size) ?? 0) + line.text.length);
  }
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;

  // Sidehoved og sidefod: den samme linje yderst på næsten alle sider.
  const key = (line: string) => line.replace(/\d+/g, "#");
  const seen = new Map<string, number>();
  for (const page of pages) {
    const edges = new Set(
      [...page.slice(0, 2), ...page.slice(-2)].map((line) => key(line.text)),
    );
    for (const line of edges) seen.set(line, (seen.get(line) ?? 0) + 1);
  }
  const repeated = (line: string) =>
    pages.length >= 3 && (seen.get(key(line)) ?? 0) >= pages.length * 0.8;

  const lines: Line[] = [];
  for (const page of pages) {
    page.forEach(({ text: line, size }, i) => {
      const edge = i < 2 || i >= page.length - 2;
      if (edge && repeated(line)) return;

      // PDF bryder linjer midt i en sætning. De samles igen her.
      const heading = size > body * 1.08 && line.length <= 90;
      const previous = lines.at(-1);
      const continues =
        previous &&
        previous.heading === heading &&
        /^[a-zæøå(,;]/.test(line) &&
        !/^[a-zæøå][.)]\s/.test(line);
      if (continues) previous.text += ` ${line}`;
      else lines.push({ text: line, heading });
    });
  }
  return lines;
}

async function readOldWord(data: Buffer): Promise<Line[]> {
  const { default: WordExtractor } = await import("word-extractor");
  const document = await new WordExtractor().extract(data);
  return document
    .getBody()
    .split("\n")
    .map((raw) => {
      // En række i en tabel har tabulator efter hvert felt. Tomme felter skal med.
      const row = /\t\s*$/.test(raw);
      const text = row
        ? raw
            .replace(/\t[^\t]*$/, "")
            .split("\t")
            .map((cell) => clean(cell) || "(tomt)")
            .join(" | ")
        : clean(raw);
      return { text, heading: false };
    })
    .filter((line) => line.text);
}

export type FileKind = "pdf" | "docx" | "doc";

// Ser på filens indhold og ikke kun på navnet.
export function fileKind(data: Buffer): FileKind | null {
  if (data.subarray(0, 1024).includes("%PDF-")) return "pdf";
  if (data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]))) return "docx";
  if (data.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) {
    return "doc";
  }
  return null;
}

export function readLines(data: Buffer, kind: FileKind) {
  if (kind === "pdf") return readPdf(data);
  return kind === "docx" ? readWord(data) : readOldWord(data);
}
