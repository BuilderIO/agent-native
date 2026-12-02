import { useFeatureFlagState } from "@agent-native/core/client/feature-flags";
import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { AN_STUDIO_FLAG } from "@agent-native/core/feature-flags/registry";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";

import { Skeleton } from "@/components/ui/skeleton";

import NotFound from "./NotFound";

const PHONE_QUERY = "(max-width: 767px)";
const POLL_MS = 3000;
const SESSION_HEADER = "X-Builder-App-Session";
const STATUS_PATH = "/_builder.io/api/status-v2";
const REFRESH_MARGIN_MS = 60_000;

type Failure = "invite" | "other";

function usePhone(): boolean | null {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    const query = window.matchMedia(PHONE_QUERY);
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return phone;
}

async function waitUntilServing(
  url: string,
  session: string,
  signal: AbortSignal,
) {
  while (!signal.aborted) {
    const response = await fetch(new URL(STATUS_PATH, url), {
      headers: { [SESSION_HEADER]: session },
      credentials: "include",
      cache: "no-store",
      signal,
    });
    if (response.ok) {
      const status = (await response.json()) as { httpServerState?: unknown };
      if (status.httpServerState === "ok-2xx") return;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

export default function SharePreview() {
  const t = useT();
  const { designId, previewId } = useParams<{
    designId: string;
    previewId: string;
  }>();
  const phone = usePhone();
  const anStudio = useFeatureFlagState(AN_STUDIO_FLAG.key);
  const { mutateAsync } = useActionMutation("open-app-preview");
  const openPreview = useRef(mutateAsync);
  openPreview.current = mutateAsync;
  const [url, setUrl] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    if (phone !== false || !anStudio.enabled || !designId || !previewId) return;
    const controller = new AbortController();
    const { signal } = controller;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    const open = async (): Promise<void> => {
      const result = await openPreview.current({ designId, previewId });
      if (signal.aborted) return;
      if (result.status === "error") {
        setFailure("other");
        return;
      }
      if (result.status === "starting" || !result.url) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        return open();
      }
      if (result.appSession) {
        await waitUntilServing(result.url, result.appSession, signal);
        if (result.expiresAt) {
          refreshTimer = setTimeout(
            () => void open().catch(() => setFailure("other")),
            Math.max(
              result.expiresAt - Date.now() - REFRESH_MARGIN_MS,
              POLL_MS,
            ),
          );
        }
      }
      signal.throwIfAborted();
      setUrl(result.url);
    };

    open().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const code = (error as { errorCode?: unknown }).errorCode;
      setFailure(code === "invite_required" ? "invite" : "other");
    });
    return () => {
      controller.abort();
      clearTimeout(refreshTimer);
    };
  }, [designId, previewId, phone, anStudio.enabled]);

  if (anStudio.status !== "loading" && !anStudio.enabled) {
    return <NotFound />;
  }
  if (phone) {
    return <Notice>{t("appPreview.desktopOnly")}</Notice>;
  }
  if (failure) {
    return (
      <Notice>
        {failure === "invite"
          ? t("appPreview.inviteRequired")
          : t("appPreview.failed")}
      </Notice>
    );
  }
  if (!url) {
    return (
      <div className="flex h-screen flex-col gap-3 p-4" role="status">
        <Skeleton className="h-full w-full" />
        <span className="sr-only">{t("appPreview.starting")}</span>
      </div>
    );
  }
  return (
    <iframe
      src={url}
      title={t("appPreview.frameTitle")}
      className="h-screen w-screen border-0"
    />
  );
}

function Notice({ children }: { children: string }) {
  return (
    <div className="flex h-screen items-center justify-center p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
