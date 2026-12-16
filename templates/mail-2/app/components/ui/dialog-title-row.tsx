import { IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { DialogClose, DialogTitle } from "./dialog";

export function DialogTitleRow({
  children,
  closeLabel,
  titleClassName,
}: {
  children: ReactNode;
  closeLabel: string;
  titleClassName?: string;
}) {
  return (
    <header
      className="flex h-5 items-center justify-between gap-3 max-[767px]:h-11"
      data-dialog-title-row
    >
      <DialogTitle
        className={titleClassName ?? "text-base font-normal leading-5"}
      >
        {children}
      </DialogTitle>
      <DialogClose
        className="-me-[3px] hidden size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring max-[767px]:-me-2 max-[767px]:flex max-[767px]:size-11"
        type="button"
      >
        <IconX aria-hidden="true" className="size-4" />
        <span className="sr-only">{closeLabel}</span>
      </DialogClose>
    </header>
  );
}
