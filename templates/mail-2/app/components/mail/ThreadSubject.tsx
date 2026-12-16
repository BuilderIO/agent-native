import { useT } from "@agent-native/core/client/i18n";
import { IconClipboard } from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactElement } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { copySubject } from "./command-palette/CopySubject";

function SubjectCopyText({ subject }: { subject: string }) {
  const copyText = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const resize = () => {
      const element = copyText.current;
      if (!element) return;
      const available =
        window.innerHeight - element.getBoundingClientRect().top - 68;
      element.style.setProperty(
        "--mail-subject-copy-lines",
        String(Math.max(1, Math.floor(available / 20))),
      );
    };
    const frame = window.requestAnimationFrame(resize);
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [subject]);
  return <span ref={copyText}>{subject}</span>;
}

export function ThreadSubject({
  subject,
  copyable,
  children,
  onCopyResult,
}: {
  subject: string;
  copyable: boolean;
  children: ReactElement;
  onCopyResult: (copied: boolean) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!copyable || !hasCopyableSubject(subject)) return children;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="bottom" className="mail-thread-subject-tooltip">
          <button
            type="button"
            aria-label={t("mail.workspace.copySubject")}
            onClick={() => {
              void copySubject(subject).then((copied) => {
                onCopyResult(copied);
                if (copied) setOpen(false);
              });
            }}
          >
            <SubjectCopyText subject={subject} />
            <span className="mail-thread-subject-copy-icon" aria-hidden="true">
              <IconClipboard width={11} height={14} />
            </span>
          </button>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

const INVISIBLE =
  /[\s\u00ad\u034f\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

export function hasVisibleSubject(subject: string | undefined): boolean {
  return !!subject && subject.replace(INVISIBLE, "") !== "";
}

export function hasCopyableSubject(subject: string): boolean {
  if (!hasVisibleSubject(subject)) return false;
  const compact = subject.replace(INVISIBLE, "");
  return compact !== "-" && !/^\(nosubject\)$/i.test(compact);
}
