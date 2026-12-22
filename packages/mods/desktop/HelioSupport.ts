// @effect-diagnostics nodeBuiltinImport:off -- Electron main manages optional Helio resources in the Store home.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import {
  musicProfile,
  privateDirectory,
  readPreference,
} from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalManifest,
  NativeExternalStoredState,
} from "./nativeTypes.ts";

const version = "3.18";
const bytes = 6_707_343;
const customScale = {
  id: "custom-scale",
  name: "Custom scale",
  summary:
    "Add an editable scale to Helio’s scale picker. Start with a blues scale.",
};

const arpeggioPatterns = {
  id: "arpeggio-patterns",
  name: "Arpeggio patterns",
  summary: "Try five arpeggio patterns on selected chords.",
};

// Index the lowest three chord tones. Every three steps go up a period.
// Helio’s mapper adds a diatonic seventh for key 6 on triads, so use period 1 instead.
// Ticks are sixteenths of a beat. Accents land on the beat.
const arpeggios: ReadonlyArray<{
  name: string;
  step: number;
  keys: readonly number[];
}> = [
  { name: "Up", step: 8, keys: [0, 1, 2, 3, 0, 1, 2, 3] },
  { name: "Down", step: 8, keys: [3, 2, 1, 0, 3, 2, 1, 0] },
  { name: "Up and down", step: 8, keys: [0, 1, 2, 1, 0, 1, 2, 1] },
  {
    name: "Alberti",
    step: 4,
    keys: [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2],
  },
  {
    name: "Sparkle",
    step: 4,
    keys: [0, 2, 4, 3, 1, 3, 5, 4, 2, 4, 5, 3, 1, 4, 2, 1],
  },
];

function arpeggioResource() {
  const arpeggiator = arpeggios.map(({ name, step, keys }) => ({
    name,
    sequence: {
      key: keys.map((key, i) => ({
        key: (key % 3) * 2,
        period: Math.floor(key / 3),
        ts: i * step,
        len: step,
        vol: (i * step) % 16 === 0 ? 800 : 600,
        ...(i === 0 ? { barStart: true } : {}),
      })),
    },
  }));
  return JSON.stringify({ arpeggiators: { arpeggiator } }) + "\n";
}

const arpeggioVersion = "1";

function parseScale(content: string) {
  const value: unknown = JSON.parse(content);
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== 2 ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9 #()+-]{0,39}$/.test(value.name) ||
    !("intervals" in value) ||
    !Array.isArray(value.intervals) ||
    value.intervals.length < 2 ||
    value.intervals.length > 12 ||
    !value.intervals.every(
      (n: unknown): n is number =>
        typeof n === "number" && Number.isInteger(n) && n > 0,
    ) ||
    value.intervals.reduce((sum, n) => sum + n, 0) !== 12
  ) {
    throw new Error(
      "Use a short scale name and positive integer intervals totaling 12 semitones.",
    );
  }
  return { name: value.name, intervals: value.intervals };
}

const scale = musicProfile(
  "scale.json",
  { name: "Studio Blues", intervals: [3, 2, 1, 1, 3, 2] },
  parseScale,
);

function resource(input: ReturnType<typeof parseScale>) {
  const item = {
    name: input.name,
    period: 12,
    intervals: input.intervals.join(" "),
  };
  return JSON.stringify({ scales: { scale: [item] } }) + "\n";
}

async function inspectFile(path: string) {
  return NodeFSP.lstat(path).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  });
}

type Managed = { key: string; file: string; label: string; modId: string };

