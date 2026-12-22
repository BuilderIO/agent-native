// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignInForm } from "./sign-in-form.js";

afterEach(cleanup);

const labels = {
  emailLabel: "Email",
  submitLabel: "Continue with email",
  dividerLabel: "OR",
};

describe("SignInForm part", () => {
  it("reports the trimmed email when the form is submitted", () => {
    const onSubmitEmail = vi.fn();
    render(<SignInForm {...labels} onSubmitEmail={onSubmitEmail} />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "  a@example.com " },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue with email" }),
    );
    expect(onSubmitEmail).toHaveBeenCalledWith("a@example.com");
  });

  it("offers Google only when given, after the divider", () => {
    const onClick = vi.fn();
    const { container, rerender } = render(
      <SignInForm {...labels} onSubmitEmail={vi.fn()} />,
    );
    expect(screen.queryByText("OR")).toBeNull();
    rerender(
      <SignInForm
        {...labels}
        onSubmitEmail={vi.fn()}
        google={{ label: "Continue with Google", onClick }}
      />,
    );
    expect(container.querySelector(".sign-in-form-divider")).not.toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("announces an error and renders the footer", () => {
    render(
      <SignInForm
        {...labels}
        onSubmitEmail={vi.fn()}
        error="Could not send"
        footer="Don't have an account?"
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe("Could not send");
    expect(screen.getByText("Don't have an account?")).not.toBeNull();
  });

  it("disables the provider and busies the primary button while pending", () => {
    render(
      <SignInForm
        {...labels}
        onSubmitEmail={vi.fn()}
        pending
        google={{ label: "Continue with Google", onClick: vi.fn() }}
      />,
    );
    expect(
      screen
        .getByRole("button", { name: "Continue with Google" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "Continue with email" })
        .hasAttribute("disabled") ||
        screen
          .getByRole("button", { name: "Continue with email" })
          .getAttribute("aria-disabled") === "true",
    ).toBe(true);
  });

  it("sets the field and every button at the 32px size", () => {
    const { container } = render(
      <SignInForm
        {...labels}
        onSubmitEmail={vi.fn()}
        google={{ label: "Continue with Google", onClick: vi.fn() }}
      />,
    );
    expect(container.querySelector(".input")?.getAttribute("data-size")).toBe(
      "lg",
    );
    for (const button of container.querySelectorAll("button")) {
      expect(button.getAttribute("data-size")).toBe("lg");
    }
  });
});
