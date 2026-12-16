import { defineAppConfig } from "@agent-native/core/app-config";
import { listProviderCallGates } from "@agent-native/core/provider-api/call-gates";
import { registerLabsProviderGates } from "@agent-native/core/provider-api/labs-provider-gates";

export default function providerGates() {
  // Live and durable chat turns from the app's own page count as foreground work.
  defineAppConfig({ agent: { interactiveChatTurns: true } });
  // The gate registry lives on globalThis, but a dev action-registry refresh re-evaluates
  // the gates module, so a second registration throws "already registered by another module"
  // and takes the Nitro app down with it.
  if (
    listProviderCallGates().some((gate) => gate.id === "labs-google-calendar")
  )
    return;
  registerLabsProviderGates();
}
