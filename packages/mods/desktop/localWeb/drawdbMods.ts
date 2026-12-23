import { editorDialog, editorStyle } from "./editorDialog.ts";
import type { LocalWebMod } from "./types.ts";

type Id = string | number;
interface Field {
  id: Id;
  name: string;
  primary?: boolean;
  unique?: boolean;
}
interface Table {
  id: Id;
  name: string;
  fields: Field[];
  indices?: { fields: string[] }[];
  uniqueConstraints?: { fields: string[] }[];
}
interface Pair {
  startFieldId: Id;
  endFieldId: Id;
}
interface Diagram {
  tables: Table[];
  relationships: (Partial<Pair> & {
    startTableId: Id;
    endTableId: Id;
    fields?: Pair[];
  })[];
  database: string;
}
interface Key {
  child: Table;
  parent: Table;
  columns: string[];
  references: string[];
}

export function diagramKeys(diagram: Diagram) {
  const tables = new Map(diagram.tables.map((t) => [t.id, t]));
  const keys: Key[] = [];
  for (const r of diagram.relationships) {
    const child = tables.get(r.startTableId),
      parent = tables.get(r.endTableId);
    if (!child || !parent) continue;
    const pairs = r.fields?.length ? r.fields : [r];
    const columns: string[] = [],
      references: string[] = [];
    for (const p of pairs) {
      const from = child.fields.find((f) => f.id === p.startFieldId);
      const to = parent.fields.find((f) => f.id === p.endFieldId);
      if (!from || !to) break;
      columns.push(from.name);
      references.push(to.name);
    }
    if (columns.length === pairs.length)
      keys.push({ child, parent, columns, references });
  }
  return keys;
}

export function missingIndexes(keys: Key[]) {
  return keys.filter(({ child, columns }) => {
    const indexes = [
      child.fields.filter((f) => f.primary).map((f) => f.name),
      ...child.fields.filter((f) => f.unique).map((f) => [f.name]),
      ...(child.indices ?? []).map((i) => i.fields),
      ...(child.uniqueConstraints ?? []).map((i) => i.fields),
    ];
    return !indexes.some((fields) =>
      columns.every((column, i) => fields[i] === column),
    );
  });
}

export function joinOptions(
  keys: Key[],
  from: Table,
  to: Table,
  database: string,
) {
  return joinRoutes(keys, from, to, database).map((route) => route.sql);
}

// Each route is named by the foreign key columns it follows, so parallel keys stay distinguishable.
export function joinRoutes(
  keys: Key[],
  from: Table,
  to: Table,
  database: string,
) {
  if (from === to) return [];
  const quote = (name: string | undefined) => {
    if (name === undefined) throw new Error("Missing reference column");
    if (database === "transactsql")
      // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
      return "[" + name.replaceAll("]", "]]") + "]";
    const q = database === "mysql" || database === "mariadb" ? "\u0060" : '"';
    // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
    return q + name.replaceAll(q, q + q) + q;
  };
  // Breadth first from the destination. Walk only decreasing distances, including parallel keys.
  const adjacent = new Map<
    Table,
    { next: Table; sql: string; via: string }[]
  >();
  for (const { child, parent, columns, references } of keys) {
    // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
    const condition = columns
      .map(
        (c, i) =>
          quote(child.name) +
          "." +
          quote(c) +
          " = " +
          quote(parent.name) +
          "." +
          quote(references[i]),
      )
      .join(" AND ");
    for (const [table, next] of [
      [child, parent],
      [parent, child],
    ] as const) {
      const edges = adjacent.get(table) ?? [];
      // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
      edges.push({
        next,
        sql: "JOIN " + quote(next.name) + "\n  ON " + condition,
        via: child.name + "." + columns.join(", "),
      });
      adjacent.set(table, edges);
    }
  }
  const distance = new Map([[to, 0]]),
    queue = [to];
  for (const table of queue) {
    for (const { next } of adjacent.get(table) ?? []) {
      if (distance.has(next)) continue;
      const depth = distance.get(table);
      if (depth === undefined) continue;
      distance.set(next, depth + 1);
      queue.push(next);
    }
  }
  const result: { sql: string; label: string }[] = [];
  if (!distance.has(from)) return result;
  // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
  const paths = [
    { table: from, sql: "FROM " + quote(from.name), via: [] as string[] },
  ];
  while (paths.length && result.length < 20) {
    // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
    const path = paths.pop();
    if (!path) break;
    // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
    const { table, sql, via } = path;
    const depth = distance.get(table);
    if (depth === undefined) continue;
    if (table === to) {
      // raw-sql-ok: The user can copy the generated join into their clipboard.
      result.push({ sql, label: via.join(" → ") });
    } else
      for (const edge of adjacent.get(table) ?? []) {
        if (distance.get(edge.next) === depth - 1)
          // raw-sql-ok: Copy-only diagram preview with quoted identifiers, never executed.
          paths.push({
            table: edge.next,
            sql: sql + "\n" + edge.sql,
            via: [...via, edge.via],
          });
      }
  }
  return result;
}

