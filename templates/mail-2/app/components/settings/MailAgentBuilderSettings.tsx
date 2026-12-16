import { AgentTabsPage } from "@agent-native/toolkit/app/agent-page";

const HIDDEN_TABS = [
  "memory",
  "skills",
  "learnings",
  "remote-agents",
  "snapshots",
  "settings",
  "access",
];

export default function MailAgentBuilderSettings() {
  return (
    <AgentTabsPage
      appName="Mail"
      defaultTab="agents"
      hiddenTabs={HIDDEN_TABS}
      className="min-h-[36rem]"
    />
  );
}
