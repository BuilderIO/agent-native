A SignInForm is the card a signed-out visitor signs in through: an email field over its primary button, a divider, a Google button and a footer line with the link to sign up.

The caller runs the sign-in. The card collects the email and reports the click through `onSubmitEmail` and `google.onClick`, so it knows no endpoint and holds no credential. Leave `google` out where the deployment has no Google sign-in. Put the page's heading and brand mark above the card; the card carries no title of its own. `useInlineSignIn` from `@agent-native/toolkit/app/auth` runs the same magic-link and Google routes as the sign-in page and returns to the current page.

```tsx
import {
  SignInForm,
  type SignInFormProps,
} from "@agent-native/toolkit/ui/base-ui/sign-in-form";

export function WorkspaceSignIn({
  onSubmitEmail,
  google,
}: Pick<SignInFormProps, "onSubmitEmail" | "google">) {
  return (
    <SignInForm
      emailLabel="Email"
      submitLabel="Continue with email"
      dividerLabel="OR"
      google={google}
      onSubmitEmail={onSubmitEmail}
      footer={
        <>
          Don’t have an account? <a href="/sign-up">Sign up</a>
        </>
      }
    />
  );
}
```
