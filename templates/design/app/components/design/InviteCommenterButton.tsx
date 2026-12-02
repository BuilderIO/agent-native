import { useActionMutation } from "@agent-native/core/client/hooks";
import { IconUserPlus } from "@tabler/icons-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";

export function InviteCommenterButton({ designId }: { designId: string }) {
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);
  const invite = useActionMutation("invite-design-commenter");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    invite.mutate(
      { designId, email: email.trim() },
      {
        onSuccess: () => {
          toast.success("Invited as commenter"); // i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore
          setEmail("");
          setOpen(false);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="xs"
          className="design-focus-ring shrink-0 gap-[var(--design-baseline-half)]"
        >
          <IconUserPlus className="size-3.5" />
          {
            "Invite commenter" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
          }
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="z-[100010] w-72">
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
          <Button type="submit" size="sm" disabled={invite.isPending}>
            {invite.isPending ? (
              <Spinner />
            ) : (
              "Invite" /* i18n-copy-ignore: flag-gated full-app copy stays English; i18n-ignore */
            )}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
