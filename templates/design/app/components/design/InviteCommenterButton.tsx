import { useActionMutation } from "@agent-native/core/client/hooks";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { IconUserPlus } from "@tabler/icons-react";
import { useState, type FormEvent } from "react";

export function InviteCommenterButton({ designId }: { designId: string }) {
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);
  const invite = useActionMutation("invite-design-commenter");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    invite.mutate(
      { designId, email: email.trim() },
      {
        onSuccess: () => {
          toast.add({ type: "success", title: "Invited as commenter" }); // i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore
          setEmail("");
          setOpen(false);
        },
        onError: (error) => toast.add({ type: "error", title: error.message }),
      },
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="design-focus-ring shrink-0"
          />
        }
      >
        <IconUserPlus aria-hidden="true" />
        {
          "Invite commenter" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
        }
      </PopoverTrigger>
      <PopoverPopup align="end" className="z-[100010] w-72">
        <form onSubmit={submit} className="flex gap-2">
          <Input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={
              "Email" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
            }
          />
          <Button type="submit" size="sm" loading={invite.isPending}>
            {
              "Invite" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
            }
          </Button>
        </form>
      </PopoverPopup>
    </Popover>
  );
}
