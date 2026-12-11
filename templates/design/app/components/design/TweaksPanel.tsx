import { useT } from "@agent-native/core/client/i18n";
import { docsUrl } from "@agent-native/core/shared";
import { VisualTweakControl } from "@agent-native/toolkit/design-tweaks";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Link } from "@agent-native/toolkit/ui/base-ui/link";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  Cross2Icon,
  DragHandleHorizontalIcon,
  MixerHorizontalIcon,
  PlusIcon,
} from "@radix-ui/react-icons";
import type { TweakDefinition } from "@shared/api";
import { useState, useRef, useCallback } from "react";

import { cn } from "@/lib/utils";

interface TweaksPanelProps {
  tweaks: TweakDefinition[];
  values: Record<string, string | number | boolean>;
  onChange: (id: string, value: string | number | boolean) => void;
  onClose: () => void;
  onRequestTweaks?: (anchor: HTMLElement) => void;
  visible: boolean;
}

interface TweaksPanelContentProps {
  tweaks: TweakDefinition[];
  values: Record<string, string | number | boolean>;
  onChange: (id: string, value: string | number | boolean) => void;
  onRequestTweaks?: (anchor: HTMLElement) => void;
  className?: string;
}

export function TweaksPanelContent({
  tweaks,
  values,
  onChange,
  onRequestTweaks,
  className,
}: TweaksPanelContentProps) {
  const t = useT();

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {tweaks.length > 0 ? (
        <TweakControls tweaks={tweaks} values={values} onChange={onChange} />
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <MixerHorizontalIcon className="text-fg-subtle" />
          <Text as="p" textStyle="caption" color="gray">
            {t("designEditor.noTweakControls")}
          </Text>
          {onRequestTweaks && (
            <Button
              type="button"
              variant="soft"
              onClick={(e) => onRequestTweaks(e.currentTarget)}
              color="gray"
            >
              <PlusIcon />
              {t("designEditor.addTweakControls")}
            </Button>
          )}
        </div>
      )}
      <Separator />
      <Text as="p" textStyle="caption" color="gray" data-tweaks-help>
        {t("designEditor.tweaksHelp")}{" "}
        <Link
          href={docsUrl("template-design")}
          target="_blank"
          rel="noreferrer"
        >
          {t("designEditor.tweaksDocs")}
        </Link>
      </Text>
    </div>
  );
}

function TweakControls({
  tweaks,
  values,
  onChange,
}: Pick<TweaksPanelContentProps, "tweaks" | "values" | "onChange">) {
  return tweaks.map((tweak) => (
    <TweakControl
      key={tweak.id}
      tweak={tweak}
      value={values[tweak.id] ?? tweak.defaultValue}
      onChange={(v) => onChange(tweak.id, v)}
    />
  ));
}

export function TweaksPanel({
  tweaks,
  values,
  onChange,
  onClose,
  onRequestTweaks,
  visible,
}: TweaksPanelProps) {
  const t = useT();
  const [collapsed, setCollapsed] = useState(false);
  const [position, setPosition] = useState({ x: 16, y: 64 });
  const panelRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      dragging.current = true;
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      dragOffset.current = {
        x: viewportWidth - e.clientX - position.x,
        y: viewportHeight - e.clientY - position.y,
      };

      const handleMouseMove = (ev: MouseEvent) => {
        if (!dragging.current) return;
        const rect = panelRef.current?.getBoundingClientRect();
        const viewportWidth = document.documentElement.clientWidth;
        const viewportHeight = document.documentElement.clientHeight;
        const panelWidth = rect?.width ?? 240;
        const panelHeight = rect?.height ?? 220;
        const nextX = viewportWidth - ev.clientX - dragOffset.current.x;
        const nextY = viewportHeight - ev.clientY - dragOffset.current.y;
        setPosition({
          x: Math.min(Math.max(nextX, 8), viewportWidth - panelWidth - 8),
          y: Math.min(Math.max(nextY, 8), viewportHeight - panelHeight - 8),
        });
      };

      const handleMouseUp = () => {
        dragging.current = false;
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [position],
  );

  if (!visible) return null;

  return (
    <Card
      ref={panelRef}
      className="fixed z-[70] w-60"
      style={{ right: position.x, bottom: position.y }}
    >
      <div
        className="flex cursor-grab select-none items-center justify-between gap-2 active:cursor-grabbing"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-1">
          <DragHandleHorizontalIcon className="text-fg-subtle" />
          <Button
            type="button"
            variant="ghost"
            color="gray"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setCollapsed((c) => !c)}
          >
            {t("designEditor.tweaks")}
          </Button>
        </div>
        <div className="flex items-center gap-1">
          {onRequestTweaks && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="gray"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestTweaks(e.currentTarget);
                    }}
                    aria-label={t("designEditor.addTweaks")}
                  />
                }
              >
                <PlusIcon />
              </TooltipTrigger>
              <TooltipPopup>{t("designEditor.addTweaks")}</TooltipPopup>
            </Tooltip>
          )}
          <IconButton
            type="button"
            variant="ghost"
            color="gray"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label={t("designEditor.closeTweaks")}
          >
            <Cross2Icon />
          </IconButton>
        </div>
      </div>

      {!collapsed && (
        <>
          <Separator />
          <TweaksPanelContent
            tweaks={tweaks}
            values={values}
            onChange={onChange}
            onRequestTweaks={onRequestTweaks}
          />
        </>
      )}
    </Card>
  );
}

function TweakControl({
  tweak,
  value,
  onChange,
}: {
  tweak: TweakDefinition;
  value: string | number | boolean;
  onChange: (v: string | number | boolean) => void;
}) {
  return (
    <VisualTweakControl
      tweak={tweak}
      value={value}
      onChange={onChange}
      className="min-w-0"
    />
  );
}
