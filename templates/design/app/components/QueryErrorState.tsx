import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { ExclamationTriangleIcon } from "@radix-ui/react-icons";

export function QueryErrorState({
  onRetry,
  retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  const t = useT();

  return (
    <Callout color="warning" role="alert">
      <CalloutIcon>
        <ExclamationTriangleIcon />
      </CalloutIcon>
      <CalloutText>{t("common.genericError")}</CalloutText>
      <CalloutActions>
        <Button
          size="sm"
          variant="outline"
          onClick={onRetry}
          disabled={retrying}
          color="gray"
        >
          {t("chat.figmaLink.retry")}
        </Button>
      </CalloutActions>
    </Callout>
  );
}
