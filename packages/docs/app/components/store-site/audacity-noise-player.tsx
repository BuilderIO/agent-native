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
  speechLufs: string;
  integratedLufs: string;
  roomToneDbfs: string;
}

const media = "/store-preview/guides/remove-background-noise-audacity";

export const AUDACITY_NOISE_VARIANTS: readonly NoiseSampleVariant[] = [
  {
    id: "raw",
    label: "Raw",
    settings: "Unprocessed original",
    summary:
      "Steady room and fan hiss is clearly audible in the 1.8 s lead-in and between phrases.",
    src: `${media}/voice-raw.mp3`,
    speechLufs: "-21.7 LUFS",
    integratedLufs: "-22.7 LUFS",
    roomToneDbfs: "-34.2 dBFS",
  },
  {
    id: "cleaned",
    label: "Cleaned",
    settings: "15 dB reduction · Sensitivity 6 · 0 smoothing bands",
    summary:
      "Drops room-tone hiss by 14.4 dB while keeping the voice clear, with almost no speech leaking into Noise only.",
    src: `${media}/voice-cleaned.mp3`,
    speechLufs: "-21.6 LUFS",
    integratedLufs: "-21.8 LUFS",
    roomToneDbfs: "-48.6 dBFS",
  },
  {
    id: "overprocessed",
    label: "Overprocessed",
    settings: "24 dB reduction · Sensitivity 12 · 6 smoothing bands",
    summary:
      "Pushing Sensitivity and keeping 6 smoothing bands hollows out the voice and leaks heavy speech into Noise only.",
    src: `${media}/voice-overprocessed.mp3`,
    speechLufs: "-21.7 LUFS",
    integratedLufs: "-21.9 LUFS",
    roomToneDbfs: "-46.6 dBFS",
  },
] as const;

export const AUDACITY_RAW_WAV_HREF = `${media}/voice-raw.wav`;
const ROOM_TONE_SECONDS = 1.8;
const DEFAULT_DURATION_SECONDS = 11.64;

function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const whole = Math.floor(safe);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AudacityNoisePlayer() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingSeekRef = useRef<{ time: number; resume: boolean } | null>(null);

  const [activeId, setActiveId] = useState<NoiseSampleVariant["id"]>("raw");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEFAULT_DURATION_SECONDS);

  const activeIndex = AUDACITY_NOISE_VARIANTS.findIndex(
    (item) => item.id === activeId,
  );
  const active =
    AUDACITY_NOISE_VARIANTS[activeIndex] ?? AUDACITY_NOISE_VARIANTS[0];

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
    try {
      audio.currentTime = nextTime;
    } catch {
      // Ignore seek failures if the media element is not yet seekable.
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
    const onEnded = () => setPlaying(false);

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

  function selectVariant(nextId: NoiseSampleVariant["id"]) {
    if (nextId === activeId) return;
    const nextVariant = AUDACITY_NOISE_VARIANTS.find((v) => v.id === nextId);
    if (!nextVariant) return;

    const audio = audioRef.current;
    if (audio) {
      const resumeAt = audio.currentTime || currentTime;
      const wasPlaying = !audio.paused && !audio.ended;
      audio.pause();
      pendingSeekRef.current = { time: resumeAt, resume: wasPlaying };
      setActiveId(nextId);
      audio.src = nextVariant.src;
      audio.load();
      if (audio.readyState >= 1) {
        applyPendingSeek(audio);
      }
      return;
    }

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
    if (target) {
      selectVariant(target.id);
    }
    tabRefs.current[nextIndex]?.focus();
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (audio.ended) {
        audio.currentTime = 0;
        setCurrentTime(0);
      }
      startPlayback(audio);
    } else {
      audio.pause();
    }
  }

  function replay() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    startPlayback(audio);
  }

  function seekTo(nextSeconds: number) {
    const audio = audioRef.current;
    setCurrentTime(nextSeconds);
    if (!audio) return;
    try {
      audio.currentTime = nextSeconds;
    } catch {
      // Ignore seek before metadata is loaded.
    }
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
            <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-[var(--b-text-secondary)]">
              <span>
                {formatClock(currentTime)} / {formatClock(duration)}
              </span>
              <span>
                0:00–0:01.8 room tone ({roomTonePct}%) · 0:01.8–0:10.8 speech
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
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <strong className="font-semibold text-[var(--b-text-primary)]">
              {active.label}: {active.settings}
            </strong>
            <span className="text-xs tabular-nums text-[var(--b-text-secondary)]">
              Spoken {active.speechLufs} · Room tone {active.roomToneDbfs}
            </span>
          </div>
          <p className="m-0 text-[var(--b-text-secondary)]">{active.summary}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-[var(--b-text-secondary)]">
          <p className="m-0 max-w-[74ch]">
            Sample note: synthetic macOS voice mixed with steady synthetic fan
            and room hiss, processed in Audacity 4.0.2 and level-matched by
            constant gain on the spoken passage (-21.6 to -21.7 LUFS; -21.8 to
            -22.7 LUFS integrated).
          </p>
          <a
            href={AUDACITY_RAW_WAV_HREF}
            download="audacity-noise-sample-raw.wav"
            className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[var(--b-text-primary)] underline underline-offset-4"
          >
            <IconDownload size={14} aria-hidden />
            <span>Download raw WAV</span>
          </a>
        </div>
      </div>
    </section>
  );
}
