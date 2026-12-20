import type { Meta, StoryObj } from "@storybook/react";

export interface ButtonProps {
  label: string;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  onClick?: () => void;
}

function Button({
  label,
  variant = "primary",
  disabled = false,
  onClick,
}: ButtonProps) {
  const isPrimary = variant === "primary";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        padding: "8px 16px",
        borderRadius: 8,
        border: isPrimary ? "1px solid transparent" : "1px solid #d4d4d8",
        background: isPrimary ? "#18181b" : "#ffffff",
        color: isPrimary ? "#fafafa" : "#18181b",
        fontSize: 14,
        fontWeight: 500,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {label}
    </button>
  );
}

const meta = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "inline-radio",
      options: ["primary", "secondary"],
    },
    disabled: { control: "boolean" },
    onClick: { action: "clicked" },
  },
  args: {
    label: "Continue",
    variant: "primary",
    disabled: false,
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Secondary: Story = {
  args: {
    label: "Cancel",
    variant: "secondary",
  },
};

export const Disabled: Story = {
  args: {
    label: "Saving...",
    disabled: true,
  },
};
