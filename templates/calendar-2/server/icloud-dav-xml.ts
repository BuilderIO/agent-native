import { XMLParser, XMLValidator } from "fast-xml-parser";

const DAV = "DAV:";
const CALDAV = "urn:ietf:params:xml:ns:caldav";

type Node = { namespace: string; name: string; text: string; children: Node[] };
type Ordered = Record<string, unknown>;

function invalid(): never {
  throw new Error(
    "The calendar service returned incomplete or invalid DAV metadata.",
  );
}

function decodeReferences(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    apos: "'",
    quot: '"',
  };
  let output = "";
  let cursor = 0;
  let start = value.indexOf("&", cursor);
  while (start >= 0) {
    output += value.slice(cursor, start);
    const end = value.indexOf(";", start + 1);
    if (end < 0) return invalid();
    const name = value.slice(start + 1, end);
    const replacement = Object.prototype.hasOwnProperty.call(named, name)
      ? named[name]
      : undefined;
    if (replacement !== undefined) {
      output += replacement;
    } else {
      const hex = /^#x[\da-fA-F]+$/.test(name);
      if (!hex && !/^#\d+$/.test(name)) return invalid();
      const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (
        !(
          code === 9 ||
          code === 10 ||
          code === 13 ||
          (code >= 0x20 && code <= 0xd7ff) ||
          (code >= 0xe000 && code <= 0xfffd) ||
          (code >= 0x10000 && code <= 0x10ffff)
        )
      )
        return invalid();
      output += String.fromCodePoint(code);
    }
    cursor = end + 1;
    start = value.indexOf("&", cursor);
  }
  return output + value.slice(cursor);
}

function cdataText(value: unknown): string {
  if (!Array.isArray(value)) return invalid();
  if (!value.length) return "";
  if (value.length !== 1) return invalid();
  const item = value[0];
  if (
    !item ||
    typeof item !== "object" ||
    Array.isArray(item) ||
    Object.keys(item).length !== 1 ||
    typeof item["#text"] !== "string"
  )
    return invalid();
  return item["#text"];
}

function parseNodes(
  input: unknown,
  inherited: Record<string, string>,
  state: { count: number },
  depth = 0,
): Node[] {
  if (!Array.isArray(input) || depth > 32) return invalid();
  const result: Node[] = [];
  for (const value of input) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return invalid();
    const item = value as Ordered;
    if (Object.prototype.hasOwnProperty.call(item, "#cdata")) {
      if (Object.keys(item).length !== 1) return invalid();
      cdataText(item["#cdata"]);
      continue;
    }
    const names = Object.keys(item).filter(
      (key) => key !== ":@" && key !== "#text",
    );
    if (!names.length && typeof item["#text"] === "string") continue;
    if (names.length !== 1 || ++state.count > 4096) return invalid();
    const raw = names[0];
    if (!raw || raw.startsWith("?") || raw.startsWith("#")) return invalid();
    const attrs = item[":@"];
    if (
      attrs !== undefined &&
      (!attrs || typeof attrs !== "object" || Array.isArray(attrs))
    )
      return invalid();
    const namespaces = { ...inherited };
    for (const [key, entry] of Object.entries((attrs ?? {}) as Ordered)) {
      if (typeof entry !== "string") return invalid();
      const decoded = decodeReferences(entry);
      if (key === "xmlns") namespaces[""] = decoded;
      else if (key.startsWith("xmlns:")) namespaces[key.slice(6)] = decoded;
    }
    const pieces = raw.split(":");
    if (pieces.length > 2 || pieces.some((part) => !part)) return invalid();
    const prefix = pieces.length === 2 ? pieces[0] : "";
    const name = pieces.length === 2 ? pieces[1] : pieces[0];
    if (prefix === undefined) return invalid();
    const namespace = namespaces[prefix];
    if (
      !Object.prototype.hasOwnProperty.call(namespaces, prefix) ||
      typeof namespace !== "string" ||
      !namespace ||
      !name
    )
      return invalid();
    const content = item[raw];
    if (!Array.isArray(content)) return invalid();
    const text = content
      .map((entry: unknown) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry))
          return "";
        const part = entry as Ordered;
        if (Object.prototype.hasOwnProperty.call(part, "#cdata"))
          return cdataText(part["#cdata"]);
        const value = part["#text"];
        return typeof value === "string" ? decodeReferences(value) : "";
      })
      .join("")
      .trim();
    result.push({
      namespace,
      name,
      text,
      children: parseNodes(content, namespaces, state, depth + 1),
    });
  }
  return result;
}

