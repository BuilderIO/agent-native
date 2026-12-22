import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Inline } from "@agent-native/toolkit/ui/base-ui/layout";
import {
  Menu,
  MenuGroupLabel,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  AspectRatioIcon,
  ChevronDownIcon,
  MagicWandIcon,
} from "@radix-ui/react-icons";
import {
  DESIGN_IMAGE_MODELS,
  IMAGE_ASPECT_RATIO_GROUPS,
  findImageModel,
  modelSupportsRatio,
  type ImageAspectRatio,
  type DesignImageModelId,
} from "@shared/image-generation";
import { Fragment } from "react";

export interface ImageSettings {
  model: DesignImageModelId;
  aspectRatio: ImageAspectRatio;
}

export const DEFAULT_IMAGE_SETTINGS: ImageSettings = {
  model: "nano-banana-2-1",
  aspectRatio: "1:1",
};

export function settingsWithModel(
  settings: ImageSettings,
  model: DesignImageModelId,
): ImageSettings {
  const next = { ...settings, model };
  const chosen = findImageModel(model);
  return chosen && modelSupportsRatio(chosen, settings.aspectRatio)
    ? next
    : { ...next, aspectRatio: DEFAULT_IMAGE_SETTINGS.aspectRatio };
}

function ModelOption({
  value,
  label,
  description,
}: {
  value: string;
  label: string;
  description?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<MenuRadioItem value={value} indicator="check" />}
      >
        {label}
      </TooltipTrigger>
      {description ? (
        <TooltipPopup side="right">{description}</TooltipPopup>
      ) : null}
    </Tooltip>
  );
}

export function ImageModeControls({
  settings,
  onChange,
}: {
  settings: ImageSettings;
  onChange: (settings: ImageSettings) => void;
}) {
  const t = useT();
  const selectedModel = findImageModel(settings.model);

  return (
    <Inline data-design-image-controls gap={2} align="center">
      <Menu>
        <MenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="md"
              color="gray"
              aria-label={t("designEditor.imageBar.model")}
            />
          }
        >
          <MagicWandIcon />
          {selectedModel?.label}
          <ChevronDownIcon />
        </MenuTrigger>
        <MenuPopup size="sm" side="top" align="start">
          <MenuRadioGroup
            value={settings.model}
            onValueChange={(value) =>
              onChange(settingsWithModel(settings, value as DesignImageModelId))
            }
          >
            {DESIGN_IMAGE_MODELS.map((model) => (
              <ModelOption
                key={model.id}
                value={model.id}
                label={model.label}
                description={t(`designEditor.imageBar.models.${model.id}`)}
              />
            ))}
          </MenuRadioGroup>
        </MenuPopup>
      </Menu>
      <Menu>
        <MenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="md"
              color="gray"
              aria-label={t("designEditor.imageBar.aspectRatio")}
            />
          }
        >
          <AspectRatioIcon />
          {settings.aspectRatio}
          <ChevronDownIcon />
        </MenuTrigger>
        <MenuPopup size="sm" side="top" align="start">
          {IMAGE_ASPECT_RATIO_GROUPS.map((group, index) => (
            <Fragment key={group.id}>
              {index > 0 ? <MenuSeparator /> : null}
              <MenuRadioGroup
                value={settings.aspectRatio}
                onValueChange={(value) =>
                  onChange({
                    ...settings,
                    aspectRatio: value as ImageAspectRatio,
                  })
                }
              >
                <MenuGroupLabel>
                  {t(`designEditor.imageBar.ratioGroups.${group.id}`)}
                </MenuGroupLabel>
                {group.ratios.map((ratio) => (
                  <MenuRadioItem
                    key={ratio}
                    value={ratio}
                    indicator="check"
                    disabled={
                      selectedModel != null &&
                      !modelSupportsRatio(selectedModel, ratio)
                    }
                  >
                    {ratio}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </Fragment>
          ))}
        </MenuPopup>
      </Menu>
    </Inline>
  );
}
