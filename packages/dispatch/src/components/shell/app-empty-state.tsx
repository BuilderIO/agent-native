import { useT } from "@agent-native/core/client/i18n";

import { AppMark } from "../app-mark";
import type { ChatPaneApp } from "./chat-pane-context";

/** The chat column when an app is open and no chat has started yet. */
export function AppEmptyState({ app }: { app: ChatPaneApp }) {
  const t = useT();
  return (
    <div className="dispatch-app-empty-state" data-dispatch-app-empty-state>
      <AppMark
        id={app.id}
        name={app.name}
        icon={app.icon}
        color={app.color}
        size="xl"
      />
      <h1>{t("mvpHome.newChatWithApp", { name: app.name })}</h1>
      <p>{t("mvpHome.newChatWithAppHint", { name: app.name })}</p>
    </div>
  );
}
