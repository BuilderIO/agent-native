import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const GRADUATED_TEMPLATES = ["templates/mail-2", "templates/calendar-2"];
export const GRADUATED_BASELINE_PATH = "scripts/graduated-baselines.json";

const toPosix = (file) => file.split(path.sep).join("/");

export function graduatedTemplateOf(file) {
  const rel = toPosix(file);
  return (
    GRADUATED_TEMPLATES.find((template) => rel.startsWith(`${template}/`)) ??
    null
  );
}

/**
 * The checked-in shape is { "<template>": { "<guard>": { "<file>": count } } }.
 * Throws on anything else, so a malformed file cannot read as an empty baseline
 * and pass.
 */
export function parseGraduatedBaselines(text) {
  const value = JSON.parse(text);
  const fail = (message) => {
    throw new Error(`${GRADUATED_BASELINE_PATH}: ${message}`);
  };
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("not a JSON object.");
  }
  for (const [template, guards] of Object.entries(value)) {
    if (!GRADUATED_TEMPLATES.includes(template)) {
      fail(`"${template}" is not a graduated template.`);
    }
    if (!guards || typeof guards !== "object" || Array.isArray(guards)) {
      fail(`"${template}" is not an object of guards.`);
    }
    for (const [guard, files] of Object.entries(guards)) {
      if (!files || typeof files !== "object" || Array.isArray(files)) {
        fail(`"${template}"."${guard}" is not an object of files.`);
      }
      for (const [file, count] of Object.entries(files)) {
        if (graduatedTemplateOf(file) !== template) {
          fail(`"${file}" is not inside ${template}.`);
        }
        if (!Number.isInteger(count) || count < 1) {
          fail(`"${file}" has a count that is not a positive integer.`);
        }
      }
    }
  }
  return value;
}

export function readGraduatedBaselines(root) {
  const file = path.join(root, GRADUATED_BASELINE_PATH);
  if (!existsSync(file)) return {};
  return parseGraduatedBaselines(readFileSync(file, "utf8"));
}

/**
 * Findings inside a graduated template are tolerated per file up to the count
 * recorded when the template graduated; every other finding, and every file
 * that rises above its count, still fails. A full scan also reports a file
 * whose measured count fell below its record, so the record gets lowered and
 * the allowance only shrinks.
 *
 * With UPDATE_GRADUATED_BASELINES=1 the measured counts are written for this
 * guard and nothing in a graduated template is reported.
 */
export function applyGraduatedBaseline(
  guard,
  findings,
  fileOf,
  {
    root,
    fullScan = false,
    update = process.env.UPDATE_GRADUATED_BASELINES === "1",
  },
) {
  const baselines = readGraduatedBaselines(root);
  const remaining = [];
  const measured = new Map();
  for (const finding of findings) {
    const file = toPosix(fileOf(finding));
    if (!graduatedTemplateOf(file)) {
      remaining.push(finding);
      continue;
    }
    const group = measured.get(file) ?? [];
    group.push(finding);
    measured.set(file, group);
  }
  if (update) {
    writeMeasured(root, baselines, guard, measured);
    return { remaining, stale: [] };
  }
  const stale = [];
  for (const [file, group] of measured) {
    const template = graduatedTemplateOf(file);
    const allowed = baselines[template]?.[guard]?.[file] ?? 0;
    if (group.length > allowed) remaining.push(...group);
    else if (fullScan && group.length < allowed) {
      stale.push(
        `${file}: ${guard} baseline is ${allowed} but ${group.length} measured; lower it in ${GRADUATED_BASELINE_PATH}`,
      );
    }
  }
  if (fullScan) {
    for (const guards of Object.values(baselines)) {
      for (const [file, allowed] of Object.entries(guards[guard] ?? {})) {
        if (!measured.has(file)) {
          stale.push(
            `${file}: ${guard} baseline is ${allowed} but 0 measured; remove it from ${GRADUATED_BASELINE_PATH}`,
          );
        }
      }
    }
  }
  return { remaining, stale };
}

function writeMeasured(root, baselines, guard, measured) {
  const next = {};
  for (const [template, guards] of Object.entries(baselines)) {
    next[template] = { ...guards };
    delete next[template][guard];
  }
  for (const [file, group] of measured) {
    const template = graduatedTemplateOf(file);
    next[template] ??= {};
    next[template][guard] ??= {};
    next[template][guard][file] = group.length;
  }
  const sorted = {};
  for (const template of Object.keys(next).sort()) {
    sorted[template] = {};
    for (const g of Object.keys(next[template]).sort()) {
      if (Object.keys(next[template][g]).length === 0) continue;
      sorted[template][g] = Object.fromEntries(
        Object.entries(next[template][g]).sort(([a], [b]) =>
          a.localeCompare(b),
        ),
      );
    }
    if (Object.keys(sorted[template]).length === 0) delete sorted[template];
  }
  writeFileSync(
    path.join(root, GRADUATED_BASELINE_PATH),
    `${JSON.stringify(sorted, null, 2)}\n`,
  );
}

/**
 * What a branch may change in the baseline. A template's first section can be
 * written by the PR that graduates it; after that no count may rise and no file
 * may be added, because an allowance edited in the same diff it was meant to
 * stop is no gate at all.
 */
export function compareGraduatedBaselines(base, head) {
  const violations = [];
  for (const [template, guards] of Object.entries(head)) {
    if (!Object.hasOwn(base, template)) continue;
    for (const [guard, files] of Object.entries(guards)) {
      for (const [file, count] of Object.entries(files)) {
        const before = base[template]?.[guard]?.[file];
        if (before === undefined) {
          violations.push(`${file}: ${guard} gains an allowance of ${count}`);
        } else if (count > before) {
          violations.push(`${file}: ${guard} rises from ${before} to ${count}`);
        }
      }
    }
  }
  return violations;
}
