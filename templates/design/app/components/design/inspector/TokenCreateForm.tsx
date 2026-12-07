import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { InspectorSelectPopup } from "@agent-native/toolkit/ui/base-ui/inspector";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import type { DesignTokenType } from "@shared/design-token-types";
import { useEffect, useId, useRef, useState } from "react";

import { validateTokenName } from "../TokensTree";
import {
  normalizeCreatedTokenName,
  tokenLibraryName,
  type TokenLibrary,
} from "./token-field-options";

/** The token writes a created token needs, kept past the form's unmount for Undo. */
export interface TokenWrites {
  apply: (args: {
    designId: string;
    edits: {
      cssVar: string;
      value: string;
      type: DesignTokenType;
      source?: string;
    }[];
  }) => Promise<unknown>;
  remove: (args: {
    designId: string;
    cssVar: string;
    force: boolean;
  }) => Promise<unknown>;
}

/**
 * The create form the token list opens in place of its rows: a name, the
 * typed value, and the library the token is filed under.
 */
export function TokenCreateForm({
  type,
  initialName,
  value,
  libraries,
  defaultLibrary,
  taken,
  onCancel,
  onCreate,
}: {
  type: DesignTokenType;
  initialName: string;
  value: string;
  libraries: readonly TokenLibrary[];
  defaultLibrary: TokenLibrary | undefined;
  taken: ReadonlySet<string>;
  onCancel: () => void;
  onCreate: (
    name: string,
    library: TokenLibrary,
    writes: TokenWrites,
  ) => Promise<void>;
}) {
  const t = useT();
  const applyMutation = useActionMutation("apply-design-token-edit");
  const deleteMutation = useActionMutation("delete-design-token");
  const nameRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [name, setName] = useState(initialName);
  const [libraryKey, setLibraryKey] = useState(
    (defaultLibrary ?? libraries[0])?.key ?? "",
  );
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const normalized = normalizeCreatedTokenName(name);
  const problem = validateTokenName(normalized, "", taken);
  const library = libraries.find((entry) => entry.key === libraryKey);

  useEffect(() => {
    const input = nameRef.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(type.length + 1, input.value.length);
  }, [type]);

  const submit = async () => {
    setSubmitted(true);
    if (problem || !library || pending) return;
    setPending(true);
    setFailure(null);
    try {
      await onCreate(normalized, library, {
        apply: applyMutation.mutateAsync,
        remove: deleteMutation.mutateAsync,
      });
    } catch (error) {
      setFailure(
        t("designEditor.tokens.addFailed", {
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      setPending(false);
    }
  };

  const message = failure
    ? failure
    : submitted && problem
      ? t(`designEditor.tokens.nameError.${problem}`)
      : null;

  return (
    <div
      className="grid gap-1"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <Text textStyle="label" color="gray">
        {t("designEditor.tokens.field.createHeading", { type })}
      </Text>
      <div className="flex items-center gap-2">
        <Input
          ref={nameRef}
          size="sm"
          className="min-w-0 flex-1"
          aria-label={t("designEditor.tokens.name")}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? errorId : undefined}
          value={name}
          onValueChange={(next) => {
            setName(next);
            setFailure(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <Text textStyle="label" color="gray">
          {value}
        </Text>
      </div>
      {message ? (
        <Text id={errorId} role="alert" textStyle="label" color="danger">
          {message}
        </Text>
      ) : null}
      <div className="flex items-center gap-1">
        <Select
          value={libraryKey}
          items={libraries.map((entry) => ({
            value: entry.key,
            label: tokenLibraryName(t, entry),
          }))}
          onValueChange={(next) => {
            if (typeof next === "string") setLibraryKey(next);
          }}
        >
          <SelectTrigger
            variant="ghost"
            className="min-w-0 flex-1"
            aria-label={t("designEditor.tokens.field.library")}
          >
            <SelectValue />
          </SelectTrigger>
          <InspectorSelectPopup
            data-design-chrome-region="right-panel"
            data-property-token-popup=""
          >
            {libraries.map((entry) => (
              <SelectItem key={entry.key} value={entry.key}>
                {tokenLibraryName(t, entry)}
              </SelectItem>
            ))}
          </InspectorSelectPopup>
        </Select>
        <Button size="sm" variant="ghost" color="gray" onClick={onCancel}>
          {t("designEditor.tokens.field.cancel")}
        </Button>
        <Button
          size="sm"
          variant="solid"
          loading={pending}
          onClick={() => void submit()}
        >
          {t("designEditor.tokens.field.create")}
        </Button>
      </div>
    </div>
  );
}
