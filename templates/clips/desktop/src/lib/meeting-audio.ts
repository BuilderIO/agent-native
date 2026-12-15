import { invoke } from "@tauri-apps/api/core";

import { withMeetingActionTimeout } from "./meeting-action-timeout";

export interface MeetingAudioUploadResult {
  uploaded: boolean;
  cleanupFailed?: boolean;
  skipped?: string;
  durationMs: number;
  bytes: number;
}

export type MeetingAudioPlan =
  | { action: "upload"; recordingId: string }
  | { action: "discard"; reason: string }
  | { action: "none" };

export function meetingAudioPlan(args: {
  audioKey: string | null;
  alreadySettled: boolean;
  stopReason: string;
  recordingId: string | null;
}): MeetingAudioPlan {
  if (!args.audioKey || args.alreadySettled) return { action: "none" };
  if (args.stopReason === "app-quit") {
    return { action: "discard", reason: "app-quit" };
  }
  if (!args.recordingId) {
    return { action: "discard", reason: "no-recording" };
  }
  return { action: "upload", recordingId: args.recordingId };
}

function newMeetingAudioKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export async function beginMeetingAudio(): Promise<string | null> {
  const key = newMeetingAudioKey();
  try {
    const keeping = await invoke<boolean>("meeting_audio_begin", {
      meetingKey: key,
    });
    return keeping ? key : null;
  } catch (err) {
    console.warn("[meeting-audio] could not keep this meeting's audio:", err);
    return null;
  }
}

export async function discardMeetingAudio(key: string | null): Promise<void> {
  if (!key) return;
  await invoke("meeting_audio_discard", { meetingKey: key }).catch((err) => {
    console.warn("[meeting-audio] discard failed:", err);
  });
}

export async function uploadMeetingAudio(args: {
  key: string;
  meetingId: string;
  recordingId: string;
}): Promise<MeetingAudioUploadResult> {
  return withMeetingActionTimeout(
    () =>
      invoke<MeetingAudioUploadResult>("meeting_audio_upload", {
        meetingKey: args.key,
        meetingId: args.meetingId,
        recordingId: args.recordingId,
      }),
    60_000,
    "Meeting audio upload timed out.",
  );
}
