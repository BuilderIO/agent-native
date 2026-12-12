import { type AgentEngineConfiguredState } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import {
  getOtherGuidedAnswerText,
  hasGuidedAnswer,
  isOtherGuidedAnswer,
  makeOtherGuidedAnswer,
  normalizeGuidedAnswers,
  type GuidedQuestion,
  type GuidedQuestionOption,
} from "@agent-native/toolkit/app/chat/agentkit-chat";
import { GuidedQuestionProviderGate } from "@agent-native/toolkit/app/chat/agentkit-chat";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import {
  CheckboxCards,
  CheckboxCardsItem,
} from "@agent-native/toolkit/ui/base-ui/checkbox-cards";
import { ColorSwatch } from "@agent-native/toolkit/ui/base-ui/color-swatch";
import { Field } from "@agent-native/toolkit/ui/base-ui/field";
import {
  Fieldset,
  FieldsetLegend,
} from "@agent-native/toolkit/ui/base-ui/fieldset";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  RadioCards,
  RadioCardsItem,
} from "@agent-native/toolkit/ui/base-ui/radio-cards";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { Slider } from "@agent-native/toolkit/ui/base-ui/slider";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { TextArea } from "@agent-native/toolkit/ui/base-ui/text-area";
import { VisuallyHidden } from "@agent-native/toolkit/ui/base-ui/visually-hidden";
import { CheckIcon, Cross2Icon, UploadIcon } from "@radix-ui/react-icons";
import type { QuestionFlowQuestion } from "@shared/api";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

interface QuestionFlowProps {
  questions: QuestionFlowQuestion[];
  onSubmit: (answers: Record<string, any>) => void;
  onSkip: () => void;
  title?: string;
  description?: string;
  skipLabel?: string;
  submitLabel?: string;
  isSubmissionBlocked?: boolean;
  providerStatus?: AgentEngineConfiguredState;
  onRetryProviderStatus?: () => void;
}

