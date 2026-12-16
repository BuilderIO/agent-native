import { getThread } from "@agent-native/core/chat-threads/store";
import { getSession } from "@agent-native/core/server";
import {
  predatesDemoMode,
  type DemoModeSettings,
} from "@agent-native/toolkit/app/house/demo-mode";
import type { H3Event } from "h3";
import { z } from "zod";

import { mailDemoModeStore } from "./mail-demo-mode.js";

const CHAT_PATH = /\/_agent-native\/agent-chat(?:\/(.*))?$/;
const threadListSchema = z.looseObject({
  threads: z.array(z.looseObject({ createdAt: z.number() })),
});

const notFound = () =>
  Response.json({ error: "Thread not found" }, { status: 404 });

const chatBodySchema = z.looseObject({ threadId: z.string().nullish() });

type RequestedChats =
  | { status: "ok"; threadIds: string[] }
  | { status: "unreadable" };

async function requestedChats(
  request: Request,
  url: URL,
  rest: string,
): Promise<RequestedChats> {
  const [section, id] = rest.split("/");
  const threadIds = [url.searchParams.get("threadId")];
  if (section === "threads" && id) threadIds.push(decodeURIComponent(id));
  const text = request.method === "POST" ? await request.clone().text() : "";
  if (text.trim()) {
    try {
      threadIds.push(chatBodySchema.parse(JSON.parse(text)).threadId ?? null);
    } catch {
      return { status: "unreadable" };
    }
  }
  return {
    status: "ok",
    threadIds: threadIds.filter((value) => value !== null),
  };
}

async function withoutOldChats(
  result: unknown,
  settings: DemoModeSettings,
): Promise<unknown> {
  const response = result instanceof Response ? result : null;
  if (response && !response.ok) return response;
  const list = threadListSchema.safeParse(
    response ? await response.json() : result,
  );
  const threads = list.success
    ? list.data.threads.filter(
        ({ createdAt }) => !predatesDemoMode(createdAt, settings),
      )
    : [];
  return Response.json({
    threads,
    hasMore:
      list.success &&
      list.data.hasMore === true &&
      threads.length === list.data.threads.length,
  });
}

export async function hideOldChatsInDemoMode(
  event: H3Event,
  next: () => unknown,
): Promise<unknown> {
  const url = new URL(event.req.url);
  const path = CHAT_PATH.exec(url.pathname);
  if (!path) return next();
  const ownerEmail = (await getSession(event))?.email;
  if (!ownerEmail) return next();
  const settings = await mailDemoModeStore(ownerEmail).read();
  if (!settings.enabled) return next();
  const rest = (path[1] ?? "").replace(/\/$/, "");
  const requested = await requestedChats(event.req, url, rest);
  if (requested.status === "unreadable")
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  for (const id of requested.threadIds) {
    const thread = await getThread(id);
    if (thread && predatesDemoMode(thread.createdAt, settings))
      return notFound();
  }
  const result = await next();
  return rest === "threads" && event.req.method === "GET"
    ? withoutOldChats(result, settings)
    : result;
}