// Helio reads Documents/Helio/<type>.json after its built-ins, with a fallback in Library/Helio.
// Never shadow or overwrite an existing user collection, and remove only a file that still matches.
async function syncResource(
  profile: string,
  managed: Managed,
  enabled: boolean,
  state: NativeExternalStoredState,
  text: (value: string) => string,
  next: () => string,
) {
  const previous = state.managedKeys?.[managed.key]?.value;
  if (!enabled && previous === undefined) return state;

  const documents = NodePath.join(profile, "Documents/Helio");
  const library = NodePath.join(profile, "Library/Helio");
  await Promise.all([privateDirectory(documents), privateDirectory(library)]);
  const path = NodePath.join(documents, managed.file);
  const stat = await inspectFile(path);
  const owned =
    stat?.isFile() &&
    stat.nlink === 1 &&
    stat.size <= 4096 &&
    typeof previous === "string" &&
    previous.length <= 4096 &&
    readPreference(path) === text(previous);

  const others = { ...state.managedKeys };
  delete others[managed.key];
  const rest = Object.keys(others).length > 0 ? others : undefined;

  if (!enabled) {
    if (owned) await NodeFSP.unlink(path);
    return { ...state, managedKeys: rest };
  }

  // Saving another scale or pattern in Helio rewrites that entire collection.
  // Leave native changes in place without blocking launches or the other mod.
  if (previous !== undefined && stat?.isFile() && stat.nlink === 1 && !owned)
    return state;
  if (
    (stat && !owned) ||
    (await inspectFile(NodePath.join(library, managed.file)))
  ) {
    throw new Error(
      `Helio already has custom ${managed.label}. Turn off ${managed.modId} to keep using them.`,
    );
  }
  const value = next();
  if (owned && previous === value) return state;
  const temp = NodePath.join(
    documents,
    `.${managed.key}-${NodeCrypto.randomUUID()}`,
  );
  try {
    await NodeFSP.writeFile(temp, text(value), { flag: "wx", mode: 0o600 });
    if (owned) await NodeFSP.rename(temp, path);
    else await NodeFSP.link(temp, path);
  } finally {
    await NodeFSP.rm(temp, { force: true });
  }
  return {
    ...state,
    managedKeys: { ...others, [managed.key]: { value, hadPrevious: false } },
  };
}

export const HELIO_NATIVE_MANIFEST: NativeExternalManifest = {
  id: "helio",
  name: "Helio",
  version,
  minCompatibleVersion: version,
  normalizeVersion: (raw) => (raw === version ? version : null),
  license: "GPL-3.0-only",
  sourceUrl: "https://github.com/helio-fm/helio-sequencer",
  urls: [`https://ci.helio.fm/helio-${version}.dmg`],
  bytes,
  maxDownloadBytes: bytes,
  sha256: "b84ffd9b5015e8eca193e76799c49eb86ee8f4bb8c0ea3ff63f50b9a6e96bb61",
  bundleName: "Helio.app",
  executableName: "Helio",
  bundleId: "fm.helio",
  teamId: "EQL633LLC8",
  systemAppNames: [],
  verifyGatekeeper: true,
  stripCopyMetadataPreserveQuarantine: true,
  mods: [customScale, arpeggioPatterns],
  ...scale.settings,
  editPrompt: (workspace) =>
    `Edit only scale.json in ${workspace}. Use a unique name of up to 40 characters starting with a letter or digit and an intervals array of 2 to 12 positive integers in semitones totaling 12. Example {"name":"Studio Blues","intervals":[3,2,1,1,3,2]}. Enable Custom scale and reopen Helio from the Store. Leave projects, other scale collections, audio, MIDI and plug-ins untouched.`,
  async syncProfile(profile, enabled, state) {
    await scale.prepare(profile);
    const withScale = await syncResource(
      profile,
      {
        key: "scale",
        file: "scales.json",
        label: "scales",
        modId: customScale.name,
      },
      enabled.has(customScale.id),
      state,
      (value) => resource(parseScale(value)),
      () => JSON.stringify(scale.read(profile)),
    );
    return syncResource(
      profile,
      {
        key: "arpeggios",
        file: "arpeggiators.json",
        label: "arpeggiators",
        modId: arpeggioPatterns.name,
      },
      enabled.has(arpeggioPatterns.id),
      withScale,
      arpeggioResource,
      () => arpeggioVersion,
    );
  },
  buildLaunch: (profile) => ({ args: [], env: scale.env(profile) }),
};
