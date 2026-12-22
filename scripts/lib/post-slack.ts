export async function postSlackMessage(text: string): Promise<void> {
  const token = process.env.QA_SLACK_BOT_TOKEN?.trim();
  const channel = process.env.SLACK_CHANNEL?.trim();
  if (!token || !channel) {
    throw new Error(
      "QA_SLACK_BOT_TOKEN and SLACK_CHANNEL are required to post live alerts.",
    );
  }
  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      "content-type": "application/json; charset=utf-8",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      channel,
      text,
      unfurl_links: false,
      unfurl_media: false,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Slack chat.postMessage returned HTTP ${response.status}.`);
  }
  const result = (await response.json()) as { ok?: boolean; error?: string };
  if (!result.ok) {
    throw new Error(
      `Slack chat.postMessage failed: ${result.error ?? "no error returned"}.`,
    );
  }
}
