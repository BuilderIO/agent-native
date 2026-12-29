// i18n-raw-literal-disable-file: English editorial guide component.
import {
  IconDownload,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from "@tabler/icons-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

export interface NoiseSampleVariant {
  id: "raw" | "cleaned" | "overprocessed";
  label: string;
  settings: string;
  summary: string;
  src: string;
}

const media = "/store-preview/guides/remove-background-noise-audacity";

const RAW_VARIANT: NoiseSampleVariant = {
  id: "raw",
  label: "Raw",
  settings: "Unprocessed original",
  summary:
    "Steady fan and room hiss is clearly audible across the 1.8 s lead-in and in every pause between phrases.",
  src: `${media}/voice-raw.mp3`,
};

export const AUDACITY_NOISE_VARIANTS: readonly NoiseSampleVariant[] = [
  RAW_VARIANT,
  {
    id: "cleaned",
    label: "Cleaned",
    settings: "15 dB · Sensitivity 6 · Smoothing 0 bands",
    summary:
      "Background hiss drops sharply in the lead-in and pauses while the human voice keeps its natural warmth and clarity.",
    src: `${media}/voice-cleaned.mp3`,
  },
  {
    id: "overprocessed",
    label: "Overprocessed",
    settings: "24 dB · Sensitivity 12 · Smoothing 6 bands",
    summary:
      "Pauses go even quieter, but speech turns thinner with a hollow underwater edge as vocal harmonics get pulled out with the hiss.",
    src: `${media}/voice-overprocessed.mp3`,
  },
];

export const AUDACITY_RAW_WAV_HREF = `${media}/voice-raw.wav`;

const DEFAULT_DURATION_SECONDS = 13.06;
const ROOM_TONE_SECONDS = 1.8;

function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AudacityNoisePlayer() {
  const [activeId, setActiveId] = useState<NoiseSampleVariant["id"]>("raw");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEFAULT_DURATION_SECONDS);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingSeekRef = useRef<{ time: number; resume: boolean } | null>(null);

  const active: NoiseSampleVariant =
    AUDACITY_NOISE_VARIANTS.find((variant) => variant.id === activeId) ??
    RAW_VARIANT;

  function startPlayback(audio: HTMLAudioElement) {
    void Promise.resolve(audio.play()).catch(() => {
      setPlaying(false);
    });
  }

  function applyPendingSeek(audio: HTMLAudioElement) {
    const pending = pendingSeekRef.current;
    if (!pending) return;
    pendingSeekRef.current = null;
    const limit =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : DEFAULT_DURATION_SECONDS;
    const nextTime = Math.min(Math.max(0, pending.time), limit);
    if (audio.readyState >= 1) {
      audio.currentTime = nextTime;
    }
    setCurrentTime(nextTime);
    if (pending.resume) {
      startPlayback(audio);
    }
  }

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      applyPendingSeek(audio);
    };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!pendingSeekRef.current) return;
    audio.load();
    if (audio.readyState >= 1) {
      applyPendingSeek(audio);
    }
  }, [activeId]);

  function selectVariant(nextId: NoiseSampleVariant["id"]) {
    if (nextId === activeId) return;
    const audio = audioRef.current;
    const resume = Boolean(audio && !audio.paused && !audio.ended);
    const position = audio ? audio.currentTime : currentTime;
    if (audio && resume) {
      audio.pause();
    }
    pendingSeekRef.current = { time: position, resume };
    setActiveId(nextId);
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const count = AUDACITY_NOISE_VARIANTS.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % count;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + count) % count;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = count - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const target = AUDACITY_NOISE_VARIANTS.at(nextIndex);
    if (!target) return;
    selectVariant(target.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused || audio.ended) {
      startPlayback(audio);
    } else {
      audio.pause();
    }
  }

  function replay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.readyState >= 1) {
      audio.currentTime = 0;
    }
    setCurrentTime(0);
    startPlayback(audio);
  }

  function seekTo(nextSeconds: number) {
    const audio = audioRef.current;
    setCurrentTime(nextSeconds);
    if (!audio || audio.readyState < 1) return;
    audio.currentTime = nextSeconds;
  }

  const roomTonePct = Math.min(
    100,
    Math.round((ROOM_TONE_SECONDS / Math.max(duration, 1)) * 100),
  );

  return (
    <section
      aria-labelledby="audio-compare-heading"
      className="my-6 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2
          id="audio-compare-heading"
          className="text-xl font-semibold tracking-tight text-[var(--b-text-primary)]"
        >
          Hear Raw vs. Cleaned vs. Overprocessed
        </h2>
        <span className="text-xs text-[var(--b-text-secondary)]">
          Switch mid-playback at the same timestamp · Same spoken loudness
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Choose audio version to play"
        className="mt-4 grid grid-cols-3 gap-1 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] p-1 sm:gap-2"
      >
        {AUDACITY_NOISE_VARIANTS.map((variant, index) => {
          const selected = variant.id === active.id;
          return (
            <button
              key={variant.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`noise-tab-${variant.id}`}
              aria-selected={selected}
              aria-controls="noise-player-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => selectVariant(variant.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={
                selected
                  ? "min-w-0 cursor-pointer rounded-md border border-[var(--b-border-default)] bg-[var(--b-bg-elevated)] px-1.5 py-2 text-center text-xs font-semibold text-[var(--b-text-primary)] shadow-xs transition-colors focus-visible:outline-2 sm:px-3 sm:text-sm"
                  : "min-w-0 cursor-pointer rounded-md border border-transparent px-1.5 py-2 text-center text-xs font-medium text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)] focus-visible:outline-2 sm:px-3 sm:text-sm"
              }
            >
              {variant.label}
            </button>
          );
        })}
      </div>

      <div
        id="noise-player-panel"
        role="tabpanel"
        aria-labelledby={`noise-tab-${active.id}`}
        className="mt-4 grid gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={
              playing
                ? `Pause ${active.label} audio`
                : `Play ${active.label} audio`
            }
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-4 text-sm font-medium text-[var(--b-text-primary)] transition-colors hover:bg-current/5 focus-visible:outline-2"
          >
            {playing ? (
              <IconPlayerPause size={18} aria-hidden />
            ) : (
              <IconPlayerPlay size={18} aria-hidden />
            )}
            <span>{playing ? "Pause" : "Play"}</span>
          </button>

          <button
            type="button"
            onClick={replay}
            aria-label={`Replay ${active.label} from start`}
            title="Replay from 0:00"
            className="inline-grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)] focus-visible:outline-2"
          >
            <IconRefresh size={18} aria-hidden />
          </button>

          <div className="min-w-[180px] flex-1">
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={Math.min(currentTime, duration)}
              aria-label="Audio playback position"
              aria-valuetext={`${formatClock(currentTime)} of ${formatClock(duration)}`}
              onChange={(event) => seekTo(Number(event.target.value))}
              className="w-full cursor-pointer accent-current"
            />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs tabular-nums text-[var(--b-text-secondary)]">
              <span className="whitespace-nowrap">
                {formatClock(currentTime)} / {formatClock(duration)}
              </span>
              <span>
                0:00–0:01.8 room tone ({roomTonePct}%) · 0:01.8–0:12.2 speech
              </span>
            </div>
          </div>
        </div>

        <audio
          ref={audioRef}
          src={active.src}
          preload="metadata"
          className="sr-only"
        />

        <div className="grid gap-1 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-4 py-3 text-sm">
          <strong className="font-semibold text-[var(--b-text-primary)]">
            {active.label}: {active.settings}
          </strong>
          <p className="m-0 text-[var(--b-text-secondary)]">{active.summary}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-[var(--b-text-secondary)]">
          <p className="m-0 max-w-[74ch]">
            Sample note: public-domain human speech (LibriVox, Public Domain
            Mark 1.0) mixed with steady added fan and room hiss, processed in
            Audacity 4.0.2 and loudness-matched on the spoken passage.
          </p>
          <a
            href={AUDACITY_RAW_WAV_HREF}
            download="audacity-noise-sample-raw.wav"
            className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[var(--b-text-primary)] underline underline-offset-4 hover:opacity-80"
          >
            <IconDownload size={14} aria-hidden />
            <span>Download raw WAV</span>
          </a>
        </div>

        <details className="rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-4 py-2.5 text-xs text-[var(--b-text-secondary)]">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            Sample source, loudness matching, and smoothing check
          </summary>
          <div className="mt-2.5 space-y-2 leading-relaxed">
            <p className="m-0">
              <strong>Voice source:</strong> 10.4 s excerpt from Chapter 1 of{" "}
              <a
                href="https://archive.org/details/bywayofcapehorn_2511_librivox"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                By Way of Cape Horn
              </a>{" "}
              (Paul Eve Stevenson, LibriVox,{" "}
              <a
                href="https://creativecommons.org/publicdomain/mark/1.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                Public Domain Mark 1.0
              </a>
              ). Dry pauses measured -65.6 dBFS before mixing steady synthetic
              fan and room hiss above 120 Hz with a 1.8 s noise-only lead-in and
              0.8 s tail.
            </p>
            <p className="m-0">
              <strong>Loudness matching (constant gain only):</strong> all three
              MP3 clips match at -22.3 LUFS across the spoken passage
              (0:01.85–0:12.15) and -22.5 to -22.3 LUFS integrated, with true
              peaks from -4.3 to -2.4 dBTP. Lead-in room-tone RMS
              (0:00.1–0:01.6) is -34.2 dBFS for Raw, -49.4 dBFS for Cleaned, and
              -55.1 dBFS for Overprocessed.
            </p>
            <p className="m-0">
              <strong>Isolated smoothing test on this recording:</strong>{" "}
              holding Noise reduction at 15 dB and Sensitivity at 6 on the same
              noise profile, both 0 bands and 6 bands lowered the room-tone
              floor by 15.0 dB (-30.1 to -45.1 dBFS pre-match). At 0 bands,
              spoken RMS stayed nearly unchanged (-17.7 to -18.0 dBFS) and{" "}
              <strong>Noise only</strong> stayed flat across lead-in and speech
              (-31.8 vs -31.6 dBFS, peak -16.6 dBFS). At 6 bands, spoken RMS
              dropped to -19.6 dBFS and <strong>Noise only</strong> rose during
              speech (-31.8 to -27.5 dBFS, peak -6.8 dBFS) as smoothing spread
              attenuation into neighboring vocal harmonics.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
