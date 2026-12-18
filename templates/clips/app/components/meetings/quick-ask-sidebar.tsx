import {
  sendToAgentChat,
  useAgentEngineConfigured,
  useChatModels,
} from "@agent-native/core/client/agent-chat";
import { useHostChat } from "@agent-native/core/client/host-chat";
import { useT } from "@agent-native/core/client/i18n";
import { BuilderSetupCard } from "@agent-native/toolkit/app/chat/chat/run-recovery";
import { isLocalRuntimeEngine } from "@agent-native/toolkit/composer";
import {
  IconCommand,
  IconNotes,
  IconSend,
  IconWand,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Kbd } from "@/components/ui/kbd";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS: Array<{ labelKey: string; promptKey: string }> = [
  {
    labelKey: "quickAsk.whatDidIMiss",
    promptKey: "quickAsk.whatDidIMissPrompt",
  },
  {
    labelKey: "quickAsk.suggestQuestions",
    promptKey: "quickAsk.suggestQuestionsPrompt",
  },
  {
    labelKey: "quickAsk.summarizeLastFive",
    promptKey: "quickAsk.summarizeLastFivePrompt",
  },
  {
    labelKey: "quickAsk.makeMeSoundSmart",
    promptKey: "quickAsk.makeMeSoundSmartPrompt",
  },
  {
    labelKey: "quickAsk.actionItemsForMe",
    promptKey: "quickAsk.actionItemsForMePrompt",
  },
];

interface TranscriptSegment {
  startMs: number;
  endMs?: number;
  text: string;
  speaker?: string | null;
}

interface ChatTurn {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  ts: number;
}

interface QuickAskSidebarProps {
  meetingId: string;
  meetingTitle?: string;
  segments?: TranscriptSegment[] | null;
}

export function QuickAskSidebar(props: QuickAskSidebarProps) {
  if (useHostChat() === "desktop") {
    return <DesktopQuickAskHandoff {...props} />;
  }
  return <QuickAskPanel {...props} />;
}

function DesktopQuickAskHandoff({
  meetingId,
  meetingTitle,
  segments,
}: QuickAskSidebarProps) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const askParam = params.get("ask")?.trim();
    if (askParam) {
      sendToAgentChat({
        message: askParam,
        context: JSON.stringify({
          meetingId,
          meetingTitle: meetingTitle ?? null,
          transcript: (segments ?? []).slice(-200),
        }),
        submit: true,
        openSidebar: false,
        background: false,
      });
    }
    if (!params.has("chat") && !params.has("ask")) return;
    params.delete("chat");
    params.delete("ask");
    const nextQuery = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`,
    );
  }, [meetingId, meetingTitle, segments]);
  return null;
}

function QuickAskPanel({
  meetingId,
  meetingTitle,
  segments,
}: QuickAskSidebarProps) {
  const t = useT();
  const models = useChatModels({ enabled: false });
  const checkProviderStatus = !isLocalRuntimeEngine(models.selectedEngine);
  const providerStatus = useAgentEngineConfigured(checkProviderStatus);
  const readiness = checkProviderStatus ? providerStatus.state : "configured";
  const chatReady = readiness === "configured";
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [pendingAsk, setPendingAsk] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const cmdOrCtrl = e.metaKey || e.ctrlKey;
      if (cmdOrCtrl && (e.key === "j" || e.key === "J")) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const askParam = params.get("ask")?.trim();
    if (params.get("chat") !== "1" && !askParam) return;
    setOpen(true);
    if (askParam) setPendingAsk(askParam);
    params.delete("chat");
    params.delete("ask");
    const nextQuery = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`,
    );
  }, []);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => textareaRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [open]);

  const send = useCallback(
    (prompt: string) => {
      const trimmed = prompt.trim();
      if (!trimmed || !chatReady) return;
      const tail = (segments ?? []).slice(-200);
      const turn: ChatTurn = {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        text: trimmed,
        ts: Date.now(),
      };
      setHistory((prev) => [...prev, turn]);
      setDraft("");
      sendToAgentChat({
        message: trimmed,
        context: JSON.stringify({
          meetingId,
          meetingTitle: meetingTitle ?? null,
          transcript: tail,
        }),
        submit: true,
        openSidebar: false,
        background: false,
      });
      setHistory((prev) => [
        ...prev,
        {
          id: `${turn.id}-ack`,
          role: "system",
          text: t("quickAsk.sentToChat"),
          ts: Date.now(),
        },
      ]);
    },
    [chatReady, meetingId, meetingTitle, segments, t],
  );

  useEffect(() => {
    if (!pendingAsk) return;
    if (readiness === "unknown" || readiness === "unavailable") return;
    setPendingAsk(null);
    if (readiness === "missing") {
      setDraft((previous) => previous || pendingAsk);
      return;
    }
    send(pendingAsk);
  }, [pendingAsk, readiness, send]);

  const retryProviderStatus = () => {
    window.dispatchEvent(new Event("agent-engine:configured-changed"));
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        className="w-[320px] sm:max-w-[320px] p-0 flex flex-col gap-0"
      >
        <SheetHeader className="px-4 py-3 border-b border-border">
          <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
            <IconWand className="h-4 w-4 text-primary" />
            {t("quickAsk.title")}
          </SheetTitle>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Kbd className="h-auto min-w-0 gap-0.5 rounded border border-border bg-muted/50 px-1 py-px font-mono">
              <IconCommand className="h-3 w-3" />J
            </Kbd>
            <span>{t("quickAsk.toggleHint")}</span>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {readiness === "missing" ? (
            <BuilderSetupCard layout="sidebar" />
          ) : readiness === "unavailable" ? (
            <div
              className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground"
              role="status"
            >
              <span>{t("agentChat.setup.providerStatusUnavailable")}</span>
              {readiness === "unavailable" ? (
                <button
                  type="button"
                  className="shrink-0 font-medium text-foreground underline-offset-4 hover:underline"
                  onClick={retryProviderStatus}
                >
                  {t("agentChat.common.retry")}
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {t("quickAsk.quickPrompts")}
            </p>
            <div className="flex flex-col gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.labelKey}
                  type="button"
                  onClick={() => send(t(q.promptKey))}
                  disabled={!chatReady}
                  className="text-start text-xs rounded-md border border-border bg-background px-2.5 py-2 hover:bg-accent/40 cursor-pointer"
                >
                  {t(q.labelKey)}
                </button>
              ))}
            </div>
          </div>

          {history.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {t("quickAsk.history")}
              </p>
              <div className="space-y-2">
                {history.map((t) => (
                  <Card
                    key={t.id}
                    className={cn(
                      "px-2.5 py-1.5 text-xs leading-relaxed",
                      t.role === "user"
                        ? "bg-primary/5 border-primary/20"
                        : "bg-muted/40 border-border",
                    )}
                  >
                    {t.text}
                  </Card>
                ))}
              </div>
            </div>
          )}

          {history.length === 0 && (
            <Empty className="flex-none gap-2 rounded-none py-6 md:p-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconNotes />
                </EmptyMedia>
                <EmptyDescription className="text-xs">
                  {t("quickAsk.emptyDescription")}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
          className="border-t border-border p-3 flex items-end gap-2"
        >
          <Textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("quickAsk.placeholder")}
            className="min-h-[44px] max-h-32 resize-none text-sm"
            disabled={!chatReady && readiness !== "unknown"}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || !chatReady}
            className="cursor-pointer shrink-0"
            aria-label={t("quickAsk.send")}
          >
            <IconSend className="h-4 w-4 rtl:-scale-x-100" />
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