interface DrawWindow extends Window {
  anDiagram: Diagram;
  anSelection: {
    selectedElement: { element: number; id: Id };
    bulkSelectedElements: { type: number; id: Id }[];
  };
}
function openDraw(
  win: DrawWindow,
  join: boolean,
  open: typeof editorDialog,
  read: typeof diagramKeys,
  missing: typeof missingIndexes,
  options: typeof joinRoutes,
) {
  const diagram = win.anDiagram;
  const keys = read(diagram);
  if (!join) {
    const gaps = missing(keys);
    const { content } = open(
      "Find unindexed keys",
      gaps.length
        ? "Index advice · " +
            gaps.length +
            " of " +
            keys.length +
            " foreign keys lack a matching index. The index must start with the listed columns in order."
        : "Index advice",
    );
    for (const { child, columns, parent } of gaps) {
      const item = document.createElement("pre");
      item.textContent =
        child.name + " (" + columns.join(", ") + ")\nReferences " + parent.name;
      content.append(item);
    }
    if (!gaps.length)
      content.textContent = keys.length
        ? "All keys are covered in column order."
        : "No foreign keys to check.";
    return;
  }
  const { selectedElement, bulkSelectedElements } = win.anSelection;
  const selected = bulkSelectedElements
    .filter((x) => x.type === 1)
    .map((x) => x.id);
  if (selectedElement.element === 1) selected.push(selectedElement.id);
  const tables = diagram.tables;
  const chosen = [...new Set(selected)]
    .map((id) => tables.findIndex((t) => t.id === id))
    .filter((i) => i >= 0);
  const { dialog, content, action } = open(
    "Copy join",
    "Copy the shortest SQL join between two tables.",
  );
  if (tables.length < 2) {
    content.textContent = "Add at least two tables to the diagram.";
    return;
  }
  const pair = document.createElement("div");
  pair.className = "pair";
  function select(label: string, index: number) {
    const el = document.createElement("select");
    el.setAttribute("aria-label", label);
    for (const table of tables) el.add(new Option(table.name));
    el.selectedIndex = index;
    el.onchange = refresh;
    return el;
  }
  const start = select("From table", chosen[0] ?? 0);
  const end = select("To table", chosen[1] ?? -1);
  if (end.selectedIndex < 0)
    end.add(new Option("Choose table", "", true, true), 0);
  pair.append(start, "→", end);
  const routes = document.createElement("div"),
    preview = document.createElement("pre");
  content.append(pair, routes, preview);
  const copy = action("Copy SQL", () => void copyPreview());
  async function copyPreview() {
    try {
      await navigator.clipboard.writeText(preview.textContent);
      dialog.close();
    } catch {
      const range = document.createRange();
      range.selectNodeContents(preview);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
      copy.textContent = "Press Ctrl or ⌘ + C";
    }
  }
  function refresh() {
    routes.replaceChildren();
    copy.disabled = true;
    const from = tables[start.selectedIndex],
      to = tables[end.selectedIndex - (chosen[1] === undefined ? 1 : 0)];
    if (!from || !to || from === to) {
      preview.textContent = "Choose two different tables.";
      return;
    }
    const choices = options(keys, from, to, diagram.database);
    function show(sql: string) {
      preview.textContent = sql;
      copy.disabled = false;
    }
    if (choices.length === 1 && choices[0]) show(choices[0].sql);
    else if (!choices.length)
      preview.textContent = "No foreign key path connects these tables.";
    else {
      preview.textContent =
        "Several shortest paths match. Choose the foreign key to follow.";
      const path = document.createElement("select");
      path.style.marginTop = "12px";
      path.setAttribute("aria-label", "Foreign key path");
      path.add(new Option("Choose a foreign key", ""));
      choices.forEach(({ label }, i) => path.add(new Option(label, String(i))));
      path.onchange = () => {
        const choice = choices[Number(path.value)];
        if (path.value === "" || !choice) refresh();
        else show(choice.sql);
      };
      routes.append(path);
    }
  }
  refresh();
}

export const mods: readonly LocalWebMod[] = [
  {
    id: "copy-join",
    name: "Copy join",
    description: "Copy the shortest SQL join between two tables.",
  },
  {
    id: "find-unindexed-keys",
    name: "Find unindexed keys",
    description: "Find foreign keys without a matching index.",
  },
].map((mod, i) => ({
  ...mod,
  style: editorStyle,
  script: `window.${i === 0 ? "anJoin" : "anKeys"}=()=>(${openDraw})(window,${i === 0},${editorDialog},${diagramKeys},${missingIndexes},${joinRoutes});`,
}));

// Only the built-in scripts can run here. The open document may have autosave disabled.
export function updateDrawMods(active: readonly LocalWebMod[]) {
  return `(() => { delete window.anJoin; delete window.anKeys;
    ${mods
      .filter((mod) => active.includes(mod))
      .map((mod) => mod.script)
      .join("\n")}
    document.querySelectorAll('link[href^="/__local-web/"], #an-draw-style').forEach(el => el.remove());
    if (window.anJoin || window.anKeys) {
      const style = document.createElement("style");
      style.id = "an-draw-style";
      style.textContent = ${JSON.stringify(editorStyle)};
      document.head.append(style);
    }
    window.dispatchEvent(new Event("an-draw-mods"));
    return [typeof window.anJoin === "function" && "copy-join", typeof window.anKeys === "function" && "find-unindexed-keys"].filter(Boolean); })()`;
}