export function QuestionFlow({
  questions,
  onSubmit,
  onSkip,
  title,
  description,
  skipLabel,
  submitLabel,
  isSubmissionBlocked = false,
  providerStatus = "configured",
  onRetryProviderStatus,
}: QuestionFlowProps) {
  const t = useT();
  const guidedQuestions = questions as GuidedQuestion[];
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const respondedRef = useRef(false);
  const [responded, setResponded] = useState(false);
  const questionsFingerprint = useMemo(
    () => questionFlowFingerprint(guidedQuestions),
    [guidedQuestions],
  );

  useEffect(() => {
    setAnswers({});
    respondedRef.current = false;
    setResponded(false);
  }, [questionsFingerprint]);

  const setAnswer = useCallback((id: string, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  }, []);

  const isAnswered = (q: GuidedQuestion) => {
    const v = answers[q.id];
    if (q.type === "freeform" && typeof v === "string")
      return v.trim().length > 0;
    return hasGuidedAnswer(v);
  };

  const requiredQuestions = guidedQuestions.filter(
    (question) => question.required,
  );
  const requiredAnswered = requiredQuestions.filter(isAnswered).length;
  const allRequiredAnswered = requiredAnswered === requiredQuestions.length;

  if (isSubmissionBlocked) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface-app px-5 py-8 sm:px-8 lg:px-10">
        <div className="w-full max-w-xl">
          <GuidedQuestionProviderGate
            providerStatus={providerStatus}
            onRetry={onRetryProviderStatus}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-start justify-center overflow-y-auto px-5 py-8 sm:px-8 lg:px-10">
      <main className="flex w-full min-w-0 max-w-205 flex-col gap-5 pb-16">
        <div className="flex flex-col gap-2">
          <Heading as="h2" textStyle="title">
            {title ?? t("questionFlow.defaultTitle")}
          </Heading>
          {description ? (
            <Text as="p" color="gray" className="max-w-2xl">
              {description}
            </Text>
          ) : null}
        </div>
        <Separator />

        {guidedQuestions.map((question) => (
          <div key={question.id} className="flex flex-col gap-5">
            <QuestionCard
              question={question}
              value={answers[question.id]}
              onChange={(value) => setAnswer(question.id, value)}
            />
            <Separator />
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="md"
            onClick={() => {
              if (respondedRef.current) return;
              respondedRef.current = true;
              setResponded(true);
              onSubmit(normalizeGuidedAnswers(answers));
            }}
            disabled={responded || !allRequiredAnswered}
          >
            {submitLabel ?? t("questionFlow.continue")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            color="gray"
            size="md"
            onClick={() => {
              if (respondedRef.current) return;
              respondedRef.current = true;
              setResponded(true);
              onSkip();
            }}
            disabled={responded}
          >
            {skipLabel ?? t("questionFlow.skip")}
          </Button>
        </div>
      </main>
    </div>
  );
}

function QuestionCard({
  question,
  value,
  onChange,
}: {
  question: GuidedQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const t = useT();

  return (
    <Fieldset className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <FieldsetLegend>{question.question}</FieldsetLegend>
        {question.description && (
          <Text as="p" textStyle="caption" color="gray" className="max-w-2xl">
            {question.description}
          </Text>
        )}
      </div>

      {question.type === "text-options" && (
        <TextOptions question={question} value={value} onChange={onChange} />
      )}
      {question.type === "color-options" && (
        <ColorOptions question={question} value={value} onChange={onChange} />
      )}
      {question.type === "slider" && (
        <SliderQuestion question={question} value={value} onChange={onChange} />
      )}
      {question.type === "file" && (
        <FileDropZone value={value} onChange={onChange} />
      )}
      {question.type === "freeform" && (
        <Field>
          <TextArea
            aria-label={question.question}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value)}
            placeholder={
              question.placeholder ?? t("questionFlow.textPlaceholder")
            }
            rows={4}
            resize="none"
          />
        </Field>
      )}
    </Fieldset>
  );
}

const OTHER_CHOICE = "__other__";

interface Choice {
  value: string;
  label: string;
  content: ReactNode;
  description?: string | undefined;
}

function ChoiceCards({
  question,
  value,
  onChange,
  choices,
  columnWidth,
  selectedCountLabel,
}: {
  question: GuidedQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
  choices: Choice[];
  columnWidth: string;
  selectedCountLabel?: boolean;
}) {
  const t = useT();
  const id = useId();
  const multiSelect = question.multiSelect === true;
  const selectedValues = Array.isArray(value) ? value : [];
  const otherSelected = multiSelect
    ? selectedValues.some(isOtherGuidedAnswer)
    : isOtherGuidedAnswer(value);
  const otherText = multiSelect
    ? getOtherGuidedAnswerText(selectedValues.find(isOtherGuidedAnswer))
    : getOtherGuidedAnswerText(value);
  const allowOther = question.allowOther !== false;
  const selectedCount = multiSelect
    ? selectedValues.filter((item) => hasGuidedAnswer(item)).length
    : hasGuidedAnswer(value)
      ? 1
      : 0;
  const cards = allowOther
    ? [
        ...choices,
        {
          value: OTHER_CHOICE,
          label: t("questionFlow.other"),
          content: t("questionFlow.other"),
          description: t("questionFlow.otherDescription"),
        },
      ]
    : choices;
  const columns = {
    "--radio-cards-columns": `repeat(auto-fill, minmax(${columnWidth}, 1fr))`,
    "--checkbox-cards-columns": `repeat(auto-fill, minmax(${columnWidth}, 1fr))`,
  } as CSSProperties;

  const setOtherText = (text: string) => {
    const nextOther = makeOtherGuidedAnswer(text);
    if (!multiSelect) {
      onChange(nextOther);
      return;
    }
    onChange([
      ...selectedValues.filter((item) => !isOtherGuidedAnswer(item)),
      nextOther,
    ]);
  };

  const renderCard = (
    choice: Choice,
    CardItem: typeof RadioCardsItem | typeof CheckboxCardsItem,
  ) => (
    <CardItem
      key={`${choice.value}:${choice.label}`}
      value={choice.value}
      aria-labelledby={`${id}-${choice.value}-name`}
      aria-describedby={
        choice.description ? `${id}-${choice.value}-detail` : undefined
      }
    >
      <span id={`${id}-${choice.value}-name`}>{choice.content}</span>
      {choice.description ? (
        <VisuallyHidden id={`${id}-${choice.value}-detail`}>
          {choice.description}
        </VisuallyHidden>
      ) : null}
    </CardItem>
  );

  return (
    <div className="flex flex-col gap-3">
      {multiSelect && selectedCountLabel && (
        <VisuallyHidden render={<p />}>
          {selectedCount > 0
            ? t("questionFlow.selectedCount", { count: selectedCount })
            : t("questionFlow.selectUseful")}
        </VisuallyHidden>
      )}
      {multiSelect ? (
        <CheckboxCards
          aria-label={question.question}
          style={columns}
          value={[
            ...selectedValues.filter(
              (item): item is string =>
                typeof item === "string" && !isOtherGuidedAnswer(item),
            ),
            ...(otherSelected ? [OTHER_CHOICE] : []),
          ]}
          onValueChange={(next) => {
            const picked = next.filter((item) => item !== OTHER_CHOICE);
            const existingOther = selectedValues.find(isOtherGuidedAnswer);
            onChange(
              next.includes(OTHER_CHOICE)
                ? [...picked, existingOther ?? makeOtherGuidedAnswer()]
                : picked,
            );
          }}
        >
          {cards.map((choice) => renderCard(choice, CheckboxCardsItem))}
        </CheckboxCards>
      ) : (
        <RadioCards
          aria-label={question.question}
          style={columns}
          value={
            otherSelected
              ? OTHER_CHOICE
              : typeof value === "string" && value
                ? value
                : null
          }
          onValueChange={(next) => {
            if (next === OTHER_CHOICE) {
              if (!otherSelected) onChange(makeOtherGuidedAnswer());
              return;
            }
            onChange(next);
          }}
        >
          {cards.map((choice) => renderCard(choice, RadioCardsItem))}
        </RadioCards>
      )}
      {allowOther && otherSelected && (
        <Field>
          <TextArea
            autoFocus
            aria-label={t("questionFlow.other")}
            value={otherText}
            onChange={(event) => setOtherText(event.target.value)}
            placeholder={
              question.placeholder ?? t("questionFlow.customPlaceholder")
            }
            className="max-w-xl"
            rows={3}
            resize="none"
          />
        </Field>
      )}
    </div>
  );
}

function TextOptions({
  question,
  value,
  onChange,
}: {
  question: GuidedQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const t = useT();
  const options = useMemo(() => withDefaultOptions(question, t), [question, t]);
  const compact = options.every(
    (option) => !option.preview && option.label.length <= 32,
  );
  const choices: Choice[] = options.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.description,
    content: (
      <span className="flex min-w-0 flex-col gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <Text weight="medium">{option.label}</Text>
          {option.recommended && (
            <Badge color="gray">{t("questionFlow.recommended")}</Badge>
          )}
        </span>
        {option.preview && (
          <Text
            as="div"
            textStyle="code"
            color="gray"
            className="max-h-36 overflow-auto whitespace-pre-wrap"
          >
            {option.preview}
          </Text>
        )}
      </span>
    ),
  }));

  return (
    <ChoiceCards
      question={question}
      value={value}
      onChange={onChange}
      choices={choices}
      columnWidth={compact ? "10rem" : "16rem"}
      selectedCountLabel
    />
  );
}

