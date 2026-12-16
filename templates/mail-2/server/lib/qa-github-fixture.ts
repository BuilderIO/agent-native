const REPO = "acme-fixtures/orbit-notes";

type Seed = {
  kind: "human" | "bot";
  name: string;
  reason: string;
  subject: string;
  body: string;
  n: number;
};
const human = (
  name: string,
  reason: string,
  subject: string,
  body: string,
  n: number,
): Seed => ({ kind: "human", name, reason, subject, body, n });
const bot = (
  name: string,
  reason: string,
  subject: string,
  body: string,
  n: number,
): Seed => ({ kind: "bot", name, reason, subject, body, n });

const SEEDS: Seed[] = [
  human(
    "Priya Raman",
    "review_requested",
    `Re: [${REPO}] Add offline queue for note sync (PR #212)`,
    "Could you take a look at this when you get a chance? I kept the retry logic small on purpose, happy to split it if you prefer.",
    212,
  ),
  human(
    "Tomas Berg",
    "mention",
    `Re: [${REPO}] Sync stalls after resume (Issue #198)`,
    "@QA_HANDLE do you remember if the stall only happens after sleep, or also after a network change? I can't reproduce it on wifi.",
    198,
  ),
  human(
    "Lena Okafor",
    "comment",
    `Re: [${REPO}] Export to markdown drops tables (Issue #187)`,
    "I replied on the thread: the table rows come through if the header separator is present, so this looks like a parser edge case. Adding a failing test now.",
    187,
  ),
  human(
    "Marcus Hale",
    "review_requested",
    `Re: [${REPO}] Rework tag picker keyboard navigation (PR #220)`,
    "Requesting changes. The arrow keys skip the last tag when the list wraps. Please also add a test that covers focus after deleting a tag.",
    220,
  ),
  bot(
    "dependabot[bot]",
    "author",
    `[${REPO}] Bump vite from 6.0.3 to 6.0.7 (PR #231)`,
    "Bumps vite from 6.0.3 to 6.0.7. Release notes, changelog and commits are linked in the pull request.",
    231,
  ),
  bot(
    "github-actions[bot]",
    "ci_activity",
    `[${REPO}] Run failed: CI - main (a1b2c3d)`,
    "CI workflow run failed for main. Job: test (node 24). View the run in the Actions tab.",
    0,
  ),
  bot(
    "github-code-scanning[bot]",
    "comment",
    `Re: [${REPO}] Harden markdown renderer (PR #226)`,
    "CodeQL found 1 potential alert: unsanitized HTML in render path. See the code scanning tab for details.",
    226,
  ),
  bot(
    "release-bot[bot]",
    "subscribed",
    `[${REPO}] Release v0.14.2`,
    "Release v0.14.2 was published by release-bot. Changes: fixes for sync retry and tag picker.",
    0,
  ),
];

function rfc822(s: Seed, i: number, qa: string): string {
  const slug = s.name.toLowerCase().replace(/[^a-z]+/g, "-");
  const date = new Date(Date.UTC(2026, 10, 20, 8, 0, 0) - i * 17 * 60_000)
    .toUTCString()
    .replace("GMT", "+0000");
  const num = s.n ? `/${s.n}` : "";
  return [
    `From: "${s.name}" <notifications@github.com>`,
    `Reply-To: "${REPO}" <noreply@github.com>`,
    `To: "${REPO}" <${REPO.replace("/", "-")}@noreply.github.com>`,
    `Delivered-To: ${qa}`,
    `Date: ${date}`,
    `Message-ID: <${REPO.replace("/", "-")}${num}-seed${i}-${slug}@github.com>`,
    `Subject: ${s.subject}`,
    `List-ID: ${REPO} <${REPO.replace("/", ".")}.github.com>`,
    `List-Archive: https://github.com/${REPO}`,
    `X-GitHub-Sender: ${slug}`,
    `X-GitHub-Reason: ${s.reason}`,
    `X-GitHub-Recipient: ${qa.split("@")[0]}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    s.body.replaceAll("@QA_HANDLE", `@${qa.split("@")[0]}`),
    "",
    "-- ",
    "Reply to this email directly or view it on GitHub:",
    `https://github.com/${REPO}${num ? `/pull${num}` : ""}`,
    "You are receiving this because you are subscribed to this thread.",
    "",
  ].join("\r\n");
}

export function buildQaGithubFixture(qa: string) {
  return SEEDS.map((seed, index) => {
    const message = rfc822(seed, index, qa);
    const messageId = message.match(/^Message-ID: (.+)$/m)?.[1]?.trim();
    if (!messageId) throw new Error("Fixture is missing Message-ID");
    return { messageId, raw: Buffer.from(message).toString("base64url") };
  });
}
