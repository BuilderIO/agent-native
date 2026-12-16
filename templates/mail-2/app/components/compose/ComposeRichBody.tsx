import { useT } from "@agent-native/core/client/i18n";
import {
  SharedRichEditor,
  type SharedRichEditorProps,
} from "@agent-native/toolkit/editor";
import {
  IconBold,
  IconItalic,
  IconLink,
  IconList,
  IconListNumbers,
  IconQuote,
  IconStrikethrough,
  IconUnderline,
} from "@tabler/icons-react";
import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useMailSettings } from "../settings/mail-settings-store";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";
import { createHyphenListGuard } from "./hyphen-list";
import { richBodyText } from "./rich-body-caret";
import { normalizeLinkHref } from "./rich-body-link";
import { createTextColorMark, NO_TEXT_COLOR, TEXT_COLORS } from "./text-color";

import "./compose-rich-body.css";

type BodyEditor = Parameters<
  NonNullable<SharedRichEditorProps["onEditorReady"]>
>[0];

export interface ComposeRichBodyValue {
  body: string;
  bodyHtml?: string;
}

interface ComposeRichBodyProps {
  value: ComposeRichBodyValue;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: ComposeRichBodyValue) => void;
  onReady?: (editor: BodyEditor) => void;
}

export function plainBodyHtml(body: string): string {
  return body
    .split(/\r\n|\r|\n/)
    .map(
      (line) =>
        `<p>${line.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p>`,
    )
    .join("");
}

const features = {
  tables: true,
  tasks: false,
  link: true,
  codeBlock: false,
  placeholder: true,
  markdown: false,
  image: true,
};
const starterKit = {
  heading: false,
  code: false,
  codeBlock: false,
  horizontalRule: false,
  // A message ends where the writer stops; a forced empty paragraph after a
  // closing list would go out as a trailing blank line.
  trailingNode: false,
} as const;

const deletionHistory = Extension.create({
  name: "deletionHistory",
  dispatchTransaction({ transaction, next }) {
    if (transaction.doc.content.size < transaction.before.content.size) {
      closeHistory(transaction);
    }
    next(transaction);
  },
});

const markButtons = [
  { label: "mail.compose.formatBold", mark: "bold", Icon: IconBold },
  { label: "mail.compose.formatItalic", mark: "italic", Icon: IconItalic },
  {
    label: "mail.compose.formatUnderline",
    mark: "underline",
    Icon: IconUnderline,
  },
  {
    label: "mail.compose.formatStrikethrough",
    mark: "strike",
    Icon: IconStrikethrough,
  },
] as const;
const listButtons = [
  {
    label: "mail.compose.numberedList",
    node: "orderedList",
    Icon: IconListNumbers,
  },
  { label: "mail.compose.bulletedList", node: "bulletList", Icon: IconList },
  { label: "mail.compose.blockQuote", node: "blockquote", Icon: IconQuote },
] as const;

