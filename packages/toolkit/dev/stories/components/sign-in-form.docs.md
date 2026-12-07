A SignInForm is the card a signed-out visitor signs in through: an email field over its primary button, a divider, a Google button and a footer line with the link to sign up.

The caller runs the sign-in. The card collects the email and reports the click through `onSubmitEmail` and `google.onClick`, so it knows no endpoint and holds no credential. Leave `google` out where the deployment has no Google sign-in. Put the page's heading and brand mark above the card; the card carries no title of its own. `useInlineSignIn` from `@agent-native/toolkit/app/auth` runs the same magic-link and Google routes as the sign-in page and returns to the current page.

```tsx
import { SignInForm } from "@agent-native/toolkit/ui/base-ui/sign-in-form";

<SignInForm
  emailLabel="Email"
  submitLabel="Continue with email"
  dividerLabel="OR"
  google={{ label: "Continue with Google", onClick: signInWithGoogle }}
  onSubmitEmail={signInWithEmail}
  footer={
    <>
      Don't have an account? <Link href="/sign-in">Sign up</Link>
    </>
  }
/>;
```
