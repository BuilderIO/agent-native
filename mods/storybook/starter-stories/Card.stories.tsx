import type { Meta, StoryObj } from "@storybook/react";

export interface CardProps {
  title: string;
  description?: string;
  footer?: string;
}

function Card({ title, description, footer }: CardProps) {
  return (
    <article
      style={{
        maxWidth: 360,
        padding: 20,
        borderRadius: 12,
        border: "1px solid #e4e4e7",
        background: "#ffffff",
        color: "#18181b",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 600 }}>
        {title}
      </h3>
      <p style={{ margin: 0, fontSize: 14, color: "#52525b", lineHeight: 1.5 }}>
        {description}
      </p>
      {footer ? (
        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: "1px solid #e4e4e7",
            fontSize: 12,
            color: "#71717a",
          }}
        >
          {footer}
        </div>
      ) : null}
    </article>
  );
}

const meta = {
  title: "Components/Card",
  component: Card,
  tags: ["autodocs"],
  args: {
    title: "Design system token",
    description:
      "Build and verify isolated component states in your local Storybook.",
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithFooter: Story = {
  args: {
    footer: "Updated locally",
  },
};
