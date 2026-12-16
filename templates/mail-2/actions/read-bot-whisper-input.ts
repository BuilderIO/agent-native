import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { scopedBotWhisper } from "../server/lib/bot-whisper.js";
import { runAsGmailOpen } from "../server/lib/gmail-call-source.js";
import { whisperConversationId } from "../shared/bot-whisper.js";
import readThread from "./read-mail-thread.js";

export default defineAction({
  description:
    "Read the private request and conversation for this scoped bot whisper turn.",
  schema: z.object({}).strict(),
  outputSchema: z.object({
    botName: z.string(),
    botHandle: z.string(),
    prompt: z.string(),
    subject: z.string(),
    truncated: z.boolean(),
    messages: z.array(
      z.object({
        from: z.string(),
        fromEmail: z.string(),
        bodyText: z.string(),
        date: z.string().nullable(),
      }),
    ),
  }),
  http: false,
  agentTool: true,
  mcpTool: false,
  readOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async () => {
    const whisper = await scopedBotWhisper();
    const { botName, botHandle, prompt, accountEmail } = whisper;
    const threadId = whisperConversationId(whisper.threadId);
    const { subject, messages, truncated } = threadId
      ? await runAsGmailOpen("open:thread", () =>
          readThread.run({ threadId, accountEmail }),
        )
      : { subject: "", messages: [], truncated: false };
    return {
      botName,
      botHandle,
      prompt,
      subject,
      truncated: truncated || messages.length > 6,
      messages: messages
        .slice(-6)
        .map(({ from, fromEmail, bodyText, date }) => ({
          from,
          fromEmail,
          bodyText,
          date,
        })),
    };
  },
});
