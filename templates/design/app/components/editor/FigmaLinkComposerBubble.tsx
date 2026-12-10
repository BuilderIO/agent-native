import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  Button,
  ButtonLink,
  IconButton,
} from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  CheckIcon,
  DotsHorizontalIcon,
  ExclamationTriangleIcon,
  ExternalLinkIcon,
  FigmaLogoIcon,
} from "@radix-ui/react-icons";
import { useCallback, useEffect, useRef, useState } from "react";

import { sendToDesignAgentChat } from "@/lib/agent-chat";
import {
  FigmaFileUrlUsedAsTokenError,
  getFigmaConnectionStatus,
  saveFigmaAccessToken,
  type FigmaConnectionStatus,
} from "@/lib/figma-connection";
import {
  buildFigmaLinkChatPrompt,
  extractFigmaLink,
  type FigmaLink,
  type FigmaLinkChatAction,
} from "@/lib/figma-url";

const FIGMA_TOKEN_DOCS_URL =
  "https://developers.figma.com/docs/rest-api/personal-access-tokens/";

export function getFigmaFileTitle(link: FigmaLink): string | null {
  const segments = new URL(link.url).pathname.split("/").filter(Boolean);
  const fileKeyIndex = segments.indexOf(link.fileKey);
  const encodedTitle =
    fileKeyIndex >= 0 ? segments[fileKeyIndex + 1] : undefined;
  if (!encodedTitle) return null;

  const decodedTitle = new URLSearchParams([
    ["title", encodedTitle.replace(/\+/g, "%2B")],
  ]).get("title");
  const title = decodedTitle?.trim();
  return title ? title : null;
}

export function useDetectedFigmaComposerLink(): {
  link: FigmaLink | null;
  onComposerTextChange: (text: string) => void;
} {
  const linkRef = useRef<FigmaLink | null>(null);
  const [link, setLink] = useState<FigmaLink | null>(null);
  const onComposerTextChange = useCallback((text: string) => {
    const next = extractFigmaLink(text);
    if (next?.url === linkRef.current?.url) return;
    linkRef.current = next;
    setLink(next);
  }, []);
  return { link, onComposerTextChange };
}

export interface FigmaLinkComposerBubbleProps {
  link: FigmaLink;
  designId?: string | null;
}

