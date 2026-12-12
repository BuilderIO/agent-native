import { useT } from "@agent-native/core/client/i18n";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Code } from "@agent-native/toolkit/ui/base-ui/code";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { CheckCircledIcon, CopyIcon } from "@radix-ui/react-icons";
import { useCallback, useEffect, useRef, useState } from "react";

const VISUAL_EDIT_SKILL_INSTALL_COMMAND =
  "npx @agent-native/core@latest skills add visual-edit";

export default function VisualEditPage() {
  const t = useT();
  const [installCommandCopied, setInstallCommandCopied] = useState(false);
  const copyResetTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimeoutRef.current) {
        window.clearTimeout(copyResetTimeoutRef.current);
      }
    };
  }, []);

  const copyInstallCommand = useCallback(async () => {
    try {
      if (!(await writeClipboardText(VISUAL_EDIT_SKILL_INSTALL_COMMAND))) {
        toast.add({ type: "error", title: t("common.genericError") });
        return;
      }

      setInstallCommandCopied(true);
      toast.add({ type: "success", title: t("designEditor.copied") });
      if (copyResetTimeoutRef.current) {
        window.clearTimeout(copyResetTimeoutRef.current);
      }
      copyResetTimeoutRef.current = window.setTimeout(() => {
        setInstallCommandCopied(false);
      }, 2200);
    } catch {
      toast.add({ type: "error", title: t("common.genericError") });
    }
  }, [t]);

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-surface-app px-5 py-16 text-fg">
      <section className="flex w-full max-w-2xl flex-col gap-3">
        <Heading as="h1" textStyle="headline">
          {t("visualEdit.title")}
        </Heading>
        <Text as="p" className="max-w-lg text-fg-muted">
          {t("visualEdit.description")}
        </Text>
        <Card className="flex w-full items-center gap-2">
          <Code className="min-w-0 flex-1 overflow-x-auto">
            {VISUAL_EDIT_SKILL_INSTALL_COMMAND}
          </Code>
          <Button
            type="button"
            variant="ghost"
            color="gray"
            size="sm"
            onClick={() => void copyInstallCommand()}
            aria-label={
              installCommandCopied
                ? t("designEditor.copied")
                : t("layersPanel.copy")
            }
          >
            {installCommandCopied ? <CheckCircledIcon /> : <CopyIcon />}
            {installCommandCopied
              ? t("designEditor.copied")
              : t("layersPanel.copy")}
          </Button>
        </Card>
      </section>
    </main>
  );
}
