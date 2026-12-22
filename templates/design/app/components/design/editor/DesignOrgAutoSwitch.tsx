import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg, useSwitchOrg } from "@agent-native/core/client/org";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { useEffect, useRef } from "react";

const designIdsSwitchedThisPageLoad = new Set<string>();

export function DesignOrgAutoSwitch({ designId }: { designId: string }) {
  const t = useT();
  const { data: org } = useOrg();
  const switchOrg = useSwitchOrg();
  const attemptedDesignId = useRef<string | null>(null);
  const { data } = useActionQuery<{ orgId: string } | null>(
    "get-design-org-switch",
    { designId },
    { staleTime: 5 * 60_000, retry: false },
  );
  const target = org?.orgs.find((summary) => summary.orgId === data?.orgId);
  const switchTo = target && org?.orgId !== target.orgId ? target : null;

  useEffect(() => {
    if (
      !switchTo ||
      attemptedDesignId.current === designId ||
      designIdsSwitchedThisPageLoad.has(designId)
    ) {
      return;
    }
    attemptedDesignId.current = designId;
    designIdsSwitchedThisPageLoad.add(designId);
    switchOrg.mutateAsync(switchTo.orgId).then(
      () =>
        toast.add({
          type: "success",
          title: t("designEditor.orgAutoSwitch.switched", {
            org: switchTo.orgName,
          }),
        }),
      () => {
        designIdsSwitchedThisPageLoad.delete(designId);
        toast.add({
          type: "error",
          title: t("designEditor.orgAutoSwitch.failed"),
        });
      },
    );
  }, [switchTo, designId, switchOrg, t]);

  return null;
}
