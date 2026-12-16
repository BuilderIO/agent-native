import { agentNativePath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { ComposerRuntimeAdaptersProvider } from "@agent-native/toolkit/composer/runtime-adapters";
import { useVoiceDictation } from "@agent-native/toolkit/composer/useVoiceDictation";
import { IconPlayerStopFilled } from "@tabler/icons-react";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useEffectEvent,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

import { Button } from "../ui/button";

const adapters = { resolvePath: agentNativePath };
export const ReplyVoiceRequest = createContext<RefObject<number> | null>(null);

function VoiceIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M3 10v4M7.5 6v12M12 3v18M16.5 7.5v9M21 10v4" />
    </svg>
  );
}

export function ReplyVoiceDockButton({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const request = useContext(ReplyVoiceRequest);
  if (!request) return null;
  return (
    <Button
      type="button"
      size="icon"
      className="mail-reply-voice-dock"
      aria-label={t("mail.compose.dictate")}
      onClick={() => {
        request.current = Date.now();
        onOpen();
      }}
    >
      <VoiceIcon />
    </Button>
  );
}

function VoiceControl({
  onTranscript,
  acceptDockRequest,
}: {
  onTranscript: (text: string) => void;
  acceptDockRequest: boolean;
}) {
  const t = useT();
  const dockRequest = useContext(ReplyVoiceRequest);
  const request = acceptDockRequest ? dockRequest : null;
  const voice = useVoiceDictation({
    onTranscript,
    onError: (message) => toast.error(message),
  });
  const { supported, start } = voice;
  // The hook ignores cancel while idle. Commit "starting" before a same-turn close.
  const cancelOnUnmount = useEffectEvent(voice.cancel);
  useLayoutEffect(() => () => cancelOnUnmount(), []);
  useLayoutEffect(() => {
    if (!request?.current) return;
    const requestedAt = request.current;
    request.current = 0;
    if (supported && Date.now() - requestedAt < 5000) void start();
  }, [request, supported, start]);
  if (!supported) return null;
  const recording = voice.state === "recording";
  return (
    <Button
      type="button"
      variant="ghost"
      className="text-primary hover:text-primary"
      aria-label={t(
        recording ? "mail.compose.stopDictation" : "mail.compose.dictate",
      )}
      aria-pressed={recording}
      disabled={voice.state === "starting" || voice.state === "transcribing"}
      onClick={() => (recording ? voice.stop() : flushSync(() => void start()))}
    >
      {recording ? <IconPlayerStopFilled aria-hidden="true" /> : <VoiceIcon />}
    </Button>
  );
}

export function ReplyVoiceButton({
  onTranscript,
  acceptDockRequest = true,
}: {
  onTranscript: (text: string) => void;
  acceptDockRequest?: boolean;
}) {
  return (
    <ComposerRuntimeAdaptersProvider adapters={adapters}>
      <VoiceControl
        onTranscript={onTranscript}
        acceptDockRequest={acceptDockRequest}
      />
    </ComposerRuntimeAdaptersProvider>
  );
}
