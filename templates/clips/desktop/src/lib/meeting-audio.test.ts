import { invoke } from "@tauri-apps/api/core";
import { describe, expect, it, vi } from "vitest";

import { meetingAudioPlan, uploadMeetingAudio } from "./meeting-audio";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

it("sends only meeting identifiers and lets stop continue if native upload stalls", async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(invoke).mockReturnValueOnce(new Promise(() => {}));
    const rejection = vi.fn();
    const pending = uploadMeetingAudio({
      key: "key",
      meetingId: "meeting",
      recordingId: "recording",
    }).catch(rejection);
    expect(invoke).toHaveBeenCalledWith("meeting_audio_upload", {
      meetingKey: "key",
      meetingId: "meeting",
      recordingId: "recording",
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rejection).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Meeting audio upload timed out.",
      }),
    );
    await pending;
  } finally {
    vi.useRealTimers();
  }
});

describe("meetingAudioPlan", () => {
  const base = {
    audioKey: "key-1",
    alreadySettled: false,
    stopReason: "manual",
    recordingId: "rec-1",
  };

  it("uploads a stopped meeting's audio to its recording", () => {
    expect(meetingAudioPlan(base)).toEqual({
      action: "upload",
      recordingId: "rec-1",
    });
    expect(meetingAudioPlan({ ...base, stopReason: "call-ended" })).toEqual({
      action: "upload",
      recordingId: "rec-1",
    });
  });

  it("does nothing when no audio was kept or it was already handled", () => {
    expect(meetingAudioPlan({ ...base, audioKey: null })).toEqual({
      action: "none",
    });
    expect(meetingAudioPlan({ ...base, alreadySettled: true })).toEqual({
      action: "none",
    });
  });

  it("throws the audio away rather than hold a quit for an upload", () => {
    expect(meetingAudioPlan({ ...base, stopReason: "app-quit" })).toEqual({
      action: "discard",
      reason: "app-quit",
    });
  });

  it("throws the audio away when there is no recording to upload to", () => {
    expect(meetingAudioPlan({ ...base, recordingId: null })).toEqual({
      action: "discard",
      reason: "no-recording",
    });
  });
});