function children(node: Node, namespace: string, name: string): Node[] {
  return node.children.filter(
    (child) => child.namespace === namespace && child.name === name,
  );
}
function one(node: Node, namespace: string, name: string): Node {
  const found = children(node, namespace, name);
  const first = found[0];
  if (found.length !== 1 || !first) return invalid();
  return first;
}
function leaf(node: Node): string {
  if (node.children.length) return invalid();
  return node.text;
}

export type DavResource = {
  href: string;
  properties: { node: Node; status: number }[];
};

export function parseDavMultistatus(xml: string): DavResource[] {
  if (
    xml.length > 1_000_000 ||
    /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml) ||
    XMLValidator.validate(xml) !== true
  )
    return invalid();
  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: "",
    parseTagValue: false,
    processEntities: false,
    ignoreDeclaration: true,
    cdataPropName: "#cdata",
    trimValues: false,
  });
  const roots = parseNodes(parser.parse(xml), {}, { count: 0 });
  const root = roots[0];
  if (
    roots.length !== 1 ||
    !root ||
    root.namespace !== DAV ||
    root.name !== "multistatus"
  )
    return invalid();
  const responses = children(root, DAV, "response");
  if (!responses.length || responses.length > 256) return invalid();
  return responses.map((response) => {
    const href = leaf(one(response, DAV, "href"));
    if (
      !href ||
      children(response, DAV, "status").length ||
      children(response, DAV, "error").length
    )
      return invalid();
    const propstats = children(response, DAV, "propstat");
    if (!propstats.length) return invalid();
    const seen = new Set<string>();
    const properties = propstats.flatMap((propstat) => {
      const status = leaf(one(propstat, DAV, "status"));
      if (children(propstat, DAV, "error").length) return invalid();
      const match = /^HTTP\/\d(?:\.\d)? (\d{3})(?:\s.*)?$/.exec(status);
      const code = match ? Number(match[1]) : 0;
      if (code !== 200 && code !== 404) return invalid();
      const nodes = one(propstat, DAV, "prop").children;
      if (!nodes.length) return invalid();
      return nodes.map((node) => {
        const key = `${node.namespace}\u0000${node.name}`;
        if (seen.has(key)) return invalid();
        seen.add(key);
        if (
          code === 404 &&
          (!(
            (node.namespace === DAV &&
              (node.name === "current-user-principal" ||
                node.name === "displayname")) ||
            (node.namespace === CALDAV && node.name === "calendar-home-set")
          ) ||
            node.text ||
            node.children.length)
        )
          return invalid();
        return { node, status: code };
      });
    });
    return { href, properties };
  });
}

export function davProperty(
  resource: DavResource,
  namespace: "dav" | "caldav",
  name: string,
): Node | undefined {
  const matches = resource.properties.filter(
    (property) =>
      property.node.namespace === (namespace === "dav" ? DAV : CALDAV) &&
      property.node.name === name,
  );
  if (matches.length > 1) return invalid();
  const entry = matches[0];
  return entry?.status === 200 ? entry.node : undefined;
}
export function davHref(property: Node): string {
  const href = leaf(one(property, DAV, "href"));
  if (!href) return invalid();
  return href;
}
export function davIsCalendar(resource: DavResource): boolean {
  const type = davProperty(resource, "dav", "resourcetype");
  if (!type) return invalid();
  const calendars = children(type, CALDAV, "calendar");
  if (calendars.length > 1) return invalid();
  return calendars.length === 1;
}
