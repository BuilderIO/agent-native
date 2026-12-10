import { describe, expect, it } from "vitest";

import { verificationEmailFailureLogFields } from "./auth-email-logging.js";
import { EmailProviderError } from "./email.js";

const READINESS = { status: "ready", provider: "sendgrid" } as const;

function providerError(responseBody: string) {
  return new EmailProviderError("Resend error 403", {
    provider: "resend",
    from: "Tenant <sender@tenant.example>",
    requestPayload: "{}",
    responseStatus: 403,
    responseBody,
  });
}

describe("verificationEmailFailureLogFields", () => {
  it("names the provider that rejected the send, not the deployment's", () => {
    const fields = verificationEmailFailureLogFields(
      providerError("nope"),
      READINESS,
      "reader@example.com",
    );
    expect(fields).toEqual({
      readiness: "ready",
      recipientDomain: "example.com",
      provider: "resend",
      status: 403,
      response: "nope",
    });
  });

  it("redacts addresses echoed in the provider response and omits the sender", () => {
    const fields = verificationEmailFailureLogFields(
      providerError(
        'You can only send to owner@acme.test, got "reader@example.com"; try <a.b+c@d-e.co>, or x@y.z',
      ),
      READINESS,
      "reader@example.com",
    );
    expect(fields).toMatchObject({
      response:
        'You can only send to [email], got "[email]"; try <[email]>, or [email]',
    });
    expect(JSON.stringify(fields)).not.toContain("sender@tenant.example");
    expect(JSON.stringify(fields)).not.toContain("reader@example.com");
  });

  it("keeps text without addresses unchanged", () => {
    const fields = verificationEmailFailureLogFields(
      providerError("domain not verified (code 1234)"),
      READINESS,
      "reader@example.com",
    );
    expect(fields).toMatchObject({
      response: "domain not verified (code 1234)",
    });
  });

  it("labels the deployment provider on non-provider failures", () => {
    const error = new Error("Email send timed out after 8000ms");
    expect(
      verificationEmailFailureLogFields(error, READINESS, "r@example.com"),
    ).toEqual({
      readiness: "ready",
      recipientDomain: "example.com",
      deploymentProvider: "sendgrid",
      error,
    });
  });
});
