import {
  type ShaderCatalogOwnProps,
  shaderCatalogProps,
} from "@agent-native/design-system";
import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import * as React from "react";

import { cn } from "../../utils.js";
import {
  ImageCard,
  ImageCardBody,
  ImageCardMedia,
  ImageCardTarget,
} from "./image-card.js";
import { Input, InputSlot } from "./input.js";
import { splitProps } from "./props.js";

const english = { search: "Search shaders" };
export type ShaderCatalogLabels = typeof english;

export interface ShaderCatalogProps
  extends
    Omit<React.ComponentPropsWithRef<"div">, "onChange">,
    ShaderCatalogOwnProps {
  query?: string;
  onQueryChange?: (query: string) => void;
  labels?: Partial<ShaderCatalogLabels>;
}

/**
 * A search field over sections of shader presets. Compose
 * ShaderCatalogSection and ShaderCatalogItem inside it; filtering is the
 * caller's, from `query`.
 *
 * @import import { ShaderCatalog, ShaderCatalogSection, ShaderCatalogItem } from "@agent-native/toolkit/ui/base-ui/shader-catalog";
 */
function ShaderCatalog(props: ShaderCatalogProps) {
  const [
    attributes,
    { query, onQueryChange, labels, className, children, ...rest },
  ] = splitProps(shaderCatalogProps, props);
  const copy = { ...english, ...labels };
  return (
    <div {...rest} {...attributes} className={cn("shader-catalog", className)}>
      <Input
        type="search"
        className="shader-catalog-search"
        aria-label={copy.search}
        placeholder={copy.search}
        value={query}
        onChange={(event) => onQueryChange?.(event.target.value)}
      >
        <InputSlot>
          <MagnifyingGlassIcon />
        </InputSlot>
      </Input>
      {children}
    </div>
  );
}

export interface ShaderCatalogSectionProps extends React.ComponentPropsWithRef<"section"> {
  heading: React.ReactNode;
}

/** A headed grid of items. The heading names the section for assistive technology. */
function ShaderCatalogSection({
  heading,
  className,
  children,
  ...rest
}: ShaderCatalogSectionProps) {
  const id = React.useId();
  return (
    <section
      {...rest}
      aria-labelledby={id}
      className={cn("shader-catalog-section", className)}
    >
      <h3 id={id} className="shader-catalog-heading">
        {heading}
      </h3>
      <div className="shader-catalog-grid">{children}</div>
    </section>
  );
}

export interface ShaderCatalogItemProps extends Omit<
  React.ComponentPropsWithRef<"button">,
  "children" | "name"
> {
  name: React.ReactNode;
  /** Artwork for the preview: a background, an image or an icon. Fills a fixed-ratio frame. */
  preview?: React.ReactNode;
  /** A CSS background for the preview, such as a gradient. */
  previewBackground?: string;
  selected?: boolean;
}

/** One preset: a fixed-ratio preview over its name. The button is the whole card. */
function ShaderCatalogItem({
  name,
  preview,
  previewBackground,
  selected = false,
  className,
  disabled,
  ...rest
}: ShaderCatalogItemProps) {
  return (
    <ImageCard
      variant="ghost"
      className={cn("shader-catalog-item", className)}
      data-selected={selected || undefined}
      data-disabled={disabled || undefined}
    >
      <ImageCardMedia
        className="shader-catalog-preview"
        style={
          previewBackground ? { background: previewBackground } : undefined
        }
      >
        {preview}
      </ImageCardMedia>
      <ImageCardBody>
        <ImageCardTarget {...rest} disabled={disabled} aria-pressed={selected}>
          {name}
        </ImageCardTarget>
      </ImageCardBody>
    </ImageCard>
  );
}

export { ShaderCatalog, ShaderCatalogSection, ShaderCatalogItem };
