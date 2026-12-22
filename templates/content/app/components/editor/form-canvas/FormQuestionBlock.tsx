import type {
  BlockEditProps,
  BlockReadProps,
  BlockSpec,
} from "@agent-native/core/blocks/server";
import { useT } from "@agent-native/core/client/i18n";
import type { DocumentPropertyValue } from "@shared/api";
import {
  FORM_QUESTION_KINDS,
  isChoiceFormQuestionKind,
  isFormQuestionKind,
  type FormQuestionKind,
} from "@shared/form-canvas";
import {
  FORM_QUESTION_HELP_MAX_LENGTH,
  FORM_QUESTION_PLACEHOLDER_MAX_LENGTH,
  FORM_TITLE_QUESTION_KEY,
  formQuestionBlockConfig,
  type FormQuestionData,
} from "@shared/form-question-block";
import {
  IconChevronDown,
  IconDots,
  IconForms,
  IconHelpCircle,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import type { Editor } from "@tiptap/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { PropertyQuestion, QuestionLabel } from "../database/FormView";
import {
  formQuestionFocusRequests,
  useFormCanvas,
  type FormCanvasColumn,
  type FormCanvasEditValue,
} from "./form-canvas-context";
import { columnAsProperty, isUntitledQuestionName } from "./form-columns";
import { formQuestionKindLabel } from "./form-kind-labels";
import {
  formPageAskedPropertyIds,
  formPageFirstQuestionBlocks,
} from "./form-slash-items";

type EditorRoot = HTMLElement & { editor?: Editor };

function openLineBelow(from: HTMLElement) {
  const root = from.closest<EditorRoot>(".ProseMirror");
  const editor = root?.editor;
  if (!root || !editor || editor.isDestroyed) return;
  let block: HTMLElement | null = from;
  while (block && block.parentElement !== root) block = block.parentElement;
  if (!block) return;
  const { view } = editor;
  let after = -1;
  view.state.doc.forEach((node, offset) => {
    if (after < 0 && view.nodeDOM(offset) === block) {
      after = offset + node.nodeSize;
    }
  });
  if (after < 0) return;
  const next = view.state.doc.nodeAt(after);
  const chain = editor.chain();
  if (!(next?.type.name === "paragraph" && next.content.size === 0)) {
    chain.insertContentAt(after, { type: "paragraph" });
  }
  chain
    .setTextSelection(after + 1)
    .focus()
    .run();
}

function keepClick(event: React.MouseEvent) {
  event.stopPropagation();
}

function QuestionNotice({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-plan-interactive
      className="rounded-md border border-dashed border-border bg-muted/20 px-3 py-3 text-sm text-muted-foreground"
    >
      {children}
    </div>
  );
}

function chosenIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((id): id is string => typeof id === "string");
  }
  return typeof value === "string" && value ? [value] : [];
}

const CHOICE_ROW =
  "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md border border-input px-3 py-1.5 text-sm hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5";

function ChoiceRows({
  column,
  inputId,
  labelId,
  value,
  invalid,
  describedBy,
  required,
  onChange,
}: {
  column: FormCanvasColumn;
  inputId: string;
  labelId: string;
  value: unknown;
  invalid: boolean;
  describedBy: string | undefined;
  required: boolean;
  onChange: (value: DocumentPropertyValue) => void;
}) {
  const chosen = chosenIds(value);
  if (column.type !== "multi_select") {
    return (
      <RadioGroup
        id={inputId}
        value={chosen[0] ?? ""}
        onValueChange={(id) => onChange(id)}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        aria-required={required || undefined}
      >
        {column.choices.map((choice) => (
          <label key={choice.id} className={CHOICE_ROW}>
            <RadioGroupItem value={choice.id} />
            <span className="min-w-0 flex-1 break-words">{choice.label}</span>
          </label>
        ))}
      </RadioGroup>
    );
  }
  return (
    <div
      id={inputId}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      className="grid min-w-0 grid-cols-1 gap-2"
    >
      {column.choices.map((choice) => (
        <label key={choice.id} className={CHOICE_ROW}>
          <Checkbox
            checked={chosen.includes(choice.id)}
            aria-invalid={invalid}
            onCheckedChange={(checked) =>
              onChange(
                checked === true
                  ? [...chosen, choice.id]
                  : chosen.filter((id) => id !== choice.id),
              )
            }
          />
          <span className="min-w-0 flex-1 break-words">{choice.label}</span>
        </label>
      ))}
    </div>
  );
}