function ColorOptions({
  question,
  value,
  onChange,
}: {
  question: GuidedQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const options = recommendedFirst(question.options ?? question.choices ?? []);
  const choices: Choice[] = options.map((option) => ({
    value: option.value,
    label: option.label,
    content: (
      <span className="flex min-w-0 items-center gap-2">
        <ColorSwatch value={option.color || option.value} />
        <Text weight="medium">{option.label}</Text>
      </span>
    ),
  }));

  return (
    <ChoiceCards
      question={question}
      value={value}
      onChange={onChange}
      choices={choices}
      columnWidth="10rem"
    />
  );
}

function SliderQuestion({
  question,
  value,
  onChange,
}: {
  question: GuidedQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const min = question.min ?? 0;
  const max = question.max ?? 100;
  const step = question.step ?? 1;
  const current =
    typeof value === "number" ? value : Math.round((min + max) / 2);

  return (
    <Card className="flex max-w-xl flex-col gap-3">
      <div className="flex items-center justify-between">
        <Text textStyle="caption" color="gray">
          {min}
        </Text>
        <Text textStyle="caption" weight="medium" className="tabular-nums">
          {current}
        </Text>
        <Text textStyle="caption" color="gray">
          {max}
        </Text>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={current}
        thumbLabel={question.question}
        onValueChange={(next) => onChange(next)}
      />
    </Card>
  );
}

function FileDropZone({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const t = useT();
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const files: File[] = Array.isArray(value) ? (value as File[]) : [];

  const addFiles = (incoming: File[]) => onChange([...files, ...incoming]);
  const removeFile = (index: number) =>
    onChange(files.filter((_, fileIndex) => fileIndex !== index));

  return (
    <div className="flex max-w-xl flex-col gap-2">
      <Card
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          addFiles(Array.from(event.dataTransfer.files));
        }}
        className={`flex flex-col items-center justify-center gap-2${dragOver ? " bg-fill-brand-subtle" : ""}`}
      >
        <UploadIcon className="text-fg-muted" />
        <Text as="p" textStyle="caption" color="gray">
          {t("questionFlow.dragFiles")}{" "}
          <Button
            type="button"
            variant="ghost"
            color="accent"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            {t("questionFlow.browse")}
          </Button>
        </Text>
        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={(event) => {
            if (event.target.files) addFiles(Array.from(event.target.files));
            event.currentTarget.value = "";
          }}
          className="hidden"
        />
      </Card>

      {files.map((file, index) => (
        <Item key={`${file.name}:${index}`} variant="soft">
          <ItemMedia>
            <CheckIcon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle className="truncate">{file.name}</ItemTitle>
          </ItemContent>
          <ItemActions>
            <IconButton
              type="button"
              variant="ghost"
              color="gray"
              size="sm"
              onClick={() => removeFile(index)}
              aria-label={t("questionFlow.removeFile", { name: file.name })}
            >
              <Cross2Icon />
            </IconButton>
          </ItemActions>
        </Item>
      ))}
    </div>
  );
}

function optionKey(option: GuidedQuestionOption): string {
  return `${option.value.toLowerCase()}::${option.label.toLowerCase()}`;
}

function isDecisionOption(option: GuidedQuestionOption): boolean {
  const label = option.label.trim().toLowerCase();
  const value = option.value.trim().toLowerCase();
  return (
    label === "decide for me" ||
    label === "let the agent decide" ||
    value === "decide" ||
    value === "__decide__"
  );
}

function recommendedFirst(
  options: readonly GuidedQuestionOption[],
): GuidedQuestionOption[] {
  const normalized = options.map((option) =>
    isDecisionOption(option) && option.recommended
      ? { ...option, recommended: false }
      : option,
  );
  if (!normalized.some((option) => option.recommended)) return normalized;
  return [
    ...normalized.filter((option) => option.recommended),
    ...normalized.filter((option) => !option.recommended),
  ];
}

function questionFlowFingerprint(questions: GuidedQuestion[]): string {
  return JSON.stringify(
    questions.map((question) => ({
      id: question.id,
      type: question.type,
      header: question.header ?? null,
      question: question.question,
      description: question.description ?? null,
      multiSelect: question.multiSelect ?? false,
      required: question.required ?? false,
      allowOther: question.allowOther ?? null,
      includeExplore: question.includeExplore ?? null,
      includeDecide: question.includeDecide ?? null,
      min: question.min ?? null,
      max: question.max ?? null,
      step: question.step ?? null,
      placeholder: question.placeholder ?? null,
      options: (question.options ?? question.choices ?? []).map((option) => ({
        label: option.label,
        value: option.value,
        color: option.color ?? null,
        description: option.description ?? null,
        recommended: option.recommended ?? false,
      })),
    })),
  );
}

function withDefaultOptions(
  question: GuidedQuestion,
  t: (key: string, options?: Record<string, unknown>) => string,
): GuidedQuestionOption[] {
  const base = recommendedFirst(question.options ?? question.choices ?? []);
  const seen = new Set(base.map(optionKey));
  const result = [...base];
  const maybePush = (option: GuidedQuestionOption, enabled: boolean) => {
    if (!enabled) return;
    const key = optionKey(option);
    const label = option.label.toLowerCase();
    const value = option.value.toLowerCase();
    const duplicate = result.some(
      (existing) =>
        optionKey(existing) === key ||
        existing.label.toLowerCase() === label ||
        existing.value.toLowerCase() === value,
    );
    if (duplicate || seen.has(key)) return;
    seen.add(key);
    result.push(option);
  };
  maybePush(
    {
      label: t("questionFlow.exploreLabel"),
      value: "__explore__",
      description: t("questionFlow.exploreDescription"),
    },
    question.includeExplore !== false,
  );
  maybePush(
    {
      label: t("questionFlow.decideLabel"),
      value: "__decide__",
      description: t("questionFlow.decideDescription"),
    },
    question.includeDecide !== false,
  );
  return result;
}
