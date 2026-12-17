import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import type { LoaderFunctionArgs } from "react-router";

import { publicBookingEndpoint } from "@/lib/public-booking-endpoint";

import {
  PublicBookingManagementPage,
  type PublicBookingManagementResult,
} from "../components/PublicBookingManagementPage";
import { shouldRefreshBookingManagementAvailability } from "../components/scheduling/public-booking-management-error-copy";

export function meta() {
  return [{ name: "referrer", content: "no-referrer" }];
}

export function loader(_args: LoaderFunctionArgs) {
  return null;
}

export function clientLoader() {
  return null;
}

export default function BookingManagementRoute() {
  const { token } = useParams();
  const endpointRef = useRef<string>("");
  if (!endpointRef.current && typeof window !== "undefined") {
    endpointRef.current = publicBookingEndpoint(window.location.pathname);
  }
  const [page, setPage] =
    useState<Parameters<typeof PublicBookingManagementPage>[0]["page"]>(null);
  const [loading, setPendingLoad] = useState(true);
  const [result, setResult] = useState<
    PublicBookingManagementResult | undefined
  >(undefined);
  const [pending, setPending] = useState(false);

  const post = async (body: Record<string, unknown>) => {
    const response = await fetch(endpointRef.current, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`public booking ${response.status}`);
    return (await response.json()) as
      | {
          kind: "loaded";
          page: NonNullable<
            Parameters<typeof PublicBookingManagementPage>[0]["page"]
          >;
        }
      | { kind: "cancelled" }
      | {
          kind: "rescheduled";
          startAt: string;
          timeZone: string;
          managementPath: string;
        }
      | {
          kind: "error";
          code: "slot_unavailable" | "unavailable" | "server" | "invalid";
        };
  };

  const latestLoad = useRef(0);

  const loadPage = async (managementToken: string, refresh = false) => {
    const load = ++latestLoad.current;
    setPendingLoad(true);
    try {
      const data = await post({ intent: "load", token: managementToken });
      if (load !== latestLoad.current) return;
      setPage(data.kind === "loaded" ? data.page : null);
    } catch {
      if (load !== latestLoad.current) return;
      if (!refresh) setPage(null);
    } finally {
      if (load === latestLoad.current) setPendingLoad(false);
    }
  };

  useEffect(() => {
    // A new token is a different booking, so it starts from a clean page.
    setPage(null);
    setResult(undefined);
    if (token) void loadPage(token);
    return () => {
      latestLoad.current++;
    };
  }, [token]);

  const submit = async (body: Record<string, unknown>) => {
    setPending(true);
    try {
      const data = await post(body);
      setResult(
        data.kind === "loaded"
          ? undefined
          : (data as PublicBookingManagementResult),
      );
      if (
        data.kind === "error" &&
        shouldRefreshBookingManagementAvailability(data.code) &&
        token
      ) {
        await loadPage(token, true);
      }
    } catch {
      setResult({ kind: "error", code: "server" });
    } finally {
      setPending(false);
    }
  };

  return (
    <PublicBookingManagementPage
      page={page}
      loading={loading || (!page && pending)}
      pending={pending}
      {...(result !== undefined ? { result } : {})}
      onCancel={(reason) =>
        void submit({ intent: "cancel", token, reason: reason ?? "" })
      }
      onReschedule={({ startAt: selectedStartAt, reason }) =>
        void submit({
          intent: "reschedule",
          token,
          startAt: selectedStartAt,
          reason: reason ?? "",
        })
      }
    />
  );
}
