import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Link } from "../../../src/ui/base-ui/link.js";
import {
  SignInForm,
  type SignInFormProps,
} from "../../../src/ui/base-ui/sign-in-form.js";
import guide from "./sign-in-form.docs.md?raw";

const EmailSignInForm: React.ComponentType<SignInFormProps> = SignInForm;

const meta = {
  title: "Patterns/Sign In Form",
  component: EmailSignInForm,
  parameters: {
    layout: "centered",
    docs: { description: { component: guide } },
  },
  args: {
    emailLabel: "Email",
    submitLabel: "Continue with email",
    dividerLabel: "OR",
    onSubmitEmail: () => {},
    google: { label: "Continue with Google", onClick: () => {} },
    footer: (
      <>
        Don't have an account? <Link href="#">Sign up</Link>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<SignInFormProps>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText("Email")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Continue with Google" }),
    ).toBeVisible();
  },
};

/** For a deployment with no Google sign-in. */
export const EmailOnly: Story = { args: { google: undefined } };

export const Pending: Story = { args: { pending: true } };

export const WithError: Story = {
  args: { error: "Could not send the sign-in link. Try again." },
};
