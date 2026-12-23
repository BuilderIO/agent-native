import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "@agent-native/toolkit/ui/base-ui/tabs";
import type { ReactNode } from "react";

import type { DesignHomeLibraryTab } from "@/home-library-state";

export type { DesignHomeLibraryTab } from "@/home-library-state";

interface DesignHomeLibraryProps {
  value: DesignHomeLibraryTab;
  onValueChange: (value: DesignHomeLibraryTab) => void;
  labels: { templates: string; recent: string };
  browseAll?: ReactNode;
  recentActions?: ReactNode;
  templates: ReactNode;
  recent?: ReactNode;
}

export function DesignHomeLibrary({
  value,
  onValueChange,
  labels,
  browseAll,
  recentActions,
  templates,
  recent,
}: DesignHomeLibraryProps) {
  const activeValue = value;

  return (
    <section
      id="design-home-library"
      className="agent-prompt-home-library mx-auto w-full max-w-[63rem]"
      aria-label={labels.templates}
    >
      <Tabs
        className="agent-prompt-home-tabs"
        variant="pill"
        value={activeValue}
        onValueChange={(nextValue) => {
          if (nextValue === "templates" || nextValue === "recent") {
            onValueChange(nextValue);
          }
        }}
      >
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTab
              value="templates"
              data-design-home-library-tab="templates"
              onClick={() => {
                if (activeValue === "templates") onValueChange("templates");
              }}
            >
              {labels.templates}
            </TabsTab>
            <TabsTab value="recent" data-design-home-library-tab="recent">
              {labels.recent}
            </TabsTab>
          </TabsList>
          {activeValue === "recent" ? (
            <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:w-auto">
              {recentActions}
            </div>
          ) : (
            browseAll
          )}
        </div>
        <TabsPanel value="templates" className="mt-4">
          {templates}
        </TabsPanel>
        <TabsPanel value="recent" className="mt-4">
          {recent}
        </TabsPanel>
      </Tabs>
    </section>
  );
}
