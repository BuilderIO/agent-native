import { GmailReadError } from "./gmail-connection.js";

export const GMAIL_BUDGET_UNITS_PER_SECOND = 100;
export const GMAIL_BUDGET_BURST_UNITS = 150;
export const GMAIL_BULK_MAX_WAIT_MS = 15_000;

export type GmailBudgetLane = "foreground" | "bulk";
const UNITS_BY_ENDPOINT: Readonly<Record<string, number>> = {
  "messages.list": 5,
  "messages.get": 5,
  "messages.send": 100,
  "messages.import": 25,
  "messages.modify": 5,
  "messages.batchModify": 50,
  "messages.trash": 5,
  "messages.untrash": 5,
  "messages.delete": 10,
  "threads.list": 10,
  "threads.get": 10,
  "threads.modify": 10,
  "threads.trash": 10,
  "threads.untrash": 10,
  "threads.delete": 20,
  "history.list": 2,
  "drafts.list": 5,
  "drafts.get": 5,
  "drafts.create": 10,
  "drafts.update": 15,
  "drafts.send": 100,
  "drafts.delete": 10,
  "attachments.get": 5,
  getProfile: 1,
  watch: 100,
  stop: 50,
};

export function gmailQuotaUnits(endpoint: string): number {
  const known = UNITS_BY_ENDPOINT[endpoint];
  if (known !== undefined) return known;
  if (endpoint.startsWith("google:")) return 0;
  if (endpoint.startsWith("labels.") || endpoint.startsWith("settings."))
    return 1;
  return 5;
}

type Bucket = {
  tokens: number;
  at: number;
  queuedUnits: number;
  tail: Promise<void>;
};

const buckets = new Map<string, Bucket>();
const clock = {
  now: (): number => Date.now(),
  sleep: (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms)),
};

export function setGmailBudgetClockForTest(
  overrides: Partial<typeof clock> = {},
): void {
  clock.now = overrides.now ?? (() => Date.now());
  clock.sleep =
    overrides.sleep ??
    ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  buckets.clear();
}

function bucketFor(key: string): Bucket {
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = {
      tokens: GMAIL_BUDGET_BURST_UNITS,
      at: clock.now(),
      queuedUnits: 0,
      tail: Promise.resolve(),
    };
    buckets.set(key, bucket);
  }
  return bucket;
}

function refill(bucket: Bucket): void {
  const now = clock.now();
  const elapsed = Math.max(0, now - bucket.at);
  bucket.at = now;
  bucket.tokens = Math.min(
    GMAIL_BUDGET_BURST_UNITS,
    bucket.tokens + (elapsed / 1000) * GMAIL_BUDGET_UNITS_PER_SECOND,
  );
}

function waitMsFor(bucket: Bucket, units: number): number {
  const missing = bucket.queuedUnits + units - bucket.tokens;
  return missing <= 0
    ? 0
    : Math.ceil((missing / GMAIL_BUDGET_UNITS_PER_SECOND) * 1000);
}

export async function acquireGmailBudget(
  key: string,
  units: number,
  lane: GmailBudgetLane,
): Promise<void> {
  if (units <= 0) return;
  const bucket = bucketFor(key);
  refill(bucket);
  if (lane === "foreground") {
    bucket.tokens = Math.max(-GMAIL_BUDGET_BURST_UNITS, bucket.tokens - units);
    return;
  }
  const projected = waitMsFor(bucket, units);
  if (projected > GMAIL_BULK_MAX_WAIT_MS) {
    throw new GmailReadError(
      "Mail is pacing its Gmail requests. Showing saved mail while it catches up.",
      "gmail_background_deferred",
      503,
      projected,
    );
  }
  bucket.queuedUnits += units;
  const turn = bucket.tail;
  let release!: () => void;
  bucket.tail = new Promise<void>((resolve) => (release = resolve));
  try {
    await turn;
    const need = Math.min(units, GMAIL_BUDGET_BURST_UNITS);
    for (;;) {
      refill(bucket);
      if (bucket.tokens >= need) {
        bucket.tokens -= units;
        return;
      }
      await clock.sleep(waitMsFor({ ...bucket, queuedUnits: 0 }, need));
    }
  } finally {
    bucket.queuedUnits -= units;
    release();
  }
}

export function drainGmailBudget(key: string): void {
  const bucket = bucketFor(key);
  refill(bucket);
  bucket.tokens = Math.min(bucket.tokens, 0);
}

export function gmailBudgetAvailable(key: string): number {
  const bucket = bucketFor(key);
  refill(bucket);
  return bucket.tokens;
}
