import hostedLayout from "./hosted-sign-in.css?raw";
import button from "@agent-native/design-system/parts/button.css?raw";
import card from "@agent-native/design-system/parts/card.css?raw";
import field from "@agent-native/design-system/parts/field.css?raw";
import form from "@agent-native/design-system/parts/form.css?raw";
import gridBackdrop from "@agent-native/design-system/parts/grid-backdrop.css?raw";
import input from "@agent-native/design-system/parts/input.css?raw";
import loadingScreen from "@agent-native/design-system/parts/loading-screen.css?raw";
import separator from "@agent-native/design-system/parts/separator.css?raw";
import signInForm from "@agent-native/design-system/parts/sign-in-form.css?raw";
import spinner from "@agent-native/design-system/parts/spinner.css?raw";
import theme from "@agent-native/design-system/themes/baseline.css?raw";
import tokens from "@agent-native/design-system/tokens.css?raw";

export function syncHostedSignInTheme() {
  const media = matchMedia("(prefers-color-scheme: dark)");
  const apply = () =>
    document.documentElement.classList.toggle("dark", media.matches);
  apply();
  media.addEventListener("change", apply);
}

const styles = [
  tokens,
  theme,
  button,
  spinner,
  card,
  field,
  form,
  gridBackdrop,
  input,
  loadingScreen,
  separator,
  signInForm,
  hostedLayout,
].join("\n");

export const hostedSignInHead = `<script>(${syncHostedSignInTheme.toString()})();</script><style data-hosted-sign-in>${styles}</style>`;

export function installHostedSignInStyles() {
  if (document.head.querySelector("[data-hosted-sign-in]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-hosted-sign-in", "");
  style.textContent = styles;
  document.head.append(style);
  syncHostedSignInTheme();
}
