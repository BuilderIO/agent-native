// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes isolated Audacity Nyquist plug-ins.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { privateDirectory, readPreference } from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalModSpec,
  NativeExternalStoredState,
} from "./nativeTypes.ts";

export const AUDACITY_DETECT_PLOSIVES_MOD_ID = "detect-plosives";
export const AUDACITY_TAME_SIBILANCE_MOD_ID = "tame-sibilance";

export const AUDACITY_DETECT_PLOSIVES_FILENAME =
  "agent-native-detect-plosives.ny";
export const AUDACITY_TAME_SIBILANCE_FILENAME =
  "agent-native-tame-sibilance.ny";

export const AUDACITY_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: AUDACITY_DETECT_PLOSIVES_MOD_ID,
    name: "Detect plosives",
    summary:
      "Label the pops and thumps in a voice recording so you can fix each one.",
  },
  {
    id: AUDACITY_TAME_SIBILANCE_MOD_ID,
    name: "Tame sibilance",
    summary: "Soften harsh S and SH sounds in a voice recording.",
  },
];

// agent-native-brand-ok: Audacity uses this exact author name as a menu group.
const NYQUIST_AUTHOR = "Agent Native";

// Nyquist runs inside Audacity's own process. Both plug-ins are plain data in the private profile.
export function buildDetectPlosivesNy(): string {
  return `;nyquist plug-in
;version 4
;type analyze
;name "Detect plosives"
;action "Detecting plosives..."
;author "${NYQUIST_AUTHOR}"
;release 1.0
;control thr "Thump level to label (dB)" real "" -30 -60 0
;control hop "Merge pops closer than (ms)" int "" 250 50 1000

; A plosive is a burst of air below about 70 Hz that is louder than the voice
; above 150 Hz. Requiring both keeps a deep, loud voice from being labeled.
(setf left (if (arrayp *track*) (aref *track* 0) *track*))
(setf rate (snd-srate left))
(setf win (round (* rate 0.01)))
(defun band-level (s) (snd-sqrt (snd-avg (mult s s) win win op-average)))
(defun low-level (s) (band-level (lowpass4 (highpass2 s 20) 70)))
(defun body-level (s) (band-level (highpass4 s 150)))
(setf low (low-level left))
(setf body (body-level left))
; Compare channel envelopes, so opposite polarities cannot cancel a pop.
(when (arrayp *track*)
  (setf low (s-max low (low-level (aref *track* 1))))
  (setf body (s-max body (body-level (aref *track* 1)))))
(setf erate (snd-srate low))
(setf thr-lin (db-to-linear thr))
(setf gap (/ hop 1000.0))
(setf out nil)
(setf start nil)
(setf last-end -10.0)
(setf n 0)
(defun finish-pop (tm)
  (if (and out (< (- start last-end) gap))
      (setf out (cons (list (first (first out)) tm "Plosive") (rest out)))
      (push (list start tm "Plosive") out))
  (setf last-end tm)
  (setf start nil))
(let ((lv (snd-fetch low)) (bv (snd-fetch body)))
  (while (and lv bv)
    (let ((tm (/ n erate)) (hit (and (> lv thr-lin) (> lv bv))))
      (cond ((and hit (not start)) (setf start tm))
            ((and (not hit) start) (finish-pop tm))))
    (incf n)
    (setf lv (snd-fetch low))
    (setf bv (snd-fetch body))))
(if start (finish-pop (/ n erate)))
(if out (reverse out) "No plosives found.")
`;
}

