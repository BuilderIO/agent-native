import type {
  BlockEditProps,
  BlockReadProps,
  BlockRenderContext,
  BlockSpec,
} from "@agent-native/core/blocks/server";
import { useActionQuery, useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  contentFormBlockConfig,
  readContentFormBlockData,
  type ContentFormBlockData,
} from "@shared/content-form-block";
import { parseContentFormLink } from "@shared/content-forms";
import {
  IconEdit,
  IconForms,
  IconLink,
  IconLinkOff,
} from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router";

import { useFormCanvas } from "@/components/editor/form-canvas/form-canvas-context";
import { ShareFormButton } from "@/components/editor/form-canvas/ShareFormPanel";
import {
  FormLinkInline,
  FormLinkNotice,
  FormLinkView,
  type FormLinkUnreadable,
} from "@/components/form-link/FormLinkPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  firstCopyOfFormOnPage,
  formCopyKey,
  useFirstCopyOfFormOnPage,
} from "./form-copies-on-page";

type ContentBlockRenderContext = BlockRenderContext & {
  documentId?: string | null;
  canEdit?: boolean;
};

export interface ContentFormLocation {
  databaseId: string;
  databaseDocumentId: string;
  viewId: string;
  viewName: string;
  canvasDocumentId: string | null;
}

function InlineNotice({
  message,
  detail,
  icon = <IconLinkOff size={16} />,
  action,
}: {
  message: string;
  detail?: string | undefined;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <FormLinkInline>
      <FormLinkNotice
        icon={icon}
        message={message}
        detail={detail}
        action={action}
      />
    </FormLinkInline>
  );
}

const FORM_FIELDS =
  "[data-form-question] input, [data-form-question] textarea, [data-form-question] button";

function pageScrollerOf(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
  }
  return null;
}

function goToFirstCopy(key: string) {
  const first = firstCopyOfFormOnPage(key);
  if (!first) return;
  const box = first.getBoundingClientRect();
  const scroller = pageScrollerOf(first);
  if (scroller) {
    const frame = scroller.getBoundingClientRect();
    scroller.scrollTo({
      top:
        scroller.scrollTop +
        box.top -
        frame.top -
        Math.max(0, (frame.height - box.height) / 2),
    });
  } else {
    window.scrollTo({
      top:
        window.scrollY +
        box.top -
        Math.max(0, (window.innerHeight - box.height) / 2),
    });
  }
  first.querySelector<HTMLElement>(FORM_FIELDS)?.focus({ preventScroll: true });
}

function FormEditorControls({ location }: { location: ContentFormLocation }) {
  const t = useT();
  const [shareOpen, setShareOpen] = useState(false);
  return (
    <div className="-ms-2.5 flex shrink-0 items-center gap-1 sm:ms-0">
      {location.canvasDocumentId ? (
        <Button asChild type="button" variant="ghost" size="sm">
          <Link to={`/page/${location.canvasDocumentId}`}>
            <IconEdit aria-hidden />
            {t("formInline.editForm")}
          </Link>
        </Button>
      ) : null}
      <ShareFormButton
        form={{ databaseId: location.databaseId, viewId: location.viewId }}
        formName={location.viewName}
        open={shareOpen}
        onOpenChange={setShareOpen}
      />
    </div>
  );
}

