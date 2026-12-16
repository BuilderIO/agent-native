import { IconPaperclip, IconX } from "@tabler/icons-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import { useStableHandler } from "../../hooks/use-stable-handler";
import { registerKeyHandler } from "../../lib/key-dispatcher";
import { cn } from "../../lib/utils";
import { attachmentNameParts } from "../mail/ThreadDetail";
import { Button } from "../ui/button";
import {
  isFileDrag,
  subscribeWindowFileDrag,
} from "./compose-file-drag-tracking";

export interface ComposeAttachmentsHandle {
  openFilePicker(): void;
  openImagePicker(): void;
}

export interface ComposeAttachmentsProps {
  files: readonly File[];
  onFilesChange: (files: File[]) => void;
  addAttachmentLabel: string;
  attachmentsLabel: string;
  removeAttachmentLabel: (file: File) => string;
  /** Reports files the browser could not read, so the composer can name the failure instead of failing the whole send. */
  onAttachError?: (files: readonly File[]) => void;
  disabled?: boolean;
  showButton?: boolean;
  className?: string;
}

export const ComposeAttachments = forwardRef<
  ComposeAttachmentsHandle,
  ComposeAttachmentsProps
>(function ComposeAttachments(
  {
    files,
    onFilesChange,
    addAttachmentLabel,
    attachmentsLabel,
    removeAttachmentLabel,
    onAttachError,
    disabled = false,
    showButton = true,
    className,
  },
  ref,
) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [windowDragActive, setWindowDragActive] = useState(false);
  const dragActive = windowDragActive && !disabled;

  const openFilePicker = useCallback(() => {
    if (!disabled) fileInputRef.current?.click();
  }, [disabled]);

  // The picker is the attachment input narrowed to images for one open.
  const openImagePicker = useCallback(() => {
    const input = fileInputRef.current;
    if (disabled || !input) return;
    input.accept = "image/*";
    input.click();
    window.setTimeout(() => input.removeAttribute("accept"), 0);
  }, [disabled]);

  useImperativeHandle(ref, () => ({ openFilePicker, openImagePicker }), [
    openFilePicker,
    openImagePicker,
  ]);

  useEffect(() => {
    if (disabled) return;
    const unsubscribe = subscribeWindowFileDrag({
      onActiveChange: setWindowDragActive,
    });
    return () => {
      unsubscribe();
      setWindowDragActive(false);
    };
  }, [disabled]);

  useEffect(() => {
    function openPickerFromShortcut(event: KeyboardEvent) {
      const composeForm = fileInputRef.current?.form;
      if (
        !composeForm ||
        !(event.target instanceof Node) ||
        !composeForm.contains(event.target) ||
        disabled ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        !(event.metaKey || event.ctrlKey) ||
        !event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== "u"
      ) {
        return;
      }

      event.preventDefault();
      openFilePicker();
    }

    return registerKeyHandler(openPickerFromShortcut, { editable: true });
  }, [disabled, openFilePicker]);

  const appendFiles = useStableHandler((incoming: File[]) => {
    if (disabled || incoming.length === 0) return;
    onFilesChange([...files, ...incoming]);
    void (async () => {
      const unreadable: File[] = [];
      for (const file of incoming) {
        try {
          await file.arrayBuffer();
        } catch {
          unreadable.push(file);
        }
      }
      if (unreadable.length > 0) onAttachError?.(unreadable);
    })();
  });
  const picker = useMemo(
    () => (
      <input
        ref={fileInputRef}
        aria-hidden="true"
        className="sr-only"
        disabled={disabled}
        multiple
        tabIndex={-1}
        type="file"
        onChange={(event) => {
          appendFiles(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = "";
        }}
      />
    ),
    [disabled, appendFiles],
  );

  return (
    <div
      className={cn(
        "flex min-h-8 min-w-0 flex-wrap items-center gap-1.5",
        dragActive && "rounded-sm border border-dashed border-primary/50",
        className,
      )}
      data-drag-active={dragActive || undefined}
      onDragEnter={(event) => {
        if (disabled || !isFileDrag(event.dataTransfer)) return;
        event.preventDefault();
        setWindowDragActive(true);
      }}
      onDragOver={(event) => {
        if (disabled || !isFileDrag(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setWindowDragActive(true);
      }}
      onDrop={(event) => {
        setWindowDragActive(false);
        if (disabled || !isFileDrag(event.dataTransfer)) return;
        const hasDirectory = Array.from(event.dataTransfer.items ?? []).some(
          (item) => item.webkitGetAsEntry?.()?.isDirectory,
        );
        event.preventDefault();
        if (hasDirectory) return;
        event.stopPropagation();
        appendFiles(Array.from(event.dataTransfer.files));
      }}
    >
      {showButton ? (
        <Button
          aria-label={addAttachmentLabel}
          disabled={disabled}
          size="icon-sm"
          title={addAttachmentLabel}
          type="button"
          variant="ghost"
          onClick={openFilePicker}
        >
          <IconPaperclip aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
      {files.length > 0 ? (
        <ul
          aria-label={attachmentsLabel}
          className="mail-message-attachments mail-compose-attachment-cards"
          role="group"
        >
          {files.map((file, index) => {
            const { stem, extension } = attachmentNameParts(
              file.name,
              file.type,
            );
            return (
              <li
                className="mail-message-attachment"
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                title={file.name}
              >
                <span className="mail-message-attachment-name">{stem}</span>
                {extension ? <span className="sr-only">.</span> : null}
                {extension ? (
                  <span
                    className="mail-message-attachment-type"
                    data-extension={extension}
                    data-mime-type={file.type}
                  >
                    {extension}
                  </span>
                ) : null}
                <Button
                  aria-label={removeAttachmentLabel(file)}
                  className="mail-compose-attachment-remove"
                  disabled={disabled}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    onFilesChange(
                      files.filter((_, fileIndex) => fileIndex !== index),
                    )
                  }
                >
                  <IconX aria-hidden="true" className="size-3" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {picker}
    </div>
  );
});
