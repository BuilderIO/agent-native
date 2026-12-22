import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  ToolHint,
  ToolHintActions,
  ToolHintLabel,
  ToolHintText,
} from "@agent-native/toolkit/ui/base-ui/tool-hint";

import type { DesignTool } from "@/pages/design-editor/types";

export type DesignToolHintTool = Exclude<DesignTool, "move"> | "nodeEdit";

export function resolveDesignToolHintTool(args: {
  activeTool: DesignTool;
  mode: string;
  pinMode: boolean;
  canEditDesign: boolean;
  vectorEditing: boolean;
}): DesignToolHintTool | null {
  if (args.pinMode) return "comment";
  if (!args.canEditDesign || args.mode !== "edit") return null;
  if (args.vectorEditing) return "nodeEdit";
  return args.activeTool === "move" ? null : args.activeTool;
}

export function DesignToolHint({
  tool,
  onDone,
}: {
  tool: DesignToolHintTool;
  onDone: () => void;
}) {
  const t = useT();
  return (
    <ToolHint data-design-tool-hint={tool} className="pointer-events-auto">
      <ToolHintLabel>
        {tool === "comment"
          ? t("designEditor.modes.comment")
          : tool === "nodeEdit"
            ? t("designEditor.toolHint.nodeEditLabel")
            : t(`designEditor.tools.${tool}`)}
      </ToolHintLabel>
      <ToolHintText>{t(`designEditor.toolHint.text.${tool}`)}</ToolHintText>
      <ToolHintActions>
        <Button variant="soft" onClick={onDone}>
          {t("designEditor.toolHint.done")}
        </Button>
      </ToolHintActions>
    </ToolHint>
  );
}

export function DesignToolHintDock({
  left,
  right,
  children,
}: {
  left: number;
  right: number;
  children: React.ReactNode;
}) {
  return (
    <div
      data-design-tool-hint-dock
      className="pointer-events-none fixed top-6 z-[45] flex flex-col items-center gap-2 px-2"
      style={{ left, right }}
    >
      {children}
    </div>
  );
}