export function FigmaLinkComposerBubble({
  link,
  designId,
}: FigmaLinkComposerBubbleProps) {
  const t = useT();
  const fileTitle =
    getFigmaFileTitle(link) ??
    t(
      link.kind === "frame"
        ? "chat.figmaLink.frameDetected"
        : "chat.figmaLink.fileDetected",
    );
  const tRef = useRef(t);
  tRef.current = t;
  const [connection, setConnection] = useState<FigmaConnectionStatus | null>(
    null,
  );
  const [checking, setChecking] = useState(true);
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refreshVersionRef = useRef(0);
  const refreshAbortRef = useRef<AbortController | null>(null);

  const refreshConnection = useCallback(
    async (externalSignal?: AbortSignal) => {
      refreshAbortRef.current?.abort();
      const controller = new AbortController();
      refreshAbortRef.current = controller;
      const version = ++refreshVersionRef.current;
      const abortFromExternal = () => controller.abort();
      if (externalSignal?.aborted) controller.abort();
      else
        externalSignal?.addEventListener("abort", abortFromExternal, {
          once: true,
        });
      setChecking(true);
      setError(null);
      try {
        const result = await getFigmaConnectionStatus({
          signal: controller.signal,
        });
        if (
          !controller.signal.aborted &&
          version === refreshVersionRef.current
        ) {
          setConnection(result);
        }
      } catch (reason) {
        if (
          !controller.signal.aborted &&
          version === refreshVersionRef.current
        ) {
          // Preserve the last known status on a transient refresh failure. A
          // failed GET must never turn a connected user into an apparent
          // disconnected user and prompt them to paste their token again.
          setError(
            reason instanceof Error
              ? reason.message
              : tRef.current("chat.figmaLink.connectionCheckFailed"),
          );
        }
      } finally {
        externalSignal?.removeEventListener("abort", abortFromExternal);
        if (
          !controller.signal.aborted &&
          version === refreshVersionRef.current
        ) {
          setChecking(false);
        }
      }
    },
    [],
  );

  useEffect(
    () => () => {
      refreshVersionRef.current += 1;
      refreshAbortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    setToken("");
    setError(null);
    void refreshConnection(controller.signal);
    return () => controller.abort();
  }, [link.url, refreshConnection]);

  useEffect(() => {
    const handleConnectionChange = (event: Event) => {
      const key = (event as CustomEvent<{ key?: string }>).detail?.key;
      if (key && key !== "FIGMA_ACCESS_TOKEN") return;
      void refreshConnection();
    };
    window.addEventListener(
      "agent-engine:configured-changed",
      handleConnectionChange,
    );
    return () =>
      window.removeEventListener(
        "agent-engine:configured-changed",
        handleConnectionChange,
      );
  }, [refreshConnection]);

  const handleConnect = useCallback(async () => {
    if (!token.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result = await saveFigmaAccessToken(token);
      refreshVersionRef.current += 1;
      refreshAbortRef.current?.abort();
      setConnection(result);
      setChecking(false);
      setToken("");
    } catch (reason) {
      // Do not retain a rejected credential in component state or the DOM.
      setToken("");
      setError(
        reason instanceof FigmaFileUrlUsedAsTokenError
          ? t("designEditor.import.errors.figmaTokenMustBeToken")
          : reason instanceof Error
            ? reason.message
            : t("chat.figmaLink.connectFailed"),
      );
    } finally {
      setSaving(false);
    }
  }, [saving, t, token]);

  const handleAgentAction = useCallback(
    (action: FigmaLinkChatAction) => {
      const destination = designId
        ? t("chat.figmaLink.currentDesign")
        : t("chat.figmaLink.chooseDesign");
      const prompt = buildFigmaLinkChatPrompt(action, link, {
        importFrame: t("chat.figmaLink.importFramePrompt", {
          destination,
          url: link.url,
        }),
        importFile: t("chat.figmaLink.importFilePrompt", { url: link.url }),
        inspectFrame: t("chat.figmaLink.inspectFramePrompt", {
          url: link.url,
        }),
        inspectFile: t("chat.figmaLink.inspectFilePrompt", {
          url: link.url,
        }),
        exportSvg: t("chat.figmaLink.exportSvgPrompt"),
      });
      sendToDesignAgentChat({
        ...prompt,
        submit: false,
        openSidebar: false,
      });
    },
    [designId, link, t],
  );

  const handleAskAboutFile = useCallback(() => {
    sendToDesignAgentChat({
      message: t("chat.figmaLink.askAboutFilePrompt", { url: link.url }),
      submit: false,
      openSidebar: false,
    });
  }, [link.url, t]);

  return (
    <Card className="mx-3 mb-1.5 flex flex-col gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <FigmaLogoIcon aria-hidden />
        <Text
          weight="medium"
          truncate
          className="min-w-0 flex-1"
          title={fileTitle}
        >
          {fileTitle}
        </Text>
        {connection?.connected ? (
          <Badge color="success">
            <CheckIcon aria-hidden />
            {t("chat.figmaLink.connected")}
          </Badge>
        ) : null}
      </div>

      {checking ? (
        <Text color="gray" role="status" className="flex items-center gap-2">
          <Spinner />
          {t("chat.figmaLink.checkingConnection")}
        </Text>
      ) : !connection ? null : connection.connected ? (
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            size="sm"
            className="min-w-0 flex-1"
            onClick={() => handleAgentAction("import")}
          >
            {t("home.import")}
          </Button>
          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={t("chat.figmaLink.moreActions")}
                  color="gray"
                />
              }
            >
              <DotsHorizontalIcon />
            </MenuTrigger>
            <MenuPopup size="sm" align="end">
              <MenuItem onClick={() => handleAgentAction("inspect")}>
                {t("chat.figmaLink.inspect")}
              </MenuItem>
              <MenuItem
                disabled={!designId}
                onClick={() => handleAgentAction("export-svg")}
              >
                {t("chat.figmaLink.exportSvg")}
              </MenuItem>
              <MenuItem onClick={handleAskAboutFile}>
                {t("chat.figmaLink.askAboutFile")}
              </MenuItem>
            </MenuPopup>
          </Menu>
        </div>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleConnect();
          }}
        >
          <Text as="p" color="gray">
            {t("chat.figmaLink.connectDescription")}
          </Text>
          <div className="flex items-center gap-2">
            <Input
              size="sm"
              type="password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              aria-label={t("chat.figmaLink.tokenLabel")}
              placeholder={t("chat.figmaLink.tokenPlaceholder")}
              className="min-w-0 flex-1"
            />
            <Button
              type="submit"
              size="sm"
              loading={saving}
              disabled={!token.trim() || saving}
            >
              {saving
                ? t("chat.figmaLink.connecting")
                : t("chat.figmaLink.connect")}
            </Button>
            <ButtonLink
              href={connection?.docsUrl ?? FIGMA_TOKEN_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              size="sm"
              variant="ghost"
              color="gray"
            >
              {t("chat.figmaLink.getToken")}
              <ExternalLinkIcon />
            </ButtonLink>
          </div>
        </form>
      )}

      {error ? (
        <Callout role="alert" variant="surface" color="danger">
          <CalloutIcon>
            <ExclamationTriangleIcon />
          </CalloutIcon>
          <CalloutText>{error}</CalloutText>
          {!checking && !connection ? (
            <CalloutActions>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                color="gray"
                onClick={() => void refreshConnection()}
              >
                {t("chat.figmaLink.retry")}
              </Button>
            </CalloutActions>
          ) : null}
        </Callout>
      ) : null}
    </Card>
  );
}