/** HTML and plain text are emitted from the same editor transaction. */
export function ComposeRichBody({
  value,
  label,
  placeholder = "",
  disabled = false,
  onChange,
  onReady,
}: ComposeRichBodyProps) {
  const t = useT();
  const [editor, setEditor] = useState<BodyEditor | null>(null);
  const [selectionVisible, setSelectionVisible] = useState(false);
  const [anchor, setAnchor] = useState({
    top: 0,
    left: 0,
    width: 0,
    height: 0,
  });
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [, setRevision] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [colorIndex, setColorIndex] = useState<number | null>(null);
  // Index of the swatch on screen and the one the selection had on open.
  const colorPicker = useRef<{ index: number; start: number } | null>(null);
  const { convertHyphenToBullet } = useMailSettings();
  const hyphenListRef = useRef(convertHyphenToBullet);
  hyphenListRef.current = convertHyphenToBullet;
  const extraExtensions = useMemo(
    () => [
      deletionHistory,
      createTextColorMark(),
      createHyphenListGuard(() => hyphenListRef.current),
    ],
    [],
  );
  const serialized = useRef<
    { doc: BodyEditor["state"]["doc"]; html: string } | undefined
  >(undefined);
  const readHtml = useCallback((current: BodyEditor) => {
    const { doc } = current.state;
    if (serialized.current?.doc !== doc)
      serialized.current = { doc, html: current.getHTML() };
    return serialized.current.html;
  }, []);
  const htmlValue = value.bodyHtml ?? plainBodyHtml(value.body);
  const initialHtmlRef = useRef(htmlValue);
  initialHtmlRef.current = htmlValue;
  const onReadyRef = useRef(onReady);
  const onChangeRef = useRef(onChange);
  onReadyRef.current = onReady;
  onChangeRef.current = onChange;

  const ready = useCallback((next: BodyEditor) => {
    setEditor(next);
    // The shared editor reports ready again when a hidden composer is shown,
    // before its view is re-mounted; until then `view` is a stub without
    // `dom`, and callers that style or focus the body would throw.
    const announce = () => {
      if (
        next.isEmpty &&
        initialHtmlRef.current &&
        initialHtmlRef.current !== "<p></p>"
      ) {
        next.commands.setContent(initialHtmlRef.current, {
          emitUpdate: false,
          parseOptions: { preserveWhitespace: "full" },
        });
        next.view.dom.scrollTop = 0;
      }
      onReadyRef.current?.(next);
    };
    if ("dom" in next.view) announce();
    else next.once("mount", announce);
  }, []);

  const updateAnchor = useCallback((selection: Selection) => {
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    setAnchor((current) =>
      current.top === rect.top &&
      current.left === rect.left &&
      current.width === rect.width &&
      current.height === rect.height
        ? current
        : {
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          },
    );
  }, []);

  useEffect(() => {
    if (!editor) return;
    let frameId: number | null = null;
    const update = () => {
      if (editor.isDestroyed || !("dom" in editor.view)) return;
      const selection = window.getSelection();
      const inside =
        selection?.anchorNode &&
        selection.focusNode &&
        editor.view.dom.contains(selection.anchorNode) &&
        editor.view.dom.contains(selection.focusNode);
      if (
        selection &&
        inside &&
        selection.rangeCount &&
        editor.view.hasFocus()
      ) {
        if (
          selection.isCollapsed &&
          !colorPicker.current &&
          !toolbarRef.current?.contains(document.activeElement)
        ) {
          setSelectionVisible(false);
          return;
        }
        updateAnchor(selection);
        setSelectionVisible(!selection.isCollapsed);
      } else if (!toolbarRef.current?.contains(document.activeElement)) {
        setSelectionVisible(false);
        return;
      }
      setRevision((revision) => revision + 1);
    };
    const scheduleUpdate = () => {
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        update();
      });
    };
    const blur = () =>
      window.setTimeout(() => {
        if (
          !toolbarRef.current?.contains(document.activeElement) &&
          !editor.isDestroyed &&
          !editor.view.hasFocus()
        ) {
          setLinkOpen(false);
          setColorIndex(null);
          colorPicker.current = null;
        }
        update();
      }, 0);
    editor.on("selectionUpdate", update);
    editor.on("transaction", update);
    editor.on("focus", update);
    editor.on("blur", blur);
    document.addEventListener("selectionchange", update);
    window.addEventListener("scroll", scheduleUpdate, true);
    window.addEventListener("resize", scheduleUpdate);
    update();
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      editor.off("selectionUpdate", update);
      editor.off("transaction", update);
      editor.off("focus", update);
      editor.off("blur", blur);
      document.removeEventListener("selectionchange", update);
      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [editor, updateAnchor]);

  useEffect(() => {
    if (linkOpen) inputRef.current?.focus();
  }, [linkOpen]);

  const openLink = useCallback(() => {
    if (!editor || disabled) return;
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    let href = "";
    editor.state.doc.nodesBetween(
      editor.state.selection.from,
      editor.state.selection.to,
      (node) => {
        href ||=
          node.marks.find((mark) => mark.type.name === "link")?.attrs.href ??
          "";
      },
    );
    setLinkValue(href);
    setLinkOpen(true);
  }, [editor, disabled]);

  const applyColor = useCallback(
    (index: number) => {
      if (!editor || editor.isDestroyed) return;
      const chain = editor.chain();
      if (index === NO_TEXT_COLOR) chain.unsetMark("textColor").run();
      else
        chain.setMark("textColor", { color: TEXT_COLORS[index]!.value }).run();
    },
    [editor],
  );

  const closeColor = useCallback(() => {
    colorPicker.current = null;
    setColorIndex(null);
    editor?.commands.focus();
  }, [editor]);

  const moveColor = useCallback(
    (to: number) => {
      const picker = colorPicker.current;
      if (!picker) return;
      picker.index = (to + TEXT_COLORS.length) % TEXT_COLORS.length;
      setColorIndex(picker.index);
      applyColor(picker.index);
    },
    [applyColor],
  );

  const openColor = useCallback(() => {
    if (!editor || disabled) return;
    const current = editor.getAttributes("textColor").color as
      | string
      | undefined;
    const found = TEXT_COLORS.findIndex((color) => color.value === current);
    const index = found < 0 ? NO_TEXT_COLOR : found;
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.view.dom.contains(selection.anchorNode))
      updateAnchor(selection);
    colorPicker.current = { index, start: index };
    setColorIndex(index);
  }, [editor, disabled, updateAnchor]);

  // Captured on the wrapper so the editor's own Enter/Tab/arrow keymap never
  // sees a key the picker owns.
  const colorKeydown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!editor || !editor.view.dom.contains(event.target as Node)) return;
      const picker = colorPicker.current;
      const mod = event.metaKey || event.ctrlKey;
      if (
        !disabled &&
        !event.altKey &&
        mod &&
        event.code === "KeyO" &&
        (!event.shiftKey || picker)
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (!picker) openColor();
        else moveColor(picker.index + (event.shiftKey ? -1 : 1));
        return;
      }
      if (picker && !event.altKey) {
        const step =
          event.key === "Tab"
            ? event.shiftKey
              ? -1
              : 1
            : event.key === "ArrowRight" && !mod
              ? 1
              : event.key === "ArrowLeft" && !mod
                ? -1
                : 0;
        const handled = step !== 0;
        if (handled) moveColor(picker.index + step);
        else if (mod && event.key === "ArrowLeft") moveColor(0);
        else if (mod && event.key === "ArrowRight")
          moveColor(TEXT_COLORS.length - 1);
        else if (event.key === "Enter" || event.key === " ") closeColor();
        else if (event.key === "Escape") {
          applyColor(picker.start);
          closeColor();
        } else if (!mod && event.key.length === 1) {
          // A typed character ends the pick; the color stays as chosen.
          colorPicker.current = null;
          setColorIndex(null);
          return;
        } else return;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    },
    [editor, disabled, openColor, moveColor, closeColor, applyColor],
  );

  useEffect(() => {
    if (!editor) return;
    const keydown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        !event.altKey &&
        !disabled
      ) {
        // Matched on the physical key: Shift changes `key` ("X", "(").
        if (event.code === "KeyX") {
          event.preventDefault();
          event.stopPropagation();
          editor.chain().focus().toggleStrike().run();
          return;
        }
        if (event.code === "Digit9") {
          event.preventDefault();
          event.stopPropagation();
          editor.chain().focus().toggleBlockquote().run();
          return;
        }
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        !disabled
      ) {
        if (event.code === "BracketRight") {
          event.preventDefault();
          event.stopPropagation();
          editor.chain().focus().sinkListItem("listItem").run();
          return;
        }
        if (event.code === "BracketLeft") {
          event.preventDefault();
          event.stopPropagation();
          editor.chain().focus().liftListItem("listItem").run();
          return;
        }
        if (
          (!editor.state.selection.empty || editor.isActive("link")) &&
          event.key.toLowerCase() === "k"
        ) {
          event.preventDefault();
          event.stopPropagation();
          openLink();
        }
      }
    };
    const beforeInput = (event: InputEvent) => {
      if (
        disabled ||
        event.defaultPrevented ||
        !event.cancelable ||
        event.isComposing ||
        editor.view.composing ||
        event.inputType !== "insertText" ||
        !event.data ||
        !/[\r\n]/.test(event.data)
      )
        return;
      const { schema, selection, storedMarks, tr } = editor.state;
      const marks = storedMarks ?? selection.$from.marks();
      const paragraphs = event.data
        .split(/\r\n|\r|\n/)
        .map((line) =>
          schema.node(
            "paragraph",
            null,
            line ? schema.text(line, marks) : undefined,
          ),
        );
      const content = schema.topNodeType.create(null, paragraphs);
      event.preventDefault();
      editor.view.dispatch(
        tr.replaceSelection(content.slice(1, content.content.size - 1)),
      );
    };
    let dom: HTMLElement | null = null;
    const attach = () => {
      editor.off("mount", attach);
      dom = editor.view.dom;
      dom.addEventListener("keydown", keydown);
      dom.addEventListener("beforeinput", beforeInput);
    };
    if ("dom" in editor.view) attach();
    else editor.on("mount", attach);
    return () => {
      editor.off("mount", attach);
      dom?.removeEventListener("keydown", keydown);
      dom?.removeEventListener("beforeinput", beforeInput);
    };
  }, [editor, openLink, disabled]);

  const saveLink = () => {
    if (!editor || disabled) return;
    const href = inputRef.current?.value.trim() ?? linkValue.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (href) {
      chain.setLink({ href: normalizeLinkHref(href), target: "_blank" }).run();
    } else {
      chain.unsetLink().run();
    }
    editor.commands.setTextSelection(editor.state.selection.to);
    setLinkOpen(false);
  };

  return (
    <div className="mail-compose-rich-body" onKeyDownCapture={colorKeydown}>
      <SharedRichEditor
        value={htmlValue}
        onChange={() => {
          if (!editor || editor.isDestroyed) return;
          onChangeRef.current({
            body: richBodyText(editor),
            bodyHtml: readHtml(editor),
          });
        }}
        ariaLabel={label}
        placeholder={placeholder}
        editable={!disabled}
        features={features}
        starterKit={starterKit}
        dragHandle={false}
        slashItems={[]}
        extraExtensions={extraExtensions}
        buildBubbleItems={() => []}
        getMarkdown={readHtml}
        setContent={(current, html, options) => {
          const applied = current.commands.setContent(html, {
            emitUpdate: options.emitUpdate ?? false,
            // Spaces typed into a draft are content: trailing or repeated
            // ones must survive a reload and reach the plain-text part.
            parseOptions: { preserveWhitespace: "full" },
          });
          current.view.dom.scrollTop = 0;
          return applied;
        }}
        onEditorReady={ready}
        unstyled
        editorClassName="mail-compose-editor"
      />
      {editor ? (
        <Popover
          open={selectionVisible || linkOpen || colorIndex !== null}
          onOpenChange={(open) => {
            if (!open) {
              setSelectionVisible(false);
              setLinkOpen(false);
              setColorIndex(null);
            }
          }}
        >
          <PopoverAnchor
            style={{ position: "fixed", pointerEvents: "none", ...anchor }}
          />
          <PopoverContent
            ref={toolbarRef}
            side="bottom"
            sideOffset={8}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            role="toolbar"
            aria-label={t("mail.compose.textFormatting")}
            className="mail-compose-format-toolbar"
          >
            {colorIndex !== null ? (
              TEXT_COLORS.map((color, index) => (
                <button
                  key={color.name}
                  type="button"
                  className="mail-compose-color-swatch"
                  style={{ backgroundColor: color.value }}
                  aria-label={color.name}
                  title={color.name}
                  aria-pressed={index === colorIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    applyColor(index);
                    closeColor();
                  }}
                />
              ))
            ) : linkOpen ? (
              <input
                ref={inputRef}
                className="mail-compose-link-input"
                aria-label={t("mail.compose.insertLink")}
                placeholder={t("mail.compose.linkPlaceholder")}
                value={linkValue}
                onChange={(event) => setLinkValue(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || event.keyCode === 229)
                    return;
                  if (event.key === "Enter" || event.key === "Tab") {
                    event.preventDefault();
                    event.stopPropagation();
                    saveLink();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    setLinkOpen(false);
                    editor.commands.focus();
                    editor.commands.setTextSelection(editor.state.selection.to);
                  }
                }}
              />
            ) : (
              <>
                {markButtons.map(({ label: format, mark, Icon }) => (
                  <button
                    key={mark}
                    type="button"
                    className="mail-compose-format-button"
                    aria-label={t(format)}
                    aria-pressed={editor.isActive(mark)}
                    disabled={disabled}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      const chain = editor.chain().focus();
                      if (mark === "bold") chain.toggleBold().run();
                      else if (mark === "italic") chain.toggleItalic().run();
                      else if (mark === "strike") chain.toggleStrike().run();
                      else chain.toggleUnderline().run();
                    }}
                  >
                    <Icon size={16} stroke={2} aria-hidden />
                  </button>
                ))}
                <button
                  type="button"
                  className="mail-compose-format-button"
                  aria-label={t("mail.compose.insertLink")}
                  aria-pressed={editor.isActive("link")}
                  disabled={disabled}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={openLink}
                >
                  <IconLink size={16} stroke={2} aria-hidden />
                </button>
                {listButtons.map(({ label: list, node, Icon }) => (
                  <button
                    key={node}
                    type="button"
                    className="mail-compose-format-button"
                    aria-label={t(list)}
                    aria-pressed={editor.isActive(node)}
                    disabled={disabled}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      const chain = editor.chain().focus();
                      if (node === "orderedList")
                        chain.toggleOrderedList().run();
                      else if (node === "blockquote")
                        chain.toggleBlockquote().run();
                      else chain.toggleBulletList().run();
                    }}
                  >
                    <Icon size={16} stroke={2} aria-hidden />
                  </button>
                ))}
              </>
            )}
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
