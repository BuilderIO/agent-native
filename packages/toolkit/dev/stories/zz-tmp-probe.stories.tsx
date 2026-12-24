import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { within } from "storybook/test";

import { ColorPicker } from "../../src/ui/base-ui/color-picker.js";

const meta = {
  title: "Tmp/Probe",
  component: ColorPicker,
} satisfies Meta<typeof ColorPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

function Live() {
  const [value, setValue] = React.useState("#0a6bd6");
  return <ColorPicker value={value} onValueChange={setValue} />;
}

function probe(slow: boolean): Story {
  return {
    render: () => (
      <div className="w-72">
        {slow ? (
          <style>{".select-popup{transition-duration:3s!important}"}</style>
        ) : null}
        <Live />
      </div>
    ),
    play: async ({ canvas, canvasElement, userEvent }) => {
      const doc = canvasElement.ownerDocument;
      const start = performance.now();
      const log: string[] = [];
      const snap = (label: string) => {
        const positioners = [...doc.querySelectorAll(".select-positioner")].map(
          (el) => {
            const popup = el.querySelector(".select-popup");
            return `[pe=${getComputedStyle(el).pointerEvents} open=${popup?.hasAttribute("data-open")} ending=${popup?.hasAttribute("data-ending-style")}]`;
          },
        );
        const trigger = canvas.getByRole("combobox", { name: "Color format" });
        log.push(
          `${Math.round(performance.now() - start)}ms ${label}: trigger pe=${getComputedStyle(trigger).pointerEvents} expanded=${trigger.getAttribute("aria-expanded")} positioners=${positioners.join("")}`,
        );
      };
      const page = within(doc.body);
      try {
        snap("start");
        await userEvent.click(
          canvas.getByRole("combobox", { name: "Color format" }),
        );
        snap("after first trigger click");
        await userEvent.click(
          await page.findByRole("option", { name: "OKLCH" }),
        );
        snap("after OKLCH");
        await userEvent.click(
          canvas.getByRole("combobox", { name: "Color format" }),
        );
        snap("after second trigger click");
        const rgb = await page.findByRole("option", { name: "RGB" });
        snap("found RGB");
        await userEvent.click(rgb);
        snap("after RGB");
      } catch (error) {
        snap("failed");
        console.log(`PROBE slow=${slow}\n${log.join("\n")}`);
        throw error;
      }
      throw new Error(`PROBE slow=${slow}\n${log.join("\n")}`);
    },
  };
}

export const Normal: Story = probe(false);
export const SlowExit: Story = probe(true);