export function buildTameSibilanceNy(): string {
  return `;nyquist plug-in
;version 4
;type process
;name "Tame sibilance"
;action "Taming sibilance..."
;author "${NYQUIST_AUTHOR}"
;release 1.0
;control fc "Sibilance starts at (Hz)" int "" 5500 3000 10000
;control thr "Threshold (dB)" real "" -30 -60 -6
;control amt "Reduction (0 to 100%)" int "" 100 0 100

(setf thr-lin (db-to-linear thr))
(setf k (/ amt 100.0))
; Split at the crossover with matched 4th-order Linkwitz-Riley filters so the
; two bands have a flat combined magnitude at unity gain.
; Envelope window is 5 ms at any sample rate (a fixed 220 samples is 27 ms at 8 kHz and 2 ms at 96 kHz).
(defun deess (s)
  (let* ((fc (min fc (* 0.49 (snd-srate s))))
         (win (max 4 (round (* 0.005 (snd-srate s)))))
         (hi (highpass2 (highpass2 s fc) fc))
         (lo (lowpass2 (lowpass2 s fc) fc))
         (env (snd-sqrt (snd-avg (mult hi hi) win (max 2 (/ win 2)) op-average)))
         (g (s-min (const 1.0 (/ (snd-length s ny:all) (snd-srate s))) (mult thr-lin (recip (sum 1e-6 env)))))
         (gk (sum (- 1.0 k) (mult k g))))
    (sum lo (mult hi gk))))
(if (= amt 0) *track* (multichan-expand #'deess *track*))
`;
}

const MANAGED_PLUGINS = [
  {
    id: AUDACITY_DETECT_PLOSIVES_MOD_ID,
    filename: AUDACITY_DETECT_PLOSIVES_FILENAME,
    build: buildDetectPlosivesNy,
  },
  {
    id: AUDACITY_TAME_SIBILANCE_MOD_ID,
    filename: AUDACITY_TAME_SIBILANCE_FILENAME,
    build: buildTameSibilanceNy,
  },
] as const;

export function audacityPluginsDir(profile: string): string {
  return NodePath.join(
    profile,
    "Library",
    "Application Support",
    "Audacity",
    "Audacity4",
    "Plug-Ins",
  );
}

async function inspectPath(filePath: string) {
  return NodeFSP.lstat(filePath).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  });
}

async function writeManagedFile(
  filePath: string,
  content: string,
  owned: boolean,
): Promise<void> {
  const temp = NodePath.join(
    NodePath.dirname(filePath),
    `.${NodePath.basename(filePath)}.${NodeCrypto.randomUUID()}`,
  );
  try {
    await NodeFSP.writeFile(temp, content, { flag: "wx", mode: 0o600 });
    if (owned) await NodeFSP.rename(temp, filePath);
    else await NodeFSP.link(temp, filePath);
  } finally {
    await NodeFSP.rm(temp, { force: true }).catch(() => {});
  }
}

export async function syncAudacityMods(
  profile: string,
  enabled: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const managedKeys = { ...state.managedKeys };
  if (!MANAGED_PLUGINS.some(({ id }) => enabled.has(id) || managedKeys[id]))
    return state;
  // Check every component on removal too, before inspecting any plug-in.
  const dir = audacityPluginsDir(profile);
  let current = profile;
  await privateDirectory(current);
  for (const segment of NodePath.relative(profile, dir).split(NodePath.sep)) {
    current = NodePath.join(current, segment);
    await privateDirectory(current);
  }
  // Preflight both paths before making changes. Never claim an existing user file.
  const changes = [];
  for (const plugin of MANAGED_PLUGINS) {
    const key = plugin.id;
    const previous = managedKeys[key]?.value;
    if (!enabled.has(key) && previous === undefined) continue;
    const target = NodePath.join(dir, plugin.filename);
    const stat = await inspectPath(target);
    const regular = stat?.isFile() && stat.nlink === 1;
    const existing =
      stat && regular && stat.size <= 4096 && typeof previous === "string"
        ? readPreference(target)
        : undefined;
    const owned = existing !== undefined && existing === previous;
    if (enabled.has(key)) {
      if (stat && !regular)
        throw new Error("An Audacity plug-in must be a private regular file.");
      if (stat && !owned)
        throw new Error(
          "A custom Audacity plug-in already uses " +
            plugin.filename +
            ". Turn off this mod to keep your copy.",
        );
      const value = plugin.build();
      if (value !== existing)
        changes.push(() => writeManagedFile(target, value, owned));
      managedKeys[key] = { value, hadPrevious: false };
    } else {
      if (owned) changes.push(() => NodeFSP.unlink(target));
      delete managedKeys[key];
    }
  }
  for (const apply of changes) await apply();
  return {
    ...state,
    managedKeys: Object.keys(managedKeys).length ? managedKeys : undefined,
  };
}
