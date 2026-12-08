import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { Skeleton } from "@/components/ui/skeleton";
import enMessages from "@/i18n/en-US";

export function meta() {
  return [{ title: enMessages.recordingRoute.pageTitle }];
}

export function legacyApprovalRedirectPath(search: URLSearchParams): string {
  const recordingId = search.get("recordingId")?.trim();
  return recordingId ? `/r/${encodeURIComponent(recordingId)}` : "/library";
}

export default function LegacyAccessApprovalRoute() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const to = legacyApprovalRedirectPath(searchParams);

  useEffect(() => {
    void navigate(to, { replace: true });
  }, [navigate, to]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <Skeleton className="h-40 w-full max-w-md rounded-xl" />
    </div>
  );
}
