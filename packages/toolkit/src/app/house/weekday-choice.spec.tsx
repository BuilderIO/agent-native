// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";

import { WeekdayChoice } from "./weekday-choice";

function Week({ disabled }: { disabled: boolean }) {
  const [checked, setChecked] = useState(false);
  return (
    <WeekdayChoice
      label="Thursday"
      abbreviation="Th"
      checked={checked}
      disabled={disabled}
      onCheckedChange={setChecked}
    />
  );
}

it("keeps weekday names accessible and delegates selection to the host", async () => {
  const element = document.createElement("div");
  document.body.append(element);
  const root = createRoot(element);
  try {
    await act(async () => root.render(<Week disabled={false} />));
    const day = element.querySelector<HTMLButtonElement>(
      'button[role="checkbox"]',
    );
    if (!day) throw new Error("Missing weekday");
    expect(day.getAttribute("aria-label")).toBe("Thursday");
    expect(day.textContent).toBe("Th");
    expect(day.type).toBe("button");
    expect(day.getAttribute("aria-checked")).toBe("false");
    await act(async () => day.click());
    expect(day.getAttribute("aria-checked")).toBe("true");
    await act(async () => root.render(<Week disabled />));
    await act(async () => day.click());
    expect(day.getAttribute("aria-checked")).toBe("true");
  } finally {
    await act(async () => root.unmount());
    element.remove();
  }
});
