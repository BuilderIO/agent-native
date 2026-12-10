// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  ToolHint,
  ToolHintActions,
  ToolHintKey,
  ToolHintKeys,
  ToolHintLabel,
  ToolHintLead,
  ToolHintText,
} from "./tool-hint.js";

afterEach(cleanup);

describe("ToolHint part", () => {
  it("is a status with the tool's name, instruction, keys and action", () => {
    const { container } = render(
      <ToolHint className="extra">
        <ToolHintLabel>Pen</ToolHintLabel>
        <ToolHintText>Click to place points</ToolHintText>
        <ToolHintKeys>
          <ToolHintKey keys="Enter">Finish</ToolHintKey>
          <ToolHintKey keys="Esc">Exit</ToolHintKey>
        </ToolHintKeys>
        <ToolHintActions>
          <button type="button">Done</button>
        </ToolHintActions>
      </ToolHint>,
    );
    const root = screen.getByRole("status");
    expect(root.classList.contains("tool-hint")).toBe(true);
    expect(root.classList.contains("extra")).toBe(true);
    expect(container.querySelector(".tool-hint-label")?.textContent).toBe(
      "Pen",
    );
    expect(container.querySelectorAll(".tool-hint-key .kbd")).toHaveLength(2);
    expect(container.querySelector(".tool-hint-key")?.textContent).toBe(
      "EnterFinish",
    );
    expect(container.querySelector(".tool-hint-actions button")).not.toBeNull();
  });

  it("takes a tone and a lead", () => {
    const { container } = render(
      <ToolHint tone="accent">
        <ToolHintLead dot />
        <ToolHintLabel>Spotlighting you</ToolHintLabel>
      </ToolHint>,
    );
    expect(screen.getByRole("status").getAttribute("data-tone")).toBe("accent");
    expect(
      container.querySelector(".tool-hint-lead")?.hasAttribute("data-dot"),
    ).toBe(true);
    expect(() =>
      render(
        // @ts-expect-error a tone outside the shared list
        <ToolHint tone="loud" />,
      ),
    ).toThrow();
  });
});
