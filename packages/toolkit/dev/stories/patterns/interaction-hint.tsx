import type { Decorator } from "@storybook/react-vite";

export function interactionHint(hint: string): Decorator {
  return (Story) => (
    <div className="flex flex-wrap items-start gap-5">
      <Story />
      <p className="max-w-64 px-3 py-4 text-sm leading-relaxed text-fg-muted">
        {hint}
      </p>
    </div>
  );
}
