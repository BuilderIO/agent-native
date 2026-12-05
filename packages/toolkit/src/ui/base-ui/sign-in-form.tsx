import { IconBrandGoogleFilled } from "@tabler/icons-react";
import * as React from "react";

import { Button, type ButtonProps } from "./button.js";
import { Card } from "./card.js";
import { Field, FieldLabel } from "./field.js";
import { Form } from "./form.js";
import { Input, type InputProps } from "./input.js";
import { partClassName } from "./part-class.js";
import { Separator } from "./separator.js";

type SignInCardProps = Omit<React.ComponentPropsWithoutRef<"div">, "onSubmit">;

export interface SignInFormProps extends Omit<SignInCardProps, "children"> {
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

/** Use children when the host owns multiple sign-in methods or steps. */
type ComposedSignInFormProps = SignInCardProps & { children: React.ReactNode };

export function SignInFormField({
  label,
  id,
  ...props
}: Omit<InputProps, "render"> & { label: React.ReactNode }) {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;
  return (
    <Field name={props.name}>
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      {/* Base UI registers the explicit ID after hydration. Keep its first
          markup associated with the visible label too. */}
      <Input
        size="lg"
        id={controlId}
        render={<input id={controlId} />}
        {...props}
      />
    </Field>
  );
}

export function SignInFormDivider(
  props: React.ComponentPropsWithoutRef<"div">,
) {
  const { children, className, ...rest } = props;
  return (
    <div
      {...rest}
      className={partClassName("sign-in-form-divider", className) as string}
    >
      <Separator />
      <span>{children}</span>
      <Separator />
    </div>
  );
}

export function SignInFormProvider({ className, ...props }: ButtonProps) {
  return (
    <Button
      type="button"
      size="lg"
      variant="outline"
      color="gray"
      {...props}
      className={partClassName("sign-in-form-provider", className)}
    />
  );
}

/**
 * The card a signed-out visitor signs in through: an email field and its
 * primary button, a divider, a Google button and a footer line. The caller
 * runs the sign-in itself, so the card knows no endpoint and holds no
 * credential; it only collects the email and reports the click.
 *
 * @import import { SignInForm } from "@agent-native/toolkit/ui/base-ui/sign-in-form";
 */
function SignInForm(props: SignInFormProps | ComposedSignInFormProps) {
  if ("onSubmitEmail" in props) return <EmailSignInForm {...props} />;
  const { className, ...rest } = props;
  return (
    <Card
      {...rest}
      className={partClassName("sign-in-form", className) as string}
    />
  );
}

function EmailSignInForm({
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
  ...rest
}: SignInFormProps) {
  const [email, setEmail] = React.useState(defaultEmail ?? "");
  return (
    <SignInForm {...rest}>
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmitEmail(email.trim());
        }}
      >
        <SignInFormField
          label={emailLabel}
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder={emailPlaceholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Button type="submit" size="lg" loading={pending}>
          {submitLabel}
        </Button>
      </Form>
      {google ? (
        <>
          <SignInFormDivider>{dividerLabel}</SignInFormDivider>
          <SignInFormProvider
            disabled={pending}
            onClick={() => void google.onClick()}
          >
            <IconBrandGoogleFilled aria-hidden="true" />
            {google.label}
          </SignInFormProvider>
        </>
      ) : null}
      {error ? (
        <p className="sign-in-form-error" role="alert">
          {error}
        </p>
      ) : null}
      {footer ? <p className="sign-in-form-footer">{footer}</p> : null}
    </SignInForm>
  );
}

export { SignInForm };
