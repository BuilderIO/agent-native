import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import { Field, FieldLabel } from "@agent-native/toolkit/ui/base-ui/field";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Select,
  SelectGroup,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { TextArea } from "@agent-native/toolkit/ui/base-ui/text-area";
import { useEffect, useId, useState } from "react";

type TemplateCategory =
  | "ad"
  | "one-pager"
  | "landing-page"
  | "social"
  | "presentation"
  | "other";

const CATEGORY_VALUES = [
  "ad",
  "social",
  "one-pager",
  "landing-page",
  "presentation",
  "other",
] as const satisfies readonly TemplateCategory[];

export function SaveTemplateDialog({
  open,
  onOpenChange,
  defaultTitle,
  defaultDescription,
  screenCount,
  lockedLayerCount,
  saving,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTitle: string;
  defaultDescription: string;
  screenCount: number;
  lockedLayerCount: number;
  saving: boolean;
  onSave: (values: {
    title: string;
    description?: string;
    category: TemplateCategory;
  }) => Promise<void>;
}) {
  const t = useT();
  const categoryLabelId = useId();
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(defaultDescription);
  const [category, setCategory] = useState<TemplateCategory>("other");
  const categoryItems = CATEGORY_VALUES.map((value) => ({
    value,
    label: t(`templatesPage.categories.${value}`),
  }));

  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setDescription(defaultDescription);
    setCategory("other");
  }, [defaultDescription, defaultTitle, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>{t("designEditor.saveAsTemplate")}</DialogTitle>
          <DialogDescription>
            {t("designEditor.saveTemplateDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <FieldLabel>{t("designEditor.templateName")}</FieldLabel>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              autoFocus
            />
          </Field>
          <Field>
            <FieldLabel>{t("designEditor.templateDescription")}</FieldLabel>
            <TextArea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
            />
          </Field>
          <Field>
            <FieldLabel id={categoryLabelId}>
              {t("designEditor.templateCategory")}
            </FieldLabel>
            <Select
              value={category}
              items={categoryItems}
              aria-labelledby={categoryLabelId}
              onValueChange={(value) => {
                if (value !== null) setCategory(value);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                <SelectGroup>
                  {categoryItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectPopup>
            </Select>
          </Field>
          <Callout variant="surface" color="gray">
            <CalloutText>
              {t("designEditor.templateSnapshotSummary", {
                screens: screenCount,
                locks: lockedLayerCount,
              })}
            </CalloutText>
          </Callout>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            color="gray"
          >
            {t("home.cancel")}
          </Button>
          <Button
            onClick={() =>
              void onSave({
                title: title.trim(),
                description: description.trim() || undefined,
                category,
              })
            }
            disabled={!title.trim() || saving}
          >
            {saving ? <Spinner /> : null}
            {t("designEditor.saveTemplate")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
