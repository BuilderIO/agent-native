import {
  type ImagePanelOwnProps,
  imagePanelProps,
} from "@agent-native/design-system";
import { ImageIcon, UploadIcon } from "@radix-ui/react-icons";
import * as React from "react";

import { cn } from "../../utils.js";
import { Button } from "./button.js";
import { splitProps } from "./props.js";

const english = {
  name: "Image",
  upload: "Upload image",
  make: "Make an image",
};
export type ImagePanelLabels = typeof english;

export interface ImagePanelProps
  extends
    Omit<React.ComponentPropsWithRef<"div">, "onDrop" | "children">,
    ImagePanelOwnProps {
  /** Called with the chosen or dropped files that match `accept`. */
  onFiles?: (files: File[]) => void;
  /**
   * Called when Upload image is pressed, before the file picker opens. Call
   * `event.preventDefault()` to open your own flow instead.
   */
  onUploadClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** Shows Make an image and calls this when it is pressed. */
  onMake?: () => void;
  /** Draws Make an image disabled while the action is not available yet. */
  makeDisabled?: boolean;
  /** The image to show behind the actions, as a URL. */
  src?: string | undefined;
  /** How `src` fills the panel. */
  fit?: "fill" | "fit" | "tile";
  accept?: string;
  multiple?: boolean;
  loading?: boolean;
  disabled?: boolean;
  labels?: Partial<ImagePanelLabels>;
}

function matches(file: File, accept: string) {
  return accept.split(",").some((rule) => {
    const type = rule.trim().toLowerCase();
    if (type === "") return false;
    if (type.startsWith(".")) return file.name.toLowerCase().endsWith(type);
    if (type.endsWith("/*"))
      return file.type.toLowerCase().startsWith(type.slice(0, -1));
    return file.type.toLowerCase() === type;
  });
}

/**
 * A dashed drop zone for choosing an image: an Upload image button that opens
 * the file picker, an optional Make an image button, and drag and drop. The
 * panel is a named group; a chosen `src` fills it behind the buttons.
 *
 * @import import { ImagePanel } from "@agent-native/toolkit/ui/base-ui/image-panel";
 */
function ImagePanel(props: ImagePanelProps) {
  const [
    attributes,
    {
      onFiles,
      onUploadClick,
      onMake,
      makeDisabled = false,
      src,
      fit = "fill",
      accept = "image/*",
      multiple = false,
      loading = false,
      disabled = false,
      labels,
      className,
      style,
      ...rest
    },
  ] = splitProps(imagePanelProps, props);
  const copy = { ...english, ...labels };
  const input = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const inert = disabled || loading;

  function accepted(list: FileList | null) {
    const files = Array.from(list ?? []).filter((file) =>
      matches(file, accept),
    );
    if (files.length > 0) onFiles?.(multiple ? files : files.slice(0, 1));
  }

  return (
    <div
      role="group"
      aria-label={copy.name}
      aria-busy={loading || undefined}
      {...rest}
      {...attributes}
      className={cn("image-panel", className)}
      style={
        src === undefined
          ? style
          : ({
              "--image-panel-src": `url("${src.replace(/["\\\n\r]/g, encodeURIComponent)}")`,
              ...style,
            } as React.CSSProperties)
      }
      data-fit={src === undefined ? undefined : fit}
      data-filled={src === undefined ? undefined : ""}
      data-dragging={dragging || undefined}
      data-loading={loading || undefined}
      data-disabled={disabled || undefined}
      onDragEnter={(event) => {
        if (inert) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (inert) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!inert) accepted(event.dataTransfer.files);
      }}
    >
      {src !== undefined && <div className="image-panel-image" />}
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        accept={accept}
        multiple={multiple}
        disabled={inert}
        onChange={(event) => {
          accepted(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      <div className="image-panel-actions">
        <Button
          type="button"
          size="md"
          disabled={disabled}
          loading={loading}
          onClick={(event) => {
            onUploadClick?.(event);
            if (!event.defaultPrevented) input.current?.click();
          }}
        >
          <UploadIcon />
          {copy.upload}
        </Button>
        {(onMake || makeDisabled) && (
          <Button
            type="button"
            variant="outline"
            color="gray"
            size="md"
            disabled={inert || makeDisabled}
            onClick={onMake}
          >
            <ImageIcon />
            {copy.make}
          </Button>
        )}
      </div>
    </div>
  );
}

export { ImagePanel };
