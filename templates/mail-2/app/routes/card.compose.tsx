import { MailComposeCard } from "../components/mail/MailComposeCard";
import { MailToolkitProvider } from "../components/ui/mail-toolkit-provider";
import { MailHousePart } from "../house/mail-house";

export default function MailComposeCardRoute() {
  return (
    <MailToolkitProvider>
      <MailHousePart name="MailDialogs">
        <MailComposeCard />
      </MailHousePart>
    </MailToolkitProvider>
  );
}
