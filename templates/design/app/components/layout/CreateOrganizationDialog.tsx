import { useT } from "@agent-native/core/client/i18n";
import { useCreateOrg } from "@agent-native/core/client/org";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@agent-native/toolkit/ui/base-ui/field";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { PlusIcon } from "@radix-ui/react-icons";
import { useState, type FormEvent } from "react";

export function CreateOrganizationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const createOrg = useCreateOrg();
  const [name, setName] = useState("");
  const trimmed = name.trim();
  const error = createOrg.error ? (createOrg.error as Error).message : null;

  function handleOpenChange(next: boolean) {
    if (createOrg.isPending) return;
    if (!next) {
      setName("");
      createOrg.reset();
    }
    onOpenChange(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmed || createOrg.isPending) return;
    createOrg.mutate(trimmed, {
      onSuccess: () => {
        setName("");
        onOpenChange(false);
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogPopup>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {t("agentChat.accountMenu.createOrganization")}
            </DialogTitle>
            <DialogDescription>
              {t("org.createOrgVaultNotice")}
            </DialogDescription>
          </DialogHeader>
          <Field invalid={Boolean(error)} className="mt-4">
            <FieldLabel>
              {t("agentChat.accountMenu.organizationName")}
            </FieldLabel>
            <Input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("org.organizationPlaceholder")}
              disabled={createOrg.isPending}
              autoComplete="off"
            />
            {error ? <FieldError match>{error}</FieldError> : null}
          </Field>
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="ghost"
              color="gray"
              disabled={createOrg.isPending}
              onClick={() => handleOpenChange(false)}
            >
              {t("agentChat.common.cancel")}
            </Button>
            <Button
              type="submit"
              loading={createOrg.isPending}
              disabled={!trimmed}
            >
              {t("agentChat.accountMenu.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

export function CreateOrganizationButton() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" color="gray" onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden="true" />
        {t("agentChat.accountMenu.createOrganization")}
      </Button>
      <CreateOrganizationDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
