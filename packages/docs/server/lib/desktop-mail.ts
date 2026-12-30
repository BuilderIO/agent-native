import { readDeployCredentialEnv } from "@agent-native/core/server";
import { z } from "zod";

// Only expose the availability boolean on the public release manifest.
export function desktopMailer() {
  const sender = readDeployCredentialEnv("EMAIL_FROM")?.trim();
  const from = sender?.match(/<([^<>]+)>$/)?.[1] ?? sender;
  const credential = readDeployCredentialEnv("SENDGRID_API_KEY");
  return credential && from && z.email().safeParse(from).success
    ? { credential, from }
    : undefined;
}
