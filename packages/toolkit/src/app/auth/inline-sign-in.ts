import { agentNativePath } from "@agent-native/core/client/api-path";
import * as React from "react";

export interface InlineSignInOptions {
  /**
   * The full sign-in page, which carries the visitor back after auth. Used when
   * the deployment has no email provider for magic links, so the form never
   * dead-ends.
   */
  fallbackHref: string;
  /** Shown when sending the sign-in link fails. */
  emailError: string;
  /** Shown when Google sign-in cannot start. */
  googleError: string;
}

export interface InlineSignIn {
  pending: boolean;
  error: string | null;
  /** The email a sign-in link was sent to, once it has been. */
  sentTo: string | null;
  continueWithEmail: (email: string) => Promise<void>;
  continueWithGoogle: () => Promise<void>;
  /** Back from the "link sent" state to the form. */
  reset: () => void;
}

function returnPath(): string {
  const { pathname, search } = window.location;
  return pathname + search;
}

/**
 * Signs a visitor in without leaving the page they opened, through the same
 * routes the sign-in page calls: a magic link by email, or Google. Both come
 * back to the current page. The visitor's email is the only value it handles;
 * no password or token passes through it.
 */
export function useInlineSignIn({
  fallbackHref,
  emailError,
  googleError,
}: InlineSignInOptions): InlineSignIn {
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sentTo, setSentTo] = React.useState<string | null>(null);

  const continueWithEmail = React.useCallback(
    async (email: string) => {
      setPending(true);
      setError(null);
      try {
        const response = await fetch(
          agentNativePath("/_agent-native/auth/magic-link"),
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, callbackURL: returnPath() }),
          },
        );
        if (response.status === 503 || response.status === 404) {
          window.location.assign(fallbackHref);
          return;
        }
        if (!response.ok) {
          setError(emailError);
          return;
        }
        setSentTo(email);
      } catch {
        setError(emailError);
      } finally {
        setPending(false);
      }
    },
    [emailError, fallbackHref],
  );

  const continueWithGoogle = React.useCallback(async () => {
    setPending(true);
    setError(null);
    try {
      const params = new URLSearchParams({ return: returnPath() });
      const response = await fetch(
        `${agentNativePath("/_agent-native/google/auth-url")}?${params}`,
        { credentials: "include", headers: { Accept: "application/json" } },
      );
      const data: unknown = response.ok ? await response.json() : null;
      const url =
        data && typeof data === "object" && "url" in data
          ? (data as { url: unknown }).url
          : null;
      if (typeof url !== "string" || !url) {
        setError(googleError);
        return;
      }
      window.location.assign(url);
    } catch {
      setError(googleError);
    } finally {
      setPending(false);
    }
  }, [googleError]);

  const reset = React.useCallback(() => {
    setSentTo(null);
    setError(null);
  }, []);

  return {
    pending,
    error,
    sentTo,
    continueWithEmail,
    continueWithGoogle,
    reset,
  };
}
