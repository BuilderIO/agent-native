import { useT } from "@agent-native/core/client/i18n";
import { useId, useState, type FormEvent } from "react";

import { gmailLabelQuery } from "../mail/mail-workspace-route";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { buildMailAdvancedSearchQuery } from "./mail-advanced-search";

const textFields = ["from", "to", "subject", "words", "excludes"] as const;
const dateFields = ["after", "before"] as const;
const selectClassName =
  "min-h-9 min-w-0 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

export function MailAdvancedSearch({
  labels,
  onClose,
  onSearch,
}: {
  labels: ReadonlyArray<{ name: string }>;
  onClose: () => void;
  onSearch: (query: string) => boolean;
}) {
  const t = useT();
  const fieldId = useId();
  const [validationError, setValidationError] = useState<string | null>(null);
  const scopeOptions = [
    { query: "", name: t("mail.workspace.folderAllMail") },
    { query: "in:inbox", name: t("mail.workspace.folderInbox") },
    { query: "in:sent", name: t("mail.workspace.folderSent") },
    { query: "in:spam", name: t("mail.workspace.folderSpam") },
    { query: "in:trash", name: t("mail.workspace.folderTrash") },
    { query: "in:anywhere", name: t("mail.advancedSearch.everywhere") },
    ...labels.map((label) => ({
      query: gmailLabelQuery(label.name),
      name: label.name,
    })),
  ];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim();
    const after = value("after");
    const before = value("before");
    if (after && before && after >= before) {
      setValidationError("mail.advancedSearch.dateError");
      return;
    }
    const query = buildMailAdvancedSearchQuery({
      from: value("from"),
      to: value("to"),
      subject: value("subject"),
      words: value("words"),
      excludes: value("excludes"),
      after,
      before,
      scope: value("scope"),
      size: value("size"),
      sizeOperator: value("sizeOperator") === "smaller" ? "smaller" : "larger",
      hasAttachment: fields.has("hasAttachment"),
    });
    if (!query) {
      setValidationError("mail.advancedSearch.emptyError");
      return;
    }
    if (!onSearch(query)) {
      setValidationError("mail.workspace.searchQueryTooLong");
      return;
    }
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>{t("mail.advancedSearch.title")}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-3"
          data-mail-advanced-search
          onSubmit={submit}
        >
          {textFields.map((field) => (
            <label
              className="grid items-center gap-1.5 sm:grid-cols-[8rem_1fr]"
              key={field}
            >
              <span>{t(`mail.advancedSearch.${field}`)}</span>
              <Input maxLength={256} name={field} />
            </label>
          ))}
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {dateFields.map((field) => (
              <label className="grid min-w-0 gap-1.5" key={field}>
                <span>{t(`mail.advancedSearch.${field}`)}</span>
                <Input name={field} type="date" />
              </label>
            ))}
          </div>
          <div className="grid items-center gap-1.5 sm:grid-cols-[8rem_1fr]">
            <label htmlFor={`${fieldId}-scope`}>
              {t("mail.advancedSearch.scope")}
            </label>
            <select
              className={selectClassName}
              id={`${fieldId}-scope`}
              name="scope"
            >
              {scopeOptions.map(({ name, query }) => (
                <option key={query} value={query}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1.5">
              <label htmlFor={`${fieldId}-size-operator`}>
                {t("mail.advancedSearch.sizeOperator")}
              </label>
              <select
                className={selectClassName}
                id={`${fieldId}-size-operator`}
                name="sizeOperator"
              >
                <option value="larger">
                  {t("mail.advancedSearch.larger")}
                </option>
                <option value="smaller">
                  {t("mail.advancedSearch.smaller")}
                </option>
              </select>
            </div>
            <label className="grid min-w-0 gap-1.5">
              <span>{t("mail.advancedSearch.sizeMb")}</span>
              <Input min={1} max={10000} name="size" step={1} type="number" />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input
              className="accent-primary"
              name="hasAttachment"
              type="checkbox"
            />
            <span>{t("mail.advancedSearch.hasAttachment")}</span>
          </label>
          {validationError ? (
            <p role="alert" className="text-sm text-destructive">
              {t(validationError)}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit">{t("mail.navigation.search")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