export function InlineContentForm({
  token,
  hostDocumentId,
  canEditPage,
  laterCopy,
}: {
  token: string;
  hostDocumentId: string | null;
  canEditPage: boolean;
  laterCopy?: ReactNode;
}) {
  const t = useT();
  const { status } = useSession();
  const location = useActionQuery<ContentFormLocation | null>(
    "get-content-form-location",
    { link: token },
    {
      enabled: status === "authenticated",
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60_000,
    },
  );
  const where = location.data ?? null;
  const unreadable = (code: FormLinkUnreadable) =>
    code === "form_not_found" ? (
      canEditPage ? (
        <FormLinkNotice
          icon={<IconLinkOff size={16} />}
          message={t("formInline.linkReplaced")}
          detail={t("formInline.linkReplacedDetail")}
        />
      ) : (
        <FormLinkNotice
          icon={<IconLinkOff size={16} />}
          message={t("formInline.unavailableHere")}
        />
      )
    ) : (
      <FormLinkNotice
        icon={<IconLink size={16} />}
        message={t("formShare.unavailable")}
      />
    );
  return (
    <FormLinkView
      token={token}
      layout="inline"
      unreadable={unreadable}
      controls={where ? <FormEditorControls location={where} /> : null}
      reserveEditSpace={canEditPage}
      laterCopy={laterCopy}
      host={
        hostDocumentId
          ? {
              documentId: hostDocumentId,
              formPage: (
                <FormLinkNotice
                  icon={<IconForms size={16} />}
                  message={t("formInline.onFormPage")}
                />
              ),
            }
          : undefined
      }
    />
  );
}

function FormCopy({
  token,
  hostDocumentId,
  canEditPage,
}: {
  token: string;
  hostDocumentId: string | null;
  canEditPage: boolean;
}) {
  const t = useT();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const key = formCopyKey(hostDocumentId, token);
  const first = useFirstCopyOfFormOnPage(key, element);
  return (
    <div ref={setElement} data-content-form-copy="">
      {first === null ? null : (
        <InlineContentForm
          token={token}
          hostDocumentId={hostDocumentId}
          canEditPage={canEditPage}
          laterCopy={
            first ? undefined : (
              <InlineNotice
                message={t("formInline.alreadyOnPage")}
                icon={<IconForms size={16} />}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => goToFirstCopy(key)}
                  >
                    {t("formInline.goToForm")}
                  </Button>
                }
              />
            )
          }
        />
      )}
    </div>
  );
}

export function ContentFormRead({
  data,
  ctx,
}: BlockReadProps<ContentFormBlockData>) {
  const t = useT();
  const contentCtx = ctx as ContentBlockRenderContext;
  const canvas = useFormCanvas();
  const block = readContentFormBlockData(data);
  if (canvas) {
    return (
      <InlineNotice
        message={t("formInline.onFormPage")}
        icon={<IconForms size={16} />}
      />
    );
  }
  if (!block) {
    return <InlineNotice message={t("formInline.unavailableHere")} />;
  }
  return (
    <FormCopy
      token={block.link}
      hostDocumentId={contentCtx.documentId ?? null}
      canEditPage={contentCtx.canEdit === true}
    />
  );
}

export function ContentFormEdit({
  data,
  onChange,
}: BlockEditProps<ContentFormBlockData>) {
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState(data.link);
  const [invalid, setInvalid] = useState(false);
  const apply = (text: string) => {
    const link = parseContentFormLink(text);
    setInvalid(link === null);
    if (link && link !== data.link) onChange({ link });
  };
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {t("formInline.linkLabel")}
      </label>
      <Input
        id={id}
        value={draft}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        placeholder={t("formInline.linkPlaceholder")}
        className="h-8 font-mono text-xs"
        onChange={(event) => {
          setDraft(event.target.value);
          setInvalid(false);
        }}
        onPaste={(event) => {
          const text = event.clipboardData.getData("text/plain");
          if (parseContentFormLink(text)) {
            event.preventDefault();
            setDraft(text.trim());
            apply(text);
          }
        }}
        onBlur={() => apply(draft)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            apply(draft);
          }
        }}
      />
      {invalid ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {t("formInline.linkInvalid")}
        </p>
      ) : null}
    </div>
  );
}

export const contentFormBlock: BlockSpec<ContentFormBlockData> = {
  ...contentFormBlockConfig,
  Read: ContentFormRead,
  Edit: ContentFormEdit,
  editSurface: "panel",
  icon: IconForms,
};
