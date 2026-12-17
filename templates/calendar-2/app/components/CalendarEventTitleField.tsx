import { EVENT_TITLE_MAX_LENGTH } from "@shared/event-title";
import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ChangeEvent, KeyboardEvent } from "react";

type CalendarEventTitleFieldProps = {
  ariaLabel: string;
  className?: string;
  editable: boolean;
  placeholder?: string;
  title: string;
  onUpdateTitle?: (title: string) => Promise<boolean>;
};

export type CalendarEventTitleFieldHandle = {
  commit: () => Promise<string | null>;
  focus: () => void;
};

export const CalendarEventTitleField = forwardRef<
  CalendarEventTitleFieldHandle,
  CalendarEventTitleFieldProps
>(function CalendarEventTitleField(
  {
    ariaLabel,
    className,
    editable,
    placeholder = "Title",
    title,
    onUpdateTitle,
  },
  forwardedRef,
) {
  const [draft, setDraft] = useState(title);
  const draftRef = useRef(title);
  const inputRef = useRef<HTMLInputElement>(null);
  const editVersionRef = useRef(0);
  const draftDirtyRef = useRef(false);
  const pendingSavesRef = useRef(new Map<number, Promise<string | null>>());
  const committedVersionRef = useRef<number | null>(null);
  // A version whose save failed stays failed until the draft changes, so a
  // caller that commits again (e.g. an emoji change) is told the truth instead
  // of re-deriving the edited title as if nothing had gone wrong.
  const failedVersionRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const authoritativeTitleRef = useRef(title);
  const editableRef = useRef(editable);
  const onUpdateTitleRef = useRef(onUpdateTitle);

  authoritativeTitleRef.current = title;
  editableRef.current = editable;
  onUpdateTitleRef.current = onUpdateTitle;

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      editVersionRef.current += 1;
    };
  }, []);

  useLayoutEffect(() => {
    if (!editable) {
      editVersionRef.current += 1;
      draftDirtyRef.current = false;
      committedVersionRef.current = null;
      draftRef.current = title;
      setDraft(title);
    } else if (!draftDirtyRef.current) {
      draftRef.current = title;
      setDraft(title);
    }
  }, [editable, title]);

  const restoreTitle = () => {
    draftDirtyRef.current = false;
    draftRef.current = authoritativeTitleRef.current;
    setDraft(authoritativeTitleRef.current);
    return authoritativeTitleRef.current;
  };

  const commitVersion = (editVersion: number): Promise<string | null> => {
    const pendingSave = pendingSavesRef.current.get(editVersion);
    if (pendingSave) return pendingSave;
    if (committedVersionRef.current === editVersion) {
      return Promise.resolve(draftRef.current);
    }
    if (failedVersionRef.current === editVersion) {
      return Promise.resolve(null);
    }

    const nextTitle = draftRef.current.trim();
    const updateTitle = onUpdateTitleRef.current;
    if (
      !editableRef.current ||
      !updateTitle ||
      nextTitle === authoritativeTitleRef.current
    ) {
      return Promise.resolve(restoreTitle());
    }

    const save = (async () => {
      let saved = false;
      try {
        saved = await updateTitle(nextTitle);
      } catch {
        saved = false;
      }

      if (
        mountedRef.current &&
        editVersionRef.current === editVersion &&
        editableRef.current
      ) {
        draftDirtyRef.current = false;
        if (saved) {
          committedVersionRef.current = editVersion;
          failedVersionRef.current = null;
        } else {
          failedVersionRef.current = editVersion;
        }
        const reconciledTitle = saved
          ? nextTitle
          : authoritativeTitleRef.current;
        draftRef.current = reconciledTitle;
        setDraft(reconciledTitle);
      }

      return saved ? nextTitle : null;
    })();
    let trackedSave: Promise<string | null>;
    trackedSave = save.finally(() => {
      if (pendingSavesRef.current.get(editVersion) === trackedSave) {
        pendingSavesRef.current.delete(editVersion);
      }
    });
    pendingSavesRef.current.set(editVersion, trackedSave);
    return trackedSave;
  };

  const commitTitle = async (): Promise<string | null> => {
    if (!editableRef.current) {
      const pendingSaves = [...pendingSavesRef.current.entries()].sort(
        ([left], [right]) => right - left,
      );
      if (pendingSaves[0]) return pendingSaves[0][1];
      return restoreTitle();
    }

    const editVersion = editVersionRef.current;
    const savedTitle = await commitVersion(editVersion);
    if (savedTitle === null || !mountedRef.current) return savedTitle;
    if (editVersionRef.current !== editVersion && draftDirtyRef.current) {
      return commitTitle();
    }
    return savedTitle;
  };

  useImperativeHandle(
    forwardedRef,
    () => ({
      commit: commitTitle,
      focus: () => inputRef.current?.focus(),
    }),
    [commitTitle],
  );

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (!editableRef.current) return;
    editVersionRef.current += 1;
    committedVersionRef.current = null;
    draftDirtyRef.current = true;
    draftRef.current = event.currentTarget.value;
    setDraft(event.currentTarget.value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      draftDirtyRef.current = false;
      draftRef.current = authoritativeTitleRef.current;
      setDraft(authoritativeTitleRef.current);
      event.currentTarget.blur();
      return;
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.blur();
  };

  return (
    <input
      ref={inputRef}
      aria-label={ariaLabel}
      className={className}
      placeholder={placeholder}
      type="text"
      maxLength={EVENT_TITLE_MAX_LENGTH}
      value={editable ? draft : title}
      readOnly={!editable}
      onChange={handleChange}
      onBlur={() => void commitTitle()}
      onKeyDown={handleKeyDown}
      style={{
        appearance: "none",
        background: "transparent",
        border: 0,
        fontFamily: "inherit",
        width: "100%",
      }}
    />
  );
});
