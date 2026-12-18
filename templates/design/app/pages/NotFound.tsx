import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { buildSignInReturnHref } from "@agent-native/core/client/sign-in-return";
import { ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { Inline, Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { ArrowLeftIcon, EnterIcon } from "@radix-ui/react-icons";
import { Link } from "react-router";

export default function NotFound() {
  const t = useT();
  const { session, isLoading } = useSession();
  const showSignIn = !isLoading && !session?.email;

  return (
    <Stack
      align="center"
      justify="center"
      gap={4}
      className="min-h-full w-full px-4 py-12"
    >
      <Text as="p" textStyle="title" color="gray">
        {t("pages.notFoundDescription")}
      </Text>
      <Inline gap={2} wrap justify="center">
        {showSignIn && (
          <ButtonLink href={buildSignInReturnHref()}>
            <EnterIcon />
            {t("pages.notFoundSignIn")}
          </ButtonLink>
        )}
        <ButtonLink variant="outline" color="gray" render={<Link to="/home" />}>
          <ArrowLeftIcon className="rtl:-scale-x-100" />
          {t("pages.notFoundBackToDesigns")}
        </ButtonLink>
      </Inline>
    </Stack>
  );
}
