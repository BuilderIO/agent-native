import { Button } from "@agent-native/toolkit/ui/base-ui/button";

import {
  DesignShare,
  type DesignShareProps,
} from "../../../components/design/share/DesignShare";
import type { EditorCore } from "../domains/use-editor-core";

type ShareControlProps = Omit<DesignShareProps, "trigger" | "anchor"> & {
  editorCore: EditorCore;
};

export function ShareControl({ editorCore, ...shareProps }: ShareControlProps) {
  const { t } = editorCore;

  return (
    <div className="relative flex shrink-0 items-center gap-1">
      <DesignShare
        {...shareProps}
        trigger={<Button size="md">{t("designEditor.share")}</Button>}
      />
    </div>
  );
}
