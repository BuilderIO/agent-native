import { IconBrandGoogleFilled } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "./button.js";
import { Card } from "./card.js";
import { Field, FieldLabel } from "./field.js";
import { Form } from "./form.js";
import { Input } from "./input.js";
import { partClassName } from "./part-class.js";
import { Separator } from "./separator.js";

export interface SignInFormProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onSubmit" | "children"
> {
  /** Names the email field. */
  emailLabel: string;
  /** The primary button: continue with the email typed above. */
  submitLabel: string;
  /** The word between the email button and the providers. */
  dividerLabel: string;
  /** Called with the trimmed email when the visitor continues with it. */
  onSubmitEmail: (email: string) => void | Promise<void>;
  /** Shows a spinner on the primary button and disables the card's buttons. */
  pending?: boolean;
  /** A failed attempt, shown under the buttons. */
  error?: React.ReactNode;
  /**
   * Continue with Google. Leave it out where the deployment has no Google
   * sign-in and the card shows the email form alone.
   */
  google?: { label: string; onClick: () => void | Promise<void> };
  /** The footer line: a question and the link that answers it. */
  footer?: React.ReactNode;
  emailPlaceholder?: string;
  /** Prefills the email field. */
  defaultEmail?: string;
}

/**
 * The card a signed-out visitor signs in through: an email field and its
 * primary button, a divider, a Google button and a footer line. The caller
 * runs the sign-in itself, so the card knows no endpoint and holds no
 * credential; it only collects the email and reports the click.
 *
 * @import import { SignInForm } from "@agent-native/toolkit/ui/base-ui/sign-in-form";
 */
function SignInForm({
  emailLabel,
  submitLabel,
  dividerLabel,
  onSubmitEmail,
  pending = false,
  error,
  google,
  footer,
  emailPlaceholder,
  defaultEmail,
  className,
  ...rest
}: SignInFormProps) {
  const [email, setEmail] = React.useState(defaultEmail ?? "");
  return (
    <Card
      {...rest}
      className={partClassName("sign-in-form", className) as string}
    >
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmitEmail(email.trim());
        }}
      >
        <Field name="email">
          <FieldLabel>{emailLabel}</FieldLabel>
          <Input
            size="lg"
            type="email"
            name="email"
            autoComplete="email"
            required
            placeholder={emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Button type="submit" size="lg" loading={pending}>
          {submitLabel}
        </Button>
      </Form>
      {google ? (
        <>
          <div className="sign-in-form-divider">
            <Separator />
            <span>{dividerLabel}</span>
            <Separator />
          </div>
          <Button
            type="button"
            size="lg"
            variant="outline"
            color="gray"
            className="sign-in-form-provider"
            disabled={pending}
            onClick={() => void google.onClick()}
          >
            <IconBrandGoogleFilled />
            {google.label}
          </Button>
        </>
      ) : null}
      {error ? (
        <p className="sign-in-form-error" role="alert">
          {error}
        </p>
      ) : null}
      {footer ? <p className="sign-in-form-footer">{footer}</p> : null}
    </Card>
  );
}

export { SignInForm };