function AnswerField({
  column,
  inputId,
  labelId,
  value,
  invalid,
  errorId,
  describedBy,
  required = false,
  choices = "menu",
  placeholder,
  onChange,
}: {
  column: FormCanvasColumn;
  inputId: string;
  labelId?: string;
  value: unknown;
  invalid: boolean;
  errorId: string;
  describedBy?: string | undefined;
  required?: boolean;
  choices?: "menu" | "rows" | undefined;
  placeholder?: string | undefined;
  onChange: (value: DocumentPropertyValue) => void;
}) {
  const described =
    [describedBy, invalid ? errorId : undefined].filter(Boolean).join(" ") ||
    undefined;
  if (column.id === FORM_TITLE_QUESTION_KEY) {
    return (
      <Input
        id={inputId}
        value={typeof value === "string" ? value : ""}
        placeholder={placeholder}
        aria-invalid={invalid}
        aria-describedby={described}
        aria-required={required || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (choices === "rows" && labelId && isChoiceFormQuestionKind(column.type)) {
    return (
      <ChoiceRows
        column={column}
        inputId={inputId}
        labelId={labelId}
        value={value}
        invalid={invalid}
        describedBy={described}
        required={required}
        onChange={onChange}
      />
    );
  }
  return (
    <PropertyQuestion
      id={inputId}
      property={columnAsProperty(column)}
      value={value}
      invalid={invalid}
      errorId={errorId}
      placeholder={placeholder}
      required={required}
      {...(describedBy ? { describedBy } : {})}
      onChange={onChange}
    />
  );
}

function AnswerPreview({
  column,
  placeholder,
}: {
  column: FormCanvasColumn;
  placeholder?: string | undefined;
}) {
  const id = useId();
  return (
    <div inert className="pointer-events-none opacity-60">
      <AnswerField
        column={column}
        inputId={`form-question-preview-${id}`}
        value={null}
        invalid={false}
        errorId=""
        placeholder={placeholder}
        onChange={() => {}}
      />
    </div>
  );
}

function QuestionHelp({
  help,
  id,
}: {
  help: string | undefined;
  id?: string | undefined;
}) {
  return help?.trim() ? (
    <p id={id} className="whitespace-pre-line text-xs text-muted-foreground">
      {help}
    </p>
  ) : null;
}

function FillQuestion({
  data,
  blockId,
}: {
  data: FormQuestionData;
  blockId: string;
}) {
  const t = useT();
  const instance = useId();
  const form = useFormCanvas();
  const fill = form?.mode === "fill" ? form : null;
  const asked = fill?.questions.get(blockId);
  const column = asked ? fill?.columns.get(asked.key) : undefined;
  if (!fill || !asked || !column) return null;
  const inputId = `${instance}form-answer-${asked.key}`;
  const errorId = `${inputId}-error`;
  const labelId = `${inputId}-label`;
  const helpId = data.help?.trim() ? `${inputId}-help` : undefined;
  const error = fill.errors[asked.key];
  return (
    <div
      data-plan-interactive
      data-form-question={asked.key}
      className="grid min-w-0 scroll-mt-24 grid-cols-1 gap-2 py-2"
    >
      <div className="grid min-w-0 gap-0.5 break-words">
        <QuestionLabel
          id={labelId}
          htmlFor={inputId}
          label={column.name}
          required={asked.required}
        />
        <QuestionHelp help={data.help} id={helpId} />
      </div>
      <AnswerField
        column={column}
        inputId={inputId}
        labelId={labelId}
        value={fill.answers[asked.key]}
        invalid={!!error}
        errorId={errorId}
        describedBy={helpId}
        required={asked.required}
        choices={fill.choices}
        placeholder={data.placeholder}
        onChange={(value) => fill.setAnswer(asked.key, value)}
      />
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error === "required" ? t("database.formRequiredError") : error}
        </p>
      ) : null}
    </div>
  );
}

