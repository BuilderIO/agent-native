import { appStateGet, appStatePut } from "@agent-native/core/application-state";
import { and, eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

function normalizeSpeakerEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

function speakerDisplayName(
  name: string | null | undefined,
  email: string | null | undefined,
): string {
  const trimmed = (name ?? "").trim();
  if (trimmed) return trimmed;
  return normalizeSpeakerEmail(email).split("@")[0] || "Unknown speaker";
}

export const MEETING_AUDIO_LAYOUT = "mic-left-system-right" as const;

export function meetingAudioLayoutKey(recordingId: string): string {
  return `meeting-audio-layout-${recordingId}`;
}

export async function saveMeetingAudioLayout(
  recordingId: string,
  ownerEmail: string,
): Promise<void> {
  await appStatePut(ownerEmail, meetingAudioLayoutKey(recordingId), {
    layout: MEETING_AUDIO_LAYOUT,
    markedAt: new Date().toISOString(),
  });
}

export async function hasMeetingAudioLayout(
  recordingId: string,
  ownerEmail: string | null | undefined,
): Promise<boolean> {
  if (!ownerEmail) return false;
  const state = await appStateGet(
    ownerEmail,
    meetingAudioLayoutKey(recordingId),
  );
  return state?.layout === MEETING_AUDIO_LAYOUT;
}

export interface StereoChannelLevels {
  windowMs: number;
  left: number[];
  right: number[];
}

const ACTIVE_DB = -50;
const OWNER_MARGIN_DB = 10;
const DECIDING_SHARE = 0.6;

export type ChannelVerdict = "owner" | "other" | "unknown";

export function classifySpan(
  levels: StereoChannelLevels,
  startMs: number,
  endMs: number,
): ChannelVerdict {
  const windowMs = levels.windowMs > 0 ? levels.windowMs : 100;
  const count = Math.min(levels.left.length, levels.right.length);
  const first = Math.max(0, Math.floor(startMs / windowMs));
  const last = Math.min(
    count,
    Math.max(first + 1, Math.ceil(endMs / windowMs)),
  );
  let active = 0;
  let owner = 0;
  for (let i = first; i < last; i += 1) {
    const left = levels.left[i];
    const right = levels.right[i];
    if (typeof left !== "number" || typeof right !== "number") {
      throw new Error("Missing stereo channel level");
    }
    if (Math.max(left, right) < ACTIVE_DB) continue;
    active += 1;
    if (left - right >= OWNER_MARGIN_DB) owner += 1;
  }
  if (active === 0) return "unknown";
  const share = owner / active;
  if (share >= DECIDING_SHARE) return "owner";
  if (share <= 1 - DECIDING_SHARE) return "other";
  return "unknown";
}

interface AttributableSegment {
  startMs: number;
  endMs: number;
  text: string;
  speaker?: string | null;
  source?: "mic" | "system";
}

export function attributeOwnerSpeech<S extends AttributableSegment>(
  segments: S[],
  levels: StereoChannelLevels,
  ownerName: string,
): S[] {
  const verdicts = segments.map((segment) =>
    classifySpan(levels, segment.startMs, segment.endMs),
  );
  const tally = new Map<string, { owner: number; other: number }>();
  segments.forEach((segment, index) => {
    const label = segment.speaker?.trim();
    if (!label) return;
    const entry = tally.get(label) ?? { owner: 0, other: 0 };
    const ms = Math.max(1, segment.endMs - segment.startMs);
    if (verdicts[index] === "owner") entry.owner += ms;
    if (verdicts[index] === "other") entry.other += ms;
    tally.set(label, entry);
  });
  const ownerLabels = new Set(
    [...tally.entries()]
      .filter(
        ([, { owner, other }]) =>
          owner > 0 && owner >= DECIDING_SHARE * (owner + other),
      )
      .map(([label]) => label),
  );
  return segments.map((segment, index) => {
    const label = segment.speaker?.trim();
    const isOwner =
      verdicts[index] === "owner" ||
      (verdicts[index] === "unknown" && label && ownerLabels.has(label));
    if (isOwner) return { ...segment, speaker: ownerName, source: "mic" } as S;
    if (verdicts[index] === "other") {
      return { ...segment, source: "system" } as S;
    }
    return segment;
  });
}

export class StereoLevelMeter {
  private readonly framesPerWindow: number;
  private sumLeft = 0;
  private sumRight = 0;
  private frames = 0;
  private carry: Buffer = Buffer.alloc(0);
  readonly left: number[] = [];
  readonly right: number[] = [];

  constructor(
    readonly sampleRate: number,
    readonly windowMs: number,
  ) {
    this.framesPerWindow = Math.max(
      1,
      Math.round((sampleRate * windowMs) / 1000),
    );
  }

  push(chunk: Buffer): void {
    const data = this.carry.length ? Buffer.concat([this.carry, chunk]) : chunk;
    const usable = data.length - (data.length % 4);
    for (let offset = 0; offset < usable; offset += 4) {
      const l = data.readInt16LE(offset) / 32768;
      const r = data.readInt16LE(offset + 2) / 32768;
      this.sumLeft += l * l;
      this.sumRight += r * r;
      this.frames += 1;
      if (this.frames === this.framesPerWindow) this.closeWindow();
    }
    this.carry = Buffer.from(data.subarray(usable));
  }

  finish(): StereoChannelLevels {
    if (this.frames > 0) this.closeWindow();
    return { windowMs: this.windowMs, left: this.left, right: this.right };
  }

  private closeWindow(): void {
    const toDb = (sum: number) => {
      const rms = Math.sqrt(sum / this.frames);
      return rms > 0 ? Math.max(-120, 20 * Math.log10(rms)) : -120;
    };
    this.left.push(toDb(this.sumLeft));
    this.right.push(toDb(this.sumRight));
    this.sumLeft = 0;
    this.sumRight = 0;
    this.frames = 0;
  }
}

export async function ownerSpeakerName(
  recordingId: string,
  ownerEmail: string,
): Promise<string> {
  const email = normalizeSpeakerEmail(ownerEmail);
  try {
    const participants = await getDb()
      .select({ name: schema.meetingParticipants.name })
      .from(schema.meetingParticipants)
      .innerJoin(
        schema.meetings,
        eq(schema.meetings.id, schema.meetingParticipants.meetingId),
      )
      .where(
        and(
          eq(schema.meetings.recordingId, recordingId),
          eq(schema.meetingParticipants.email, email),
        ),
      )
      .limit(1);
    return speakerDisplayName(participants.values().next().value?.name, email);
  } catch (err) {
    console.warn(
      `[meeting-audio] could not look up the owner's name for ${recordingId}:`,
      err instanceof Error ? err.message : err,
    );
    return speakerDisplayName(null, email);
  }
}
