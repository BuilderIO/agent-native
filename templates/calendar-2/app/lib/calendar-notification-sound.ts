/**
 * Notification sound playback for upcoming-meeting reminders. Each named sound (blip, bell, tap) is
 * synthesized at runtime from a small tone recipe, so no audio file is downloaded or bundled. The
 * three names are stable identifiers. The player is SSR-safe and does nothing where the Web Audio
 * API is unavailable or blocked, so a missing sound never breaks a reminder.
 */

export const CALENDAR_NOTIFICATION_SOUNDS = ["blip", "bell", "tap"] as const;

export type CalendarNotificationSound =
  (typeof CALENDAR_NOTIFICATION_SOUNDS)[number];

/** The production default for upcoming-meeting notifications. */
export const DEFAULT_CALENDAR_NOTIFICATION_SOUND: CalendarNotificationSound =
  "blip";

export interface CalendarNotificationTone {
  /** Carrier frequency in hertz. */
  frequency: number;
  /** Seconds after the sound starts before this tone begins. */
  offset: number;
  /** Seconds the tone is held. */
  duration: number;
  /** Peak gain before the exponential release. */
  peak: number;
  waveform?: OscillatorType;
}

/**
 * The tone recipe for a named sound. Unknown names and the explicit `none`
 * choice return an empty recipe so callers can treat "silent" uniformly.
 */
export function calendarNotificationSoundTones(
  sound: string,
): readonly CalendarNotificationTone[] {
  switch (sound) {
    case "blip":
      return [
        { frequency: 880, offset: 0, duration: 0.09, peak: 0.2 },
        { frequency: 1320, offset: 0.045, duration: 0.07, peak: 0.12 },
      ];
    case "bell":
      return [
        { frequency: 1046.5, offset: 0, duration: 0.5, peak: 0.16 },
        { frequency: 1568, offset: 0, duration: 0.4, peak: 0.09 },
        { frequency: 2093, offset: 0, duration: 0.3, peak: 0.05 },
      ];
    case "tap":
      return [{ frequency: 220, offset: 0, duration: 0.04, peak: 0.24 }];
    default:
      return [];
  }
}

/** The subset of the Web Audio API the player needs; injectable in tests. */
export interface CalendarAudioParam {
  value: number;
  setValueAtTime(value: number, startTime: number): void;
  exponentialRampToValueAtTime(value: number, endTime: number): void;
}

export interface CalendarAudioNode {
  connect(destination: unknown): unknown;
}

export interface CalendarOscillatorNode extends CalendarAudioNode {
  type: OscillatorType;
  frequency: CalendarAudioParam;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface CalendarGainNode extends CalendarAudioNode {
  gain: CalendarAudioParam;
}

export interface CalendarAudioContextLike {
  currentTime: number;
  destination: unknown;
  state?: string;
  createOscillator(): CalendarOscillatorNode;
  createGain(): CalendarGainNode;
  resume?(): Promise<void> | void;
}

export type CalendarAudioContextFactory = () => CalendarAudioContextLike | null;

let sharedAudioContext: CalendarAudioContextLike | null = null;
let gestureUnlockInstalled = false;

function defaultAudioContextFactory(): CalendarAudioContextLike | null {
  if (typeof window === "undefined") return null;
  const w = window as typeof window & {
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new Ctor() as unknown as CalendarAudioContextLike;
    } catch {
      return null;
    }
  }
  return sharedAudioContext;
}

/**
 * Settle a possibly-async `resume` without surfacing a rejection. Chrome's
 * autoplay policy rejects (or leaves pending) a resume that had no user
 * activation; that is a normal blocked state, not an error.
 */
function settleResume(result: Promise<void> | void | undefined): void {
  if (result && typeof (result as Promise<void>).then === "function") {
    void Promise.resolve(result as Promise<void>).then(
      () => {},
      () => {},
    );
  }
}

function resumeContext(context: CalendarAudioContextLike): void {
  try {
    settleResume(context.resume?.());
  } catch {
    // A refused resume is the blocked case; a later gesture can still unlock.
  }
}

function installGestureUnlock(): void {
  if (gestureUnlockInstalled || typeof window === "undefined") return;
  gestureUnlockInstalled = true;
  const unlock = () => {
    gestureUnlockInstalled = false;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    window.removeEventListener("touchstart", unlock);
    let context: CalendarAudioContextLike | null = null;
    try {
      context = defaultAudioContextFactory();
    } catch {
      context = null;
    }
    if (context) resumeContext(context);
  };
  window.addEventListener("pointerdown", unlock, {
    once: true,
    passive: true,
  });
  window.addEventListener("keydown", unlock, { once: true });
  window.addEventListener("touchstart", unlock, {
    once: true,
    passive: true,
  });
}

export interface PlayCalendarNotificationSoundOptions {
  createAudioContext?: CalendarAudioContextFactory | undefined;
}

/**
 * Play one named notification sound. Returns whether the sound was actually
 * scheduled on a running context. A `none`/unknown sound, a missing Web Audio
 * implementation, a refused context or an autoplay-suspended context all
 * return false without throwing. A suspended context is resumed for the next
 * user gesture; the delivered reminder is never queued to play later.
 */
export function playCalendarNotificationSound(
  sound: string,
  options: PlayCalendarNotificationSoundOptions = {},
): boolean {
  const tones = calendarNotificationSoundTones(sound);
  if (tones.length === 0) return false;
  const factory = options.createAudioContext ?? defaultAudioContextFactory;
  let context: CalendarAudioContextLike | null;
  try {
    context = factory();
  } catch {
    return false;
  }
  if (!context) return false;
  if (context.state && context.state !== "running") {
    // Blocked by the autoplay policy: arm the next gesture and report that
    // nothing played. Do not schedule tones on a suspended context.
    resumeContext(context);
    installGestureUnlock();
    return false;
  }
  try {
    const start = context.currentTime;
    for (const tone of tones) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const toneStart = start + tone.offset;
      const toneEnd = toneStart + tone.duration;
      oscillator.type = tone.waveform ?? "sine";
      oscillator.frequency.setValueAtTime(tone.frequency, toneStart);
      gain.gain.setValueAtTime(0.0001, toneStart);
      gain.gain.exponentialRampToValueAtTime(
        tone.peak,
        toneStart + Math.min(0.01, tone.duration / 2),
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, toneEnd);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(toneStart);
      oscillator.stop(toneEnd + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}