function ReadOnlyQuestion({
  data,
  column,
}: {
  data: FormQuestionData;
  column: FormCanvasColumn | undefined;
}) {
  const t = useT();
  if (!column) {
    return <QuestionNotice>{t("formCanvas.columnDeleted")}</QuestionNotice>;
  }
  return (
    <div
      data-plan-interactive
      data-form-question={data.propertyId}
      className="grid min-w-0 grid-cols-1 gap-2 py-2"
    >
      <div className="grid gap-0.5">
        <div className="break-words text-sm font-medium text-foreground">
          {column.name}
          {data.required ? (
            <span className="ms-1 text-destructive" aria-hidden>
              *
            </span>
          ) : null}
        </div>
        <QuestionHelp help={data.help} />
      </div>
      {column.answerType ? (
        <AnswerPreview column={column} placeholder={data.placeholder} />
      ) : (
        <p className="text-xs text-muted-foreground">
          {t("formCanvas.unanswerable")}
        </p>
      )}
    </div>
  );
}

export function FormQuestionRead({
  data,
  blockId,
}: BlockReadProps<FormQuestionData>) {
  const t = useT();
  const form = useFormCanvas();
  if (!form) {
    return <QuestionNotice>{t("formCanvas.outsideForm")}</QuestionNotice>;
  }
  if (form.mode === "fill")
    return <FillQuestion data={data} blockId={blockId} />;
  if (form.loading) {
    return (
      <div className="grid gap-2 py-2">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }
  const fill = form.form?.fill;
  const askedAt =
    fill?.status === "ready"
      ? fill.questions.find((question) => question.key === data.propertyId)
          ?.blockId
      : undefined;
  const column = form.columns.get(data.propertyId);
  if (askedAt && askedAt !== blockId && column) {
    return (
      <QuestionNotice>
        {t("formCanvas.askedTwice", { name: column.name })}
      </QuestionNotice>
    );
  }
  return <ReadOnlyQuestion data={data} column={column} />;
}

export function wordingDraftCommit(
  draftFor: string | null,
  bindingKey: string,
  text: string,
): { commit: string } | "conflict" | null {
  if (draftFor === null) return null;
  return draftFor === bindingKey ? { commit: text } : "conflict";
}

function WordingInput({
  value,
  bindingKey,
  label,
  placeholder,
  focusKey,
  disabled,
  className,
  maxLength,
  onCommit,
  onConflict,
  onEnter,
}: {
  value: string;
  bindingKey: string;
  label: string;
  placeholder: string;
  focusKey?: string;
  disabled?: boolean;
  className: string;
  maxLength: number;
  onCommit: (text: string) => void;
  onConflict?: () => void;
  onEnter?: (input: HTMLTextAreaElement) => void;
}) {
  const [text, setText] = useState(value);
  const draftFor = useRef<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (draftFor.current === null) setText(value);
  }, [value]);
  const commit = () => {
    const outcome = wordingDraftCommit(draftFor.current, bindingKey, text);
    draftFor.current = null;
    if (outcome === "conflict") onConflict?.();
    else if (outcome) onCommit(outcome.commit);
  };
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [text]);
  useEffect(() => {
    if (!focusKey || !formQuestionFocusRequests.delete(focusKey)) return;
    const timer = window.setTimeout(() => {
      if (ref.current?.isConnected) ref.current.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [focusKey]);
  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={label}
      className={cn("resize-none overflow-hidden", className)}
      placeholder={placeholder}
      value={text}
      disabled={disabled}
      maxLength={maxLength}
      onBlur={() => {
        commit();
        setText(value);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        commit();
        onEnter?.(event.currentTarget);
      }}
      onChange={(event) => {
        draftFor.current ??= bindingKey;
        setText(event.target.value.replace(/\s*\n\s*/g, " "));
      }}
    />
  );
}

function KindMenu({
  column,
  fixedReason,
  onPick,
}: {
  column: FormCanvasColumn;
  fixedReason: string | null;
  onPick: (kind: FormQuestionKind) => void;
}) {
  const t = useT();
  return (
    <div className="grid gap-1">
      <span className="text-xs text-muted-foreground">
        {t("formCanvas.kindLabel")}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!!fixedReason}
            className="h-8 w-full justify-between font-normal"
          >
            {formQuestionKindLabel(t, column.type)}
            <IconChevronDown className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuRadioGroup
            value={column.type}
            onValueChange={(kind) => {
              if (isFormQuestionKind(kind)) onPick(kind);
            }}
          >
            {FORM_QUESTION_KINDS.map((kind) => (
              <DropdownMenuRadioItem key={kind} value={kind}>
                {formQuestionKindLabel(t, kind)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {fixedReason ? (
        <span className="text-xs text-muted-foreground">{fixedReason}</span>
      ) : null}
    </div>
  );
}

function ColumnMenu({
  form,
  current,
  askedElsewhere,
  onPick,
}: {
  form: FormCanvasEditValue;
  current: string;
  askedElsewhere: ReadonlySet<string>;
  onPick: (propertyId: string) => void;
}) {
  const t = useT();
  const columns = [...form.columns.values()].filter(
    (column) => column.status === "ready" && column.answerType,
  );
  const currentName =
    form.columns.get(current)?.name ?? t("formCanvas.noColumn");
  return (
    <div className="grid gap-1">
      <span className="text-xs text-muted-foreground">
        {t("formCanvas.columnLabel")}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-full justify-between font-normal"
          >
            <span className="min-w-0 truncate">{currentName}</span>
            <IconChevronDown className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="max-h-72 w-64 overflow-y-auto"
        >
          <DropdownMenuRadioGroup value={current} onValueChange={onPick}>
            {columns.map((column) => (
              <DropdownMenuRadioItem
                key={column.id}
                value={column.id}
                disabled={
                  column.id !== current && askedElsewhere.has(column.id)
                }
              >
                <span className="min-w-0 truncate">
                  {column.id !== current && askedElsewhere.has(column.id)
                    ? t("formCanvas.columnAskedAlready", { name: column.name })
                    : column.name}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function QuestionSettings({
  form,
  data,
  column,
  showHelp,
  askedElsewhere,
  onShowHelp,
  onChange,
}: {
  form: FormCanvasEditValue;
  data: FormQuestionData;
  column: FormCanvasColumn | undefined;
  showHelp: boolean;
  askedElsewhere: ReadonlySet<string>;
  onShowHelp: (show: boolean) => void;
  onChange: (data: FormQuestionData) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [placeholder, setPlaceholder] = useState(data.placeholder ?? "");
  useEffect(() => {
    if (!open) setPlaceholder(data.placeholder ?? "");
  }, [data.placeholder, open]);
  const isTitle = data.propertyId === FORM_TITLE_QUESTION_KEY;
  const fixedReason = !column
    ? null
    : isTitle
      ? t("formCanvas.titleFixed")
      : !isFormQuestionKind(column.type)
        ? t("formCanvas.kindFixedOther")
        : null;
  const commitPlaceholder = () => {
    const next = placeholder.trim();
    if (next === (data.placeholder ?? "")) return;
    const { placeholder: _dropped, ...rest } = data;
    onChange(next ? { ...rest, placeholder: next } : rest);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next) commitPlaceholder();
        setOpen(next);
      }}
    >
      <span
        className={cn(
          "inline-flex opacity-0 transition-opacity focus-within:opacity-100 group-focus-within/question:opacity-100 group-hover/question:opacity-100",
          open && "opacity-100",
        )}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t("formCanvas.settings")}
            onMouseDown={keepClick}
          >
            <IconDots />
          </Button>
        </PopoverTrigger>
      </span>
      <PopoverContent
        align="end"
        sideOffset={4}
        collisionPadding={16}
        data-plan-interactive
        className="w-72"
        onMouseDown={keepClick}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div className="grid gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => {
              if (showHelp) {
                const { help: _dropped, ...rest } = data;
                onChange(rest);
              } else {
                formQuestionFocusRequests.add(`${data.propertyId}:help`);
              }
              onShowHelp(!showHelp);
              setOpen(false);
            }}
          >
            <IconHelpCircle className="text-muted-foreground" />
            {showHelp ? t("formCanvas.removeHelp") : t("formCanvas.addHelp")}
          </Button>
          {column &&
          column.answerType &&
          !isChoiceFormQuestionKind(column.type) &&
          column.type !== "checkbox" ? (
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t("formCanvas.placeholderLabel")}
              <Input
                className="h-8 text-sm text-foreground"
                value={placeholder}
                maxLength={FORM_QUESTION_PLACEHOLDER_MAX_LENGTH}
                placeholder={t("formCanvas.placeholderHint")}
                onChange={(event) => setPlaceholder(event.target.value)}
                onBlur={commitPlaceholder}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitPlaceholder();
                }}
              />
            </label>
          ) : null}
          {column ? (
            <KindMenu
              column={column}
              fixedReason={fixedReason}
              onPick={(kind) => {
                if (kind === column.type) return;
                void form.changeKind(column.id, kind);
              }}
            />
          ) : null}
          <ColumnMenu
            form={form}
            current={data.propertyId}
            askedElsewhere={askedElsewhere}
            onPick={(propertyId) => {
              if (propertyId !== data.propertyId)
                onChange({ ...data, propertyId });
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RequiredToggle({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground"
      onMouseDown={keepClick}
    >
      <Switch id={id} size="sm" checked={checked} onCheckedChange={onToggle} />
      {t("formCanvas.required")}
    </label>
  );
}

function ChoiceEditor({
  form,
  column,
  inputId,
}: {
  form: FormCanvasEditValue;
  column: FormCanvasColumn;
  inputId: string;
}) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const multiple = column.type === "multi_select";
  const save = async (change: { add?: string[]; remove?: string[] }) => {
    setSaving(true);
    try {
      return await form.editChoices(column.id, change);
    } finally {
      setSaving(false);
    }
  };
  const add = () => {
    const name = draft.trim();
    if (!name) return;
    if (
      column.choices.some(
        (choice) =>
          choice.label.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      setDraft("");
      return;
    }
    setDraft("");
    void save({ add: [name] }).then((saved) => {
      if (!saved) setDraft(name);
    });
  };
  return (
    <div className="grid min-w-0 grid-cols-1 gap-1.5" onMouseDown={keepClick}>
      {column.choices.map((choice) => (
        <div
          key={choice.id}
          className="group/choice flex min-h-9 items-center gap-2.5 rounded-md border border-input px-3 py-1.5 text-sm"
        >
          <span
            aria-hidden
            className={cn(
              "size-4 shrink-0 border border-input",
              multiple ? "rounded" : "rounded-full",
            )}
          />
          <span className="min-w-0 flex-1 truncate">{choice.label}</span>
          <span className="inline-flex opacity-0 focus-within:opacity-100 group-hover/choice:opacity-100">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={t("formCanvas.removeChoice", { name: choice.label })}
              disabled={saving}
              onClick={() => void save({ remove: [choice.id] })}
            >
              <IconX />
            </Button>
          </span>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <Input
          id={`${inputId}-add-choice`}
          aria-label={t("formCanvas.addChoice")}
          placeholder={
            column.choices.length === 0
              ? t("formCanvas.addChoiceFirst")
              : t("formCanvas.addChoice")
          }
          className="h-8 text-sm"
          value={draft}
          disabled={column.status !== "ready"}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (!draft.trim() && column.choices.length > 0) {
              openLineBelow(event.currentTarget);
            } else add();
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8"
          disabled={saving || !draft.trim() || column.status !== "ready"}
          onClick={add}
        >
          <IconPlus />
          {t("formCanvas.add")}
        </Button>
      </div>
    </div>
  );
}

function useAskedElsewhere(
  blockId: string,
  propertyId: string,
  enabled: boolean,
) {
  const [asked, setAsked] = useState<ReadonlySet<string>>(() => new Set());
  const [askedFirstBy, setAskedFirstBy] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!enabled) return;
    const root = ref.current?.closest<EditorRoot>(".ProseMirror");
    const editor = root?.editor;
    if (!editor || editor.isDestroyed) return;
    const read = () => {
      const found = formPageAskedPropertyIds(editor.state.doc, blockId);
      setAsked((current) =>
        current.size === found.size && [...found].every((id) => current.has(id))
          ? current
          : found,
      );
      setAskedFirstBy(
        formPageFirstQuestionBlocks(editor.state.doc).get(propertyId) ?? null,
      );
    };
    read();
    editor.on("update", read);
    return () => {
      editor.off("update", read);
    };
  }, [blockId, enabled, propertyId]);
  return { asked, askedFirstBy, ref };
}

function EditableQuestion({
  form,
  data,
  blockId,
  onChange,
}: {
  form: FormCanvasEditValue;
  data: FormQuestionData;
  blockId: string;
  onChange: (data: FormQuestionData) => void;
}) {
  const t = useT();
  const [showHelp, setShowHelp] = useState(!!data.help);
  const { asked, askedFirstBy, ref } = useAskedElsewhere(
    blockId,
    data.propertyId,
    true,
  );
  const latest = useRef(data);
  latest.current = data;
  useEffect(() => {
    if (data.help) setShowHelp(true);
  }, [data.help]);
  const column = form.columns.get(data.propertyId);
  const isTitle = data.propertyId === FORM_TITLE_QUESTION_KEY;
  const untitled = t("formCanvas.untitledQuestion");
  const wording =
    column && !isUntitledQuestionName(column.name, untitled) ? column.name : "";
  const inputId = `form-question-${blockId}`;
  const choiceColumn = !!column && isChoiceFormQuestionKind(column.type);
  const askedTwice =
    asked.has(data.propertyId) &&
    askedFirstBy !== null &&
    askedFirstBy !== blockId;
  const dropWording = () => toast.error(t("formCanvas.wordingConflict"));

  return (
    <div
      ref={ref}
      data-plan-interactive
      data-form-question={data.propertyId}
      className="form-question group/question relative -mx-2 grid min-w-0 grid-cols-1 gap-2 rounded-md px-2 py-2"
    >
      <div className="grid gap-0.5">
        <div className="flex items-start gap-1">
          <WordingInput
            bindingKey={data.propertyId}
            label={t("formCanvas.wordingLabel")}
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm font-medium leading-5 text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/70 disabled:cursor-default"
            value={isTitle ? (column?.name ?? "") : wording}
            placeholder={t("formCanvas.wordingPlaceholder")}
            focusKey={data.propertyId}
            disabled={isTitle || !column}
            maxLength={500}
            onCommit={(text) => {
              if (!isTitle && column) form.renameQuestion(column.id, text);
            }}
            onConflict={dropWording}
            onEnter={(input) => {
              const choiceInput = document.getElementById(
                `${inputId}-add-choice`,
              );
              if (choiceColumn && choiceInput) choiceInput.focus();
              else openLineBelow(input);
            }}
          />
          <QuestionSettings
            form={form}
            data={data}
            column={column}
            showHelp={showHelp}
            askedElsewhere={asked}
            onShowHelp={setShowHelp}
            onChange={onChange}
          />
          <RequiredToggle
            checked={data.required}
            onToggle={() =>
              onChange({
                ...latest.current,
                required: !latest.current.required,
              })
            }
          />
        </div>
        {showHelp ? (
          <WordingInput
            bindingKey={data.propertyId}
            label={t("formCanvas.helpLabel")}
            className="w-full bg-transparent text-xs leading-4 text-muted-foreground outline-none placeholder:text-muted-foreground/60"
            value={data.help ?? ""}
            placeholder={t("formCanvas.helpPlaceholder")}
            focusKey={`${data.propertyId}:help`}
            maxLength={FORM_QUESTION_HELP_MAX_LENGTH}
            onCommit={(text) => {
              const help = text.trim();
              const { help: _dropped, ...rest } = latest.current;
              if (help === (latest.current.help ?? "")) {
                if (!help) setShowHelp(false);
                return;
              }
              onChange(help ? { ...rest, help } : rest);
              if (!help) setShowHelp(false);
            }}
            onConflict={dropWording}
          />
        ) : null}
      </div>
      {!column ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {t("formCanvas.columnDeleted")}
        </div>
      ) : column.status === "failed" ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-destructive">
          {t("formCanvas.columnFailed")}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => form.retryColumn(column.id)}
          >
            {t("formCanvas.tryAgain")}
          </Button>
        </div>
      ) : !column.answerType ? (
        <p className="text-xs text-muted-foreground">
          {t("formCanvas.unanswerable")}
        </p>
      ) : choiceColumn ? (
        <ChoiceEditor form={form} column={column} inputId={inputId} />
      ) : (
        <AnswerPreview column={column} placeholder={data.placeholder} />
      )}
      {askedTwice && column ? (
        <p className="text-xs text-muted-foreground">
          {t("formCanvas.askedTwice", { name: column.name })}
        </p>
      ) : null}
    </div>
  );
}

export function FormQuestionEdit(props: BlockEditProps<FormQuestionData>) {
  const form = useFormCanvas();
  if (
    !props.editable ||
    form?.mode !== "edit" ||
    !form.canEdit ||
    form.loading
  ) {
    return <FormQuestionRead {...props} />;
  }
  return (
    <EditableQuestion
      form={form}
      data={props.data}
      blockId={props.blockId}
      onChange={props.onChange}
    />
  );
}

export const formQuestionBlock: BlockSpec<FormQuestionData> = {
  ...formQuestionBlockConfig,
  Read: FormQuestionRead,
  Edit: FormQuestionEdit,
  editSurface: "inline",
  icon: IconForms,
};
