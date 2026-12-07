import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogPopup,
  DialogSplit,
  DialogSplitContent,
  DialogSplitHeading,
  DialogSplitNav,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Kbd,
  KbdList,
  KbdListItem,
  KbdListKeys,
  KbdListOr,
} from "@agent-native/toolkit/ui/base-ui/kbd";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { IconSearch } from "@tabler/icons-react";
import {
  Fragment,
  type RefObject,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  buildShortcutSections,
  type ShortcutRow,
  type ShortcutSectionCategory,
} from "@/components/design/keyboard-shortcut-sections";
import { formatShortcutKeycaps } from "@/components/design/keyboard-shortcuts";
import {
  isApplePlatform,
  isShowKeyboardShortcutsHotkey,
} from "@/hooks/useDesignHotkeys";

const DIALOG_ATTRIBUTE = "data-keyboard-shortcuts-dialog";

/** True when a keyboard event originates inside the open shortcuts dialog. */
export function isKeyboardShortcutsDialogTarget(target: EventTarget | null) {
  return (
    typeof Element !== "undefined" &&
    target instanceof Element &&
    target.closest(`[${DIALOG_ATTRIBUTE}]`) !== null
  );
}

/**
 * Editor hotkeys must not fire from inside the modal (a focused category
 * button would otherwise still switch tools on `r`). Only the chord that
 * toggles the dialog itself passes through.
 */
export function isEditorHotkeyBlockedByShortcutsDialog(event: KeyboardEvent) {
  return (
    isKeyboardShortcutsDialogTarget(event.target) &&
    !isShowKeyboardShortcutsHotkey(event)
  );
}

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

const ACCESSIBLE_KEY_NAME_BY_TOKEN: Record<string, string> = {
  alt: "alt",
  arrowdown: "arrowDown",
  arrowleft: "arrowLeft",
  arrowright: "arrowRight",
  arrowup: "arrowUp",
  backspace: "backspace",
  ctrl: "control",
  delete: "delete",
  enter: "enter",
  shift: "shift",
  tab: "tab",
  "?": "questionMark",
  "\\": "backslash",
  "=": "equals",
  "-": "minus",
  "[": "leftBracket",
  "]": "rightBracket",
};

// Programmatic scrolls from a category click fire scroll events too; the
// scroll-spy ignores them so the clicked category stays highlighted even when
// the list cannot scroll far enough to put it at the top.
const SCROLL_SPY_LOCK_MS = 400;

function KeycapGroup({
  binding,
  applePlatform,
}: {
  binding: string;
  applePlatform: boolean;
}) {
  return (
    <span data-keycap-group={binding} aria-hidden="true">
      {formatShortcutKeycaps(binding, applePlatform).map((keycap, index) => (
        <Kbd key={`${keycap}-${index}`} variant="soft" aria-hidden="true">
          {keycap}
        </Kbd>
      ))}
    </span>
  );
}

function ShortcutBindings({ bindings }: { bindings: readonly string[] }) {
  const t = useT();
  const applePlatform = isApplePlatform();
  const orLabel = t("designEditor.keyboardShortcuts.keys.or");
  const accessibleBindings = bindings.map((binding) =>
    binding
      .split("+")
      .map((rawToken) => {
        const token = rawToken.toLowerCase();
        if (token === "$mod") {
          return t(
            `designEditor.keyboardShortcuts.keys.${applePlatform ? "command" : "control"}`,
          );
        }
        if (token === "alt" && applePlatform) {
          return t("designEditor.keyboardShortcuts.keys.option");
        }
        const keyName = ACCESSIBLE_KEY_NAME_BY_TOKEN[token];
        if (keyName) {
          return t(`designEditor.keyboardShortcuts.keys.${keyName}`);
        }
        return rawToken.length === 1 ? rawToken.toLocaleUpperCase() : rawToken;
      })
      .join(" "),
  );

  return (
    <KbdListKeys
      data-shortcut-bindings
      role="group"
      aria-label={accessibleBindings.join(` ${orLabel} `)}
    >
      {bindings.map((binding, index) => (
        <Fragment key={binding}>
          {index > 0 ? (
            <KbdListOr aria-hidden="true">{orLabel}</KbdListOr>
          ) : null}
          <KeycapGroup binding={binding} applePlatform={applePlatform} />
        </Fragment>
      ))}
    </KbdListKeys>
  );
}

function ShortcutRowView({ row }: { row: ShortcutRow }) {
  const t = useT();
  return (
    <KbdListItem
      data-shortcut-id={row.id}
      label={
        <>
          {row.label}
          {row.badge ? (
            <Badge color="gray" className="ms-2">
              {t("designEditor.keyboardShortcuts.screenContext")}
            </Badge>
          ) : null}
        </>
      }
    >
      <ShortcutBindings bindings={row.bindings} />
    </KbdListItem>
  );
}

