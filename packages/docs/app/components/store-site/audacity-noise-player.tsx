// i18n-raw-literal-disable-file: English editorial guide component.
import {
  IconChevronDown,
  IconPlayerPause,
  IconPlayerPlay,
} from "@tabler/icons-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

export interface NoiseSampleVariant {
  id: "raw" | "cleaned" | "overprocessed";
  label: string;
  outcome: string;
  src: string;
}

const media = "/store-preview/guides/remove-background-noise-audacity";

const RAW_VARIANT: NoiseSampleVariant = {
  id: "raw",
  label: "Raw",
  outcome: "Steady room hiss runs underneath the voice and fills every pause.",
  src: `${media}/voice-raw.mp3`,
};

export const AUDACITY_NOISE_VARIANTS: readonly NoiseSampleVariant[] = [
  RAW_VARIANT,
  {
    id: "cleaned",
    label: "Cleaned",
    outcome:
      "Background hiss drops away while the voice keeps its natural tone.",
    src: `${media}/voice-cleaned.mp3`,
  },
  {
    id: "overprocessed",
    label: "Overprocessed",
    outcome: "Pauses go quieter, but speech turns thin and hollow.",
    src: `${media}/voice-overprocessed.mp3`,
  },
];

export const AUDACITY_RAW_WAV_HREF = `${media}/voice-raw.wav`;

const DEFAULT_DURATION_SECONDS = 13.06;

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

  function seekTo(nextSeconds: number) {
    const audio = audioRef.current;
    setCurrentTime(nextSeconds);
    if (!audio || audio.readyState < 1) return;
    audio.currentTime = nextSeconds;
  }

  const progressPct = Math.min(
    100,
    Math.max(0, (currentTime / Math.max(duration, 0.1)) * 100),
  );

  return (
    <section
      aria-labelledby="audio-compare-heading"
      className="my-6 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="audio-compare-heading"
            className="text-base font-semibold tracking-tight text-[var(--b-text-primary)]"
          >
            Hear the difference
          </h2>
          <p className="mt-0.5 text-sm text-[var(--b-text-secondary)]">
            {active.outcome}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Choose audio version to play"
          className="grid shrink-0 grid-cols-3 gap-1 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] p-1"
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
                    ? "min-w-0 cursor-pointer rounded-md bg-[var(--b-bg-elevated)] px-2.5 py-1.5 text-center text-xs font-semibold text-[var(--b-text-primary)] shadow-xs transition-colors focus-visible:outline-2 sm:px-3 sm:text-sm"
                    : "min-w-0 cursor-pointer rounded-md px-2.5 py-1.5 text-center text-xs font-medium text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)] focus-visible:outline-2 sm:px-3 sm:text-sm"
                }
              >
                {variant.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="noise-player-panel"
        role="tabpanel"
        aria-labelledby={`noise-tab-${active.id}`}
        className="mt-4 flex items-center gap-3"
      >
        <button
          type="button"
          onClick={togglePlay}
          aria-label={
            playing
              ? `Pause ${active.label} audio`
              : `Play ${active.label} audio`
          }
          className="inline-grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-primary)] transition-colors hover:bg-current/5 focus-visible:outline-2"
        >
          {playing ? (
            <IconPlayerPause size={16} aria-hidden />
          ) : (
            <IconPlayerPlay size={16} aria-hidden className="translate-x-px" />
          )}
        </button>

        <div className="relative flex flex-1 items-center">
          <input
            type="range"
            min={0}
            max={duration}
            step={0.05}
            value={Math.min(currentTime, duration)}
            aria-label="Playback position"
            aria-valuetext={`${Math.round(progressPct)}%`}
            onChange={(event) => seekTo(Number(event.target.value))}
            className="w-full cursor-pointer accent-current"
          />
        </div>

        <audio
          ref={audioRef}
          src={active.src}
          preload="metadata"
          className="sr-only"
        />
      </div>

      <details className="group mt-3 text-xs text-[var(--b-text-secondary)]">
        <summary className="-mx-1 inline-flex cursor-pointer list-none items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-[var(--b-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          <span>Credits</span>
          <IconChevronDown
            size={14}
            aria-hidden
            className="transition-transform group-open:rotate-180"
          />
        </summary>
        <p className="mt-1.5 leading-relaxed">
          Voice:{" "}
          <a
            href="https://archive.org/details/bywayofcapehorn_2511_librivox"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:text-[var(--b-text-primary)]"
          >
            By Way of Cape Horn
          </a>{" "}
          (LibriVox, Public Domain) with added steady room hiss ·{" "}
          <a
            href={AUDACITY_RAW_WAV_HREF}
            download="audacity-noise-sample-raw.wav"
            className="underline underline-offset-4 hover:text-[var(--b-text-primary)]"
          >
            Raw WAV
          </a>
        </p>
      </details>
    </section>
  );
}