function KeyboardShortcutsBody({
  searchRef,
}: {
  searchRef: RefObject<HTMLInputElement | null>;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] =
    useState<ShortcutSectionCategory>("essential");
  const listRef = useRef<HTMLDivElement | null>(null);
  const spyLockedUntilRef = useRef(0);
  const applePlatform = isApplePlatform();

  const sections = useMemo(
    () =>
      buildShortcutSections({
        query,
        applePlatform,
        categoryLabel: (category) =>
          t(`designEditor.keyboardShortcuts.categories.${category}`),
        rowLabel: (labelKey) => t(labelKey),
      }),
    [applePlatform, query, t],
  );

  const sectionTop = (category: string) => {
    const list = listRef.current;
    const section = list?.querySelector<HTMLElement>(
      `[data-shortcut-section="${category}"]`,
    );
    if (!list || !section) return null;
    return (
      section.getBoundingClientRect().top -
      list.getBoundingClientRect().top +
      list.scrollTop
    );
  };

  const handleCategoryClick = (category: ShortcutSectionCategory) => {
    const list = listRef.current;
    const top = sectionTop(category);
    setActiveCategory(category);
    if (!list || top === null) return;
    spyLockedUntilRef.current = Date.now() + SCROLL_SPY_LOCK_MS;
    list.scrollTo({ top });
  };

  const handleScroll = useCallback(() => {
    if (Date.now() < spyLockedUntilRef.current) return;
    const list = listRef.current;
    if (!list) return;
    let current: ShortcutSectionCategory | null = null;
    for (const section of sections) {
      const top = sectionTop(section.category);
      if (top !== null && top <= list.scrollTop + 8) current = section.category;
    }
    if (current) setActiveCategory(current);
  }, [sections]);

  const highlighted = sections.some(
    (section) => section.category === activeCategory,
  )
    ? activeCategory
    : sections[0]?.category;

  return (
    <DialogSplit>
      <DialogSplitNav>
        <Input
          ref={searchRef}
          data-shortcuts-search
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("designEditor.keyboardShortcuts.search")}
          aria-label={t("designEditor.keyboardShortcuts.searchLabel")}
          autoComplete="off"
          spellCheck={false}
        >
          <InputSlot>
            <IconSearch aria-hidden="true" />
          </InputSlot>
        </Input>
        <NavigationMenu
          data-shortcuts-categories
          aria-label={t("designEditor.keyboardShortcuts.categoriesLabel")}
        >
          <NavigationMenuList>
            {sections.map((section) => (
              <NavigationMenuItem key={section.category}>
                <NavigationMenuLink
                  render={<button type="button" />}
                  data-shortcuts-category={section.category}
                  active={highlighted === section.category}
                  aria-current={
                    highlighted === section.category ? "true" : undefined
                  }
                  onClick={() => handleCategoryClick(section.category)}
                >
                  {section.label}
                </NavigationMenuLink>
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>
      </DialogSplitNav>

      <DialogSplitContent
        ref={listRef}
        data-shortcuts-list
        onScroll={handleScroll}
      >
        {sections.length === 0 ? (
          <Text
            as="p"
            data-shortcuts-empty
            role="status"
            color="gray"
            align="center"
            className="py-8"
          >
            {t("designEditor.keyboardShortcuts.empty", { query: query.trim() })}
          </Text>
        ) : (
          sections.map((section) => (
            <section
              key={section.category}
              data-shortcut-section={section.category}
              aria-labelledby={`shortcuts-heading-${section.category}`}
            >
              <DialogSplitHeading id={`shortcuts-heading-${section.category}`}>
                {section.label}
              </DialogSplitHeading>
              <KbdList>
                {section.rows.map((row) => (
                  <ShortcutRowView key={row.id} row={row} />
                ))}
              </KbdList>
            </section>
          ))
        )}
      </DialogSplitContent>
    </DialogSplit>
  );
}

export function KeyboardShortcutsDialog({
  open,
  onClose,
}: KeyboardShortcutsDialogProps) {
  const t = useT();
  const searchRef = useRef<HTMLInputElement | null>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPopup
        {...{ [DIALOG_ATTRIBUTE]: "" }}
        closeLabel={t("designEditor.keyboardShortcuts.close")}
        aria-describedby={undefined}
        initialFocus={searchRef}
        finalFocus={false}
      >
        <DialogHeader>
          <DialogTitle>{t("designEditor.keyboardShortcuts.title")}</DialogTitle>
        </DialogHeader>
        <KeyboardShortcutsBody searchRef={searchRef} />
      </DialogPopup>
    </Dialog>
  );
}
